import type { Transaction } from '../../../platform/database/unit-of-work';
import type { DataRequestKind, DataRequestStatus, RetentionAction } from '../domain/data-requests';
import type { ComplianceStore, DataRequestRecord, DataSubjectType, NewDataRequest, RetentionPolicyRecord } from '../application/compliance-store';

interface DataRequestRow {
  id: string;
  request_no: string | null;
  kind: DataRequestKind;
  subject_type: DataSubjectType;
  subject_id: string;
  received_at: Date;
  received_via: string;
  note: string | null;
  due_by: string;
  identity_verified_by: string | null;
  approval_request_id: string | null;
  retained_categories: string[];
  export_file_id: string | null;
  subject_key_destroyed_at: Date | null;
  completed_at: Date | null;
  rejection_reason: string | null;
  status: DataRequestStatus;
  branch_id: string;
  version: number;
  created_by: string;
}

const REQUEST_COLUMNS = `id, request_no, kind, subject_type, subject_id, received_at, received_via, note, to_char(due_by, 'YYYY-MM-DD') AS due_by,
  identity_verified_by, approval_request_id, retained_categories, export_file_id, subject_key_destroyed_at, completed_at, rejection_reason,
  status, branch_id, version, created_by`;

function request(row: DataRequestRow): DataRequestRecord {
  return {
    id: row.id,
    requestNo: row.request_no,
    kind: row.kind,
    subjectType: row.subject_type,
    subjectId: row.subject_id,
    receivedAt: row.received_at,
    receivedVia: row.received_via,
    note: row.note,
    dueBy: row.due_by,
    identityVerifiedBy: row.identity_verified_by,
    approvalRequestId: row.approval_request_id,
    retainedCategories: row.retained_categories,
    exportFileId: row.export_file_id,
    subjectKeyDestroyedAt: row.subject_key_destroyed_at,
    completedAt: row.completed_at,
    rejectionReason: row.rejection_reason,
    status: row.status,
    branchId: row.branch_id,
    version: row.version,
    createdBy: row.created_by,
  };
}

interface PolicyRow {
  id: string;
  data_category: string;
  classification: string;
  retain_months: number;
  action_after: RetentionAction;
  legal_basis: string;
  blocks_deletion_request: boolean;
  version: number;
}

const POLICY_COLUMNS = 'id, data_category, classification, retain_months, action_after, legal_basis, blocks_deletion_request, version';

function policy(row: PolicyRow): RetentionPolicyRecord {
  return {
    id: row.id,
    dataCategory: row.data_category,
    classification: row.classification,
    retainMonths: row.retain_months,
    actionAfter: row.action_after,
    legalBasis: row.legal_basis,
    blocksDeletionRequest: row.blocks_deletion_request,
    version: row.version,
  };
}

/** The columns of a request that a step may write; anything else is refused before SQL is built. */
const WRITABLE = new Set([
  'status',
  'identity_verified_by',
  'identity_verified_at',
  'identity_method',
  'identity_note',
  'approval_request_id',
  'retained_categories',
  'export_file_id',
  'subject_key_destroyed_at',
  'completed_at',
  'completed_by',
  'rejection_reason',
  'request_no',
]);

/** AUD's own tables (ADR-0121). Nothing here reads another module's table. */
export class PgComplianceStore implements ComplianceStore {
  async insertRequest(tx: Transaction, r: NewDataRequest): Promise<void> {
    await tx.query(
      `INSERT INTO aud.data_subject_request (id, kind, subject_type, subject_id, received_at, received_via, note, due_by, status, branch_id, created_at, created_by, updated_at, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'RECEIVED', $9, $10, $11, $10, $11)`,
      [r.id, r.kind, r.subjectType, r.subjectId, r.receivedAt, r.receivedVia, r.note, r.dueBy, r.branchId, r.now, r.actorId],
    );
  }

  async request(tx: Transaction, id: string, forUpdate = false): Promise<DataRequestRecord | null> {
    const { rows } = await tx.query<DataRequestRow>(`SELECT ${REQUEST_COLUMNS} FROM aud.data_subject_request WHERE id = $1${forUpdate ? ' FOR UPDATE' : ''}`, [id]);
    return rows[0] === undefined ? null : request(rows[0]);
  }

  /** Newest first, below `beforeId`. */
  async requests(tx: Transaction, filter: { readonly status: string | null; readonly kind: string | null }, beforeId: string | null, limit: number): Promise<DataRequestRecord[]> {
    const { rows } = await tx.query<DataRequestRow>(
      `SELECT ${REQUEST_COLUMNS} FROM aud.data_subject_request
        WHERE ($1::text IS NULL OR status = $1) AND ($2::text IS NULL OR kind = $2) AND ($3::uuid IS NULL OR id < $3)
        ORDER BY id DESC LIMIT $4`,
      [filter.status, filter.kind, beforeId, limit],
    );
    return rows.map(request);
  }

  /** Writes the named columns of a request at the version it was read at; false when it moved meanwhile. */
  async updateRequest(tx: Transaction, id: string, version: number, columns: Readonly<Record<string, unknown>>, actorId: string, now: Date): Promise<boolean> {
    const names = Object.keys(columns);
    for (const name of names) if (!WRITABLE.has(name)) throw new Error(`aud.data_subject_request.${name} is not written by a step`);
    const sets = names.map((name, i) => `${name} = $${i + 5}`);
    const result = await tx.query(
      `UPDATE aud.data_subject_request SET ${[...sets, 'updated_at = $3', 'updated_by = $4', 'version = version + 1'].join(', ')} WHERE id = $1 AND version = $2`,
      [id, version, now, actorId, ...names.map((name) => columns[name])],
    );
    return result.rowCount === 1;
  }

  async policies(tx: Transaction, afterCategory: string | null, limit: number): Promise<RetentionPolicyRecord[]> {
    const { rows } = await tx.query<PolicyRow>(
      `SELECT ${POLICY_COLUMNS} FROM aud.retention_policy WHERE deleted_at IS NULL AND ($1::text IS NULL OR data_category > $1) ORDER BY data_category LIMIT $2`,
      [afterCategory, limit],
    );
    return rows.map(policy);
  }

  async policy(tx: Transaction, id: string, forUpdate = false): Promise<RetentionPolicyRecord | null> {
    const { rows } = await tx.query<PolicyRow>(`SELECT ${POLICY_COLUMNS} FROM aud.retention_policy WHERE id = $1 AND deleted_at IS NULL${forUpdate ? ' FOR UPDATE' : ''}`, [id]);
    return rows[0] === undefined ? null : policy(rows[0]);
  }

  async updatePolicy(
    tx: Transaction,
    id: string,
    version: number,
    change: { readonly retainMonths: number; readonly actionAfter: RetentionAction; readonly legalBasis: string },
    actorId: string,
    now: Date,
  ): Promise<boolean> {
    const result = await tx.query(
      `UPDATE aud.retention_policy SET retain_months = $3, action_after = $4, legal_basis = $5, updated_at = $6, updated_by = $7, version = version + 1
        WHERE id = $1 AND version = $2 AND deleted_at IS NULL`,
      [id, version, change.retainMonths, change.actionAfter, change.legalBasis, now, actorId],
    );
    return result.rowCount === 1;
  }

  async insertRun(
    tx: Transaction,
    run: { readonly id: string; readonly policyId: string; readonly cutoff: Date; readonly rowsAffected: number; readonly action: 'PURGE' | 'ANONYMISE'; readonly now: Date; readonly actorId: string },
  ): Promise<void> {
    await tx.query('INSERT INTO aud.retention_run (id, retention_policy_id, cutoff, rows_affected, action_taken, recorded_at, actor_id) VALUES ($1, $2, $3, $4, $5, $6, $7)', [
      run.id,
      run.policyId,
      run.cutoff,
      run.rowsAffected,
      run.action,
      run.now,
      run.actorId,
    ]);
  }
}
