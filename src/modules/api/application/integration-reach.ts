import type { Actor } from '../../../platform/context/request-context';
import type { Transaction } from '../../../platform/database/unit-of-work';
import { NotFoundError } from '../../../platform/errors/api-error';
import type { ApiCredentials, Authoriser, IntegrationScope } from '../../iam';
import type { IntegrationRecord, IntegrationStore } from './integration-store';

/** The most integrations a farm keeps: every list reads them all and filters by what the reader may see. */
export const MAX_INTEGRATIONS = 500;

/**
 * Which integrations a person reaches (A-432): those whose every branch they hold the permission at, whole-branch. Any
 * other is 404 alike with one that does not exist. Shared by integrations, their keys and their webhook endpoints.
 */
export class IntegrationReach {
  constructor(
    private readonly store: IntegrationStore,
    private readonly credentials: ApiCredentials,
    private readonly authoriser: Authoriser,
  ) {}

  async visibleIn(tx: Transaction, actor: Actor, permission: string): Promise<{ readonly record: IntegrationRecord; readonly scope: IntegrationScope }[]> {
    const held = await this.wholeBranches(tx, actor, permission);
    const all = await this.store.all(tx, MAX_INTEGRATIONS);
    const scopes = await this.credentials.scopesOfIn(tx, all.map((r) => r.principalId));
    return all
      .map((record) => ({ record, scope: scopes.get(record.principalId) ?? { roleCodes: [], branchIds: [] } }))
      .filter((v) => v.scope.branchIds.length > 0 && v.scope.branchIds.every((b) => held.has(b)));
  }

  async reachable(tx: Transaction, actor: Actor, permission: string, id: string, lock: boolean): Promise<IntegrationRecord> {
    return (await this.reachableWithScope(tx, actor, permission, id, lock)).record;
  }

  async reachableWithScope(tx: Transaction, actor: Actor, permission: string, id: string, lock: boolean): Promise<{ readonly record: IntegrationRecord; readonly scope: IntegrationScope }> {
    const record = await this.store.find(tx, id, lock);
    if (record === null) throw new NotFoundError(`integration ${id}`);
    const scope = (await this.credentials.scopesOfIn(tx, [record.principalId])).get(record.principalId) ?? { roleCodes: [], branchIds: [] };
    const held = await this.wholeBranches(tx, actor, permission);
    if (scope.branchIds.length === 0 || !scope.branchIds.every((b) => held.has(b))) throw new NotFoundError(`integration ${id}`);
    return { record, scope };
  }

  /** The branches where the principal holds the permission over the whole branch, not one location of it. */
  async wholeBranches(tx: Transaction, actor: Actor, permission: string): Promise<Set<string>> {
    return new Set((await this.authoriser.scopes(tx, actor, permission)).filter((g) => g.locationId === null).map((g) => g.branchId));
  }
}
