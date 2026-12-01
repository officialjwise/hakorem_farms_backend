import { allocate, halfUpDivide, Money, Quantity, type Result } from '@hakorem/kernel';
import type { CostPool } from './cost-pool';

const THOUSANDTHS = 1_000n;

/** One stock balance line of a pool: where part of the pool's quantity sits. */
export interface PoolLine {
  /** A stable key that breaks ties in the allocation, lowest first. */
  readonly key: bigint;
  readonly qty: Quantity;
}

/**
 * The value at cost of each line of one pool (CR-001): the pool's value split by `allocate` over the lines in
 * proportion to their quantity, so the lines sum to the pool exactly and no pesewa is made or lost. A line at or
 * below zero (an allowed offline sale past zero) holds no value. A pool with no value, or no line holding stock,
 * values every line at zero.
 */
export function valueLines(pool: CostPool, lines: readonly PoolLine[]): Money[] {
  if (lines.length === 0) {
    return [];
  }
  const shares = lines.map((line) => ({ key: line.key, weight: line.qty.thousandths > 0n ? line.qty.thousandths : 0n }));
  if (pool.value.isZero() || shares.every((share) => share.weight === 0n)) {
    return lines.map(() => Money.zero());
  }
  return unwrap(allocate(pool.value, shares));
}

/** Cost per base unit, for display beside the line: the pool's value over its quantity, half-up once; zero when empty. */
export function unitCost(pool: CostPool): Money {
  if (pool.qty.thousandths <= 0n) {
    return Money.zero();
  }
  return Money.ofPesewas(halfUpDivide(pool.value.pesewas * THOUSANDTHS, pool.qty.thousandths));
}

/** A value split into `count` equal shares by `allocate`, the leftover pesewas to the first shares (tag order). */
export function splitEvenly(value: Money, count: number): Money[] {
  if (count < 1) {
    throw new RangeError('a split needs at least one part');
  }
  if (value.isZero()) {
    return Array.from({ length: count }, () => Money.zero());
  }
  return unwrap(allocate(value, Array.from({ length: count }, (_, index) => ({ key: BigInt(index), weight: 1n }))));
}

/** An allocation's parts, or its error thrown: a caller that passed two lines with one key has a bug. */
function unwrap(parts: Result<Money[], Error>): Money[] {
  if (!parts.ok) {
    throw parts.error;
  }
  return parts.value;
}

/** A cost pool as INV publishes it (`inv.pub_stock_value`): one product, or one stock unit, at one branch. */
export interface PublishedPool {
  readonly productId: string;
  readonly stockUnitId: string | null;
  readonly branchId: string;
  readonly qty: string;
  readonly valuePesewas: bigint;
}

/** A balance line as INV publishes it (`inv.pub_stock_on_hand`), with the branch of its stock unit's pool, if any. */
export interface PublishedBalance {
  readonly productId: string;
  readonly stockUnitId: string | null;
  readonly locationId: string;
  readonly branchId: string;
  readonly onHandQty: string;
  /** The branch whose pool a stock unit's lines share, wherever they stand; null for a line without a stock unit. */
  readonly unitBranchId: string | null;
}

/** The key of a balance line: its location, product and stock unit. */
export function balanceLineKey(line: { readonly locationId: string; readonly productId: string; readonly stockUnitId: string | null }): string {
  return `${line.locationId}|${line.productId}|${line.stockUnitId ?? ''}`;
}

/**
 * The value at cost of every published balance line (CR-001, FR-INV-003), as stock on hand values each of its lines: a
 * line without a stock unit shares its product's pool at its own branch, a stock unit's lines share the unit's pool at
 * the unit's branch, and each pool's value is split over its lines by `valueLines` in the order location, product, stock
 * unit (the pool's tie-break). A line whose pool is missing or empty holds nothing. Pass every line of every pool, so
 * each pool's whole value is shared out; keyed by `balanceLineKey`.
 */
export function valueBalanceLines(pools: readonly PublishedPool[], balances: readonly PublishedBalance[]): Map<string, { readonly value: Money; readonly unitCost: Money }> {
  const poolKey = (productId: string, stockUnitId: string | null, branchId: string) => `${productId}|${stockUnitId ?? ''}|${branchId}`;
  const byPool = new Map(pools.map((p) => [poolKey(p.productId, p.stockUnitId, p.branchId), p] as const));
  // Ids are fixed-length UUIDs, so the key orders as the columns do, a line without a stock unit first; a published
  // balance has one line per location, product and stock unit, so no two keys are equal.
  const ordered = [...balances].sort((a, b) => (balanceLineKey(a) < balanceLineKey(b) ? -1 : 1));
  const members = new Map<string, PublishedBalance[]>();
  for (const line of ordered) {
    const branch = line.stockUnitId === null ? line.branchId : line.unitBranchId;
    if (branch === null) continue;
    const key = poolKey(line.productId, line.stockUnitId, branch);
    members.set(key, [...(members.get(key) ?? []), line]);
  }
  const out = new Map<string, { readonly value: Money; readonly unitCost: Money }>();
  for (const [key, lines] of members) {
    const pool = byPool.get(key);
    const costPool = { qty: Quantity.parse(pool?.qty ?? '0'), value: Money.ofPesewas(pool?.valuePesewas ?? 0n) };
    const parts = valueLines(costPool, lines.map((line, index) => ({ key: BigInt(index), qty: Quantity.parse(line.onHandQty) })));
    const cost = unitCost(costPool);
    lines.forEach((line, index) => out.set(balanceLineKey(line), { value: parts[index]!, unitCost: cost }));
  }
  for (const line of balances) if (!out.has(balanceLineKey(line))) out.set(balanceLineKey(line), { value: Money.zero(), unitCost: Money.zero() });
  return out;
}
