import type { Transaction } from '../../../platform/database/unit-of-work';
import type { OccurrenceRecord, ScheduleRecord, ScheduleStore } from '../application/schedule-store';
import type { ReportCode } from '../domain/reports';

interface Row {
  id: string;
  report_code: ReportCode;
  branch_id: string | null;
  parameters: Record<string, unknown>;
  cron: string;
  format: 'PDF' | 'XLSX';
  recipient_principal_ids: string[];
  is_active: boolean;
  effective_from: Date;
  version: number;
  created_by: string;
  last_run_at: Date | null;
}

const COLUMNS = `s.id, s.report_code, s.branch_id, s.parameters, s.cron, s.format, s.recipient_principal_ids, s.is_active, s.effective_from, s.version, s.created_by,
       (SELECT max(o.occurrence_at) FROM rpt.report_schedule_occurrence o WHERE o.schedule_id = s.id) AS last_run_at`;

const recordOf = (r: Row): ScheduleRecord => ({
  id: r.id,
  reportCode: r.report_code,
  branchId: r.branch_id,
  parameters: r.parameters,
  cron: r.cron,
  format: r.format,
  recipientIds: r.recipient_principal_ids,
  isActive: r.is_active,
  effectiveFrom: r.effective_from,
  version: r.version,
  createdBy: r.created_by,
  lastRunAt: r.last_run_at,
});

/** RPT's report schedules and their occurrences (migration 0394). */
export class PgScheduleStore implements ScheduleStore {
  async insert(tx: Transaction, s: Omit<ScheduleRecord, 'version' | 'lastRunAt'> & { readonly at: Date }): Promise<void> {
    await tx.query(
      `INSERT INTO rpt.report_schedule (id, report_code, branch_id, parameters, cron, format, recipient_principal_ids, is_active, effective_from, created_at, created_by, updated_at, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7::uuid[], $8, $9, $10, $11, $10, $11)`,
      [s.id, s.reportCode, s.branchId, JSON.stringify(s.parameters), s.cron, s.format, [...s.recipientIds], s.isActive, s.effectiveFrom, s.at, s.createdBy],
    );
  }

  async find(tx: Transaction, id: string, forUpdate: boolean): Promise<ScheduleRecord | null> {
    if (forUpdate) await tx.query('SELECT 1 FROM rpt.report_schedule WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [id]);
    const { rows } = await tx.query<Row>(`SELECT ${COLUMNS} FROM rpt.report_schedule s WHERE s.id = $1 AND s.deleted_at IS NULL`, [id]);
    return rows[0] === undefined ? null : recordOf(rows[0]);
  }

  async page(tx: Transaction, branchIds: readonly string[], after: string | null, limit: number): Promise<ScheduleRecord[]> {
    const { rows } = await tx.query<Row>(
      `SELECT ${COLUMNS} FROM rpt.report_schedule s
        WHERE s.deleted_at IS NULL AND (s.branch_id IS NULL OR s.branch_id = ANY($1::uuid[])) AND ($2::uuid IS NULL OR s.id > $2::uuid)
        ORDER BY s.id LIMIT $3`,
      [[...branchIds], after, limit],
    );
    return rows.map(recordOf);
  }

  async update(
    tx: Transaction,
    id: string,
    change: { readonly cron: string; readonly recipientIds: readonly string[]; readonly isActive: boolean; readonly effectiveFrom: Date },
    at: Date,
    actorId: string,
  ): Promise<void> {
    await tx.query(
      `UPDATE rpt.report_schedule SET cron = $2, recipient_principal_ids = $3::uuid[], is_active = $4, effective_from = $5, version = version + 1, updated_at = $6, updated_by = $7
        WHERE id = $1`,
      [id, change.cron, [...change.recipientIds], change.isActive, change.effectiveFrom, at, actorId],
    );
  }

  async active(tx: Transaction): Promise<ScheduleRecord[]> {
    const { rows } = await tx.query<Row>(`SELECT ${COLUMNS} FROM rpt.report_schedule s WHERE s.is_active AND s.deleted_at IS NULL ORDER BY s.id`);
    return rows.map(recordOf);
  }

  async putOccurrence(tx: Transaction, o: OccurrenceRecord): Promise<boolean> {
    const { rowCount } = await tx.query(
      `INSERT INTO rpt.report_schedule_occurrence (schedule_id, occurrence_at, export_request_ids, skipped_principal_ids, actor_id)
       VALUES ($1, $2, $3::uuid[], $4::uuid[], $5) ON CONFLICT (schedule_id, occurrence_at) DO NOTHING`,
      [o.scheduleId, o.occurrenceAt, [...o.exportRequestIds], [...o.skippedPrincipalIds], o.actorId],
    );
    return rowCount === 1;
  }

  async hasOccurrence(tx: Transaction, scheduleId: string, at: Date): Promise<boolean> {
    const { rows } = await tx.query('SELECT 1 FROM rpt.report_schedule_occurrence WHERE schedule_id = $1 AND occurrence_at = $2', [scheduleId, at]);
    return rows.length > 0;
  }
}
