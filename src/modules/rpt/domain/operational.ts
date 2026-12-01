import { halfUpDivide, Money, Quantity } from '@hakorem/kernel';
import { daysBetween } from './dashboard';
import { COLUMNS, type Tabular } from './reports';

/**
 * The operational reports (FR-RPT-002, B12 continued 8, A-411 to A-414): stock on hand, ageing stock and expiring lots
 * valued at cost line by line as inventory values them, mortality per 1,000 head-days, feed conversion as FR-LIV-016
 * states it, and deliveries on time. Pure rules over the published figures: every quantity is thousandths, every value
 * integer pesewas, every ratio rounded half-up once.
 */

const money = (pesewas: bigint): number => Money.ofPesewas(pesewas).toJsonInteger();
const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const THOUSAND = 1_000n;

/** A count stated to two places as a percentage of another, half-up once; nothing of nothing is 0.00. */
export function percentText(part: bigint, whole: bigint): string {
  if (whole <= 0n) return '0.00';
  const hundredths = halfUpDivide(part * 10_000n, whole);
  return `${hundredths / 100n}.${(hundredths % 100n).toString().padStart(2, '0')}`;
}

/**
 * How a group of stock units is named on a line: one identifier as it is, two joined, three or more as the first to
 * the last in identifier order (`G-0142 to G-0145`).
 */
export function identifiersLabel(identifiers: readonly string[]): string {
  const sorted = [...new Set(identifiers)].sort(byText);
  if (sorted.length <= 2) return sorted.join(', ');
  return `${sorted[0]} to ${sorted.at(-1)}`;
}

// STOCK_ON_HAND.

/** A balance line valued at cost, with what names it. */
export interface StockLine {
  readonly location: string;
  readonly product: string;
  readonly uom: string;
  /** Serial for an animal (grouped per product and location), lot for a lot or flock, null for plain stock. */
  readonly tracking: 'SERIAL' | 'LOT' | null;
  readonly identifier: string | null;
  readonly qty: string;
  readonly valuePesewas: bigint;
}

/**
 * Stock on hand at cost (FR-RPT-002, A-411): one row per location and product for plain stock, per lot for a lot or
 * flock (`Beef, 15 kg pack, LOT-BEEF-2026-1110`), and per location and product for animals, their tags named
 * (`Goat (G-0142 to G-0145)`); lines holding nothing are left out. By location, then product. The total is the value
 * of every row.
 */
export function stockOnHand(lines: readonly StockLine[]): Tabular {
  const rows = new Map<string, { location: string; product: string; uom: string; qty: bigint; value: bigint; tags: string[] }>();
  for (const line of lines) {
    const qty = Quantity.parse(line.qty).thousandths;
    if (qty <= 0n) continue;
    const name = line.tracking === 'LOT' && line.identifier !== null ? `${line.product}, ${line.identifier}` : line.product;
    const key = `${line.location}\u0000${name}\u0000${line.uom}`;
    const row = rows.get(key) ?? { location: line.location, product: name, uom: line.uom, qty: 0n, value: 0n, tags: [] };
    row.qty += qty;
    row.value += line.valuePesewas;
    if (line.tracking === 'SERIAL' && line.identifier !== null) row.tags.push(line.identifier);
    rows.set(key, row);
  }
  const out = [...rows.values()]
    .map((r) => ({ ...r, product: r.tags.length > 0 ? `${r.product} (${identifiersLabel(r.tags)})` : r.product }))
    .sort((a, b) => byText(a.location, b.location) || byText(a.product, b.product))
    .map((r) => ({ location: r.location, product: r.product, qty: Quantity.ofThousandths(r.qty).toDecimalString(), uom: r.uom, valueAtCostPesewas: money(r.value) }));
  return { columns: COLUMNS.STOCK_ON_HAND, rows: out, totals: { valueAtCostPesewas: money([...rows.values()].reduce((sum, r) => sum + r.value, 0n)) } };
}

// AGEING_STOCK and EXPIRING_LOTS.

/** A lot's balance at one location, valued at cost. */
export interface LotLine {
  readonly lot: string;
  readonly product: string;
  readonly location: string;
  /** The day the lot was produced, or else first received (its first movement), in Africa/Accra. */
  readonly receivedOn: string;
  readonly expiresOn: string | null;
  readonly qty: string;
  readonly valuePesewas: bigint;
}

/**
 * Ageing stock (FR-RPT-002, A-412): each lot still on hand, its locations together, its age in days on `today` since it
 * was produced or first received; oldest first, then by lot. The total is the value of every row.
 */
export function ageingStock(lines: readonly LotLine[], today: string): Tabular {
  const lots = new Map<string, { lot: string; product: string; receivedOn: string; qty: bigint; value: bigint }>();
  for (const line of lines) {
    const qty = Quantity.parse(line.qty).thousandths;
    if (qty <= 0n) continue;
    const lot = lots.get(line.lot) ?? { lot: line.lot, product: line.product, receivedOn: line.receivedOn, qty: 0n, value: 0n };
    lot.qty += qty;
    lot.value += line.valuePesewas;
    lots.set(line.lot, lot);
  }
  const rows = [...lots.values()]
    .sort((a, b) => byText(a.receivedOn, b.receivedOn) || byText(a.lot, b.lot))
    .map((l) => ({ lot: l.lot, product: l.product, receivedOn: l.receivedOn, ageDays: daysBetween(l.receivedOn, today), qty: Quantity.ofThousandths(l.qty).toDecimalString(), valueAtCostPesewas: money(l.value) }));
  return { columns: COLUMNS.AGEING_STOCK, rows, totals: { valueAtCostPesewas: money([...lots.values()].reduce((sum, l) => sum + l.value, 0n)) } };
}

/**
 * Lots expiring within a window of dates (FR-RPT-002, A-412): each lot on hand at each location whose expiry date falls
 * from `from` to `to`, both included, with the days left on `today` (below zero once past); soonest first, then by lot
 * and location. The total is the value of every row.
 */
export function expiringLots(lines: readonly LotLine[], window: { readonly from: string; readonly to: string }, today: string): Tabular {
  const due = lines.filter((l) => l.expiresOn !== null && l.expiresOn >= window.from && l.expiresOn <= window.to && Quantity.parse(l.qty).thousandths > 0n);
  const rows = [...due]
    .sort((a, b) => byText(a.expiresOn!, b.expiresOn!) || byText(a.lot, b.lot) || byText(a.location, b.location))
    .map((l) => ({ lot: l.lot, product: l.product, location: l.location, expiresOn: l.expiresOn!, daysToExpiry: daysBetween(today, l.expiresOn!), qty: l.qty, valueAtCostPesewas: money(l.valuePesewas) }));
  return { columns: COLUMNS.EXPIRING_LOTS, rows, totals: { valueAtCostPesewas: money(due.reduce((sum, l) => sum + l.valuePesewas, 0n)) } };
}

// MORTALITY_RATE.

/** One pen over the period: the head it kept day by day, its deaths and their value at cost. */
export interface PenMortality {
  readonly pen: string;
  /** Head standing at the start of each day of the period, summed: a decimal string of head (whole for live stock). */
  readonly headDays: string;
  /** Head lost to death in the period, a reversed death taken back. */
  readonly deaths: string;
  readonly lossPesewas: bigint;
}

/**
 * Deaths per 1,000 head-days (FR-RPT-002, A-413): deaths over head-days times 1,000, to three places, half-up once; 3
 * deaths over 1,500 head-days is 2.000. A pen that kept no head has a rate of 0.000. One row per pen in name order; the
 * total row states the whole period's head-days, deaths, rate and loss.
 */
export function mortalityRate(pens: readonly PenMortality[]): Tabular {
  const rate = (deaths: bigint, headDays: bigint) => Quantity.ofThousandths(headDays <= 0n ? 0n : halfUpDivide(deaths * THOUSAND * THOUSAND, headDays)).toDecimalString();
  const whole = (thousandths: bigint) => Number(halfUpDivide(thousandths, THOUSAND));
  const kept = pens.map((p) => ({ ...p, h: Quantity.parse(p.headDays).thousandths, d: Quantity.parse(p.deaths).thousandths }));
  const rows = [...kept]
    .sort((a, b) => byText(a.pen, b.pen))
    .map((p) => ({ pen: p.pen, headKept: whole(p.h), deaths: whole(p.d), ratePerThousandHeadDays: rate(p.d, p.h), lossPesewas: money(p.lossPesewas) }));
  const headDays = kept.reduce((sum, p) => sum + p.h, 0n);
  const deaths = kept.reduce((sum, p) => sum + p.d, 0n);
  return {
    columns: COLUMNS.MORTALITY_RATE,
    rows,
    totals: { headKept: whole(headDays), deaths: whole(deaths), ratePerThousandHeadDays: rate(deaths, headDays), lossPesewas: money(kept.reduce((sum, p) => sum + p.lossPesewas, 0n)) },
  };
}

// FEED_CONVERSION.

/** A pen's flock, or its animals of one species, over the period, as LIV's growth states them (FR-LIV-016). */
export interface FeedGroup {
  readonly pen: string;
  readonly batch: string;
  /** Kilograms of feed the group took, its head-day share of each issue; null when it was fed nothing. */
  readonly feedKg: string | null;
  /** Kilograms the group's weighed head gained; null when nobody was weighed on two days or weight was lost. */
  readonly gainKg: string | null;
  /** Feed over gain to three places (LIV's `feedConversion`); null without both. */
  readonly conversion: string | null;
}

/** Feed conversion by pen and batch (FR-RPT-002, FR-LIV-016, A-414): one row per group, by pen then batch; the totals are the feed and the gain. */
export function feedConversionReport(groups: readonly FeedGroup[]): Tabular {
  const sum = (values: ReadonlyArray<string | null>) => Quantity.ofThousandths(values.reduce((total, v) => total + (v === null ? 0n : Quantity.parse(v).thousandths), 0n)).toDecimalString();
  const rows = [...groups]
    .sort((a, b) => byText(a.pen, b.pen) || byText(a.batch, b.batch))
    .map((g) => ({ pen: g.pen, batch: g.batch, feedKg: g.feedKg, gainKg: g.gainKg, conversion: g.conversion }));
  return { columns: COLUMNS.FEED_CONVERSION, rows, totals: { feedKg: sum(groups.map((g) => g.feedKg)), gainKg: sum(groups.map((g) => g.gainKg)) } };
}

// DELIVERY_PERFORMANCE.

/** A delivery due in the period: who drove it and whether it reached the customer by the end of its slot. */
export interface DueDelivery {
  readonly driverId: string | null;
  readonly onTime: boolean;
}

/** Shown for a delivery no driver was ever assigned to. */
export const NO_DRIVER = 'Not assigned';

/**
 * Deliveries on time by driver (FR-RPT-002, A-415): deliveries on time over deliveries due, as a percentage to two
 * places, half-up once; 18 of 20 is 90.00. One row per driver in name order; the totals over every delivery.
 */
export function deliveryPerformance(deliveries: readonly DueDelivery[], names: ReadonlyMap<string, string>): Tabular {
  const drivers = new Map<string, { deliveries: bigint; onTime: bigint }>();
  for (const d of deliveries) {
    const id = d.driverId ?? '';
    const row = drivers.get(id) ?? { deliveries: 0n, onTime: 0n };
    drivers.set(id, { deliveries: row.deliveries + 1n, onTime: row.onTime + (d.onTime ? 1n : 0n) });
  }
  const named = (id: string) => (id === '' ? NO_DRIVER : (names.get(id) ?? id));
  const rows = [...drivers.entries()]
    .sort(([a], [b]) => byText(named(a), named(b)) || byText(a, b))
    .map(([id, d]) => ({ driver: named(id), deliveries: Number(d.deliveries), onTime: Number(d.onTime), onTimePercent: percentText(d.onTime, d.deliveries) }));
  const onTime = BigInt(deliveries.filter((d) => d.onTime).length);
  return { columns: COLUMNS.DELIVERY_PERFORMANCE, rows, totals: { deliveries: deliveries.length, onTime: Number(onTime), onTimePercent: percentText(onTime, BigInt(deliveries.length)) } };
}

/** A delivery as DEL publishes it, with when it fell due: the end of its slot, or of the day it was dispatched. */
export interface DeliveryRecord {
  readonly driverId: string | null;
  readonly status: 'SCHEDULED' | 'ASSIGNED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'FAILED' | 'RETURNED' | 'CANCELLED';
  readonly deliveredAt: Date | null;
  readonly dueAt: Date;
}

/**
 * The deliveries a period answers for (A-415): every delivery due in it that was not cancelled, once it has ended
 * (delivered, failed or returned) or its due time has passed by `now`; one still on its way before its slot ends is not
 * yet counted. On time is delivered no later than its due time.
 */
export function dueDeliveries(records: readonly DeliveryRecord[], now: Date): DueDelivery[] {
  const ended = new Set(['DELIVERED', 'FAILED', 'RETURNED']);
  return records
    .filter((r) => r.status !== 'CANCELLED' && (ended.has(r.status) || r.dueAt.getTime() <= now.getTime()))
    .map((r) => ({ driverId: r.driverId, onTime: r.status === 'DELIVERED' && r.deliveredAt !== null && r.deliveredAt.getTime() <= r.dueAt.getTime() }));
}
