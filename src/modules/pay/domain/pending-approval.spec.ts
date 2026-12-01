import { describe, expect, it } from 'vitest';
import { firstWaiting, resolutionAction, reversalAction } from './pending-approval';

const at = (iso: string, id: string) => ({ id, requestedAt: new Date(iso) });

describe('what a payment’s or a check’s waiting approval would do (CR-067)', () => {
  it('names the mobile money "not received" reversal apart from every other reversal', () => {
    expect(reversalAction('MOBILE_MONEY_NOT_RECEIVED')).toBe('REVERSE_NOT_RECEIVED');
    expect(['CHEQUE_DISHONOURED', 'RECORDED_IN_ERROR', 'SALE_VOIDED'].map(reversalAction)).toEqual(['REVERSE_OTHER', 'REVERSE_OTHER', 'REVERSE_OTHER']);
  });

  it('names a resolution by what it posts: a confirmation, a hold in suspense, or a note alone', () => {
    expect(resolutionAction('VERIFIED')).toBe('CONFIRM_RECEIVED');
    expect(resolutionAction('UNIDENTIFIED_RECEIPT')).toBe('HOLD_IN_SUSPENSE');
    expect(resolutionAction('NONE')).toBe('RESOLVE');
  });
});

describe('the one waiting approval a record shows (A-429)', () => {
  const own = at('2026-11-14T10:00:00Z', '019a0000-0000-7000-8000-000000000009');
  const older = at('2026-11-14T08:00:00Z', '019a0000-0000-7000-8000-000000000002');
  const newer = at('2026-11-14T09:00:00Z', '019a0000-0000-7000-8000-000000000001');
  const sameTime = at('2026-11-14T08:00:00Z', '019a0000-0000-7000-8000-000000000001');

  it('shows its own first, however old the others', () => {
    expect(firstWaiting(own, [older, newer])).toBe(own);
  });

  it('else the oldest of those about it, the lower id first when two were asked at once', () => {
    expect(firstWaiting(undefined, [newer, older])).toBe(older);
    expect(firstWaiting(undefined, [older, sameTime])).toBe(sameTime);
    expect(firstWaiting(undefined, [sameTime, older])).toBe(sameTime);
    expect(firstWaiting(undefined, [older, older])).toBe(older);
  });

  it('shows none when nothing waits', () => {
    expect(firstWaiting(undefined, [])).toBeNull();
  });
});
