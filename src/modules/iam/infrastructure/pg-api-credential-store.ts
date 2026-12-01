import { Injectable } from '@nestjs/common';
import type { Transaction } from '../../../platform/database/unit-of-work';
import type { ApiCredentialRecord, ApiCredentialStore, IntegrationGrant, PresentedKeyRecord } from '../application/api-credentials';
import type { ScopeRole } from '../domain/integration-scope';

interface CredentialRow {
  id: string;
  principal_id: string;
  key_prefix: string;
  expires_at: Date | null;
  last_used_at: Date | null;
  rate_limit_per_minute: number;
  revoked_at: Date | null;
  replaced_by_id: string | null;
  created_at: Date;
}

const CREDENTIAL_COLUMNS = 'c.id, c.principal_id, c.key_prefix, c.expires_at, c.last_used_at, c.rate_limit_per_minute, c.revoked_at, c.replaced_by_id, c.created_at';

function toRecord(row: CredentialRow): ApiCredentialRecord {
  return {
    id: row.id,
    principalId: row.principal_id,
    keyPrefix: row.key_prefix,
    expiresAt: row.expires_at,
    lastUsedAt: row.last_used_at,
    rateLimitPerMinute: row.rate_limit_per_minute,
    revokedAt: row.revoked_at,
    replacedById: row.replaced_by_id,
    createdAt: row.created_at,
  };
}

/** Integrations' principals, grants and keys, in IAM's own schema, in the caller's transaction (ADR-0008). */
@Injectable()
export class PgApiCredentialStore implements ApiCredentialStore {
  async insertPrincipal(tx: Transaction, id: string, displayName: string, actorId: string, at: Date): Promise<void> {
    await tx.query(
      `INSERT INTO iam.principal (id, kind, display_name, status, created_at, created_by, updated_at, updated_by) VALUES ($1, 'API_KEY', $2, 'ACTIVE', $3, $4, $3, $4)`,
      [id, displayName, at, actorId],
    );
  }

  async setPrincipalStatus(tx: Transaction, id: string, status: 'ACTIVE' | 'DISABLED', actorId: string, at: Date): Promise<void> {
    await tx.query(`UPDATE iam.principal SET version = version + 1, status = $2, updated_at = $3, updated_by = $4 WHERE id = $1 AND kind = 'API_KEY'`, [id, status, at, actorId]);
  }

  async principalKind(tx: Transaction, id: string): Promise<string | null> {
    const { rows } = await tx.query<{ kind: string }>('SELECT kind FROM iam.principal WHERE id = $1 AND deleted_at IS NULL', [id]);
    return rows[0]?.kind ?? null;
  }

  async scopeRoles(tx: Transaction, roleIds: readonly string[]): Promise<ScopeRole[]> {
    const { rows } = await tx.query<{ id: string; code: string; requires_totp: boolean; permissions: { code: string; requiresStepUp: boolean }[] }>(
      `SELECT r.id, r.code, r.requires_totp,
              COALESCE(jsonb_agg(jsonb_build_object('code', p.code, 'requiresStepUp', p.requires_step_up) ORDER BY p.code) FILTER (WHERE p.code IS NOT NULL), '[]'::jsonb) AS permissions
         FROM iam.role r
         LEFT JOIN iam.role_permission rp ON rp.role_id = r.id AND rp.deleted_at IS NULL
         LEFT JOIN iam.permission p ON p.code = rp.permission_code
        WHERE r.id = ANY($1::uuid[]) AND r.deleted_at IS NULL
        GROUP BY r.id, r.code, r.requires_totp`,
      [roleIds],
    );
    return rows.map((row) => ({ id: row.id, code: row.code, requiresTotp: row.requires_totp, permissions: row.permissions }));
  }

  async grantsOf(tx: Transaction, principalIds: readonly string[], at: Date): Promise<IntegrationGrant[]> {
    const { rows } = await tx.query<{ principal_id: string; role_id: string; code: string; branch_id: string }>(
      `SELECT g.principal_id, g.role_id, r.code, g.branch_id
         FROM iam.role_grant g JOIN iam.role r ON r.id = g.role_id
        WHERE g.principal_id = ANY($1::uuid[]) AND g.location_id IS NULL AND g.deleted_at IS NULL AND g.valid_from <= $2
          AND (g.valid_to IS NULL OR g.valid_to > $2) AND r.deleted_at IS NULL
        ORDER BY g.principal_id, r.code, g.branch_id`,
      [principalIds, at],
    );
    return rows.map((row) => ({ principalId: row.principal_id, roleId: row.role_id, roleCode: row.code, branchId: row.branch_id }));
  }

  async insertGrant(tx: Transaction, grant: { readonly id: string; readonly principalId: string; readonly roleId: string; readonly branchId: string }, actorId: string, at: Date): Promise<void> {
    await tx.query(
      `INSERT INTO iam.role_grant (id, principal_id, role_id, branch_id, location_id, valid_from, created_at, created_by, updated_at, updated_by)
       VALUES ($1, $2, $3, $4, NULL, $5, $5, $6, $5, $6)`,
      [grant.id, grant.principalId, grant.roleId, grant.branchId, at, actorId],
    );
  }

  async endGrant(tx: Transaction, principalId: string, roleId: string, branchId: string, reason: string, actorId: string, at: Date): Promise<void> {
    await tx.query(
      `UPDATE iam.role_grant SET version = version + 1, deleted_at = $5, deleted_by = $6, delete_reason = $4, updated_at = $5, updated_by = $6
        WHERE principal_id = $1 AND role_id = $2 AND branch_id = $3 AND location_id IS NULL AND deleted_at IS NULL`,
      [principalId, roleId, branchId, reason, at, actorId],
    );
  }

  async insertCredential(tx: Transaction, row: ApiCredentialRecord & { readonly keyHash: Buffer }, actorId: string): Promise<void> {
    await tx.query(
      `INSERT INTO iam.api_credential (id, principal_id, key_prefix, key_hash, expires_at, rate_limit_per_minute, created_at, created_by, updated_at, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $7, $8)`,
      [row.id, row.principalId, row.keyPrefix, row.keyHash, row.expiresAt, row.rateLimitPerMinute, row.createdAt, actorId],
    );
  }

  async credential(tx: Transaction, id: string, lock: boolean): Promise<ApiCredentialRecord | null> {
    const { rows } = await tx.query<CredentialRow>(`SELECT ${CREDENTIAL_COLUMNS} FROM iam.api_credential c WHERE c.id = $1 AND c.deleted_at IS NULL${lock ? ' FOR UPDATE' : ''}`, [id]);
    return rows[0] === undefined ? null : toRecord(rows[0]);
  }

  async byPrefix(tx: Transaction, prefix: string): Promise<PresentedKeyRecord | null> {
    const { rows } = await tx.query<CredentialRow & { key_hash: Buffer; principal_active: boolean; display_name: string }>(
      `SELECT ${CREDENTIAL_COLUMNS}, c.key_hash, (p.status = 'ACTIVE' AND p.deleted_at IS NULL) AS principal_active, p.display_name
         FROM iam.api_credential c JOIN iam.principal p ON p.id = c.principal_id
        WHERE c.key_prefix = $1 AND c.deleted_at IS NULL`,
      [prefix],
    );
    const row = rows[0];
    return row === undefined ? null : { ...toRecord(row), keyHash: row.key_hash, principalActive: row.principal_active, displayName: row.display_name };
  }

  async endCredential(tx: Transaction, id: string, end: { readonly at: Date; readonly reason: string; readonly replacedById: string | null }, actorId: string, now: Date): Promise<void> {
    await tx.query(
      `UPDATE iam.api_credential
          SET version = version + 1, revoked_at = LEAST(COALESCE(revoked_at, $2), $2), revoked_by = COALESCE(revoked_by, $5), revoke_reason = COALESCE(revoke_reason, $3),
              replaced_by_id = COALESCE(replaced_by_id, $4), updated_at = $6, updated_by = $5
        WHERE id = $1`,
      [id, end.at, end.reason, end.replacedById, actorId, now],
    );
  }

  async touch(tx: Transaction, id: string, at: Date): Promise<void> {
    await tx.query('UPDATE iam.api_credential SET version = version + 1, last_used_at = $2 WHERE id = $1 AND (last_used_at IS NULL OR last_used_at < $2)', [id, at]);
  }

  async page(tx: Transaction, principalIds: readonly string[], afterId: string | null, limit: number): Promise<ApiCredentialRecord[]> {
    const { rows } = await tx.query<CredentialRow>(
      `SELECT ${CREDENTIAL_COLUMNS} FROM iam.api_credential c
        WHERE c.principal_id = ANY($1::uuid[]) AND c.deleted_at IS NULL AND ($2::uuid IS NULL OR c.id < $2)
        ORDER BY c.id DESC LIMIT $3`,
      [principalIds, afterId, limit],
    );
    return rows.map(toRecord);
  }

  async counts(tx: Transaction, principalIds: readonly string[], at: Date): Promise<ReadonlyMap<string, number>> {
    const { rows } = await tx.query<{ principal_id: string; n: number }>(
      `SELECT c.principal_id, count(*)::int AS n FROM iam.api_credential c
        WHERE c.principal_id = ANY($1::uuid[]) AND c.deleted_at IS NULL AND (c.revoked_at IS NULL OR c.revoked_at > $2) AND (c.expires_at IS NULL OR c.expires_at > $2)
        GROUP BY c.principal_id`,
      [principalIds, at],
    );
    return new Map(rows.map((r) => [r.principal_id, r.n]));
  }
}
