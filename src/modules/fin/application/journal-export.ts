import type { Transaction } from '../../../platform/database/unit-of-work';
import { trialBalance } from '../domain/trial-balance';
import type { StatementStore } from './statement-store';

export const JOURNAL_EXPORT_STORE = Symbol('JOURNAL_EXPORT_STORE');

/** A period as the accounting export reads it (`fin.pub_period_ref`). */
export interface ExportPeriod {
  readonly id: string;
  readonly fiscalYear: number;
  readonly periodNo: number;
  readonly startDate: string;
  readonly endDate: string;
  readonly status: 'FUTURE' | 'OPEN' | 'LOCKED' | 'CLOSED';
  /** Moves on every lock, close and reopen, so a LOCKED or CLOSED period's lines are fixed at one version. */
  readonly version: number;
}

/** One journal line as the accounting export reads it (`fin.pub_journal_export_line`): no party, no memo, no description. */
export interface ExportLine {
  readonly entryNo: string;
  readonly postingDate: string;
  readonly entryKind: 'AUTO' | 'MANUAL' | 'OPENING' | 'CLOSING' | 'REVERSAL';
  readonly eventCode: string | null;
  readonly lineNo: number;
  readonly accountCode: string;
  readonly accountName: string;
  readonly branchId: string;
  readonly side: 'D' | 'C';
  readonly amountPesewas: bigint;
}

/** The reads of FIN's two published views for the accounting export (ADR-0114). */
export interface JournalExportStore {
  period(tx: Transaction, id: string): Promise<ExportPeriod | null>;
  /** Every line of the period's entries (on one branch, or every branch), by date, entry number and line number. */
  lines(tx: Transaction, periodId: string, branchId: string | null): Promise<ExportLine[]>;
}

/** The trial balance's debit and credit totals for a range, as `getTrialBalance` answers them. */
export interface TrialBalanceTotals {
  readonly debitPesewas: bigint;
  readonly creditPesewas: bigint;
}

/**
 * FIN's door for the accounting export (B12 continued 15, FR-API-012, ADR-0114): a period and its journal lines read from
 * FIN's published views only, and the trial balance FIN itself answers for the same range, so the exporter can prove its
 * file ties to it. Read only, in the caller's transaction; it authorises nothing (the caller does).
 */
export class JournalExportSource {
  constructor(
    private readonly store: JournalExportStore,
    private readonly statements: StatementStore,
  ) {}

  periodIn(tx: Transaction, id: string): Promise<ExportPeriod | null> {
    return this.store.period(tx, id);
  }

  linesIn(tx: Transaction, periodId: string, branchId: string | null): Promise<ExportLine[]> {
    return this.store.lines(tx, periodId, branchId);
  }

  /**
   * The trial balance's totals over a range on one branch or every branch, computed exactly as `getTrialBalance` does
   * (a LOCKED or CLOSED period from its period balances, the rest from the journal).
   */
  async trialBalanceTotalsIn(tx: Transaction, range: { readonly from: string; readonly to: string; readonly branchId: string | null }): Promise<TrialBalanceTotals> {
    const { totals } = trialBalance(await this.statements.accounts(tx, range));
    return { debitPesewas: totals.debit, creditPesewas: totals.credit };
  }
}
