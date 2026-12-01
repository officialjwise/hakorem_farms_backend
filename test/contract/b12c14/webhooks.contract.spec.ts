import { randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { contractSchema } from '../../support/contract-schemas';
import { consoleGet, consolePatch, consolePost, createUser, enrolAndLogin, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/** Outbound webhooks answer in the contract's shapes (FR-API-008 to FR-API-010, ADR-0113, 2.61.0); the secret only once. */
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
  await admin.query("INSERT INTO iam.role (id, code, name, created_by, updated_by) VALUES ($1, 'INTEGRATION_CATALOGUE_HOOKS', 'Catalogue hooks', $2, $2)", [roleId, SYSTEM_PRINCIPAL]);
  await admin.query("INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by) VALUES ($1, 'mdm.product.read', $2, $2)", [roleId, SYSTEM_PRINCIPAL]);
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Yaw Mensah', grants: [{ role: 'OWNER', branchId }] }), () => clock.now());
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('webhooks in the contract shapes', () => {
  it('answers EventTypePage, WebhookEndpointCreated, WebhookEndpoint(Page), WebhookDelivery(Page), and the refusals in the error envelope', async () => {
    expectShape('EventTypePage', (await consoleGet(api.server, owner, '/v1/integrations/event-types')).body);
    const integration = await consolePost(api.server, owner, '/v1/integrations').send({ name: 'Chop bar menu board', ownerContact: 'Menu board support', purpose: 'Shows the catalogue', roleIds: [roleId] });
    expect(integration.status, JSON.stringify(integration.body)).toBe(201);
    const id = integration.body.id as string;
    const created = await consolePost(api.server, owner, `/v1/integrations/${id}/webhook-endpoints`).send({ url: 'https://203.0.113.30/menu/hooks', eventTypes: ['mdm.ProductChanged'] });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expectShape('WebhookEndpointCreated', created.body);
    expectShape('WebhookEndpointPage', (await consoleGet(api.server, owner, `/v1/integrations/${id}/webhook-endpoints`)).body);
    const tested = await consolePost(api.server, owner, `/v1/webhook-endpoints/${created.body.endpoint.id as string}/test`).send({});
    expect(tested.status).toBe(200);
    expectShape('WebhookDelivery', tested.body);
    expectShape('WebhookDeliveryPage', (await consoleGet(api.server, owner, '/v1/webhook-deliveries?status=PENDING')).body);
    const paused = await consolePatch(api.server, owner, `/v1/webhook-endpoints/${created.body.endpoint.id as string}`).send({ version: 1, status: 'PAUSED' });
    expectShape('WebhookEndpoint', paused.body);
    const refused = await consolePost(api.server, owner, `/v1/integrations/${id}/webhook-endpoints`).send({ url: 'https://10.0.0.5/hooks', eventTypes: ['mdm.ProductChanged'] });
    expect(refused.status).toBe(422);
    expectShape('Error', refused.body);
    const wide = await consolePost(api.server, owner, `/v1/integrations/${id}/webhook-endpoints`).send({ url: 'https://203.0.113.30/menu/hooks', eventTypes: ['pay.PaymentCleared'] });
    expect(wide.body.error.code).toBe('WEBHOOK_SCOPE_TOO_WIDE');
    expectShape('Error', wide.body);
    const redeliver = await consolePost(api.server, owner, `/v1/webhook-deliveries/${tested.body.id as string}/redeliver`).send({});
    expect(redeliver.status).toBe(422);
    expectShape('Error', redeliver.body);
  });
});
