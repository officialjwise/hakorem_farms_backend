/**
 * The accounting export's rules (FR-API-012, ADR-0114, A-442 to A-444), pure: which periods may be exported, a file's
 * totals summed exactly from its lines, the proof that they tie to the trial balance, and the file's cells. Money is
 * integer pesewas throughout; a cell shows cedis to the pesewa by integer division, never through a float.
 */

/** The formats an adapter behind the accounting export port writes; the contract's `AccountingExportCreate.format`. */
export const ACCOUNTING_EXPORT_FORMATS = ['CSV_GENERIC_JOURNAL'] as const;
export type AccountingExportFormat = (typeof ACCOUNTING_EXPORT_FORMATS)[number];

export type PeriodStatus = 'FUTURE' | 'OPEN' | 'LOCKED' | 'CLOSED';

/** Why an export cannot be made, each named in `details[].code` of 422 `ACCOUNTING_EXPORT_INVALID`. */
export type AccountingExportProblem = 'PERIOD_UNKNOWN' | 'PERIOD_NOT_LOCKED' | 'BRANCH_UNKNOWN' | 'PERIOD_CHANGED' | 'UNBALANCED' | 'DEBITS_DIFFER_FROM_TRIAL_BALANCE' | 'CREDITS_DIFFER_FROM_TRIAL_BALANCE';

/**
 * Only a LOCKED or CLOSED period is exported (A-442): nothing can post into it, so its lines are fixed at its version
 * and the same request answers the same file. An OPEN period is still moving, and a FUTURE one has nothing.
 */
export function periodProblem(status: PeriodStatus): 'PERIOD_NOT_LOCKED' | null {
  return status === 'LOCKED' || status === 'CLOSED' ? null : 'PERIOD_NOT_LOCKED';
}

/** A line as the totals read it. */
export interface SidedAmount {
  readonly side: 'D' | 'C';
  readonly amountPesewas: bigint;
}

export interface JournalTotals {
  /** The file's rows: one per journal line (the audited row count, `entriesCount`). */
  readonly rows: number;
  readonly debitPesewas: bigint;
  readonly creditPesewas: bigint;
}

/** The file's debit and credit totals: sums of the lines' integers, never recomputed from another total. */
export function journalTotals(lines: readonly SidedAmount[]): JournalTotals {
  let debitPesewas = 0n;
  let creditPesewas = 0n;
  for (const line of lines) {
    if (line.side === 'D') debitPesewas += line.amountPesewas;
    else creditPesewas += line.amountPesewas;
  }
  return { rows: lines.length, debitPesewas, creditPesewas };
}

/**
 * Every way the file fails to tie (FR-API-012's outcome): over every branch its debits must equal its credits, and
 * on every scope its debits and credits must each equal the trial balance's for the period, to the pesewa. One branch
 * alone need not balance (a line's branch is a dimension of a balanced entry, ADR-0003), but it must still tie.
 * An export that does not tie is refused, never written (nothing silently diverges).
 */
export function tieProblems(totals: JournalTotals, trialBalance: { readonly debitPesewas: bigint; readonly creditPesewas: bigint }, everyBranch: boolean): AccountingExportProblem[] {
  const problems: AccountingExportProblem[] = [];
  if (everyBranch && totals.debitPesewas !== totals.creditPesewas) problems.push('UNBALANCED');
  if (totals.debitPesewas !== trialBalance.debitPesewas) problems.push('DEBITS_DIFFER_FROM_TRIAL_BALANCE');
  if (totals.creditPesewas !== trialBalance.creditPesewas) problems.push('CREDITS_DIFFER_FROM_TRIAL_BALANCE');
  return problems;
}

/** Integer pesewas as cedis with exactly two places ("1234.05"), by integer division; amounts are never negative. */
export function cedisCell(pesewas: bigint): string {
  if (pesewas < 0n) throw new RangeError('an amount in an export is never negative: its direction is its column');
  return `${(pesewas / 100n).toString()}.${(pesewas % 100n).toString().padStart(2, '0')}`;
}

/** The file's name: `journal-<year>-<month>.csv`, with the branch's code for one branch (`journal-2026-10-DDW.csv`). */
export function exportFileName(period: { readonly fiscalYear: number; readonly periodNo: number }, branchCode: string | null, extension: string): string {
  const month = String(period.periodNo).padStart(2, '0');
  return `journal-${String(period.fiscalYear)}-${month}${branchCode === null ? '' : `-${branchCode}`}.${extension}`;
}
