import { describe, expect, it } from 'vitest';
import { parameterShape, reportParameters } from './report-parameters';
import { runParameters } from './schedules';
import { cratesAndLoose, cratesOf, eggBreakage, eggCrateMargin, eggSalesByShop, eggStockValuation, wholeEggs, type Crate } from './eggs';

const THIRTY: Crate = { numerator: 30n, denominator: 1n };
const crates = new Map<string, Crate>([
  ['big', THIRTY],
  ['small', THIRTY],
]);

describe('eggs counted whole and as crates', () => {
  it('counts whole eggs half-up once, below and above half, and a loss taken back below zero', () => {
    expect([wholeEggs(0n), wholeEggs(90_000n), wholeEggs(1_499n), wholeEggs(1_500n), wholeEggs(-1_500n)]).toEqual([0, 90, 1, 2, -2]);
  });

  it('states eggs as crates to three places, half-up once, and none without a crate or below zero', () => {
    expect(cratesOf(90_000n, THIRTY)).toBe(3_000n);
    expect(cratesOf(100_000n, THIRTY)).toBe(3_333n);
    expect(cratesOf(5_000n, THIRTY)).toBe(167n);
    expect(cratesOf(15n, THIRTY)).toBe(1n);
    expect(cratesOf(14n, THIRTY)).toBe(0n);
    expect(cratesOf(90_000n, null)).toBeNull();
    expect(cratesOf(-1n, THIRTY)).toBeNull();
  });

  it('splits eggs on hand into whole crates and loose eggs, all loose without a whole crate', () => {
    expect(cratesAndLoose(905n, THIRTY)).toEqual({ crates: 30n, loose: 5n });
    expect(cratesAndLoose(30n, THIRTY)).toEqual({ crates: 1n, loose: 0n });
    expect(cratesAndLoose(29n, THIRTY)).toEqual({ crates: 0n, loose: 29n });
    expect(cratesAndLoose(905n, null)).toEqual({ crates: 0n, loose: 905n });
    expect(cratesAndLoose(905n, { numerator: 61n, denominator: 2n })).toEqual({ crates: 0n, loose: 905n });
    expect(cratesAndLoose(0n, THIRTY)).toEqual({ crates: 0n, loose: 0n });
  });
});

describe('EGG_SALES_BY_SHOP', () => {
  it('sums crates sold by the crate, loose eggs and eggs in all with net and tax per branch and channel, totals over every line', () => {
    const result = eggSalesByShop([
      { branch: 'Dodowa', channel: 'POS', byTheCrate: true, qty: '2.000', eggs: '60.000', netPesewas: 12_000n, taxPesewas: 0n },
      { branch: 'Dodowa', channel: 'POS', byTheCrate: false, qty: '7.000', eggs: '7.000', netPesewas: 1_540n, taxPesewas: 0n },
      { branch: 'Dodowa', channel: 'ONLINE', byTheCrate: true, qty: '1.000', eggs: '30.000', netPesewas: 5_217n, taxPesewas: 783n },
      { branch: 'Adenta', channel: 'POS', byTheCrate: true, qty: '1.000', eggs: '30.000', netPesewas: 6_000n, taxPesewas: 0n },
    ]);
    expect(result.rows).toEqual([
      { branch: 'Adenta', channel: 'POS', cratesSold: '1.000', looseEggsSold: 0, eggsSold: 30, netSalesPesewas: 6_000, taxPesewas: 0 },
      { branch: 'Dodowa', channel: 'ONLINE', cratesSold: '1.000', looseEggsSold: 0, eggsSold: 30, netSalesPesewas: 5_217, taxPesewas: 783 },
      { branch: 'Dodowa', channel: 'POS', cratesSold: '2.000', looseEggsSold: 7, eggsSold: 67, netSalesPesewas: 13_540, taxPesewas: 0 },
    ]);
    expect(result.totals).toEqual({ cratesSold: '4.000', looseEggsSold: 7, eggsSold: 127, netSalesPesewas: 24_757, taxPesewas: 783 });
    expect(result.columns.map((c) => c.key)).toEqual(['branch', 'channel', 'cratesSold', 'looseEggsSold', 'eggsSold', 'netSalesPesewas', 'taxPesewas']);
  });

  it('answers no rows and zero totals for no sales', () => {
    expect(eggSalesByShop([])).toMatchObject({ rows: [], totals: { cratesSold: '0.000', looseEggsSold: 0, eggsSold: 0, netSalesPesewas: 0, taxPesewas: 0 } });
  });
});

describe('EGG_CRATE_MARGIN', () => {
  it('spreads breakage over the good crates: price and cost per crate half-up once, margin over the price', () => {
    // 90 eggs, 3 crates, net 18,000, cost 10,500, 5 eggs broken at 583: price 6,000, cost (11,083 / 3) 3,694.33 = 3,694.
    const result = eggCrateMargin(
      [
        { branch: 'Dodowa', productId: 'big', eggs: '60.000', netPesewas: 12_000n, costPesewas: 7_000n },
        { branch: 'Dodowa', productId: 'big', eggs: '30.000', netPesewas: 6_000n, costPesewas: 3_500n },
      ],
      [{ branch: 'Dodowa', productId: 'big', eggs: '5.000', valuePesewas: 583n }],
      crates,
    );
    expect(result.rows).toEqual([
      {
        branch: 'Dodowa',
        eggsSold: 90,
        cratesSold: '3.000',
        netSalesPesewas: 18_000,
        costOfSalesPesewas: 10_500,
        breakagePesewas: 583,
        pricePerCratePesewas: 6_000,
        costPerCratePesewas: 3_694,
        marginPerCratePesewas: 2_306,
        marginIsNegative: 'No',
        marginPercent: '38.43',
      },
    ]);
    const { branch: _branch, ...figures } = result.rows[0]!;
    expect(result.totals).toEqual(figures);
  });

  it('rounds an exact half pesewa per crate up, and one below half down', () => {
    // 2 crates: net 3 is 1.5 a crate, 2; cost 1 is 0.5 a crate, 1. Net 5 over 2 crates is 2.5, 3.
    const half = eggCrateMargin([{ branch: 'B', productId: 'big', eggs: '60.000', netPesewas: 3n, costPesewas: 1n }], [], crates);
    expect(half.rows[0]).toMatchObject({ pricePerCratePesewas: 2, costPerCratePesewas: 1, marginPerCratePesewas: 1, marginPercent: '50.00' });
    // 3 crates: net 4 is 1.333 a crate, 1; cost 2 is 0.667, 1.
    const third = eggCrateMargin([{ branch: 'B', productId: 'big', eggs: '90.000', netPesewas: 4n, costPesewas: 2n }], [], crates);
    expect(third.rows[0]).toMatchObject({ pricePerCratePesewas: 1, costPerCratePesewas: 1, marginPerCratePesewas: 0, marginIsNegative: 'No', marginPercent: '0.00' });
  });

  it('states a loss per crate without its sign, negative beside, and its percent of the price', () => {
    const result = eggCrateMargin([{ branch: 'B', productId: 'big', eggs: '30.000', netPesewas: 4_000n, costPesewas: 3_500n }], [{ branch: 'B', productId: 'big', eggs: '30.000', valuePesewas: 3_500n }], crates);
    expect(result.rows[0]).toMatchObject({ pricePerCratePesewas: 4_000, costPerCratePesewas: 7_000, marginPerCratePesewas: 3_000, marginIsNegative: 'Yes', marginPercent: '75.00' });
  });

  it('adds crates product by product, leaves out a product with no crate, and has no per-crate figures without a crate sold', () => {
    const result = eggCrateMargin(
      [
        { branch: 'A', productId: 'big', eggs: '10.000', netPesewas: 2_200n, costPesewas: 1_200n },
        { branch: 'A', productId: 'small', eggs: '10.000', netPesewas: 1_800n, costPesewas: 1_000n },
        { branch: 'A', productId: 'duck', eggs: '12.000', netPesewas: 9_000n, costPesewas: 5_000n },
      ],
      [
        { branch: 'C', productId: 'big', eggs: '4.000', valuePesewas: 460n },
        { branch: 'C', productId: 'duck', eggs: '4.000', valuePesewas: 999n },
      ],
      crates,
    );
    expect(result.rows[0]).toMatchObject({ branch: 'A', eggsSold: 20, cratesSold: '0.666', netSalesPesewas: 4_000, costOfSalesPesewas: 2_200, pricePerCratePesewas: 6_006, costPerCratePesewas: 3_303 });
    expect(result.rows[1]).toEqual({
      branch: 'C',
      eggsSold: 0,
      cratesSold: '0.000',
      netSalesPesewas: 0,
      costOfSalesPesewas: 0,
      breakagePesewas: 460,
      pricePerCratePesewas: null,
      costPerCratePesewas: null,
      marginPerCratePesewas: null,
      marginIsNegative: null,
      marginPercent: null,
    });
    expect(result.totals).toMatchObject({ eggsSold: 20, cratesSold: '0.666', breakagePesewas: 460, costPerCratePesewas: 3_994 });
  });

  it('has no percent when the price per crate is nothing', () => {
    expect(eggCrateMargin([{ branch: 'A', productId: 'big', eggs: '30.000', netPesewas: 0n, costPesewas: 0n }], [], crates).rows[0]).toMatchObject({ pricePerCratePesewas: 0, marginPercent: null });
  });

  it('answers the largest amount exactly', () => {
    const max = 9_007_199_254_740_991n;
    expect(eggCrateMargin([{ branch: 'A', productId: 'big', eggs: '30.000', netPesewas: max, costPesewas: 0n }], [], crates).rows[0]).toMatchObject({ netSalesPesewas: 9_007_199_254_740_991, pricePerCratePesewas: 9_007_199_254_740_991 });
  });
});

describe('EGG_BREAKAGE', () => {
  it('lists each stage in the order the eggs travel and each reason, eggs and crates and value at cost, receipts apart', () => {
    const result = eggBreakage(
      [
        { branch: 'Dodowa', stage: 'AT_THE_DOOR', reasonCode: 'DAMAGED', reason: 'Damaged', productId: 'big', eggs: '30.000', valuePesewas: 3_500n },
        { branch: 'Dodowa', stage: 'IN_STORE', reasonCode: 'BREAKAGE', reason: 'Broken or cracked in store', productId: 'big', eggs: '6.000', valuePesewas: 700n },
        { branch: 'Dodowa', stage: 'IN_STORE', reasonCode: 'BREAKAGE', reason: 'Broken or cracked in store', productId: 'small', eggs: '4.000', valuePesewas: 400n },
        { branch: 'Dodowa', stage: 'AT_PICKING', reasonCode: 'BREAKAGE', reason: 'Broken or cracked in store', productId: 'big', eggs: '5.000', valuePesewas: 583n },
        { branch: 'Dodowa', stage: 'ON_RECEIPT', reasonCode: 'CRACKED', reason: 'Cracked on arrival', productId: 'big', eggs: '12.000', valuePesewas: null },
        { branch: 'Dodowa', stage: 'ON_RECEIPT', reasonCode: 'SHORT', reason: 'Short delivered', productId: 'big', eggs: '30.000', valuePesewas: null },
        { branch: 'Dodowa', stage: 'IN_STORE', reasonCode: 'RODENT_DAMAGE', reason: 'Rodent damage', productId: 'duck', eggs: '2.000', valuePesewas: 300n },
      ],
      crates,
    );
    expect(result.rows).toEqual([
      { branch: 'Dodowa', stage: 'Received broken', reasonCode: 'CRACKED', reason: 'Cracked on arrival', eggs: 12, crates: '0.400', valueAtCostPesewas: null },
      { branch: 'Dodowa', stage: 'Broken in store', reasonCode: 'BREAKAGE', reason: 'Broken or cracked in store', eggs: 10, crates: '0.333', valueAtCostPesewas: 1_100 },
      { branch: 'Dodowa', stage: 'Broken in store', reasonCode: 'RODENT_DAMAGE', reason: 'Rodent damage', eggs: 2, crates: null, valueAtCostPesewas: 300 },
      { branch: 'Dodowa', stage: 'Cracked at picking', reasonCode: 'BREAKAGE', reason: 'Broken or cracked in store', eggs: 5, crates: '0.167', valueAtCostPesewas: 583 },
      { branch: 'Dodowa', stage: 'Rejected at the door', reasonCode: 'DAMAGED', reason: 'Damaged', eggs: 30, crates: '1.000', valueAtCostPesewas: 3_500 },
    ]);
    expect(result.totals).toEqual({ eggsWrittenOff: 47, valueAtCostPesewas: 5_483, eggsRejectedOnReceipt: 12 });
  });

  it('orders branches by name and answers zero totals for nothing lost', () => {
    const result = eggBreakage(
      [
        { branch: 'Zongo', stage: 'IN_STORE', reasonCode: 'BREAKAGE', reason: 'B', productId: 'big', eggs: '1.000', valuePesewas: 1n },
        { branch: 'Adenta', stage: 'IN_STORE', reasonCode: 'BREAKAGE', reason: 'B', productId: 'big', eggs: '1.000', valuePesewas: 1n },
      ],
      crates,
    );
    expect(result.rows.map((r) => r['branch'])).toEqual(['Adenta', 'Zongo']);
    expect(eggBreakage([], crates).totals).toEqual({ eggsWrittenOff: 0, valueAtCostPesewas: 0, eggsRejectedOnReceipt: 0 });
  });
});

describe('EGG_STOCK_VALUATION', () => {
  it('states whole crates, loose eggs, eggs and value at cost per branch, location and product, lots together', () => {
    const result = eggStockValuation([
      { branch: 'Dodowa', location: 'Shop floor', product: 'Eggs, big', crate: THIRTY, qty: '800.000', valuePesewas: 93_333n },
      { branch: 'Dodowa', location: 'Shop floor', product: 'Eggs, big', crate: THIRTY, qty: '5.000', valuePesewas: 583n },
      { branch: 'Dodowa', location: 'Cold room', product: 'Eggs, small', crate: THIRTY, qty: '60.000', valuePesewas: 5_400n },
      { branch: 'Dodowa', location: 'Cold room', product: 'Duck eggs', crate: null, qty: '14.000', valuePesewas: 2_100n },
      { branch: 'Dodowa', location: 'Cold room', product: 'Eggs, local', crate: THIRTY, qty: '0.000', valuePesewas: 0n },
    ]);
    expect(result.rows).toEqual([
      { branch: 'Dodowa', location: 'Cold room', product: 'Duck eggs', crates: 0, looseEggs: 14, eggs: 14, valueAtCostPesewas: 2_100 },
      { branch: 'Dodowa', location: 'Cold room', product: 'Eggs, small', crates: 2, looseEggs: 0, eggs: 60, valueAtCostPesewas: 5_400 },
      { branch: 'Dodowa', location: 'Shop floor', product: 'Eggs, big', crates: 26, looseEggs: 25, eggs: 805, valueAtCostPesewas: 93_916 },
    ]);
    expect(result.totals).toEqual({ crates: 28, looseEggs: 39, eggs: 879, valueAtCostPesewas: 101_416 });
  });
});

describe('the egg reports’ parameters and schedules', () => {
  it('reads the three dated reports as a period and eggs on hand as of today, as the stock reports', () => {
    for (const code of ['EGG_SALES_BY_SHOP', 'EGG_CRATE_MARGIN', 'EGG_BREAKAGE'] as const) {
      expect(parameterShape(code), code).toBe('PERIOD');
      expect(reportParameters(code, { from: '2026-11-01', to: '2026-11-30' }, '2026-12-01'), code).toEqual({ ok: true, value: { from: '2026-11-01', to: '2026-11-30' } });
    }
    expect(parameterShape('EGG_STOCK_VALUATION')).toBe('AS_OF');
    expect(reportParameters('EGG_STOCK_VALUATION', {}, '2026-12-01')).toEqual({ ok: true, value: { to: '2026-12-01' } });
    expect(reportParameters('EGG_STOCK_VALUATION', { to: '2026-11-30' }, '2026-12-01')).toMatchObject({ ok: false, error: { kind: 'PERIOD' } });
  });

  it('schedules each as the others are: a period of the day before, or eggs on hand as of the day', () => {
    expect(runParameters('EGG_BREAKAGE', 'YESTERDAY', '2026-12-01', null)).toEqual({ from: '2026-11-30', to: '2026-11-30' });
    expect(runParameters('EGG_STOCK_VALUATION', 'TODAY', '2026-12-01', null)).toEqual({ to: '2026-12-01' });
  });
});
