import { describe, expect, it } from 'vitest';
import { lookupRefusal, SELLING_PERMISSION } from './lookup-scope';

const DDW = '0190a000-0000-7000-8000-000000000001';
const TST = '0190a000-0000-7000-8000-000000000002';

describe('who may look a price up on a channel (the owner, 2026-12-02, R16 closed)', () => {
  it('names the permission that sells on each channel: the till, an order and a quote', () => {
    expect(SELLING_PERMISSION).toEqual({ POS: 'pos.sale.create', WHOLESALE: 'ord.order.create', ONLINE: 'ord.order.create', QUOTE: 'quo.quote.create' });
  });

  it('lets a caller who sells on the channel at the branch look up, at the whole branch or at one place in it', () => {
    expect(lookupRefusal([{ branchId: DDW, locationId: null }], DDW)).toBeNull();
    expect(lookupRefusal([{ branchId: TST, locationId: null }, { branchId: DDW, locationId: '0190a000-0000-7000-8000-00000000000a' }], DDW)).toBeNull();
  });

  it('refuses a caller who sells on the channel nowhere as NO_GRANT, and one who sells only at another branch as OUT_OF_SCOPE', () => {
    expect(lookupRefusal([], DDW)).toBe('NO_GRANT');
    expect(lookupRefusal([{ branchId: TST, locationId: null }], DDW)).toBe('OUT_OF_SCOPE');
  });
});
