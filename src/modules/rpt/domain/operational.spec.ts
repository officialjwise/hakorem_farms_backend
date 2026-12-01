import { describe, expect, it } from 'vitest';
import {
  ageingStock,
  deliveryPerformance,
  dueDeliveries,
  expiringLots,
  feedConversionReport,
  identifiersLabel,
  mortalityRate,
  NO_DRIVER,
  percentText,
  stockOnHand,
  type LotLine,
} from './operational';
import { reportParameters } from './report-parameters';

describe('the operational reports (FR-RPT-002)', () => {
  it('states a percentage to two places half-up, and nothing of nothing as 0.00', () => {
    expect(percentText(18n, 20n)).toBe('90.00');
    expect(percentText(16n, 18n)).toBe('88.89');
    expect(percentText(1n, 8n)).toBe('12.50');
    expect(percentText(0n, 0n)).toBe('0.00');
  });

  it('names one, two, and three or more identifiers', () => {
    expect(identifiersLabel(['G-0142'])).toBe('G-0142');
    expect(identifiersLabel(['S-0032', 'S-0031'])).toBe('S-0031, S-0032');
    expect(identifiersLabel(['G-0145', 'G-0142', 'G-0143', 'G-0142'])).toBe('G-0142 to G-0145');
  });

  describe('stock on hand', () => {
    it('groups animals per pen and product with their tags, names each lot, and totals the value exactly', () => {
      const table = stockOnHand([
        { location: 'Goat pens', product: 'Goat', uom: 'HEAD', tracking: 'SERIAL', identifier: 'G-0143', qty: '1.000', valuePesewas: 60_001n },
        { location: 'Goat pens', product: 'Goat', uom: 'HEAD', tracking: 'SERIAL', identifier: 'G-0142', qty: '1.000', valuePesewas: 59_999n },
        { location: 'Cold room', product: 'Beef, 15 kg pack', uom: 'KG', tracking: 'LOT', identifier: 'LOT-BEEF-1', qty: '45.000', valuePesewas: 540_000n },
        { location: 'Shop floor', product: 'Yam, tuber', uom: 'TUBER', tracking: null, identifier: null, qty: '40.000', valuePesewas: 48_000n },
        { location: 'Shop floor', product: 'Yam, tuber', uom: 'TUBER', tracking: null, identifier: null, qty: '0.000', valuePesewas: 0n },
      ]);
      expect(table.columns.map((c) => c.key)).toEqual(['location', 'product', 'qty', 'uom', 'valueAtCostPesewas']);
      expect(table.rows).toEqual([
        { location: 'Cold room', product: 'Beef, 15 kg pack, LOT-BEEF-1', qty: '45.000', uom: 'KG', valueAtCostPesewas: 540_000 },
        { location: 'Goat pens', product: 'Goat (G-0142, G-0143)', qty: '2.000', uom: 'HEAD', valueAtCostPesewas: 120_000 },
        { location: 'Shop floor', product: 'Yam, tuber', qty: '40.000', uom: 'TUBER', valueAtCostPesewas: 48_000 },
      ]);
      expect(table.totals).toEqual({ valueAtCostPesewas: 708_000 });
    });
  });

  const lots: LotLine[] = [
    { lot: 'EGG-1', product: 'Eggs, big', location: 'Shop floor', receivedOn: '2026-11-10', expiresOn: '2026-12-01', qty: '30.000', valuePesewas: 105_000n },
    { lot: 'BEEF-1', product: 'Beef', location: 'Cold room', receivedOn: '2026-11-08', expiresOn: '2026-11-20', qty: '40.000', valuePesewas: 480_000n },
    { lot: 'BEEF-1', product: 'Beef', location: 'Shop floor', receivedOn: '2026-11-08', expiresOn: '2026-11-20', qty: '5.000', valuePesewas: 60_001n },
    { lot: 'GOAT-1', product: 'Goat meat', location: 'Cold room', receivedOn: '2026-11-08', expiresOn: null, qty: '30.000', valuePesewas: 390_000n },
    { lot: 'OLD-1', product: 'Pork', location: 'Cold room', receivedOn: '2026-10-01', expiresOn: '2026-11-14', qty: '0.000', valuePesewas: 0n },
  ];

  it('ages each lot on hand, its locations together, oldest first', () => {
    const table = ageingStock(lots, '2026-11-15');
    expect(table.rows).toEqual([
      { lot: 'BEEF-1', product: 'Beef', receivedOn: '2026-11-08', ageDays: 7, qty: '45.000', valueAtCostPesewas: 540_001 },
      { lot: 'GOAT-1', product: 'Goat meat', receivedOn: '2026-11-08', ageDays: 7, qty: '30.000', valueAtCostPesewas: 390_000 },
      { lot: 'EGG-1', product: 'Eggs, big', receivedOn: '2026-11-10', ageDays: 5, qty: '30.000', valueAtCostPesewas: 105_000 },
    ]);
    expect(table.totals).toEqual({ valueAtCostPesewas: 1_035_001 });
  });

  it('lists the lots expiring inside the window by location, soonest first, with the days left (below zero once past)', () => {
    const table = expiringLots(lots, { from: '2026-11-15', to: '2026-12-15' }, '2026-11-25');
    expect(table.rows).toEqual([
      { lot: 'BEEF-1', product: 'Beef', location: 'Cold room', expiresOn: '2026-11-20', daysToExpiry: -5, qty: '40.000', valueAtCostPesewas: 480_000 },
      { lot: 'BEEF-1', product: 'Beef', location: 'Shop floor', expiresOn: '2026-11-20', daysToExpiry: -5, qty: '5.000', valueAtCostPesewas: 60_001 },
      { lot: 'EGG-1', product: 'Eggs, big', location: 'Shop floor', expiresOn: '2026-12-01', daysToExpiry: 6, qty: '30.000', valueAtCostPesewas: 105_000 },
    ]);
    expect(table.totals).toEqual({ valueAtCostPesewas: 645_001 });
    expect(expiringLots(lots, { from: '2026-12-02', to: '2026-12-31' }, '2026-11-25').rows).toEqual([]);
  });

  it('states mortality per 1,000 head-days to three places: 3 deaths over 1,500 head-days is 2.000', () => {
    const table = mortalityRate([
      { pen: 'Goat pen 2', headDays: '1500.000', deaths: '3.000', lossPesewas: 176_700n },
      { pen: 'Broiler house 1', headDays: '13980.000', deaths: '6.000', lossPesewas: 81_000n },
      { pen: 'Empty pen', headDays: '0.000', deaths: '0.000', lossPesewas: 0n },
    ]);
    expect(table.columns.map((c) => c.key)).toEqual(['pen', 'headKept', 'deaths', 'ratePerThousandHeadDays', 'lossPesewas']);
    expect(table.rows).toEqual([
      { pen: 'Broiler house 1', headKept: 13_980, deaths: 6, ratePerThousandHeadDays: '0.429', lossPesewas: 81_000 },
      { pen: 'Empty pen', headKept: 0, deaths: 0, ratePerThousandHeadDays: '0.000', lossPesewas: 0 },
      { pen: 'Goat pen 2', headKept: 1500, deaths: 3, ratePerThousandHeadDays: '2.000', lossPesewas: 176_700 },
    ]);
    expect(table.totals).toEqual({ headKept: 15_480, deaths: 9, ratePerThousandHeadDays: '0.581', lossPesewas: 257_700 });
  });

  it('lists feed conversion by pen and batch, totalling the feed and the gain stated', () => {
    const table = feedConversionReport([
      { pen: 'Goat and sheep pens', batch: 'Goat G-0142 to G-0145', feedKg: '18.600', gainKg: '2.130', conversion: '8.732' },
      { pen: 'Broiler house 1', batch: 'BR-2026-1110', feedKg: '41.250', gainKg: '23.640', conversion: '1.745' },
      { pen: 'Broiler house 2', batch: 'BR-2026-1111', feedKg: '10.000', gainKg: null, conversion: null },
      { pen: 'Broiler house 3', batch: 'BR-2026-1112', feedKg: null, gainKg: '1.000', conversion: null },
    ]);
    expect(table.rows.map((r) => r['batch'])).toEqual(['BR-2026-1110', 'BR-2026-1111', 'BR-2026-1112', 'Goat G-0142 to G-0145']);
    expect(table.totals).toEqual({ feedKg: '69.850', gainKg: '26.770' });
  });

  describe('delivery performance', () => {
    const due = new Date('2026-11-14T12:00:00Z');
    const at = (iso: string) => new Date(iso);

    it('counts a delivery once it ended or fell due, and on time when delivered by its due time', () => {
      const counted = dueDeliveries(
        [
          { driverId: 'a', status: 'DELIVERED', deliveredAt: at('2026-11-14T12:00:00Z'), dueAt: due },
          { driverId: 'a', status: 'DELIVERED', deliveredAt: at('2026-11-14T12:00:01Z'), dueAt: due },
          { driverId: 'a', status: 'FAILED', deliveredAt: null, dueAt: due },
          { driverId: 'b', status: 'OUT_FOR_DELIVERY', deliveredAt: null, dueAt: due },
          { driverId: 'b', status: 'OUT_FOR_DELIVERY', deliveredAt: null, dueAt: at('2026-11-14T18:00:00Z') },
          { driverId: null, status: 'CANCELLED', deliveredAt: null, dueAt: due },
          { driverId: null, status: 'RETURNED', deliveredAt: null, dueAt: due },
        ],
        at('2026-11-14T15:00:00Z'),
      );
      expect(counted).toEqual([
        { driverId: 'a', onTime: true },
        { driverId: 'a', onTime: false },
        { driverId: 'a', onTime: false },
        { driverId: 'b', onTime: false },
        { driverId: null, onTime: false },
      ]);
    });

    it('states 18 of 20 on time as 90.00 percent, by driver in name order', () => {
      const deliveries = [
        ...Array.from({ length: 18 }, (_, i) => ({ driverId: 'selorm', onTime: i < 16 })),
        { driverId: null, onTime: true },
        { driverId: 'unknown', onTime: true },
      ];
      const table = deliveryPerformance(deliveries, new Map([['selorm', 'Selorm Agbeko']]));
      expect(table.rows).toEqual([
        { driver: NO_DRIVER, deliveries: 1, onTime: 1, onTimePercent: '100.00' },
        { driver: 'Selorm Agbeko', deliveries: 18, onTime: 16, onTimePercent: '88.89' },
        { driver: 'unknown', deliveries: 1, onTime: 1, onTimePercent: '100.00' },
      ]);
      expect(table.totals).toEqual({ deliveries: 20, onTime: 18, onTimePercent: '90.00' });
    });
  });
});

describe('the operational reports’ order and parameters (FR-RPT-002, A-411, A-412)', () => {
  it('orders rows that share a first key by the next: products in one location, batches in one pen, drivers of one name', () => {
    const stock = stockOnHand([
      { location: 'Shop floor', product: 'Yam, tuber', uom: 'TUBER', tracking: null, identifier: null, qty: '1.000', valuePesewas: 1_200n },
      { location: 'Shop floor', product: 'Cabbage, head', uom: 'HEAD', tracking: null, identifier: null, qty: '1.000', valuePesewas: 500n },
    ]);
    expect(stock.rows.map((r) => r['product'])).toEqual(['Cabbage, head', 'Yam, tuber']);
    const feed = feedConversionReport([
      { pen: 'Broiler house 1', batch: 'BR-2', feedKg: '1.000', gainKg: '1.000', conversion: '1.000' },
      { pen: 'Broiler house 1', batch: 'BR-1', feedKg: '1.000', gainKg: '1.000', conversion: '1.000' },
    ]);
    expect(feed.rows.map((r) => r['batch'])).toEqual(['BR-1', 'BR-2']);
    const drivers = deliveryPerformance(
      [
        { driverId: 'b', onTime: true },
        { driverId: 'a', onTime: false },
      ],
      new Map([
        ['a', 'Kwesi Ofori'],
        ['b', 'Kwesi Ofori'],
      ]),
    );
    expect(drivers.rows.map((r) => r['onTime'])).toEqual([0, 1]);
  });

  const TODAY = '2026-11-15';
  it('reads stock as of today only, today when left out, a branch lower-cased', () => {
    expect(reportParameters('STOCK_ON_HAND', {}, TODAY)).toEqual({ ok: true, value: { to: TODAY } });
    expect(reportParameters('AGEING_STOCK', { to: TODAY, branchId: '019A7A83-2AEF-79E3-9F1B-A708A7AE1FE6' }, TODAY)).toEqual({ ok: true, value: { to: TODAY, branchId: '019a7a83-2aef-79e3-9f1b-a708a7ae1fe6' } });
    expect(reportParameters('STOCK_ON_HAND', { to: '2026-11-14' }, TODAY)).toEqual({ ok: false, error: { kind: 'PERIOD', rules: [{ field: '/parameters/to', rule: 'BEFORE_TODAY' }] } });
    expect(reportParameters('STOCK_ON_HAND', { to: '2026-11-16' }, TODAY)).toEqual({ ok: false, error: { kind: 'PERIOD', rules: [{ field: '/parameters/to', rule: 'IN_THE_FUTURE' }] } });
    expect(reportParameters('STOCK_ON_HAND', { to: '2026-02-30' }, TODAY)).toMatchObject({ ok: false, error: { kind: 'SHAPE', field: '/parameters/to' } });
    expect(reportParameters('STOCK_ON_HAND', { from: TODAY }, TODAY)).toMatchObject({ ok: false, error: { kind: 'SHAPE', field: '/parameters/from' } });
  });

  it('reads a window of expiry dates that may run into the future, but not backwards or past 92 days', () => {
    expect(reportParameters('EXPIRING_LOTS', { from: TODAY, to: '2026-12-15' }, TODAY)).toEqual({ ok: true, value: { from: TODAY, to: '2026-12-15' } });
    expect(reportParameters('EXPIRING_LOTS', { from: '2026-12-15', to: TODAY }, TODAY)).toEqual({ ok: false, error: { kind: 'PERIOD', rules: [{ field: '/parameters/from', rule: 'FROM_AFTER_TO' }] } });
    expect(reportParameters('EXPIRING_LOTS', { from: TODAY, to: '2027-02-15' }, TODAY)).toEqual({ ok: false, error: { kind: 'PERIOD', rules: [{ field: '/parameters/to', rule: 'PERIOD_TOO_LONG' }] } });
    expect(reportParameters('MORTALITY_RATE', { from: TODAY, to: '2026-11-16' }, TODAY)).toEqual({ ok: false, error: { kind: 'PERIOD', rules: [{ field: '/parameters/to', rule: 'IN_THE_FUTURE' }] } });
  });
});
