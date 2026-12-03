import { createUuidV7Generator, type Clock } from '@hakorem/kernel';
import type { AuditTrail } from '../../../platform/audit/audit-trail';
import type { Actor } from '../../../platform/context/request-context';
import type { UnitOfWork } from '../../../platform/database/unit-of-work';
import { BusinessRuleError, NotFoundError, VersionConflictError } from '../../../platform/errors/api-error';
import type { Cursors } from '../../../platform/http/cursor';
import { registerMessages, translate } from '../../../platform/i18n/messages';
import type { Idempotency, StoredResponse } from '../../../platform/idempotency/idempotency';
import type { PersonalDataRegistry, RetentionTargets } from '../../../platform/privacy/personal-data';
import type { Authoriser } from '../../iam';
import { judgePolicy, retentionCutoff, type RetentionAction } from '../domain/data-requests';
import type { ComplianceStore, RetentionPolicyRecord } from './compliance-store';

registerMessages({
  'aud.retention_policy_invalid': 'This category is kept for a statutory duty: at least 84 months, archived offline or kept.',
});

const RETENTION_READ = 'aud.retention.read';
const RETENTION_MANAGE = 'aud.retention.manage';

/** 422 RETENTION_POLICY_INVALID: `STATUTORY_MINIMUM`, `STATUTORY_ACTION` (abuse case 88). */
export class RetentionPolicyInvalidError extends BusinessRuleError {
  readonly code = 'RETENTION_POLICY_INVALID';
  readonly messageKey = 'aud.retention_policy_invalid';

  constructor(refusals: readonly string[]) {
    super('the retention policy breaks a statutory rule', refusals.map((code) => ({ field: code === 'STATUTORY_MINIMUM' ? '/retainMonths' : '/actionAfter', code, message: translate('aud.retention_policy_invalid') })));
  }
}

/** The contract's `RetentionPolicy`. */
export type RetentionPolicyView = RetentionPolicyRecord;

export interface RetentionPolicyUpdate {
  readonly version: number;
  readonly retainMonths?: number | undefined;
  readonly actionAfter?: RetentionAction | undefined;
  readonly legalBasis?: string | undefined;
}

/** One policy the retention job ran: what it did and to how many rows. */
export interface RetentionRunSummary {
  readonly category: string;
  readonly action: 'PURGE' | 'ANONYMISE';
  readonly cutoff: string;
  readonly rows: number;
}

/**
 * Retention (FR-AUD-010, Act 843 section 24, DATA_CLASSIFICATION section 4.2, ADR-0121). The policies are read by the
 * Owner and the Accountant and changed only by the Owner with a fresh step-up; a category a deletion request cannot
 * remove stays at least 84 months, archived offline or kept (abuse case 88; the database holds the same rule). The
 * daily `retention-run` job runs every live PURGE or ANONYMISE policy whose category has a registered target, past the
 * policy's period, in its own serializable transaction, and records the run in `aud.retention_run`. A target is the
 * owning module's own delete or anonymise of its `WORK` or `MASTER` rows (L-3); no target touches a financial, stock,
 * audit or document row. A category with no registered target is reported as such and changes nothing.
 */
export class Retention {
  private readonly nextId: () => string;

  constructor(
    private readonly uow: UnitOfWork,
    private readonly store: ComplianceStore,
    private readonly registry: PersonalDataRegistry,
    private readonly targets: RetentionTargets,
    private readonly authoriser: Authoriser,
    private readonly idempotency: Idempotency,
    private readonly audit: AuditTrail,
    private readonly cursors: Cursors,
    private readonly clock: Clock,
  ) {
    this.nextId = createUuidV7Generator(clock);
  }

  list(actor: Actor | undefined, q: { readonly cursor?: string | undefined; readonly limit: number }): Promise<{ readonly data: readonly RetentionPolicyView[]; readonly page: { readonly nextCursor: string | null; readonly limit: number; readonly hasMore: boolean } }> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      const home = await this.registry.homeBranchIn(tx);
      await this.authoriser.authorise(tx, actor, RETENTION_READ, { branchId: home.id });
      const binding = { operationId: 'listRetentionPolicies', principalId: actor!.principalId, filters: {} };
      const after = q.cursor === undefined ? null : this.cursors.decode(q.cursor, binding)['category']!;
      const found = await this.store.policies(tx, after, q.limit + 1);
      const rows = found.slice(0, q.limit);
      const hasMore = found.length > q.limit;
      return { data: rows, page: { nextCursor: hasMore ? this.cursors.encode(binding, { category: rows.at(-1)!.dataCategory }) : null, limit: q.limit, hasMore } };
    });
  }

  /** updateRetentionPolicy: the period, the action or the legal basis, at the version read, audited before and after. */
  update(actor: Actor | undefined, id: string, body: RetentionPolicyUpdate, key: string): Promise<StoredResponse<RetentionPolicyView>> {
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      const home = await this.registry.homeBranchIn(tx);
      await this.authoriser.authorise(tx, actor, RETENTION_MANAGE, { branchId: home.id });
      const claim = await this.idempotency.claim(tx, { operationId: 'updateRetentionPolicy', principalId: actor!.principalId, key, request: { id, ...body } });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<RetentionPolicyView>;
      const before = await this.store.policy(tx, id, true);
      if (before === null) throw new NotFoundError(`no retention policy ${id}`);
      if (before.version !== body.version) throw new VersionConflictError(`retention policy ${id} is at version ${before.version}, not ${body.version}`);
      const change = { retainMonths: body.retainMonths ?? before.retainMonths, actionAfter: body.actionAfter ?? before.actionAfter, legalBasis: body.legalBasis ?? before.legalBasis };
      const refusals = judgePolicy({ ...change, blocksDeletionRequest: before.blocksDeletionRequest });
      if (refusals.length > 0) throw new RetentionPolicyInvalidError(refusals);
      if (!(await this.store.updatePolicy(tx, id, body.version, change, actor!.principalId, this.clock.now()))) throw new VersionConflictError(`retention policy ${id} changed meanwhile`);
      const after = (await this.store.policy(tx, id))!;
      await this.audit.record(tx, {
        module: 'aud',
        action: 'RETENTION_POLICY_CHANGED',
        entityType: 'RetentionPolicy',
        entityId: id,
        branchId: home.id,
        before: { retainMonths: before.retainMonths, actionAfter: before.actionAfter, legalBasis: before.legalBasis },
        after: { retainMonths: after.retainMonths, actionAfter: after.actionAfter, legalBasis: after.legalBasis },
        metadata: { dataCategory: before.dataCategory, blocksDeletionRequest: before.blocksDeletionRequest, shortened: after.retainMonths < before.retainMonths },
      });
      const response = { status: 200, body: after };
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  /** The worker's `retention-run` job, run as the Scheduler: each policy it ran, and the categories with no target. */
  async run(system: { readonly kind: 'SYSTEM'; readonly principalId: string }): Promise<{ readonly ran: readonly RetentionRunSummary[]; readonly untargeted: readonly string[] }> {
    if (system.kind !== 'SYSTEM') throw new Error('the retention job runs as a SYSTEM principal only');
    const policies = await this.uow.run({ isolation: 'read committed' }, (tx) => this.store.policies(tx, null, 1_000));
    const ran: RetentionRunSummary[] = [];
    const untargeted: string[] = [];
    for (const policy of policies) {
      if (policy.actionAfter !== 'PURGE' && policy.actionAfter !== 'ANONYMISE') continue;
      const target = this.targets.of(policy.dataCategory);
      if (target === undefined || target.action !== policy.actionAfter) {
        untargeted.push(policy.dataCategory);
        continue;
      }
      const action = policy.actionAfter;
      ran.push(
        await this.uow.run({ isolation: 'serializable' }, async (tx) => {
          const now = this.clock.now();
          const cutoff = retentionCutoff(now, policy.retainMonths);
          const rows = await target.applyIn(tx, cutoff);
          await this.store.insertRun(tx, { id: this.nextId(), policyId: policy.id, cutoff, rowsAffected: rows, action, now, actorId: system.principalId });
          // A run that changed rows reaches the daily exception report (abuse case 90, ADR-0122); one that changed none is only its run row.
          if (rows > 0) {
            await this.audit.record(tx, {
              module: 'aud',
              action: 'RETENTION_RUN',
              entityType: 'RetentionPolicy',
              entityId: policy.id,
              branchId: (await this.registry.homeBranchIn(tx)).id,
              after: { rowsAffected: rows },
              metadata: { dataCategory: policy.dataCategory, action, rowsAffected: rows, cutoff: cutoff.toISOString() },
            });
          }
          return { category: policy.dataCategory, action, cutoff: cutoff.toISOString(), rows };
        }),
      );
    }
    return { ran, untargeted };
  }
}
