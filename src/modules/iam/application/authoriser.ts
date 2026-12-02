import type { Clock } from '@hakorem/kernel';
import type { Logger } from 'pino';
import type { AuditTrail } from '../../../platform/audit/audit-trail';
import type { Actor } from '../../../platform/context/request-context';
import type { Transaction } from '../../../platform/database/unit-of-work';
import { ForbiddenError, UnauthenticatedError } from '../../../platform/errors/api-error';
import { decideAccess, type GrantScope } from '../domain/authorisation-policy';
import { StepUpRequiredError, TotpEnrolmentRequiredError } from './errors';
import type { IamStore } from './ports';

/** What the action reaches, for scope and ownership (ADR-0017). Leave out what does not apply. */
export interface AuthoriseScope {
  readonly branchId?: string | null;
  readonly locationId?: string | null;
  /** Whose record it is, and the permission that lets the actor reach anyone's. */
  readonly owner?: { readonly principalId: string; readonly anyPermission: string };
  /** Ask for a fresh step-up even if the permission is not marked so: an approval policy that requires one (A-122). */
  readonly stepUp?: boolean;
}

const MILLISECONDS_PER_SECOND = 1_000;

/**
 * The policy engine every command and query handler calls before doing work (ADR-0017): deny by default, branch
 * and location scope, object ownership, and step-up for permissions that need a fresh TOTP. Grants are read from
 * the database on every check, so a revoked grant takes effect on the next request. A refusal is written to the
 * audit trail on its own connection, so it survives the rollback of the refused command, and is logged as a
 * warning (an investor's refusal as an error: security architecture section 10).
 */
export class Authoriser {
  constructor(
    private readonly store: IamStore,
    private readonly audit: AuditTrail,
    private readonly clock: Clock,
    private readonly logger: Logger,
    private readonly stepUpTtlSeconds: number,
  ) {}

  async authorise(tx: Transaction, actor: Actor | undefined, permission: string, scope: AuthoriseScope = {}): Promise<void> {
    if (actor === undefined) {
      throw new UnauthenticatedError(`no actor for ${permission}`);
    }
    const now = this.clock.now();
    const grants = await this.store.grantsWithPermission(tx, actor.principalId, permission, now);
    let holdsAny = false;
    if (scope.owner !== undefined && scope.owner.principalId !== actor.principalId) {
      holdsAny = (await this.store.grantsWithPermission(tx, actor.principalId, scope.owner.anyPermission, now)).length > 0;
    }
    const decision = decideAccess({
      grantsWithPermission: grants,
      scope: {
        branchId: scope.branchId ?? null,
        locationId: scope.locationId ?? null,
        ...(scope.owner === undefined
          ? {}
          : { owner: { principalId: scope.owner.principalId, actorPrincipalId: actor.principalId, holdsAnyPermission: holdsAny } }),
      },
    });
    if (!decision.allowed) {
      await this.refuse(actor, permission, decision.reason, scope);
      throw new ForbiddenError(`${permission} refused: ${decision.reason}`);
    }
    if (scope.stepUp === true || (await this.store.permissionRequiresStepUp(tx, permission)) === true) {
      await this.requireStepUp(tx, actor, permission);
    }
  }

  /**
   * A TOTP entered on this session within the step-up window (FR-IAM-007), for a permission marked so or an approval
   * policy that asks for it. 403 `TOTP_ENROLMENT_REQUIRED` with no second factor, `STEP_UP_REQUIRED` when stale.
   */
  private async requireStepUp(tx: Transaction, actor: Actor, what: string): Promise<void> {
    const totp = await this.store.totp(tx, actor.principalId);
    if (totp === null || totp.confirmedAt === null) {
      throw new TotpEnrolmentRequiredError(`${what} needs a second factor`);
    }
    const now = this.clock.now();
    const fresh = actor.steppedUpAt !== null && now.getTime() - actor.steppedUpAt.getTime() <= this.stepUpTtlSeconds * MILLISECONDS_PER_SECOND;
    if (!fresh) {
      throw new StepUpRequiredError(`${what} needs a step-up within ${this.stepUpTtlSeconds} s`);
    }
  }

  /** Whether the actor holds the permission anywhere, without auditing a refusal: for what a screen may offer. */
  async holds(tx: Transaction, actor: Actor, permission: string): Promise<boolean> {
    return (await this.store.grantsWithPermission(tx, actor.principalId, permission, this.clock.now())).length > 0;
  }

  /**
   * The branches and locations where the actor holds the permission now (a null location covers the whole branch),
   * so a list read after `authorise` shows only what the grants reach (ADR-0017). Not audited: it refuses nothing.
   */
  async scopes(tx: Transaction, actor: Actor, permission: string): Promise<readonly GrantScope[]> {
    return this.store.grantsWithPermission(tx, actor.principalId, permission, this.clock.now());
  }

  /**
   * What the actor may do without an approval under a role limit of the kind at the branch (`iam.role_limit`): the
   * largest among the roles they hold there now, and 0 when none sets one, so an unset limit allows nothing (A-230).
   * Not audited: it refuses nothing; the selling command compares and asks for the approval.
   */
  async limitIn(tx: Transaction, actor: Actor, limitKind: 'PRICE_OVERRIDE_PER_LINE' | 'PRICE_OVERRIDE_PER_SHIFT', branchId: string): Promise<bigint> {
    return (await this.store.roleLimit(tx, actor.principalId, limitKind, branchId, this.clock.now())) ?? 0n;
  }

  /**
   * Who holds the permission at the branch and is signed in now (a live staff session), for a rule that depends on a
   * supervisor being present, such as a cash drop's witness (the owner on A-273 (d)). Not audited: it refuses nothing.
   */
  async signedInHoldersIn(tx: Transaction, permission: string, branchId: string): Promise<readonly string[]> {
    return this.store.signedInHolders(tx, permission, branchId, this.clock.now());
  }

  /**
   * Who holds the permission at the branch now, signed in or not, for what a till must hold before it goes offline: the
   * supervisors whose till PIN verifiers it is issued (CR-032 point 1, ADR-0080). Not audited: it refuses nothing.
   */
  async holdersIn(tx: Transaction, permission: string, branchId: string): Promise<readonly string[]> {
    return this.store.holders(tx, permission, branchId, this.clock.now());
  }

  /**
   * A refusal the caller decided from `scopes`, for a rule its own module owns (the price lookup's channel scope, R16):
   * audited and logged exactly as `authorise` audits its own, `details` added to the audit row's metadata, and the 403
   * returned for the caller to throw.
   */
  async refused(actor: Actor, permission: string, reason: string, scope: AuthoriseScope, details: Readonly<Record<string, string>> = {}): Promise<ForbiddenError> {
    await this.refuse(actor, permission, reason, scope, details);
    return new ForbiddenError(`${permission} refused: ${reason}`);
  }

  private async refuse(actor: Actor, permission: string, reason: string, scope: AuthoriseScope, details: Readonly<Record<string, string>> = {}): Promise<void> {
    const fields = { principalId: actor.principalId, realm: actor.realm, permission, reason };
    if (actor.realm === 'INVESTOR') {
      this.logger.error(fields, 'authorisation refused to an investor');
    } else {
      this.logger.warn(fields, 'authorisation refused');
    }
    try {
      await this.audit.recordDetached({
        module: 'iam',
        action: 'AUTHORISATION_FAILURE',
        entityType: 'Permission',
        branchId: scope.branchId ?? null,
        metadata: { ...details, permission, reason, locationId: scope.locationId ?? null, ownerPrincipalId: scope.owner?.principalId ?? null, actorKind: actor.kind },
      });
    } catch (error) {
      this.logger.error({ ...fields, err: error }, 'could not audit an authorisation refusal');
    }
  }
}
