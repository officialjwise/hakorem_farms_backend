import { describe, expect, it } from 'vitest';
import { keyPrefixOf, keyRefusal, rotationEnd, ROTATION_GRACE_MS, scopeProblems, type ScopeRole } from './integration-scope';

const BRANCH_A = '019a0000-0000-7000-8000-00000000000a';
const BRANCH_B = '019a0000-0000-7000-8000-00000000000b';
const role = (id: string, code: string, permissions: readonly [string, boolean][], requiresTotp = false): ScopeRole => ({
  id,
  code,
  requiresTotp,
  permissions: permissions.map(([c, s]) => ({ code: c, requiresStepUp: s })),
});
const CATALOGUE = role('r1', 'INTEGRATION_CATALOGUE', [['mdm.product.read', false], ['inv.stock.read', false]]);
const everywhere = (): boolean => true;

describe('scopeProblems: what an integration key may be given (FR-API-007, abuse case 78)', () => {
  it('allows a read-only role the maker holds at every branch named', () => {
    expect(scopeProblems({ roleIds: ['r1'], branchIds: [BRANCH_A, BRANCH_B], roles: [CATALOGUE], makerHolds: everywhere })).toEqual([]);
  });

  it('refuses a scope that names no role or no branch, and a role that does not exist', () => {
    expect(scopeProblems({ roleIds: [], branchIds: [], roles: [], makerHolds: everywhere }).map((p) => p.reason)).toEqual(['NO_ROLE', 'NO_BRANCH']);
    expect(scopeProblems({ roleIds: ['missing'], branchIds: [BRANCH_A], roles: [], makerHolds: everywhere })).toEqual([{ reason: 'ROLE_UNKNOWN', roleCode: null, permission: null, branchId: null }]);
  });

  it('refuses administration, investor and counter permissions, step-up permissions and a TOTP role, naming each', () => {
    const wide = role(
      'r2',
      'TOO_WIDE',
      [
        ['iam.grant.manage', false],
        ['aud.audit.read', false],
        ['api.integration.manage', false],
        ['cap.investor.read', false],
        ['pos.sale.create', false],
        ['rpt.report.export.bulk', true],
        ['ord.order.read', false],
      ],
      true,
    );
    expect(scopeProblems({ roleIds: ['r2'], branchIds: [BRANCH_A], roles: [wide], makerHolds: everywhere })).toEqual([
      { reason: 'TOTP_ROLE', roleCode: 'TOO_WIDE', permission: null, branchId: null },
      { reason: 'ADMINISTRATION', roleCode: 'TOO_WIDE', permission: 'api.integration.manage', branchId: null },
      { reason: 'ADMINISTRATION', roleCode: 'TOO_WIDE', permission: 'aud.audit.read', branchId: null },
      { reason: 'INVESTOR', roleCode: 'TOO_WIDE', permission: 'cap.investor.read', branchId: null },
      { reason: 'ADMINISTRATION', roleCode: 'TOO_WIDE', permission: 'iam.grant.manage', branchId: null },
      { reason: 'COUNTER', roleCode: 'TOO_WIDE', permission: 'pos.sale.create', branchId: null },
      { reason: 'STEP_UP', roleCode: 'TOO_WIDE', permission: 'rpt.report.export.bulk', branchId: null },
    ]);
  });

  it('refuses a permission the maker does not hold at a branch named, branch by branch', () => {
    const holds = (permission: string, branchId: string): boolean => !(permission === 'inv.stock.read' && branchId === BRANCH_B);
    expect(scopeProblems({ roleIds: ['r1'], branchIds: [BRANCH_A, BRANCH_B], roles: [CATALOGUE], makerHolds: holds })).toEqual([
      { reason: 'NOT_HELD_BY_MAKER', roleCode: 'INTEGRATION_CATALOGUE', permission: 'inv.stock.read', branchId: BRANCH_B },
    ]);
  });
});

describe('keyPrefixOf: only a key of the farm form is looked up', () => {
  const secret = 'A'.repeat(43);
  it('reads the prefix of hk_live_<8>.<43>', () => {
    expect(keyPrefixOf(`hk_live_R8xT2abc.${secret}`)).toBe('hk_live_R8xT2abc');
  });
  it('refuses any other form', () => {
    for (const bad of ['', 'hk_live_R8xT.abc', `hk_test_R8xT2abc.${secret}`, `hk_live_R8xT2ab!.${secret}`, `hk_live_R8xT2abc.${secret}x`, `hk_live_R8xT2abc${secret}`]) {
      expect(keyPrefixOf(bad), bad).toBeNull();
    }
  });
});

describe('keyRefusal: whether a found key may act now', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  const live = { secretMatches: true, revokedAt: null, expiresAt: new Date('2027-01-01T00:00:00Z'), principalActive: true };
  it('lets a live key act, and a rotated key until its grace ends', () => {
    expect(keyRefusal(live, now)).toBeNull();
    expect(keyRefusal({ ...live, revokedAt: new Date(now.getTime() + 1) }, now)).toBeNull();
  });
  it('refuses a wrong secret before anything else', () => {
    expect(keyRefusal({ ...live, secretMatches: false, revokedAt: now, principalActive: false }, now)).toBe('BAD_SECRET');
  });
  it('refuses a key revoked or past its grace, expired, or of a suspended integration', () => {
    expect(keyRefusal({ ...live, revokedAt: now }, now)).toBe('REVOKED');
    expect(keyRefusal({ ...live, expiresAt: now }, now)).toBe('EXPIRED');
    expect(keyRefusal({ ...live, expiresAt: null, principalActive: false }, now)).toBe('SUSPENDED');
  });
});

describe('rotationEnd: a rotated key ends after its grace, never later than it would have', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  it('is the grace from now', () => {
    expect(rotationEnd(null, null, now)).toEqual(new Date(now.getTime() + ROTATION_GRACE_MS));
  });
  it('keeps an earlier end or expiry', () => {
    const soon = new Date(now.getTime() + 60_000);
    expect(rotationEnd(soon, null, now)).toEqual(soon);
    expect(rotationEnd(null, soon, now)).toEqual(soon);
  });
  it('never makes a later end or expiry later still', () => {
    const later = new Date(now.getTime() + 2 * ROTATION_GRACE_MS);
    expect(rotationEnd(later, later, now)).toEqual(new Date(now.getTime() + ROTATION_GRACE_MS));
  });
});
