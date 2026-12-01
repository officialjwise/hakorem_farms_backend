/**
 * What an integration's key may be given (FR-API-007, ADR-0112, abuse case 78). A key is a principal with role grants
 * like any other (ADR-0016), so its reach is the roles it is granted at the branches named. Deny by default, every
 * broken rule named at once:
 *
 * - `STEP_UP`: a permission that needs a fresh TOTP. A key has no second factor, and the actions that need one
 *   (distributions, bulk exports, role and grant changes, posting rules) are never an integration's.
 * - `ADMINISTRATION`: a permission of IAM, AUD or API itself (accounts, grants, keys, the audit log, integrations): a
 *   key never manages access, reads the audit trail or mints another key.
 * - `INVESTOR`: a permission of CAP: investor figures are read by investors and the Owner only.
 * - `COUNTER`: a permission of POS: the till is a device's and a cashier's, never an integration's.
 * - `TOTP_ROLE`: a role marked as needing a second factor (the Owner's, the Accountant's, the Manager's).
 * - `NOT_HELD_BY_MAKER`: a permission the person giving it does not hold, whole-branch, at that branch: nobody gives an
 *   integration more than they hold themselves.
 * - `NO_ROLE` and `NO_BRANCH`: a scope that names nothing.
 */
export type ScopeRefusal = 'STEP_UP' | 'ADMINISTRATION' | 'INVESTOR' | 'COUNTER' | 'TOTP_ROLE' | 'NOT_HELD_BY_MAKER' | 'NO_ROLE' | 'NO_BRANCH' | 'ROLE_UNKNOWN';

export interface ScopePermission {
  readonly code: string;
  readonly requiresStepUp: boolean;
}

export interface ScopeRole {
  readonly id: string;
  readonly code: string;
  readonly requiresTotp: boolean;
  readonly permissions: readonly ScopePermission[];
}

export interface ScopeProblem {
  readonly reason: ScopeRefusal;
  readonly roleCode: string | null;
  readonly permission: string | null;
  readonly branchId: string | null;
}

/** The modules whose permissions are never an integration's, and why. */
const FORBIDDEN_MODULES: Readonly<Record<string, ScopeRefusal>> = { iam: 'ADMINISTRATION', aud: 'ADMINISTRATION', api: 'ADMINISTRATION', cap: 'INVESTOR', pos: 'COUNTER' };

export interface ScopeRequest {
  readonly roleIds: readonly string[];
  readonly branchIds: readonly string[];
  /** The live roles found for `roleIds`; one missing is `ROLE_UNKNOWN`. */
  readonly roles: readonly ScopeRole[];
  /** Whether the maker holds the permission, whole-branch, at the branch now. */
  readonly makerHolds: (permission: string, branchId: string) => boolean;
}

export function scopeProblems(request: ScopeRequest): ScopeProblem[] {
  const problems: ScopeProblem[] = [];
  if (request.roleIds.length === 0) problems.push({ reason: 'NO_ROLE', roleCode: null, permission: null, branchId: null });
  if (request.branchIds.length === 0) problems.push({ reason: 'NO_BRANCH', roleCode: null, permission: null, branchId: null });
  const byId = new Map(request.roles.map((role) => [role.id, role]));
  for (const roleId of request.roleIds) {
    const role = byId.get(roleId);
    if (role === undefined) {
      problems.push({ reason: 'ROLE_UNKNOWN', roleCode: null, permission: null, branchId: null });
      continue;
    }
    if (role.requiresTotp) problems.push({ reason: 'TOTP_ROLE', roleCode: role.code, permission: null, branchId: null });
    for (const permission of [...role.permissions].sort((a, b) => a.code.localeCompare(b.code))) {
      const forbidden = FORBIDDEN_MODULES[permission.code.split('.')[0]!];
      if (forbidden !== undefined) {
        problems.push({ reason: forbidden, roleCode: role.code, permission: permission.code, branchId: null });
      } else if (permission.requiresStepUp) {
        problems.push({ reason: 'STEP_UP', roleCode: role.code, permission: permission.code, branchId: null });
      } else {
        for (const branchId of request.branchIds) {
          if (!request.makerHolds(permission.code, branchId)) problems.push({ reason: 'NOT_HELD_BY_MAKER', roleCode: role.code, permission: permission.code, branchId });
        }
      }
    }
  }
  return problems;
}

/** The farm's key form: `hk_live_` and eight letters or digits, a dot, then the secret (FR-API-007). */
const KEY_FORM = /^(hk_live_[A-Za-z0-9]{8})\.([A-Za-z0-9_-]{43})$/;

/** The prefix of a presented key, or null when it is not of the farm's form (then nothing is looked up). */
export function keyPrefixOf(presented: string): string | null {
  return KEY_FORM.exec(presented)?.[1] ?? null;
}

export type KeyRefusal = 'UNKNOWN' | 'BAD_SECRET' | 'REVOKED' | 'EXPIRED' | 'SUSPENDED';

export interface KeyState {
  readonly secretMatches: boolean;
  readonly revokedAt: Date | null;
  readonly expiresAt: Date | null;
  readonly principalActive: boolean;
}

/**
 * Whether a found key may act now. The secret first, so a wrong secret is told apart from a right one on a dead key
 * only to the audit trail, never to the caller (both are 401). A rotated key acts until its grace ends (`revokedAt`
 * in the future).
 */
export function keyRefusal(state: KeyState, now: Date): KeyRefusal | null {
  if (!state.secretMatches) return 'BAD_SECRET';
  if (state.revokedAt !== null && state.revokedAt.getTime() <= now.getTime()) return 'REVOKED';
  if (state.expiresAt !== null && state.expiresAt.getTime() <= now.getTime()) return 'EXPIRED';
  if (!state.principalActive) return 'SUSPENDED';
  return null;
}

/** A rotated key keeps working this long, so the integration can change over (the contract's rotateApiCredential). */
export const ROTATION_GRACE_MS = 24 * 60 * 60 * 1000;
/** A key's longest life, and its life when none is asked (A-433). */
export const KEY_MAX_LIFE_DAYS = 365;

/** When a rotated key ends: its grace from now, unless it was already to end sooner. */
export function rotationEnd(revokedAt: Date | null, expiresAt: Date | null, now: Date): Date {
  const grace = new Date(now.getTime() + ROTATION_GRACE_MS);
  return [grace, revokedAt, expiresAt].filter((d): d is Date => d !== null).reduce((a, b) => (b.getTime() < a.getTime() ? b : a));
}
