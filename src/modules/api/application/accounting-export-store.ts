import type { Transaction } from '../../../platform/database/unit-of-work';
import type { AccountingExportFormat } from '../domain/accounting-export';

export const ACCOUNTING_EXPORT_STORE = Symbol('ACCOUNTING_EXPORT_STORE');
export const ACCOUNTING_EXPORT_ADAPTERS = Symbol('ACCOUNTING_EXPORT_ADAPTERS');

/** One row of `api.accounting_export` (LEDGER): insert-only. */
export interface AccountingExportRecord {
  readonly id: string;
  /** The one branch exported, or null for every branch. */
  readonly branchId: string | null;
  /** The branches the file's lines name (for one branch, that branch). */
  readonly branchIds: readonly string[];
  readonly periodId: string;
  readonly periodVersion: number;
  readonly format: AccountingExportFormat;
  readonly entriesCount: number;
  readonly debitPesewas: bigint;
  readonly creditPesewas: bigint;
  readonly fileId: string;
  readonly contentHash: Buffer;
  readonly recordedAt: Date;
  readonly actorId: string;
}

/** What makes two exports the same export (`uq_accounting_export_version`). */
export interface ExportVersionKey {
  readonly periodId: string;
  readonly branchId: string | null;
  readonly format: AccountingExportFormat;
  readonly periodVersion: number;
}

export interface AccountingExportStore {
  insert(tx: Transaction, record: AccountingExportRecord): Promise<void>;
  findByVersion(tx: Transaction, key: ExportVersionKey): Promise<AccountingExportRecord | null>;
  /** Newest first (ids are UUIDv7), only exports whose every branch is among `readable`, before the cursor's id. */
  page(tx: Transaction, readable: readonly string[], beforeId: string | null, limit: number): Promise<AccountingExportRecord[]>;
}

/** One line of the file as an adapter writes it: FIN's line with its branch's code. */
export interface ExportFileLine {
  readonly entryNo: string;
  readonly postingDate: string;
  readonly entryKind: string;
  readonly eventCode: string | null;
  readonly lineNo: number;
  readonly accountCode: string;
  readonly accountName: string;
  readonly branchCode: string;
  readonly side: 'D' | 'C';
  readonly amountPesewas: bigint;
}

/**
 * The accounting export port (FR-API-011, FR-API-012, ADR-0114): an adapter turns a period's journal lines into one
 * file in its format. It is pure (no clock, no I/O), so the same lines always make the same bytes and the same hash.
 * The first adapter writes the neutral `CSV_GENERIC_JOURNAL`; no named package's adapter is built (BL-039).
 */
export interface AccountingExportAdapter {
  readonly format: AccountingExportFormat;
  readonly contentType: string;
  readonly extension: string;
  render(lines: readonly ExportFileLine[]): Buffer;
}
