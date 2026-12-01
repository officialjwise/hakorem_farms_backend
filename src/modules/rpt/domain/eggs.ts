import { halfUpDivide, Money, Quantity } from '@hakorem/kernel';
import { percentText } from './operational';
import { COLUMNS, type Tabular } from './reports';

/**
 * The egg reports (CR-060, the owner's F12 brief, B12 continued 11, A-424 to A-427): eggs sold by shop and channel,
 * the margin per crate after breakage, breakage by stage and reason, and eggs on hand at cost. Quantities are counted
 * in eggs, the base unit `EGG`, with the crate's figure beside them; money is integer pesewas; stock is at cost, never
 * at price. Every margin is over the selling price, (price less cost) over price; nothing here is over cost (markup).
 * Pure rules over the published figures: each quantity is thousandths, each ratio rounded half-up once.
 */

/** The base unit eggs are counted in (A-303), and the unit a crate is sold by. */
export const EGG_UNIT = 'EGG';
export const CRATE_UNIT = 'CRATE';

/** How many eggs one crate of a product holds, as its exact conversion into the base unit; null when it has none. */
export interface Crate {
  readonly numerator: bigint;
  readonly denominator: bigint;
}

const money = (pesewas: bigint): number => Money.ofPesewas(pesewas).toJsonInteger();
const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const THOUSAND = 1_000n;
const thousandths = (qty: string): bigint => Quantity.parse(qty).thousandths;
const decimal = (value: bigint): string => Quantity.ofThousandths(value).toDecimalString();

/** Whole eggs from thousandths of an egg, half-up once (an egg is counted whole, A-370). */
export function eggCount(eggThousandths: bigint): bigint {
  return eggThousandths < 0n ? -halfUpDivide(-eggThousandths, THOUSAND) : halfUpDivide(eggThousandths, THOUSAND);
}

/** The same as a cell. */
export function wholeEggs(eggThousandths: bigint): number {
  return Number(eggCount(eggThousandths));
}

/** Eggs as crates, to three places, half-up once: 90 eggs at 30 a crate is 3.000, 100 is 3.333; null without a crate. */
export function cratesOf(eggThousandths: bigint, crate: Crate | null): bigint | null {
  if (crate === null || eggThousandths < 0n) return null;
  return halfUpDivide(eggThousandths * crate.denominator, crate.numerator);
}

/** Whole eggs on hand as whole crates and the loose eggs left; all loose when the product has no crate of whole eggs. */
export function cratesAndLoose(eggs: bigint, crate: Crate | null): { readonly crates: bigint; readonly loose: bigint } {
  if (crate === null || crate.numerator % crate.denominator !== 0n || eggs <= 0n) return { crates: 0n, loose: eggs };
  const perCrate = crate.numerator / crate.denominator;
  return { crates: eggs / perCrate, loose: eggs % perCrate };
}

// EGG_SALES_BY_SHOP.

/** A completed order's egg line: where and how it sold, how many eggs, and its own invoice or receipt line's net and tax. */
export interface EggSaleLine {
  readonly branch: string;
  readonly channel: string;
  /** Sold by the crate: `qty` is crates. Otherwise its eggs are loose eggs. */
  readonly byTheCrate: boolean;
  readonly qty: string;
  readonly eggs: string;
  readonly netPesewas: bigint;
  readonly taxPesewas: bigint;
}

/**
 * Eggs sold by shop and channel (CR-060 point 1, A-424): one row per branch and channel, in name order: the crates sold
 * by the crate, the loose eggs sold, the eggs in all (a crate counted at its eggs) and the net sales and tax of those
 * lines. The totals are the sums of every line.
 */
export function eggSalesByShop(lines: readonly EggSaleLine[]): Tabular {
  const groups = new Map<string, { branch: string; channel: string; crates: bigint; loose: bigint; eggs: bigint; net: bigint; tax: bigint }>();
  for (const line of lines) {
    const key = `${line.branch}\u0000${line.channel}`;
    const g = groups.get(key) ?? { branch: line.branch, channel: line.channel, crates: 0n, loose: 0n, eggs: 0n, net: 0n, tax: 0n };
    const eggs = thousandths(line.eggs);
    if (line.byTheCrate) g.crates += thousandths(line.qty);
    else g.loose += eggs;
    g.eggs += eggs;
    g.net += line.netPesewas;
    g.tax += line.taxPesewas;
    groups.set(key, g);
  }
  const all = [...groups.values()];
  const sum = (pick: (g: (typeof all)[number]) => bigint) => all.reduce((total, g) => total + pick(g), 0n);
  const rows = [...all]
    .sort((a, b) => byText(a.branch, b.branch) || byText(a.channel, b.channel))
    .map((g) => ({ branch: g.branch, channel: g.channel, cratesSold: decimal(g.crates), looseEggsSold: wholeEggs(g.loose), eggsSold: wholeEggs(g.eggs), netSalesPesewas: money(g.net), taxPesewas: money(g.tax) }));
  return {
    columns: COLUMNS.EGG_SALES_BY_SHOP,
    rows,
    totals: { cratesSold: decimal(sum((g) => g.crates)), looseEggsSold: wholeEggs(sum((g) => g.loose)), eggsSold: wholeEggs(sum((g) => g.eggs)), netSalesPesewas: money(sum((g) => g.net)), taxPesewas: money(sum((g) => g.tax)) },
  };
}

// EGG_CRATE_MARGIN.

/** A completed egg line for the margin: its branch, product, eggs, net sales and cost of sales at cost. */
export interface EggMarginLine {
  readonly branch: string;
  readonly productId: string;
  readonly eggs: string;
  readonly netPesewas: bigint;
  readonly costPesewas: bigint;
}

/** Eggs written off from stock at a branch, at cost (the breakage the margin spreads over the good crates). */
export interface EggWriteOff {
  readonly branch: string;
  readonly productId: string;
  readonly eggs: string;
  readonly valuePesewas: bigint;
}

interface MarginTotals {
  eggs: bigint;
  crates: bigint;
  net: bigint;
  cost: bigint;
  breakage: bigint;
}

function marginCells(t: MarginTotals): Record<string, string | number | null> {
  const perCrate = (pesewas: bigint) => (t.crates > 0n ? halfUpDivide(pesewas * THOUSAND, t.crates) : null);
  const price = perCrate(t.net);
  const cost = perCrate(t.cost + t.breakage);
  const margin = price === null || cost === null ? null : price - cost;
  const size = margin === null ? null : margin < 0n ? -margin : margin;
  return {
    eggsSold: wholeEggs(t.eggs),
    cratesSold: decimal(t.crates),
    netSalesPesewas: money(t.net),
    costOfSalesPesewas: money(t.cost),
    breakagePesewas: money(t.breakage),
    pricePerCratePesewas: price === null ? null : money(price),
    costPerCratePesewas: cost === null ? null : money(cost),
    marginPerCratePesewas: size === null ? null : money(size),
    marginIsNegative: margin === null ? null : margin < 0n ? 'Yes' : 'No',
    marginPercent: size === null || price === null || price === 0n ? null : percentText(size, price),
  };
}

/**
 * The margin per crate after breakage (CR-060 point 2, A-425), per branch in name order, then the totals over every
 * branch the same way. Only eggs of a product sold by the crate count (a margin per crate needs a crate). Crates sold
 * are the eggs sold as crates, product by product, to three places. The price per crate is net sales over crates; the
 * cost per crate is cost of sales plus every egg written off from stock at the branch in the period, over the same
 * crates, so breakage is spread over the good crates; each half-up once. The margin per crate is price less cost per
 * crate, without its sign (`marginIsNegative` beside), and its percent is that margin over the price per crate. With no
 * crate sold the per-crate figures are null.
 */
export function eggCrateMargin(lines: readonly EggMarginLine[], writeOffs: readonly EggWriteOff[], crates: ReadonlyMap<string, Crate>): Tabular {
  const branches = new Map<string, MarginTotals & { eggsBy: Map<string, bigint> }>();
  const of = (branch: string) => branches.get(branch) ?? { eggs: 0n, crates: 0n, net: 0n, cost: 0n, breakage: 0n, eggsBy: new Map<string, bigint>() };
  for (const line of lines) {
    if (!crates.has(line.productId)) continue;
    const b = of(line.branch);
    const eggs = thousandths(line.eggs);
    b.eggs += eggs;
    b.eggsBy.set(line.productId, (b.eggsBy.get(line.productId) ?? 0n) + eggs);
    b.net += line.netPesewas;
    b.cost += line.costPesewas;
    branches.set(line.branch, b);
  }
  for (const loss of writeOffs) {
    if (!crates.has(loss.productId)) continue;
    const b = of(loss.branch);
    b.breakage += loss.valuePesewas;
    branches.set(loss.branch, b);
  }
  for (const b of branches.values()) {
    b.crates = [...b.eggsBy.entries()].reduce((total, [productId, eggs]) => total + cratesOf(eggs, crates.get(productId)!)!, 0n);
  }
  const all = [...branches.entries()].sort(([a], [b]) => byText(a, b));
  const totals = all.reduce<MarginTotals>(
    (t, [, b]) => ({ eggs: t.eggs + b.eggs, crates: t.crates + b.crates, net: t.net + b.net, cost: t.cost + b.cost, breakage: t.breakage + b.breakage }),
    { eggs: 0n, crates: 0n, net: 0n, cost: 0n, breakage: 0n },
  );
  return { columns: COLUMNS.EGG_CRATE_MARGIN, rows: all.map(([branch, b]) => ({ branch, ...marginCells(b) })), totals: marginCells(totals) };
}

// EGG_BREAKAGE.

/** Where eggs were lost: rejected on a goods receipt, written off in store, found broken at picking, or at the door. */
export type BreakageStage = 'ON_RECEIPT' | 'IN_STORE' | 'AT_PICKING' | 'AT_THE_DOOR';

/** The stages in the order the eggs travel, with the words the owner's brief names them by. */
export const BREAKAGE_STAGES: ReadonlyArray<{ readonly stage: BreakageStage; readonly label: string }> = [
  { stage: 'ON_RECEIPT', label: 'Received broken' },
  { stage: 'IN_STORE', label: 'Broken in store' },
  { stage: 'AT_PICKING', label: 'Cracked at picking' },
  { stage: 'AT_THE_DOOR', label: 'Rejected at the door' },
];

/** The goods receipt rejection reasons that are breakage (A-260): the rest (dirty, short, the wrong item) are not. */
export const RECEIVED_BROKEN_REASONS: readonly string[] = ['BROKEN', 'CRACKED'];

/** Eggs lost at one stage for one reason: written off at cost, or rejected on receipt (never stocked, so no cost). */
export interface EggLoss {
  readonly branch: string;
  readonly stage: BreakageStage;
  readonly reasonCode: string;
  readonly reason: string;
  readonly productId: string;
  readonly eggs: string;
  /** At cost for a write-off; null for eggs rejected on receipt, which never entered stock (A-269). */
  readonly valuePesewas: bigint | null;
}

/**
 * Breakage by branch, stage and reason (CR-060 point 3, A-426): per branch in name order, the stages in the order the
 * eggs travel, then reason code; the eggs and the crates they make (product by product, to three places) and their
 * value at cost. Eggs rejected on a goods receipt as cracked or broken are listed with no value, since they never
 * entered stock; the totals keep them apart from the eggs written off.
 */
export function eggBreakage(losses: readonly EggLoss[], crates: ReadonlyMap<string, Crate>): Tabular {
  const order = new Map(BREAKAGE_STAGES.map((s, index) => [s.stage, String(index)] as const));
  const label = new Map(BREAKAGE_STAGES.map((s) => [s.stage, s.label] as const));
  const rows = new Map<string, { branch: string; stage: BreakageStage; reasonCode: string; reason: string; eggs: bigint; eggsBy: Map<string, bigint>; value: bigint | null }>();
  for (const loss of losses) {
    if (loss.stage === 'ON_RECEIPT' && !RECEIVED_BROKEN_REASONS.includes(loss.reasonCode)) continue;
    const key = `${loss.branch}\u0000${loss.stage}\u0000${loss.reasonCode}`;
    const row = rows.get(key) ?? { branch: loss.branch, stage: loss.stage, reasonCode: loss.reasonCode, reason: loss.reason, eggs: 0n, eggsBy: new Map<string, bigint>(), value: loss.valuePesewas === null ? null : 0n };
    const eggs = thousandths(loss.eggs);
    row.eggs += eggs;
    row.eggsBy.set(loss.productId, (row.eggsBy.get(loss.productId) ?? 0n) + eggs);
    if (row.value !== null && loss.valuePesewas !== null) row.value += loss.valuePesewas;
    rows.set(key, row);
  }
  const all = [...rows.values()].sort((a, b) => byText(a.branch, b.branch) || byText(order.get(a.stage)!, order.get(b.stage)!) || byText(a.reasonCode, b.reasonCode));
  const cratesIn = (eggsBy: ReadonlyMap<string, bigint>) => {
    const parts = [...eggsBy.entries()].map(([productId, eggs]) => cratesOf(eggs, crates.get(productId) ?? null));
    return parts.some((p) => p === null) ? null : decimal(parts.reduce<bigint>((total, p) => total + p!, 0n));
  };
  // A write-off always carries its value at cost; only eggs rejected on receipt carry none.
  const writtenOff = all.filter((r) => r.stage !== 'ON_RECEIPT');
  return {
    columns: COLUMNS.EGG_BREAKAGE,
    rows: all.map((r) => ({ branch: r.branch, stage: label.get(r.stage)!, reasonCode: r.reasonCode, reason: r.reason, eggs: wholeEggs(r.eggs), crates: cratesIn(r.eggsBy), valueAtCostPesewas: r.value === null ? null : money(r.value) })),
    totals: {
      eggsWrittenOff: wholeEggs(writtenOff.reduce((total, r) => total + r.eggs, 0n)),
      valueAtCostPesewas: money(writtenOff.reduce((total, r) => total + r.value!, 0n)),
      eggsRejectedOnReceipt: wholeEggs(all.filter((r) => r.stage === 'ON_RECEIPT').reduce((total, r) => total + r.eggs, 0n)),
    },
  };
}

// EGG_STOCK_VALUATION.

/** An egg product's balance at a location, valued at cost as inventory values it. */
export interface EggStockLine {
  readonly branch: string;
  readonly location: string;
  readonly product: string;
  readonly crate: Crate | null;
  readonly qty: string;
  readonly valuePesewas: bigint;
}

/**
 * Eggs on hand at cost (CR-060 point 4, A-427): one row per branch, location and product (its lots together), in name
 * order: the whole crates and the loose eggs left, the eggs in all and their value at cost, never at price (CR-001).
 * Lines holding nothing are left out. The totals are the sums of every row.
 */
export function eggStockValuation(lines: readonly EggStockLine[]): Tabular {
  const groups = new Map<string, { branch: string; location: string; product: string; crate: Crate | null; qty: bigint; value: bigint }>();
  for (const line of lines) {
    const qty = thousandths(line.qty);
    if (qty <= 0n) continue;
    const key = `${line.branch}\u0000${line.location}\u0000${line.product}`;
    const g = groups.get(key) ?? { branch: line.branch, location: line.location, product: line.product, crate: line.crate, qty: 0n, value: 0n };
    g.qty += qty;
    g.value += line.valuePesewas;
    groups.set(key, g);
  }
  const all = [...groups.values()]
    .sort((a, b) => byText(a.branch, b.branch) || byText(a.location, b.location) || byText(a.product, b.product))
    .map((g) => ({ ...g, eggs: eggCount(g.qty), split: cratesAndLoose(eggCount(g.qty), g.crate) }));
  const sum = (pick: (g: (typeof all)[number]) => bigint) => Number(all.reduce((total, g) => total + pick(g), 0n));
  return {
    columns: COLUMNS.EGG_STOCK_VALUATION,
    rows: all.map((g) => ({ branch: g.branch, location: g.location, product: g.product, crates: Number(g.split.crates), looseEggs: Number(g.split.loose), eggs: Number(g.eggs), valueAtCostPesewas: money(g.value) })),
    totals: { crates: sum((g) => g.split.crates), looseEggs: sum((g) => g.split.loose), eggs: sum((g) => g.eggs), valueAtCostPesewas: money(all.reduce((total, g) => total + g.value, 0n)) },
  };
}
