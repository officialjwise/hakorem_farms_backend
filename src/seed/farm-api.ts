import type { INestApplicationContext } from '@nestjs/common';
import type pg from 'pg';
import { Integrations } from '../modules/api';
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
