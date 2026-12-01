import type { Transaction } from '../../../platform/database/unit-of-work';
import type { IntegrationStatus } from '../domain/integration';

export interface IntegrationRecord {
  readonly id: string;
  readonly principalId: string;
  readonly name: string;
  readonly ownerContact: string;
  readonly purpose: string;
  readonly status: IntegrationStatus;
  readonly version: number;
}

export const INTEGRATION_STORE = Symbol('INTEGRATION_STORE');

/** API's own table, in the caller's transaction (ADR-0008). */
export interface IntegrationStore {
  insert(tx: Transaction, record: IntegrationRecord, actorId: string, at: Date): Promise<void>;
  update(tx: Transaction, id: string, change: { readonly ownerContact: string; readonly purpose: string; readonly status: IntegrationStatus }, actorId: string, at: Date): Promise<void>;
  find(tx: Transaction, id: string, lock: boolean): Promise<IntegrationRecord | null>;
  all(tx: Transaction, limit: number): Promise<IntegrationRecord[]>;
  nameTaken(tx: Transaction, name: string, exceptId: string | null): Promise<boolean>;
}
