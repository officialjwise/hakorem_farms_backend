/**
 * Events RPT publishes (docs/DOMAIN_MODEL.md section 5). Types only: subscribers import them with `import type`. None
 * posts to the ledger. Amounts are signed decimal strings of pesewas, quantities decimal strings to three places.
 */

/**
 * `rpt.ProjectionDriftDetected` v1 (FR-RPT-010, ADR-0023, ADR-0108): the nightly comparison found a reporting fact
 * different from its module of record: the daily sales totals from ORD's completed sales, or a day's stock position
 * from the movement ledger as it stood when the day was taken. Nothing was corrected. At most 20 differences are listed;
 * `differenceCount` counts them all. The daily exception report (PROJECTION_DRIFT) and the runbook read it.
 */
export interface ProjectionDriftDetected {
  readonly projection: 'rpt.sale_fact' | 'rpt.stock_position_fact';
  readonly from: string;
  readonly to: string;
  /** PESEWAS for the sales totals (gross), QTY for the stock position (quantity on hand). */
  readonly measure: 'PESEWAS' | 'QTY';
  readonly projectedTotal: string;
  readonly ofRecordTotal: string;
  readonly differenceCount: number;
  readonly differences: readonly { readonly date: string; readonly branchId: string; readonly key: string; readonly projected: string; readonly ofRecord: string }[];
}

/**
 * `rpt.ScheduledReportReady` v1 (FR-RPT-006, ADR-0108): a scheduled report's file was made for one recipient, as that
 * recipient's own export run. NTF tells the recipient in the console, with a link to the run (A-420).
 */
export interface ScheduledReportReady {
  readonly runId: string;
  readonly scheduleId: string;
  readonly reportCode: string;
  readonly reportName: string;
  readonly format: 'PDF' | 'XLSX';
  readonly recipientId: string;
  readonly branchId: string | null;
  /** What the file covers in words: `2026-11-13`, or `2026-11-13 to 2026-11-14`. */
  readonly covers: string;
}
