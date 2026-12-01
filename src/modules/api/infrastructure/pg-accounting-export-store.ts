import { Injectable } from '@nestjs/common';
import type { Transaction } from '../../../platform/database/unit-of-work';
import type { AccountingExportRecord, AccountingExportStore, ExportVersionKey } from '../application/accounting-export-store';
import type { AccountingExportFormat } from '../domain/accounting-export';

interface Row {
  id: string;
  branch_id: string | null;
  branch_ids: string[];
  period_ref: string;
  period_version: number;
  format: AccountingExportFormat;
  entries_count: number;
  debit_total_pesewas: string;
  credit_total_pesewas: string;
  file_id: string;
  content_hash: Buffer;
  recorded_at: Date;
  actor_id: string;
}

const COLUMNS = 'id, branch_id, branch_ids, period_ref, period_version, format, entries_count, debit_total_pesewas::text, credit_total_pesewas::text, file_id, content_hash, recorded_at, actor_id';

function toRecord(r: Row): AccountingExportRecord {
  return {
    id: r.id,
    branchId: r.branch_id,
    branchIds: r.branch_ids,
    periodId: r.period_ref,
    periodVersion: r.period_version,
    format: r.format,
    entriesCount: r.entries_count,
    debitPesewas: BigInt(r.debit_total_pesewas),
    creditPesewas: BigInt(r.credit_total_pesewas),
    fileId: r.file_id,
    contentHash: r.content_hash,
    recordedAt: r.recorded_at,
    actorId: r.actor_id,
  };
}

/** `api.accounting_export` in plain parameterised SQL; insert and read only (LEDGER). */
@Injectable()
export class PgAccountingExportStore implements AccountingExportStore {
  async insert(tx: Transaction, r: AccountingExportRecord): Promise<void> {
    await tx.query(
      `INSERT INTO api.accounting_export (id, branch_id, branch_ids, period_ref, period_version, format, entries_count, debit_total_pesewas, credit_total_pesewas, file_id, content_hash, recorded_at, actor_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [r.id, r.branchId, r.branchIds, r.periodId, r.periodVersion, r.format, r.entriesCount, r.debitPesewas.toString(), r.creditPesewas.toString(), r.fileId, r.contentHash, r.recordedAt, r.actorId],
    );
  }

  async findByVersion(tx: Transaction, key: ExportVersionKey): Promise<AccountingExportRecord | null> {
    const { rows } = await tx.query<Row>(
      `SELECT ${COLUMNS} FROM api.accounting_export
        WHERE period_ref = $1 AND branch_id IS NOT DISTINCT FROM $2::uuid AND format = $3 AND period_version = $4`,
      [key.periodId, key.branchId, key.format, key.periodVersion],
    );
    return rows[0] === undefined ? null : toRecord(rows[0]);
  }

  async page(tx: Transaction, readable: readonly string[], beforeId: string | null, limit: number): Promise<AccountingExportRecord[]> {
    const { rows } = await tx.query<Row>(
      `SELECT ${COLUMNS} FROM api.accounting_export
        WHERE branch_ids <@ $1::uuid[] AND ($2::uuid IS NULL OR id < $2::uuid)
        ORDER BY id DESC LIMIT $3`,
      [readable, beforeId, limit],
    );
    return rows.map(toRecord);
  }
}
