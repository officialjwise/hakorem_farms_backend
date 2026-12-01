import { describe, expect, it } from 'vitest';
import { integrationFields, nextStatus } from './integration';

describe('an integration’s fields and states (FR-API-007)', () => {
  it('trims its fields', () => {
    expect(integrationFields({ name: '  Hotel portal ', ownerContact: ' IT desk ', purpose: ' Orders ' })).toEqual({ name: 'Hotel portal', ownerContact: 'IT desk', purpose: 'Orders' });
  });
  it('suspends only an active integration and resumes only a suspended one', () => {
    expect(nextStatus('ACTIVE', 'SUSPENDED')).toBe('SUSPENDED');
    expect(nextStatus('SUSPENDED', 'ACTIVE')).toBe('ACTIVE');
    expect(nextStatus('ACTIVE', 'ACTIVE')).toBeNull();
    expect(nextStatus('SUSPENDED', 'SUSPENDED')).toBeNull();
  });
});
