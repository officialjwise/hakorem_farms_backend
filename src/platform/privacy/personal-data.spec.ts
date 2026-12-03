import { describe, expect, it } from 'vitest';
import type { Transaction } from '../database/unit-of-work';
import { PersonalDataRegistry, RetentionTargets, type PersonalDataHolder, type RetentionTarget } from './personal-data';

const tx = {} as Transaction;
const holder = (name: string, subjectType: PersonalDataHolder['subjectType']): PersonalDataHolder => ({
  name,
  subjectType,
  describeIn: () => Promise.resolve(null),
  exportIn: () => Promise.resolve({}),
  eraseIn: () => Promise.resolve({ subjectKeys: [] }),
});
const target = (category: string): RetentionTarget => ({ category, action: 'PURGE', applyIn: () => Promise.resolve(0) });

describe('the personal data registry (ADR-0121)', () => {
  it('lists the holders of one subject type only, and refuses a holder registered twice', () => {
    const registry = new PersonalDataRegistry();
    registry.register(holder('mdm.customer', 'CUSTOMER'));
    registry.register(holder('cap.investor', 'INVESTOR'));
    expect(registry.holdersOf('CUSTOMER').map((h) => h.name)).toEqual(['mdm.customer']);
    expect(registry.holdersOf('STAFF')).toEqual([]);
    expect(() => registry.register(holder('mdm.customer', 'CUSTOMER'))).toThrow('already registered');
  });

  it('answers the home branch only once MDM has registered it, and refuses when no active branch exists', async () => {
    const registry = new PersonalDataRegistry();
    await expect(registry.homeBranchIn(tx)).rejects.toThrow('no home branch is registered');
    registry.registerHomeBranch(() => Promise.resolve(null));
    await expect(registry.homeBranchIn(tx)).rejects.toThrow('no active branch exists');
    registry.registerHomeBranch(() => Promise.resolve({ id: 'branch', code: 'DDW' }));
    await expect(registry.homeBranchIn(tx)).resolves.toEqual({ id: 'branch', code: 'DDW' });
  });
});

describe('the retention targets (ADR-0121)', () => {
  it("finds a category's target, answers nothing for an untargeted one, and refuses a category registered twice", () => {
    const targets = new RetentionTargets();
    targets.register(target('IDEMPOTENCY_KEY'));
    expect(targets.of('IDEMPOTENCY_KEY')?.category).toBe('IDEMPOTENCY_KEY');
    expect(targets.of('CART')).toBeUndefined();
    expect(() => targets.register(target('IDEMPOTENCY_KEY'))).toThrow('already registered');
  });
});
