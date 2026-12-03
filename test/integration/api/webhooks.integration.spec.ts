import { createServer, request as httpRequest, type IncomingHttpHeaders, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import { ManualClock, toBusinessDate } from '@hakorem/kernel';
import type { Logger } from 'pino';
import pino from 'pino';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WEBHOOK_STORE, WebhookSender, Webhooks, type AddressResolver, type WebhookRequest, type WebhookStore, type WebhookTransport } from '../../../src/modules/api';
import { IntegrationReach } from '../../../src/modules/api/application/integration-reach';
import { INTEGRATION_STORE, type IntegrationStore } from '../../../src/modules/api/application/integration-store';
import { verifySignature } from '../../../src/modules/api/domain/webhook-delivery';
import { HttpsWebhookTransport } from '../../../src/modules/api/infrastructure/https-webhook-transport';
import { ApiCredentials, Authoriser } from '../../../src/modules/iam';
import { ExceptionSweep } from '../../../src/modules/rpt';
import { AuditTrail } from '../../../src/platform/audit/audit-trail';
import { runAsSystem, runWithRequestContext, type Actor } from '../../../src/platform/context/request-context';
import type { KeyRing } from '../../../src/platform/crypto/key-ring';
import { UnitOfWork } from '../../../src/platform/database/unit-of-work';
import { DomainEvents, type DomainEvent } from '../../../src/platform/events/domain-events';
import { DISPATCHER_PRINCIPAL, OutboxDispatcher } from '../../../src/platform/events/outbox-dispatcher';
import { Cursors } from '../../../src/platform/http/cursor';
import { Idempotency } from '../../../src/platform/idempotency/idempotency';
import { KEY_RING } from '../../../src/platform/platform.module';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { stepUp } from '../../support/fin';
import { consoleGet, consolePatch, consolePost, createUser, enrolAndLogin, login, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type RoleCode, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * Outbound webhooks (B12 continued 14, FR-API-008 to FR-API-010, ADR-0113, A-437 to A-440): who manages them; a URL
 * that is not HTTPS or reaches an address that is not public refused at save and at send (DNS rebinding, abuse case
 * 80); a subscription never wider than its integration reads (abuse case 81); an event written to the outbox in its
 * business transaction and fanned out once; each delivery signed over its time and raw body so a receiver verifies it
 * and refuses a replay; retried with backoff to a dead letter and redelivered by a person with the same ids (abuse case
 * 82); the signing secret shown once and never in a log line, an audit row or a stored answer. No live third party: the
 * receiver is a local HTTP server, and the transport is the production one talking plain HTTP to it.
 */
const SCHEDULER = { kind: 'SYSTEM', principalId: SYSTEM_PRINCIPAL } as const;
const PUBLIC_A = '203.0.113.10';
const PUBLIC_B = '203.0.113.20';
const silent: Logger = pino({ level: 'silent' });

let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let owner: TestSession & { readonly secret: Buffer };
let manager: TestSession & { readonly secret: Buffer };
let managerId: string;
let branchId: string;
let otherBranchId: string;
let ordersRoleId: string;
let integrationId: string;
const wrong = new Map<string, TestSession>();
const secrets: string[] = [];
const admin = () => database.pool('admin');
const post = (session: TestSession, path: string, body: object, key = randomUUID()) => consolePost(api.server, session, `/v1${path}`, key).send(body);

/** The local receiver: records every request with its raw body, and answers the next scripted status (200 by default). */
const received: { headers: IncomingHttpHeaders; body: string }[] = [];
const answers: number[] = [];
let receiver: HttpServer;
let receiverPort: number;

/** The names the fake resolver answers, changed by a test between save and send (DNS rebinding). */
const dns = new Map<string, string[]>();
const resolver: AddressResolver = { resolve: async (host) => dns.get(host) ?? [] };
/** The addresses the sender asked the transport to connect to: always the one it checked. */
const connectedTo: { address: string; host: string; port: number; path: string }[] = [];
const transport: WebhookTransport = {
  post: (request: WebhookRequest) => {
    connectedTo.push({ address: request.address, host: request.host, port: request.port, path: request.path });
    // The production transport, pinned to the local receiver instead of the checked public address.
    return new HttpsWebhookTransport(2_000, httpRequest).post({ ...request, address: '127.0.0.1', port: receiverPort });
  },
};
const logLines: Record<string, unknown>[] = [];
const recordingLogger: Logger = pino({ level: 'info' }, { write: (line: string) => logLines.push(JSON.parse(line) as Record<string, unknown>) });

let sender: WebhookSender;
let webhooks: Webhooks;
let dispatcher: OutboxDispatcher;
let workerUow: UnitOfWork;

const sweep = () => runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => api.app.get(ExceptionSweep).run());
const items = async (sourceKind: string) =>
  (await admin().query('SELECT kind, source_kind, severity, abuse_cases, details FROM rpt.exception_item WHERE source_kind = $1 ORDER BY raised_at, id', [sourceKind])).rows;
const send = () => runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => sender.run(SCHEDULER));
const dispatch = async () => {
  for (let pass = 0; pass < 10; pass += 1) {
    const outcome = await runAsSystem(DISPATCHER_PRINCIPAL, randomUUID(), () => dispatcher.dispatchOnce());
    if (outcome.delivered + outcome.failed + outcome.dead === 0) return;
  }
};
const publish = (event: DomainEvent) =>
  runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Order desk' }, randomUUID(), () => api.app.get(UnitOfWork).run({ isolation: 'serializable' }, (tx) => api.app.get(DomainEvents).publish(tx, event)));
const orderPlaced = (branch: string): DomainEvent => {
  const orderId = randomUUID();
  return {
    type: 'ord.OrderPlaced',
    subjectType: 'SalesOrder',
    subjectId: orderId,
    branchId: branch,
    // contactPhone is not an OrderPlaced field: it stands for any field the catalogue does not name (A-438).
    payload: { orderId, orderNo: 'SO-DDW-000417', channel: 'WHOLESALE', branchId: branch, customerId: null, paymentTerms: 'CREDIT', estimatedTotalPesewas: 1_250_000, placedAt: clock.now().toISOString(), contactPhone: '+233240000417' },
  };
};
const managerActor = (): Actor => ({ principalId: managerId, kind: 'USER', displayName: 'Akosua Boateng', realm: 'STAFF', sessionId: manager.sessionId, steppedUpAt: clock.now() });
/** The service called as the Manager would call it through HTTP, with a resolver the test controls. */
const asManager = <T>(fn: (actor: Actor) => Promise<T>): Promise<T> => {
  const actor = managerActor();
  return runWithRequestContext({ correlationId: randomUUID(), ip: null, userAgent: null, actor }, () => fn(actor));
};
const delivery = async (id: string) => (await admin().query('SELECT status, attempts, next_attempt_at, last_error, last_response_status FROM api.webhook_delivery WHERE id = $1', [id])).rows[0];

async function makeRole(code: string, permissions: readonly string[]): Promise<string> {
  const id = randomUUID();
  await admin().query('INSERT INTO iam.role (id, code, name, created_by, updated_by) VALUES ($1, $2, $2, $3, $3)', [id, code, SYSTEM_PRINCIPAL]);
  for (const permission of permissions) {
    await admin().query('INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by) VALUES ($1, $2, $3, $3)', [id, permission, SYSTEM_PRINCIPAL]);
  }
  return id;
}

async function endpoint(url: string, eventTypes: readonly string[] = ['ord.OrderPlaced']) {
  const response = await post(manager, `/integrations/${integrationId}/webhook-endpoints`, { url, eventTypes });
  if (response.status === 201) secrets.push(response.body.signingSecret as string);
  return response;
}

/**
 * How far this file's clock runs: the eight attempts' backoff waits out 15 h 27 min, and the file goes on past it. The
 * whole file stays inside one business day, or a URL refused before midnight is missing from the report read after it
 * (abuse case 80 lost from the last test when the file started between about 08:08 and 08:19 UTC).
 */
const FILE_DAY_ROOM_MS = 18 * 60 * 60_000;

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime(Date.now(), FILE_DAY_ROOM_MS));
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '864000' } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }));
  branchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  otherBranchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code <> 'DDW' AND status = 'ACTIVE' ORDER BY code LIMIT 1")).rows[0]!.id;
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Ama Owusu', grants: [{ role: 'OWNER', branchId }, { role: 'OWNER', branchId: otherBranchId }] }), () => clock.now());
  const managerUser = await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId }] });
  managerId = managerUser.principalId;
  manager = await enrolAndLogin(api.server, managerUser, () => clock.now());
  wrong.set('ACCOUNTANT', await enrolAndLogin(api.server, await createUser(database, { name: 'Wrong accountant', grants: [{ role: 'ACCOUNTANT', branchId }] }), () => clock.now()));
  for (const role of ['STOREKEEPER', 'CASHIER', 'SALES', 'DRIVER'] as const satisfies readonly RoleCode[]) {
    wrong.set(role, await login(api.server, await createUser(database, { name: `Wrong ${role.toLowerCase()}`, grants: [{ role, branchId }] })));
  }
  ordersRoleId = await makeRole('INTEGRATION_ORDERS', ['ord.order.read']);
  await stepUp(api.server, manager, clock);
  await stepUp(api.server, owner, clock);
  const created = await post(manager, '/integrations', { name: 'Funeral caterer ERP', ownerContact: 'ERP on-call, it@caterer.example', purpose: 'Receives wholesale orders as they are placed', roleIds: [ordersRoleId], branchIds: [branchId] });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  integrationId = created.body.id as string;

  receiver = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      received.push({ headers: req.headers, body: Buffer.concat(chunks).toString('utf8') });
      res.statusCode = answers.shift() ?? 200;
      res.end('ok');
    });
  });
  await new Promise<void>((resolve) => receiver.listen(0, '127.0.0.1', resolve));
  receiverPort = (receiver.address() as AddressInfo).port;

  workerUow = new UnitOfWork(database.pool('worker'), silent, undefined, clock);
  dispatcher = new OutboxDispatcher(workerUow, api.app.get(DomainEvents), clock, silent, { maxAttempts: 5, backoffBaseMs: 1_000, backoffMaxMs: 10_000, batchSize: 200 });
  const store = api.app.get<WebhookStore>(WEBHOOK_STORE);
  const keyRing = api.app.get<KeyRing>(KEY_RING);
  sender = new WebhookSender(workerUow, store, api.app.get(Authoriser), resolver, transport, api.app.get(DomainEvents), api.app.get(AuditTrail), keyRing, clock, recordingLogger, () => 0);
  webhooks = new Webhooks(
    api.app.get(UnitOfWork),
    store,
    new IntegrationReach(api.app.get<IntegrationStore>(INTEGRATION_STORE), api.app.get(ApiCredentials), api.app.get(Authoriser)),
    api.app.get(Authoriser),
    resolver,
    api.app.get(Idempotency),
    api.app.get(AuditTrail),
    keyRing,
    api.app.get(Cursors),
    clock,
  );
});

afterAll(async () => {
  await new Promise((resolve) => receiver?.close(resolve));
  await api?.close();
  await database?.drop();
});

describe('who manages webhooks', () => {
  it('refuses every role but the Owner and the Manager, on every operation, and writes nothing', async () => {
    for (const [role, session] of wrong) {
      expect((await consoleGet(api.server, session, '/v1/integrations/event-types')).status, role).toBe(403);
      expect((await consoleGet(api.server, session, `/v1/integrations/${integrationId}/webhook-endpoints`)).status, role).toBe(403);
      expect((await consoleGet(api.server, session, '/v1/webhook-deliveries')).status, role).toBe(403);
      expect((await post(session, `/integrations/${integrationId}/webhook-endpoints`, { url: `https://${PUBLIC_A}/hooks`, eventTypes: ['ord.OrderPlaced'] })).status, role).toBe(403);
      expect((await consolePatch(api.server, session, `/v1/webhook-endpoints/${randomUUID()}`).send({ version: 1, status: 'PAUSED' })).status, role).toBe(403);
      expect((await post(session, `/webhook-endpoints/${randomUUID()}/test`, {})).status, role).toBe(403);
      expect((await post(session, `/webhook-deliveries/${randomUUID()}/redeliver`, {})).status, role).toBe(403);
    }
    expect((await admin().query('SELECT count(*)::int AS n FROM api.webhook_endpoint')).rows[0].n).toBe(0);
  });

  it('asks a fresh step-up to add an endpoint, and lists the catalogue of events', async () => {
    clock.advanceBy(10 * 60_000);
    const stale = await endpoint(`https://${PUBLIC_A}/hooks`);
    expect(stale.status).toBe(403);
    expect(stale.body.error.code).toBe('STEP_UP_REQUIRED');
    await stepUp(api.server, manager, clock);
    await stepUp(api.server, owner, clock);
    const types = await consoleGet(api.server, manager, '/v1/integrations/event-types?limit=2');
    expect(types.status).toBe(200);
    expect(types.body.data).toEqual([
      { type: 'mdm.ProductChanged', version: 1, description: 'A product in the catalogue was created or changed', subscribable: true },
      { type: 'ord.OrderCompleted', version: 1, description: 'An order was completed and invoiced, at the counter or on delivery', subscribable: true },
    ]);
    const rest = await consoleGet(api.server, manager, `/v1/integrations/event-types?limit=25&cursor=${encodeURIComponent(types.body.page.nextCursor as string)}`);
    expect(rest.body.data.map((t: { type: string }) => t.type)).toEqual(['ord.OrderDispatched', 'ord.OrderPlaced', 'pay.PaymentCleared']);
  });
});

describe('a URL that is not HTTPS or not public is refused when saved (FR-API-010, abuse case 80)', () => {
  it('refuses http, loopback, an internal name and the metadata address with 422, naming the rule, and saves nothing', async () => {
    const cases: [string, string][] = [
      ['http://example.com/hook', 'NOT_HTTPS'],
      ['https://127.0.0.1/hook', 'LOOPBACK'],
      ['https://localhost/hook', 'INTERNAL_NAME'],
      ['https://169.254.169.254/latest/meta-data/', 'LINK_LOCAL'],
    ];
    for (const [url, problem] of cases) {
      const refused = await endpoint(url);
      expect(refused.status, url).toBe(422);
      expect(refused.body.error.code).toBe('WEBHOOK_URL_NOT_ALLOWED');
      expect(refused.body.error.details).toEqual([expect.objectContaining({ field: '/url', code: problem })]);
    }
    expect((await admin().query('SELECT count(*)::int AS n FROM api.webhook_endpoint')).rows[0].n).toBe(0);
  });

  it('refuses a host name that resolves to a private address (10.0.0.5), and reports every refusal', async () => {
    dns.set('erp.caterer.example', ['10.0.0.5']);
    await expect(asManager((actor) => webhooks.create(actor, integrationId, { url: 'https://erp.caterer.example/hooks', eventTypes: ['ord.OrderPlaced'] }, randomUUID()))).rejects.toMatchObject({ code: 'WEBHOOK_URL_NOT_ALLOWED', problem: 'PRIVATE' });
    await sweep();
    const refused = await items('WEBHOOK_URL_REFUSED');
    expect(refused.map((i) => [i.kind, i.severity, i.abuse_cases, (i.details as { problem: string }).problem]).sort((a, b) => String(a[3]).localeCompare(String(b[3])))).toEqual([
      ['AUTHORISATION_FAILURE', 'URGENT', [80], 'INTERNAL_NAME'],
      ['AUTHORISATION_FAILURE', 'URGENT', [80], 'LINK_LOCAL'],
      ['AUTHORISATION_FAILURE', 'URGENT', [80], 'LOOPBACK'],
      ['AUTHORISATION_FAILURE', 'URGENT', [80], 'NOT_HTTPS'],
      ['AUTHORISATION_FAILURE', 'URGENT', [80], 'PRIVATE'],
    ]);
  });
});

describe('a subscription is never wider than its integration reads (FR-API-008, A-438, abuse case 81)', () => {
  it('refuses an event the integration may not read and one the catalogue does not hold, naming each, and reports it', async () => {
    const wide = await endpoint(`https://${PUBLIC_A}/hooks`, ['ord.OrderPlaced', 'pay.PaymentCleared', 'aud.AnythingAtAll']);
    expect(wide.status).toBe(422);
    expect(wide.body.error.code).toBe('WEBHOOK_SCOPE_TOO_WIDE');
    expect(wide.body.error.details.map((d: { field: string; code: string }) => [d.field, d.code])).toEqual([
      ['/eventTypes/aud.AnythingAtAll', 'UNKNOWN_EVENT'],
      ['/eventTypes/pay.PaymentCleared', 'NOT_IN_SCOPE'],
    ]);
    expect((await admin().query('SELECT count(*)::int AS n FROM api.webhook_endpoint')).rows[0].n).toBe(0);
    await sweep();
    expect((await items('WEBHOOK_SCOPE_REFUSED')).map((i) => [i.kind, i.severity, i.abuse_cases])).toEqual([['PERMISSION_CHANGE', 'URGENT', [81]]]);
  });
});

let endpointId: string;

describe('an endpoint is saved with its secret shown once (FR-API-008)', () => {
  it('answers the signing secret once, keeps it sealed, and refuses a replay with WEBHOOK_SECRET_SHOWN_ONCE', async () => {
    const key = randomUUID();
    const created = await post(manager, `/integrations/${integrationId}/webhook-endpoints`, { url: `https://${PUBLIC_A}:8443/hooks/hakorem?team=orders`, eventTypes: ['ord.OrderPlaced'] }, key);
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    secrets.push(created.body.signingSecret as string);
    expect(created.body.signingSecret).toMatch(/^whsec_[A-Za-z0-9_-]{43}$/);
    expect(created.body.endpoint).toMatchObject({ integrationId, url: `https://${PUBLIC_A}:8443/hooks/hakorem?team=orders`, eventTypes: ['ord.OrderPlaced'], status: 'ACTIVE', lastDeliveryAt: null, failingSince: null, version: 1 });
    endpointId = created.body.endpoint.id as string;
    const replay = await post(manager, `/integrations/${integrationId}/webhook-endpoints`, { url: `https://${PUBLIC_A}:8443/hooks/hakorem?team=orders`, eventTypes: ['ord.OrderPlaced'] }, key);
    expect(replay.status).toBe(422);
    expect(replay.body.error.code).toBe('WEBHOOK_SECRET_SHOWN_ONCE');
    const listed = await consoleGet(api.server, manager, `/v1/integrations/${integrationId}/webhook-endpoints`);
    expect(listed.body.data).toHaveLength(1);
    expect(JSON.stringify(listed.body)).not.toContain(created.body.signingSecret);
    const stored = (await admin().query<{ secret_enc: Buffer }>('SELECT secret_enc FROM api.webhook_endpoint WHERE id = $1', [endpointId])).rows[0]!;
    expect(stored.secret_enc.toString('utf8')).not.toContain(created.body.signingSecret.slice(6, 20));
    expect((await consoleGet(api.server, manager, `/v1/integrations/${integrationId}`)).body.webhookEndpointCount).toBe(1);
    await sweep();
    expect((await items('WEBHOOK_ENDPOINT_SET')).map((i) => [i.kind, i.severity, i.abuse_cases, (i.details as { after: { host: string } }).after.host])).toEqual([['PERMISSION_CHANGE', 'REVIEW', [81], PUBLIC_A]]);
  });
});

describe('an event is written to the outbox with its business change and sent signed (FR-API-005, FR-API-008)', () => {
  it('writes nothing for a business transaction that rolls back, and one outbox delivery for one that commits', async () => {
    const event = orderPlaced(branchId);
    await expect(
      runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Order desk' }, randomUUID(), () =>
        api.app.get(UnitOfWork).run({ isolation: 'serializable' }, async (tx) => {
          await api.app.get(DomainEvents).publish(tx, event);
          throw new Error('the sale failed after its event');
        }),
      ),
    ).rejects.toThrow('the sale failed after its event');
    expect((await admin().query("SELECT count(*)::int AS n FROM platform.outbox_message WHERE subject_id = $1", [event.subjectId])).rows[0].n).toBe(0);
    const committed = await publish(event);
    expect((await admin().query("SELECT consumer FROM platform.outbox_delivery WHERE message_id = $1 AND consumer = 'api.webhooks'", [committed.id])).rows).toHaveLength(1);
  });

  it('delivers once, signed over its time and raw body, to the address it checked, with only the catalogue fields', async () => {
    received.length = 0;
    connectedTo.length = 0;
    const event = await publish(orderPlaced(branchId));
    // An order at a branch the integration does not reach is not sent to it.
    await publish(orderPlaced(otherBranchId));
    await dispatch();
    await dispatch();
    const rows = (await admin().query('SELECT id, outbox_message_ref, status FROM api.webhook_delivery WHERE endpoint_id = $1 ORDER BY id', [endpointId])).rows;
    expect(rows.map((r) => [r.outbox_message_ref, r.status])).toEqual([
      [expect.any(String), 'PENDING'],
      [event.id, 'PENDING'],
    ]);
    const pass = await send();
    expect(pass).toMatchObject({ claimed: 2, delivered: 2, failed: 0 });
    expect(connectedTo).toEqual([0, 1].map(() => ({ address: PUBLIC_A, host: PUBLIC_A, port: 8443, path: '/hooks/hakorem?team=orders' })));
    const mine = received.find((r) => r.headers['x-hakorem-event-id'] === event.id)!;
    expect(mine.headers['user-agent']).toBe('HaKorem-Webhooks/1');
    expect(mine.headers['x-hakorem-event-type']).toBe('ord.OrderPlaced');
    expect(mine.headers['x-hakorem-attempt']).toBe('1');
    expect(mine.headers['x-hakorem-delivery-id']).toBe(rows[1]!.id);
    // The receiver here listens on its own port; the Host header names the URL's host.
    expect(mine.headers['host']).toBe(`${PUBLIC_A}:${String(receiverPort)}`);
    const signature = mine.headers['x-hakorem-signature'] as string;
    const nowSeconds = Math.floor(clock.now().getTime() / 1000);
    expect(verifySignature(secrets.at(-1)!, signature, mine.body, nowSeconds)).toBe('VALID');
    expect(verifySignature(secrets.at(-1)!, signature, mine.body.replace('1250000', '1250001'), nowSeconds)).toBe('BAD_SIGNATURE');
    expect(verifySignature(secrets.at(-1)!, signature, mine.body, nowSeconds + 301)).toBe('STALE');
    const body = JSON.parse(mine.body) as { id: string; type: string; payload: Record<string, unknown> };
    expect(body).toMatchObject({ id: event.id, type: 'ord.OrderPlaced', branchId, subjectType: 'SalesOrder' });
    expect(body.payload).not.toHaveProperty('contactPhone');
    expect(body.payload).toMatchObject({ orderNo: 'SO-DDW-000417', estimatedTotalPesewas: 1_250_000 });
    expect(Object.keys(body)).not.toContain('actorId');
    expect((await admin().query('SELECT status FROM api.webhook_delivery WHERE endpoint_id = $1', [endpointId])).rows.every((r) => r.status === 'DELIVERED')).toBe(true);
    const listed = await consoleGet(api.server, manager, `/v1/integrations/${integrationId}/webhook-endpoints`);
    expect(listed.body.data[0].lastDeliveryAt).toBe(clock.now().toISOString());
    // The dispatcher's redelivery of the same event finds the inbox row: no second delivery.
    await dispatch();
    expect((await admin().query('SELECT count(*)::int AS n FROM api.webhook_delivery WHERE endpoint_id = $1', [endpointId])).rows[0].n).toBe(2);
    expect(await send()).toMatchObject({ claimed: 0 });
  });
});

describe('a failed delivery is retried with backoff, dead-lettered and redelivered by a person (FR-API-009, abuse case 82)', () => {
  it('attempts eight times at growing intervals, ends DEAD, is listed in the dead letter queue and publishes its death', async () => {
    received.length = 0;
    logLines.length = 0;
    const event = await publish(orderPlaced(branchId));
    await dispatch();
    const id = (await admin().query<{ id: string }>('SELECT id FROM api.webhook_delivery WHERE outbox_message_ref = $1', [event.id])).rows[0]!.id;
    const waits: number[] = [];
    for (let attempt = 1; attempt <= 8; attempt += 1) {
      answers.push(500);
      expect((await send()).claimed, `attempt ${String(attempt)}`).toBe(1);
      const row = await delivery(id);
      expect(row.attempts).toBe(attempt);
      if (attempt < 8) {
        expect(row.status).toBe('FAILED');
        waits.push(row.next_attempt_at.getTime() - clock.now().getTime());
        // Not due yet: nothing is sent before its time.
        expect((await send()).claimed).toBe(0);
        clock.advanceBy(row.next_attempt_at.getTime() - clock.now().getTime());
      }
    }
    expect(waits).toEqual([45_000, 225_000, 1_350_000, 5_400_000, 16_200_000, 16_200_000, 16_200_000]);
    expect(await delivery(id)).toMatchObject({ status: 'DEAD', attempts: 8, next_attempt_at: null, last_response_status: 500, last_error: 'The endpoint answered 500' });
    expect(received.map((r) => r.headers['x-hakorem-attempt'])).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    expect(new Set(received.map((r) => r.headers['x-hakorem-delivery-id']))).toEqual(new Set([id]));
    const dead = await consoleGet(api.server, manager, `/v1/webhook-deliveries?status=DEAD&endpointId=${endpointId}`);
    expect(dead.body.data).toEqual([expect.objectContaining({ id, status: 'DEAD', attempts: 8, eventId: event.id, lastResponseStatus: 500 })]);
    expect((await admin().query("SELECT payload FROM platform.outbox_message WHERE event_type = 'api.WebhookDeliveryDead' AND subject_id = $1", [id])).rows[0].payload).toMatchObject({ deliveryId: id, endpointId, attempts: 8 });
    // Every attempt is logged with its status and duration; never the URL, the body or the secret.
    const attempts = logLines.filter((l) => l['deliveryId'] === id);
    expect(attempts).toHaveLength(8);
    expect(attempts.every((l) => l['responseStatus'] === 500 && typeof l['durationMs'] === 'number')).toBe(true);
    expect(JSON.stringify(logLines)).not.toContain('team=orders');
  });

  it('redelivers only a dead delivery, with the same delivery id and event id, and reports the redelivery', async () => {
    // The retries took the clock a day on: managing an endpoint needs a fresh step-up again (A-439).
    await stepUp(api.server, manager, clock);
    await stepUp(api.server, owner, clock);
    const id = (await admin().query<{ id: string }>("SELECT id FROM api.webhook_delivery WHERE status = 'DEAD' AND endpoint_id = $1", [endpointId])).rows[0]!.id;
    const deliveredId = (await admin().query<{ id: string }>("SELECT id FROM api.webhook_delivery WHERE status = 'DELIVERED' AND endpoint_id = $1 LIMIT 1", [endpointId])).rows[0]!.id;
    const notDead = await post(manager, `/webhook-deliveries/${deliveredId}/redeliver`, {});
    expect(notDead.status).toBe(422);
    expect(notDead.body.error.code).toBe('INVALID_STATE_TRANSITION');
    received.length = 0;
    const again = await post(manager, `/webhook-deliveries/${id}/redeliver`, {});
    expect(again.status, JSON.stringify(again.body)).toBe(200);
    expect(again.body).toMatchObject({ id, status: 'PENDING', attempts: 8 });
    expect(await send()).toMatchObject({ claimed: 1, delivered: 1 });
    expect(received.map((r) => [r.headers['x-hakorem-delivery-id'], r.headers['x-hakorem-attempt']])).toEqual([[id, '9']]);
    expect(await delivery(id)).toMatchObject({ status: 'DELIVERED', attempts: 9 });
    await sweep();
    expect((await items('WEBHOOK_REDELIVERED')).map((i) => [i.kind, i.severity, i.abuse_cases])).toEqual([['BULK_EXPORT', 'REVIEW', [82]]]);
  });

  it('sends a signed test event on request, carrying no business data', async () => {
    received.length = 0;
    const test = await post(manager, `/webhook-endpoints/${endpointId}/test`, {});
    expect(test.status, JSON.stringify(test.body)).toBe(200);
    expect(test.body).toMatchObject({ endpointId, eventType: 'api.WebhookTest', status: 'PENDING', attempts: 0 });
    await send();
    expect(received).toHaveLength(1);
    expect(verifySignature(secrets.at(-1)!, received[0]!.headers['x-hakorem-signature'] as string, received[0]!.body, Math.floor(clock.now().getTime() / 1000))).toBe('VALID');
    expect(JSON.parse(received[0]!.body)).toMatchObject({ type: 'api.WebhookTest', payload: { message: 'A test event from HaKorem Farms. No business data.' } });
  });
});

describe('a URL is checked again at send: DNS rebinding (FR-API-010, abuse case 80)', () => {
  it('sends nothing to a name that now resolves to a private address, disables the endpoint and reports it', async () => {
    await stepUp(api.server, manager, clock);
    dns.set('erp.caterer.example', [PUBLIC_B]);
    const created = await asManager((actor) => webhooks.create(actor, integrationId, { url: 'https://erp.caterer.example/hooks', eventTypes: ['ord.OrderPlaced'] }, randomUUID()));
    secrets.push(created.body.signingSecret);
    const rebound = created.body.endpoint.id;
    // Only the new endpoint is left to take events: the first is paused by its manager.
    const first = await consolePatch(api.server, manager, `/v1/webhook-endpoints/${endpointId}`).send({ version: 1, status: 'PAUSED' });
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(first.body).toMatchObject({ status: 'PAUSED', version: 2 });
    await publish(orderPlaced(branchId));
    await dispatch();
    dns.set('erp.caterer.example', ['10.0.0.5']);
    received.length = 0;
    connectedTo.length = 0;
    expect(await send()).toMatchObject({ claimed: 1, refused: 1, delivered: 0 });
    expect(received).toHaveLength(0);
    expect(connectedTo).toHaveLength(0);
    const after = (await admin().query('SELECT status, failing_since FROM api.webhook_endpoint WHERE id = $1', [rebound])).rows[0];
    expect(after.status).toBe('DISABLED_FAILING');
    expect(after.failing_since).toEqual(clock.now());
    expect((await admin().query('SELECT status, attempts, last_error FROM api.webhook_delivery WHERE endpoint_id = $1', [rebound])).rows).toEqual([{ status: 'FAILED', attempts: 1, last_error: 'Refused before sending: PRIVATE' }]);
    // A disabled endpoint's deliveries wait: nothing is claimed for it.
    clock.advanceBy(10 * 60_000);
    expect((await send()).claimed).toBe(0);
    await sweep();
    expect((await items('WEBHOOK_URL_REFUSED')).filter((i) => (i.details as { stage: string }).stage === 'SEND').map((i) => [i.kind, i.severity, i.abuse_cases, (i.details as { host: string }).host])).toEqual([
      ['AUTHORISATION_FAILURE', 'URGENT', [80], 'erp.caterer.example'],
    ]);
  });

  it('withholds an event the integration may no longer read, without sending it', async () => {
    await stepUp(api.server, manager, clock);
    const reenabled = await consolePatch(api.server, manager, `/v1/webhook-endpoints/${endpointId}`).send({ version: 2, status: 'ACTIVE' });
    expect(reenabled.status).toBe(200);
    await publish(orderPlaced(branchId));
    await dispatch();
    await admin().query("UPDATE iam.role_permission SET deleted_at = now(), deleted_by = $2, delete_reason = 'Narrowed in a test' WHERE role_id = $1", [ordersRoleId, SYSTEM_PRINCIPAL]);
    received.length = 0;
    await send();
    expect(received).toHaveLength(0);
    expect((await admin().query("SELECT status, last_error FROM api.webhook_delivery WHERE endpoint_id = $1 AND status <> 'DELIVERED'", [endpointId])).rows).toEqual([
      { status: 'DEAD', last_error: 'Refused before sending: the integration may no longer read this event' },
    ]);
    await admin().query('UPDATE iam.role_permission SET deleted_at = NULL, deleted_by = NULL, delete_reason = NULL WHERE role_id = $1', [ordersRoleId]);
  });
});

describe('an endpoint is seen only by someone who reaches its integration', () => {
  it('answers 404 alike for an integration across a branch the Manager does not hold, and lists none of its deliveries', async () => {
    await stepUp(api.server, manager, clock);
    await stepUp(api.server, owner, clock);
    const wide = await post(owner, '/integrations', { name: 'Two-branch ERP', ownerContact: 'ERP on-call, it@caterer.example', purpose: 'Orders at both shops', roleIds: [ordersRoleId], branchIds: [branchId, otherBranchId] });
    expect(wide.status, JSON.stringify(wide.body)).toBe(201);
    const created = await post(owner, `/integrations/${wide.body.id as string}/webhook-endpoints`, { url: `https://${PUBLIC_B}/both`, eventTypes: ['ord.OrderPlaced'] });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    secrets.push(created.body.signingSecret as string);
    expect((await consoleGet(api.server, manager, `/v1/integrations/${wide.body.id as string}/webhook-endpoints`)).status).toBe(404);
    expect((await consoleGet(api.server, manager, `/v1/integrations/${randomUUID()}/webhook-endpoints`)).status).toBe(404);
    expect((await consolePatch(api.server, manager, `/v1/webhook-endpoints/${created.body.endpoint.id as string}`).send({ version: 1, status: 'PAUSED' })).status).toBe(404);
    await publish(orderPlaced(otherBranchId));
    await dispatch();
    const listed = await consoleGet(api.server, manager, '/v1/webhook-deliveries?limit=100');
    expect(listed.body.data.some((d: { endpointId: string }) => d.endpointId === created.body.endpoint.id)).toBe(false);
    expect((await consoleGet(api.server, owner, `/v1/webhook-deliveries?endpointId=${created.body.endpoint.id as string}`)).body.data).toHaveLength(1);
  });
});

describe('the signing secret is never kept in the clear', () => {
  it('appears in no log line, audit row, stored answer or outbox payload', async () => {
    const everything = [
      JSON.stringify(api.logLines()),
      JSON.stringify(logLines),
      JSON.stringify((await admin().query('SELECT before, after, metadata FROM platform.audit_event')).rows),
      JSON.stringify((await admin().query('SELECT response_body FROM platform.idempotency_key')).rows),
      JSON.stringify((await admin().query('SELECT payload FROM platform.outbox_message')).rows),
      JSON.stringify((await admin().query('SELECT body FROM api.webhook_delivery')).rows),
    ].join('\n');
    expect(secrets.length).toBe(3);
    for (const secret of secrets) expect(everything).not.toContain(secret.slice(6));
  });

  it('puts abuse cases 80, 81 and 82 on the Owner\'s daily exception report', async () => {
    await sweep();
    const report = await consoleGet(api.server, owner, `/v1/exceptions/daily-report?date=${toBusinessDate(clock.now())}`);
    const cases = new Set((report.body.items as { abuseCases: number[] }[]).flatMap((i) => i.abuseCases));
    for (const n of [80, 81, 82]) expect(cases.has(n), `case ${String(n)}`).toBe(true);
  });
});
