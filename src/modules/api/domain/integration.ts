/**
 * An integration's own fields and states (FR-API-007). Pure: the application layer authorises and stores.
 */
export type IntegrationStatus = 'ACTIVE' | 'SUSPENDED';

export interface IntegrationFields {
  readonly name: string;
  readonly ownerContact: string;
  readonly purpose: string;
}

/** The fields trimmed; their lengths are held by the contract's schema and the table's checks. */
export function integrationFields(input: IntegrationFields): IntegrationFields {
  return { name: input.name.trim(), ownerContact: input.ownerContact.trim(), purpose: input.purpose.trim() };
}

/** Suspension and resumption: only an active integration is suspended and only a suspended one resumed. */
export function nextStatus(from: IntegrationStatus, to: IntegrationStatus): IntegrationStatus | null {
  return from !== to ? to : null;
}
