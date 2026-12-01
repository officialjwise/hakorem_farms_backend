import { Quantity } from '@hakorem/kernel';
import { addDays } from './dashboard';

/** How far back the nightly comparison looks, both ends included: the longest period a report covers (A-418). */
export const DRIFT_WINDOW_DAYS = 92;

/** A day's sales at a branch on a channel: the sales counted and their gross total. */
export interface SalesTotal {
  readonly date: string;
  readonly branchId: string;
  readonly channel: string;
  readonly sales: number;
  readonly grossPesewas: bigint;
}

/** One line of a stock close against the movement ledger summed up to the last movement the close saw. */
export interface StockLineCheck {
  readonly date: string;
  readonly branchId: string;
  readonly locationId: string;
  readonly productId: string;
  readonly stockUnitId: string | null;
  readonly projectedQty: string;
  readonly ledgerQty: string;
}

/** A key whose projected figure differs from the module of record's, both kept as decimal strings. */
export interface Difference {
  readonly date: string;
  readonly branchId: string;
  readonly key: string;
  readonly projected: string;
  readonly ofRecord: string;
}

/** The days the nightly comparison covers on a business date: the window ending yesterday. */
export function driftWindow(today: string): { readonly from: string; readonly to: string } {
  return { from: addDays(today, -DRIFT_WINDOW_DAYS), to: addDays(today, -1) };
}

const salesKey = (t: Pick<SalesTotal, 'date' | 'branchId' | 'channel'>): string => `${t.date}|${t.branchId}|${t.channel}`;

/**
 * FR-RPT-010: the projected daily sales against ORD's completed sales, key by key (day, branch, channel). A key on one
 * side only differs from nothing; the count of sales and the gross total are both compared, the gross reported.
 */
export function salesDrift(projected: readonly SalesTotal[], ofRecord: readonly SalesTotal[]): Difference[] {
  const mine = new Map(projected.map((t) => [salesKey(t), t] as const));
  const theirs = new Map(ofRecord.map((t) => [salesKey(t), t] as const));
  const out: Difference[] = [];
  for (const key of [...new Set([...mine.keys(), ...theirs.keys()])].sort()) {
    const a = mine.get(key);
    const b = theirs.get(key);
    if (a !== undefined && b !== undefined && a.sales === b.sales && a.grossPesewas === b.grossPesewas) continue;
    const any = (a ?? b)!;
    out.push({ date: any.date, branchId: any.branchId, key: `${any.channel}`, projected: (a?.grossPesewas ?? 0n).toString(), ofRecord: (b?.grossPesewas ?? 0n).toString() });
  }
  return out;
}

/** FR-RPT-010 for the stock position: each line of each close whose quantity differs from the ledger's. */
export function stockDrift(lines: readonly StockLineCheck[]): Difference[] {
  const differing = new Map(
    lines
      .filter((l) => !Quantity.parse(l.projectedQty).equals(Quantity.parse(l.ledgerQty)))
      .map((l) => {
        const key = `${l.locationId}|${l.productId}|${l.stockUnitId ?? ''}`;
        return [`${l.date}|${key}`, { date: l.date, branchId: l.branchId, key, projected: Quantity.parse(l.projectedQty).toDecimalString(), ofRecord: Quantity.parse(l.ledgerQty).toDecimalString() }] as const;
      }),
  );
  // One line per day, location, product and stock unit (uq_stock_position_fact), so the keys sort the differences.
  return [...differing.keys()].sort().map((key) => differing.get(key)!);
}

/** The sum of a list of signed decimal strings of pesewas. */
export function sumPesewas(values: readonly string[]): bigint {
  return values.reduce((sum, v) => sum + BigInt(v), 0n);
}

/** Days from a start date to a day, never below zero: a stock line's age on its close. */
export function ageOn(start: string | null, day: string): number | null {
  if (start === null) return null;
  const days = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000);
  return Math.max(0, days);
}

/** Days from a day to an expiry date, below zero once past. */
export function daysToExpiry(expiresOn: string | null, day: string): number | null {
  if (expiresOn === null) return null;
  return Math.round((Date.parse(`${expiresOn}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 86_400_000);
}
