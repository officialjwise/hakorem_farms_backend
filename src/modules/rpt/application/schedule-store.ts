import type { Transaction } from '../../../platform/database/unit-of-work';
import type { ReportCode } from '../domain/reports';

export const SCHEDULE_STORE = Symbol('SCHEDULE_STORE');

/** A row of `rpt.report_schedule`. */
export interface ScheduleRecord {
  readonly id: string;
  readonly reportCode: ReportCode;
  readonly branchId: string | null;
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly cron: string;
  readonly format: 'PDF' | 'XLSX';
  readonly recipientIds: readonly string[];
  readonly isActive: boolean;
  readonly effectiveFrom: Date;
  readonly version: number;
  readonly createdBy: string;
  /** The latest occurrence run, or null. */
  readonly lastRunAt: Date | null;
}

/** An occurrence run once: the exports it asked for and the recipients it skipped. */
export interface OccurrenceRecord {
  readonly scheduleId: string;
  readonly occurrenceAt: Date;
  readonly exportRequestIds: readonly string[];
  readonly skippedPrincipalIds: readonly string[];
  readonly actorId: string;
}

/** RPT's schedules (migration 0394). */
export interface ScheduleStore {
  insert(tx: Transaction, s: Omit<ScheduleRecord, 'version' | 'lastRunAt'> & { readonly at: Date }): Promise<void>;
  find(tx: Transaction, id: string, forUpdate: boolean): Promise<ScheduleRecord | null>;
  /** A page in id order, after the id given; only schedules at the branches given or at none. */
  page(tx: Transaction, branchIds: readonly string[], after: string | null, limit: number): Promise<ScheduleRecord[]>;
  update(
    tx: Transaction,
    id: string,
    change: { readonly cron: string; readonly recipientIds: readonly string[]; readonly isActive: boolean; readonly effectiveFrom: Date },
    at: Date,
    actorId: string,
  ): Promise<void>;
  active(tx: Transaction): Promise<ScheduleRecord[]>;
  /** The occurrence written once; false when it was written already (a scheduler that fired twice). */
  putOccurrence(tx: Transaction, o: OccurrenceRecord): Promise<boolean>;
  hasOccurrence(tx: Transaction, scheduleId: string, at: Date): Promise<boolean>;
}
