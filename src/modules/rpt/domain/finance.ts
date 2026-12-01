import { Money } from '@hakorem/kernel';
import { COLUMNS, type Cell, type Tabular } from './reports';

/**
 * The statement and exception exports and the VAT return (CR-061, CR-062 point 1, B12 continued 10, ADR-0109): pure
 * rules over FIN's own statement figures, the daily exception report's own view and the ledger's tax accounts. Money is
 * integer pesewas and never negative in a cell: a figure's sign is a column of its own, as the statements' screens say
 * it (`isNegative`), and the VAT return keeps what was charged apart from what was credited back.
 */

const money = (pesewas: bigint): number => Money.ofPesewas(pesewas).toJsonInteger();
const abs = (n: bigint): bigint => (n < 0n ? -n : n);
const yesNo = (flag: boolean): string => (flag ? 'Yes' : 'No');
const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

// PROFIT_AND_LOSS and BALANCE_SHEET.

/** A statement as FIN's own rules make it (`profitAndLoss`, `balanceSheet`): sections of signed rows and their totals. */
export interface StatementFigures {
  readonly sections: ReadonlyArray<{
    readonly key: string;
    readonly label: string;
    readonly rows: ReadonlyArray<{ readonly code: string | null; readonly label: string; readonly amount: bigint }>;
    readonly total: bigint;
  }>;
  readonly checks: ReadonlyArray<{ readonly name: string; readonly passed: boolean }>;
}

/**
 * A financial statement as a file (CR-062): each section's rows as the screen shows them (the amount without its sign,
 * `isNegative` beside it), then the section's total; a section with no rows of its own (gross profit, net profit) is its
 * total alone. The statement's checks follow as lines of their own, passed or failed. No totals row: the statement's
 * own totals are its rows.
 */
export function statementTable(code: 'PROFIT_AND_LOSS' | 'BALANCE_SHEET', statement: StatementFigures): Tabular {
  const rows: Record<string, Cell>[] = [];
  for (const section of statement.sections) {
    for (const row of section.rows) rows.push({ section: section.label, account: row.code, label: row.label, amountPesewas: money(abs(row.amount)), isNegative: yesNo(row.amount < 0n) });
    rows.push({ section: section.label, account: null, label: section.rows.length === 0 ? section.label : `Total ${section.label.toLowerCase()}`, amountPesewas: money(abs(section.total)), isNegative: yesNo(section.total < 0n) });
  }
  for (const check of statement.checks) rows.push({ section: 'Checks', account: null, label: `${check.name}: ${check.passed ? 'passed' : 'failed'}`, amountPesewas: null, isNegative: null });
  return { columns: COLUMNS[code], rows, totals: null };
}

// TRIAL_BALANCE.

/** An account's trial balance line, as FIN's `trialBalance` makes it, with the account's type. */
export interface TrialBalanceFigure {
  readonly code: string;
  readonly name: string;
  readonly type: string;
  readonly openingDebit: bigint;
  readonly openingCredit: bigint;
  readonly debit: bigint;
  readonly credit: bigint;
  readonly closingDebit: bigint;
  readonly closingCredit: bigint;
}

export interface TrialBalanceTotalsFigure {
  readonly openingDebit: bigint;
  readonly openingCredit: bigint;
  readonly debit: bigint;
  readonly credit: bigint;
  readonly closingDebit: bigint;
  readonly closingCredit: bigint;
}

/**
 * The trial balance as a file (CR-062): every account `getTrialBalance` lists by default (an account with no opening
 * balance and no movement is left out), in code order, and the totals over every account with whether it balances.
 */
export function trialBalanceTable(lines: readonly TrialBalanceFigure[], totals: TrialBalanceTotalsFigure, balanced: boolean): Tabular {
  const rows = lines
    .filter((l) => !(l.openingDebit === 0n && l.openingCredit === 0n && l.debit === 0n && l.credit === 0n))
    .sort((a, b) => byText(a.code, b.code))
    .map((l) => ({
      account: l.code,
      accountName: l.name,
      type: l.type,
      openingDebitPesewas: money(l.openingDebit),
      openingCreditPesewas: money(l.openingCredit),
      periodDebitPesewas: money(l.debit),
      periodCreditPesewas: money(l.credit),
      closingDebitPesewas: money(l.closingDebit),
      closingCreditPesewas: money(l.closingCredit),
    }));
  return {
    columns: COLUMNS.TRIAL_BALANCE,
    rows,
    totals: {
      openingDebitPesewas: money(totals.openingDebit),
      openingCreditPesewas: money(totals.openingCredit),
      periodDebitPesewas: money(totals.debit),
      periodCreditPesewas: money(totals.credit),
      closingDebitPesewas: money(totals.closingDebit),
      closingCreditPesewas: money(totals.closingCredit),
      balanced: yesNo(balanced),
    },
  };
}

// DAILY_EXCEPTIONS.

/** An item of the daily exception report as the report shows it, its people and document already named. */
export interface ExceptionLine {
  readonly kind: string;
  readonly severity: string;
  readonly raisedAt: string;
  readonly actor: string | null;
  readonly subjectDocument: string | null;
  readonly amountPesewas: bigint | null;
  readonly summary: string;
  readonly abuseCases: readonly number[];
  readonly review: string | null;
}

/** A control the report counts rather than lists, one line per branch (A-400). */
export interface ExceptionCountLine {
  readonly code: string;
  readonly count: number;
  readonly summary: string;
  readonly abuseCases: readonly number[];
}

/**
 * The daily exception report as a file (CR-062): its items in the report's own order (urgent first), each one line,
 * then its count lines; the totals count the items, add up their amounts, and add up the count lines' counts.
 */
export function dailyExceptionsTable(items: readonly ExceptionLine[], countLines: readonly ExceptionCountLine[]): Tabular {
  const cases = (abuseCases: readonly number[]): string => abuseCases.join(', ');
  const rows: Record<string, Cell>[] = [
    ...items.map((i) => ({
      line: 'ITEM',
      kind: i.kind,
      severity: i.severity,
      raisedAt: i.raisedAt,
      actor: i.actor,
      subjectDocument: i.subjectDocument,
      count: 1,
      amountPesewas: i.amountPesewas === null ? null : money(i.amountPesewas),
      summary: i.summary,
      abuseCases: cases(i.abuseCases),
      review: i.review,
    })),
    ...countLines.map((c) => ({ line: 'COUNT', kind: c.code, severity: null, raisedAt: null, actor: null, subjectDocument: null, count: c.count, amountPesewas: null, summary: c.summary, abuseCases: cases(c.abuseCases), review: null })),
  ];
  return {
    columns: COLUMNS.DAILY_EXCEPTIONS,
    rows,
    totals: {
      items: items.length,
      amountPesewas: money(items.reduce((sum, i) => sum + (i.amountPesewas ?? 0n), 0n)),
      counted: Number(countLines.reduce((sum, c) => sum + BigInt(c.count), 0n)),
    },
  };
}

// VAT_RETURN.

/** A levy as MDM keeps it, in the order the return is filed. */
export interface LevyRef {
  readonly levyId: string;
  readonly code: string;
  readonly name: string;
  /** A levy removed from MDM is listed only for a period it still has figures in. */
  readonly active: boolean;
}

/**
 * One levy's lines on the ledger's tax accounts over the period, from the entries the postings made (AUTO and their
 * REVERSALs): output tax payable (2100) credited and debited, input tax recoverable (1400) debited and credited. A null
 * levy is a line on either account that names none.
 */
export interface LevyLedger {
  readonly levyId: string | null;
  readonly outputCredit: bigint;
  readonly outputDebit: bigint;
  readonly inputDebit: bigint;
  readonly inputCredit: bigint;
}

/** A levy row of an issued sales document's line: on a sale (invoice, receipt, debit note) or credited (credit note). */
export interface TaxedLine {
  readonly lineId: string;
  readonly levyId: string;
  readonly direction: 'SALE' | 'CREDIT';
  readonly treatment: 'STANDARD' | 'ZERO_RATED' | 'EXEMPT' | 'OUT_OF_SCOPE';
  readonly ratePercent: string;
  readonly basePesewas: bigint;
}

export type DueDirection = 'PAYABLE' | 'REFUNDABLE' | 'NIL';
/** Shown for ledger tax lines that name no levy (none should exist; the row appears only when one does). */
export const NO_LEVY = 'Lines naming no levy';

function due(net: bigint): { readonly netDuePesewas: number; readonly netDueDirection: DueDirection } {
  return { netDuePesewas: money(abs(net)), netDueDirection: net > 0n ? 'PAYABLE' : net < 0n ? 'REFUNDABLE' : 'NIL' };
}

/** The bases of distinct document lines of a treatment and direction: a line taxed by several levies counts once. */
function distinctBase(lines: readonly TaxedLine[], direction: TaxedLine['direction'], treatment: TaxedLine['treatment']): bigint {
  const byLine = new Map<string, bigint>();
  for (const l of lines) {
    if (l.direction !== direction || l.treatment !== treatment) continue;
    const seen = byLine.get(l.lineId);
    if (seen === undefined || l.basePesewas > seen) byLine.set(l.lineId, l.basePesewas);
  }
  return [...byLine.values()].reduce((sum, b) => sum + b, 0n);
}

/**
 * The VAT return for a period (CR-061, A-421): one row per levy in MDM's order. The tax figures are the ledger's own,
 * to the pesewa: output tax charged and credited back on 2100, input tax reclaimed and reversed on 1400, against the
 * levy, from the entries the postings made; the net due is output less input, payable or refundable. The taxable base
 * is the standard-rated base of the issued sales documents' lines the levy taxed, credit notes apart, and the rate the
 * one those lines were charged at (none when no line, or more than one rate, was charged). The totals count a line's
 * base once however many levies taxed it, and show zero-rated and exempt sales apart.
 */
export function vatReturn(levies: readonly LevyRef[], ledger: readonly LevyLedger[], lines: readonly TaxedLine[]): Tabular {
  const empty = { outputCredit: 0n, outputDebit: 0n, inputDebit: 0n, inputCredit: 0n };
  const add = (sum: typeof empty, l: LevyLedger): typeof empty => ({ outputCredit: sum.outputCredit + l.outputCredit, outputDebit: sum.outputDebit + l.outputDebit, inputDebit: sum.inputDebit + l.inputDebit, inputCredit: sum.inputCredit + l.inputCredit });
  const ledgerOf = (levyId: string) => ledger.filter((l) => l.levyId === levyId).reduce(add, empty);
  const baseOf = (levyId: string, direction: TaxedLine['direction']) => lines.filter((l) => l.levyId === levyId && l.direction === direction && l.treatment === 'STANDARD').reduce((sum, l) => sum + l.basePesewas, 0n);
  const rateOf = (levyId: string): string | null => {
    const rates = [...new Set(lines.filter((l) => l.levyId === levyId && l.direction === 'SALE' && l.treatment === 'STANDARD').map((l) => l.ratePercent))];
    return rates.length === 1 ? rates[0]! : null;
  };
  const row = (levy: string, name: string, rate: string | null, sold: bigint, credited: bigint, figures: typeof empty) => ({
    levy,
    levyName: name,
    ratePercent: rate,
    taxableBasePesewas: money(sold),
    creditedBasePesewas: money(credited),
    outputTaxPesewas: money(figures.outputCredit),
    outputCreditedPesewas: money(figures.outputDebit),
    inputTaxPesewas: money(figures.inputDebit),
    inputReversedPesewas: money(figures.inputCredit),
    ...due(figures.outputCredit - figures.outputDebit - (figures.inputDebit - figures.inputCredit)),
  });
  const moved = (f: typeof empty) => f.outputCredit + f.outputDebit + f.inputDebit + f.inputCredit > 0n;
  const rows: Record<string, Cell>[] = [];
  for (const levy of levies) {
    const figures = ledgerOf(levy.levyId);
    const sold = baseOf(levy.levyId, 'SALE');
    const credited = baseOf(levy.levyId, 'CREDIT');
    if (levy.active || moved(figures) || sold + credited > 0n) rows.push(row(levy.code, levy.name, rateOf(levy.levyId), sold, credited, figures));
  }
  const known = new Set(levies.map((l) => l.levyId));
  const unnamed = ledger.filter((l) => l.levyId === null || !known.has(l.levyId)).reduce(add, empty);
  if (moved(unnamed)) rows.push(row('', NO_LEVY, null, 0n, 0n, unnamed));
  const all = ledger.reduce(add, empty);
  return {
    columns: COLUMNS.VAT_RETURN,
    rows,
    totals: {
      taxableBasePesewas: money(distinctBase(lines, 'SALE', 'STANDARD')),
      creditedBasePesewas: money(distinctBase(lines, 'CREDIT', 'STANDARD')),
      zeroRatedSalesPesewas: money(distinctBase(lines, 'SALE', 'ZERO_RATED')),
      exemptSalesPesewas: money(distinctBase(lines, 'SALE', 'EXEMPT')),
      outputTaxPesewas: money(all.outputCredit),
      outputCreditedPesewas: money(all.outputDebit),
      inputTaxPesewas: money(all.inputDebit),
      inputReversedPesewas: money(all.inputCredit),
      ...due(all.outputCredit - all.outputDebit - (all.inputDebit - all.inputCredit)),
    },
  };
}
