import { Injectable } from '@nestjs/common';
import type { Transaction } from '../../../platform/database/unit-of-work';
import type { IntegrationRecord, IntegrationStore } from '../application/integration-store';
import type { IntegrationStatus } from '../domain/integration';

interface Row {
  id: string;
  principal_id: string;
  name: string;
  owner_contact: string;
  purpose: string;
  status: IntegrationStatus;
  version: number;
}

const COLUMNS = 'id, principal_id, name, owner_contact, purpose, status, version';

function toRecord(row: Row): IntegrationRecord {
  return { id: row.id, principalId: row.principal_id, name: row.name, ownerContact: row.owner_contact, purpose: row.purpose, status: row.status, version: row.version };
}

/** `api.integration` in plain parameterised SQL. */
@Injectable()
export class PgIntegrationStore implements IntegrationStore {
  async insert(tx: Transaction, record: IntegrationRecord, actorId: string, at: Date): Promise<void> {
    await tx.query(
      `INSERT INTO api.integration (id, name, principal_id, owner_contact, purpose, status, created_at, created_by, updated_at, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $7, $8)`,
      [record.id, record.name, record.principalId, record.ownerContact, record.purpose, record.status, at, actorId],
    );
  }

  async update(tx: Transaction, id: string, change: { readonly ownerContact: string; readonly purpose: string; readonly status: IntegrationStatus }, actorId: string, at: Date): Promise<void> {
    await tx.query('UPDATE api.integration SET version = version + 1, owner_contact = $2, purpose = $3, status = $4, updated_at = $5, updated_by = $6 WHERE id = $1', [id, change.ownerContact, change.purpose, change.status, at, actorId]);
  }

  async find(tx: Transaction, id: string, lock: boolean): Promise<IntegrationRecord | null> {
    const { rows } = await tx.query<Row>(`SELECT ${COLUMNS} FROM api.integration WHERE id = $1 AND deleted_at IS NULL${lock ? ' FOR UPDATE' : ''}`, [id]);
    return rows[0] === undefined ? null : toRecord(rows[0]);
  }

  async all(tx: Transaction, limit: number): Promise<IntegrationRecord[]> {
    const { rows } = await tx.query<Row>(`SELECT ${COLUMNS} FROM api.integration WHERE deleted_at IS NULL ORDER BY id LIMIT $1`, [limit]);
    return rows.map(toRecord);
  }

  async nameTaken(tx: Transaction, name: string, exceptId: string | null): Promise<boolean> {
    const { rows } = await tx.query('SELECT 1 FROM api.integration WHERE lower(btrim(name)) = lower(btrim($1)) AND deleted_at IS NULL AND ($2::uuid IS NULL OR id <> $2)', [name, exceptId]);
    return rows.length > 0;
  }
}
