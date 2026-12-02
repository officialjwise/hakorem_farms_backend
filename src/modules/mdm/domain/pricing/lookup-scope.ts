import type { Channel } from './pricing-engine';

/**
 * Who may look a price up (the owner's decision 3 of 2026-12-02, threat model R16 closed, A-446): only a caller who
 * sells on the request's channel at its branch, so a lookup answers only the lists that caller may sell from. A cashier
 * sells at the till (retail and the counter's tier lists), a wholesale role takes orders and quotes (wholesale and
 * online, and the quote channel), and a customer's contract list is read only on a lookup that names that customer.
 * The permission that sells on each channel is the one its selling operation checks; a lookup never widens it.
 */
export const SELLING_PERMISSION: Readonly<Record<Channel, string>> = {
  POS: 'pos.sale.create',
  WHOLESALE: 'ord.order.create',
  ONLINE: 'ord.order.create',
  QUOTE: 'quo.quote.create',
};

/** Where one of the caller's grants holding the selling permission applies (IAM's `GrantScope`). */
export interface SellingGrant {
  readonly branchId: string;
  readonly locationId: string | null;
}

/**
 * Why a lookup at the branch is refused, or null when the caller sells there: a grant of the whole branch or of any one
 * place in it is enough, because a price is the branch's, not a shelf's (a cashier's grant names the shop floor).
 */
export function lookupRefusal(grants: readonly SellingGrant[], branchId: string): 'NO_GRANT' | 'OUT_OF_SCOPE' | null {
  if (grants.length === 0) return 'NO_GRANT';
  return grants.some((grant) => grant.branchId === branchId) ? null : 'OUT_OF_SCOPE';
}
