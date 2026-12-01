import { describe, expect, it } from 'vitest';
import { ageOn, daysToExpiry, driftWindow, salesDrift, stockDrift, sumPesewas, type SalesTotal } from './facts';

const B = '019a7a83-2aef-79e3-9f1b-a708a7ae1fe6';
const day = (date: string, channel: string, sales: number, gross: bigint): SalesTotal => ({ date, branchId: B, channel, sales, grossPesewas: gross });

describe('the nightly comparison of the reporting facts (FR-RPT-010)', () => {
  it('covers the 92 days ending yesterday', () => {
    expect(driftWindow('2026-12-01')).toEqual({ from: '2026-08-31', to: '2026-11-30' });
  });

  it('finds no difference when every day, branch and channel agrees', () => {
    expect(salesDrift([day('2026-11-30', 'POS', 2, 94_000n)], [day('2026-11-30', 'POS', 2, 94_000n)])).toEqual([]);
  });

  it('reports a total changed by 1 pesewa with both figures', () => {
    expect(salesDrift([day('2026-11-30', 'POS', 2, 94_001n)], [day('2026-11-30', 'POS', 2, 94_000n)])).toEqual([{ date: '2026-11-30', branchId: B, key: 'POS', projected: '94001', ofRecord: '94000' }]);
  });

  it('reports a count that differs at the same total, and a key on one side only against nothing', () => {
    expect(salesDrift([day('2026-11-30', 'POS', 3, 94_000n)], [day('2026-11-30', 'POS', 2, 94_000n)])).toHaveLength(1);
    expect(salesDrift([day('2026-11-29', 'ONLINE', 1, 500n)], [day('2026-11-30', 'POS', 1, 700n)])).toEqual([
      { date: '2026-11-29', branchId: B, key: 'ONLINE', projected: '500', ofRecord: '0' },
      { date: '2026-11-30', branchId: B, key: 'POS', projected: '0', ofRecord: '700' },
    ]);
  });

  it('reports a stock line whose quantity differs from the ledger, in three places, and none that agrees', () => {
    const line = { date: '2026-11-30', branchId: B, locationId: 'L', productId: 'P', stockUnitId: null };
    expect(stockDrift([{ ...line, projectedQty: '12.5', ledgerQty: '12.500' }])).toEqual([]);
    expect(stockDrift([{ ...line, stockUnitId: 'U', projectedQty: '12.000', ledgerQty: '11' }, { ...line, projectedQty: '1', ledgerQty: '2' }])).toEqual([
      { date: '2026-11-30', branchId: B, key: 'L|P|', projected: '1.000', ofRecord: '2.000' },
      { date: '2026-11-30', branchId: B, key: 'L|P|U', projected: '12.000', ofRecord: '11.000' },
    ]);
  });

  it('sums signed pesewas exactly', () => {
    expect(sumPesewas(['9007199254740991', '1', '-2'])).toBe(9007199254740990n);
  });

  it("states a line's age from its start, never below zero, and its days to expiry below zero once past", () => {
    expect(ageOn('2026-11-20', '2026-11-30')).toBe(10);
    expect(ageOn('2026-12-02', '2026-11-30')).toBe(0);
    expect(ageOn(null, '2026-11-30')).toBeNull();
    expect(daysToExpiry('2026-11-28', '2026-11-30')).toBe(-2);
    expect(daysToExpiry('2026-12-05', '2026-11-30')).toBe(5);
    expect(daysToExpiry(null, '2026-11-30')).toBeNull();
  });
});
