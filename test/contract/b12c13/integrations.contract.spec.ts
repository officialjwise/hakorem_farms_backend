import { randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { contractSchema } from '../../support/contract-schemas';
import { consoleGet, consolePatch, consolePost, createUser, enrolAndLogin, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/** Integrations and API keys answer in the contract's shapes (FR-API-007, ADR-0112, 2.60.0); the secret only once. */
let database: TestDatabase;
let api: TestApp;
let owner: TestSession;
let roleId: string;

function expectShape(schema: string, body: unknown): void {
  const validate = contractSchema(schema);
  expect(validate(body), `${schema}: ${JSON.stringify(validate.errors)}`).toBe(true);
}

beforeAll(async () => {
  database = await createTestDatabase();
  const clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '43200' } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }));
  const admin = database.pool('admin');
  const branchId = (await admin.query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  roleId = randomUUID();
  await admin.query("INSERT INTO iam.role (id, code, name, created_by, updated_by) VALUES ($1, 'INTEGRATION_READER', 'Integration reader', $2, $2)", [roleId, SYSTEM_PRINCIPAL]);
  await admin.query("INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by) VALUES ($1, 'mdm.product.read', $2, $2)", [roleId, SYSTEM_PRINCIPAL]);
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Kwabena Owusu', grants: [{ role: 'OWNER', branchId }] }), () => clock.now());
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('integrations and API keys in the contract shapes', () => {
  it('answers Integration, IntegrationPage, ApiCredentialSecret, ApiCredential and ApiCredentialPage', async () => {
    const created = await consolePost(api.server, owner, '/v1/integrations').send({ name: 'Hotel ordering portal', ownerContact: 'Hotel IT desk', purpose: 'Reads the catalogue', roleIds: [roleId] });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expectShape('Integration', created.body);
    expectShape('IntegrationPage', (await consoleGet(api.server, owner, '/v1/integrations')).body);
    const changed = await consolePatch(api.server, owner, `/v1/integrations/${created.body.id as string}`).send({ version: 1, purpose: 'Reads the catalogue nightly' });
    expectShape('Integration', changed.body);
    const issued = await consolePost(api.server, owner, '/v1/iam/api-credentials').send({ integrationId: created.body.id, rateLimitPerMinute: 30 });
    expect(issued.status).toBe(201);
    expectShape('ApiCredentialSecret', issued.body);
    expectShape('ApiCredentialPage', (await consoleGet(api.server, owner, '/v1/iam/api-credentials')).body);
    const revoked = await consolePost(api.server, owner, `/v1/iam/api-credentials/${issued.body.credential.id as string}/revoke`).send({ reason: 'Contract check' });
    expectShape('ApiCredential', revoked.body);
    expectShape('Integration', (await consolePost(api.server, owner, `/v1/integrations/${created.body.id as string}/suspend`).send({ reason: 'Contract check' })).body);
  });
});
