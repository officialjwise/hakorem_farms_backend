import type { INestApplicationContext } from '@nestjs/common';
import type pg from 'pg';
import { Integrations, Webhooks } from '../modules/api';
import { RoleAdmin } from '../modules/iam';
import { PG_POOL } from '../platform/platform.module';
import { SeedStaff } from './seed-staff';
import type { ServiceSeedUnit } from './seed-unit';

const key = (...parts: string[]): string => `seed:api:${parts.join(':')}`;
/** The idempotency keys the services take are UUIDs: each seed step derives a fixed one from its name. */
const uuidOf = (name: string): string => {
  const hex = Buffer.from(name).toString('hex').padEnd(32, '0').slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

/** The seeded integration: invented, reading the catalogue and stock for the farm's website (B12 continued 13). */
export const SEED_INTEGRATION = {
  roleCode: 'INTEGRATION_CATALOGUE',
  roleName: 'Integration: catalogue and stock reader',
  permissions: ['inv.stock.read', 'mdm.product.read'],
  name: 'Website stock widget',
  ownerContact: 'Web agency on-call, support@webagency.example',
  purpose: 'Shows the catalogue and what is in stock on the farm website',
} as const;

/**
 * The integrations slice (B12 continued 13, FR-API-007, ADR-0112): one integration with a read-only role, made by the
 * Owner through the services, and one key issued and revoked at once, its secret never kept: the seeded farm has an API
 * client with no usable secret (the opener's rule: never seed a password, token or key). The Owner issues a real key
 * from the console when one is needed.
 */
export function farmSeedApi(): ServiceSeedUnit {
  return {
    kind: 'SERVICE',
    name: 'api-integrations',
    async run(app: INestApplicationContext) {
      const pool = app.get<pg.Pool>(PG_POOL);
      if ((await pool.query('SELECT 1 FROM api.integration LIMIT 1')).rows.length > 0) return { records: 0 };
      const staff = await SeedStaff.load(app);
      const role = await staff.as('owner', (owner) =>
        app.get(RoleAdmin).createRole(owner, { code: SEED_INTEGRATION.roleCode, name: SEED_INTEGRATION.roleName, requiresTotp: false, permissions: [...SEED_INTEGRATION.permissions] }, uuidOf(key('role'))),
      );
      const integrations = app.get(Integrations);
      const integration = await staff.as('owner', (owner) =>
        integrations.create(owner, { name: SEED_INTEGRATION.name, ownerContact: SEED_INTEGRATION.ownerContact, purpose: SEED_INTEGRATION.purpose, roleIds: [role.body.id] }, uuidOf(key('integration'))),
      );
      // Each step stands on its own when the seed runs again (setup twice): a key is issued only if the integration has
      // none, because a replayed issue is refused (API_KEY_SHOWN_ONCE) rather than answered again.
      if ((await pool.query('SELECT 1 FROM iam.api_credential WHERE principal_id = $1 LIMIT 1', [integration.body.principalId])).rows.length > 0) return { records: 2 };
      let issued: Awaited<ReturnType<Integrations['createCredential']>>;
      try {
        issued = await staff.as('owner', (owner) => integrations.createCredential(owner, { integrationId: integration.body.id, rateLimitPerMinute: 60 }, uuidOf(key('credential'))));
      } catch (error) {
        // An earlier run issued it: its secret was never kept, so there is nothing to answer again and nothing to do.
        if ((error as { code?: unknown }).code === 'API_KEY_SHOWN_ONCE') return { records: 2 };
        throw error;
      }
      // The secret is dropped here, unread, and the key revoked: nothing seeded can call the API.
      await staff.as('owner', (owner) => integrations.revokeCredential(owner, issued.body.credential.id, 'Seeded with no usable secret', uuidOf(key('revoke'))));
      return { records: 3 };
    },
  };
}

/**
 * The seeded integration's webhook endpoint (B12 continued 14, FR-API-008, ADR-0113): subscribed to catalogue changes,
 * which its role reads, at an address of the documentation range (RFC 5737) that reaches no one, and paused at once,
 * so nothing seeded is ever sent. Its signing secret is answered once and dropped unread, as the key's is.
 */
export const SEED_WEBHOOK = { url: 'https://203.0.113.24/hakorem/hooks', eventTypes: ['mdm.ProductChanged'] } as const;

export function farmSeedApiWebhooks(): ServiceSeedUnit {
  return {
    kind: 'SERVICE',
    name: 'api-webhooks',
    async run(app: INestApplicationContext) {
      const pool = app.get<pg.Pool>(PG_POOL);
      const integration = (await pool.query<{ id: string }>('SELECT id FROM api.integration WHERE name = $1 AND deleted_at IS NULL', [SEED_INTEGRATION.name])).rows[0];
      if (integration === undefined) return { records: 0 };
      const staff = await SeedStaff.load(app);
      const webhooks = app.get(Webhooks);
      let endpoint = (await pool.query<{ id: string; status: string; version: number }>('SELECT id, status, version FROM api.webhook_endpoint WHERE integration_id = $1 ORDER BY id LIMIT 1', [integration.id])).rows[0];
      if (endpoint === undefined) {
        let created: Awaited<ReturnType<Webhooks['create']>>;
        try {
          // The secret in the answer is dropped here, unread.
          created = await staff.as('owner', (owner) => webhooks.create(owner, integration.id, { url: SEED_WEBHOOK.url, eventTypes: [...SEED_WEBHOOK.eventTypes] }, uuidOf(key('hook'))));
        } catch (error) {
          // An earlier run made it under this key (its table since rolled back and applied again, as the setup's second
          // run does): the secret is shown once, so the replay is refused and there is nothing more to seed.
          if ((error as { code?: unknown }).code === 'WEBHOOK_SECRET_SHOWN_ONCE') return { records: 0 };
          throw error;
        }
        endpoint = { id: created.body.endpoint.id, status: created.body.endpoint.status, version: created.body.endpoint.version };
      }
      if (endpoint.status !== 'ACTIVE') return { records: 0 };
      await staff.as('owner', (owner) => webhooks.update(owner, endpoint.id, { version: endpoint.version, status: 'PAUSED' }, uuidOf(key('pause'))));
      return { records: 1 };
    },
  };
}
