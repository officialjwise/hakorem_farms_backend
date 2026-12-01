/**
 * The events an integration may subscribe a webhook endpoint to (FR-API-008, `listEventTypes`), each with the permission
 * its subscriber must hold where the event happened and the fields a receiver is sent (A-438). A payload carries only
 * what that permission reads: never a phone number, an address, a cost or a margin, and never a field added to the
 * event later until it is added here. Pure: the event's own payload in, the receiver's payload out.
 */
export interface CatalogueEntry {
  readonly type: string;
  readonly version: number;
  readonly description: string;
  /** The permission the integration must hold, whole-branch at the event's branch, to be sent it. */
  readonly permission: string;
  /** The payload fields a receiver is sent, in this order; any other field of the event stays home. */
  readonly fields: readonly string[];
}

/** The test event `testWebhookEndpoint` sends: not subscribable, carries no business data. */
export const TEST_EVENT_TYPE = 'api.WebhookTest';

export const EVENT_CATALOGUE: readonly CatalogueEntry[] = [
  {
    type: 'ord.OrderPlaced',
    version: 1,
    description: 'An order was placed on any channel',
    permission: 'ord.order.read',
    fields: ['orderId', 'orderNo', 'channel', 'branchId', 'customerId', 'paymentTerms', 'estimatedTotalPesewas', 'placedAt'],
  },
  {
    type: 'ord.OrderCompleted',
    version: 1,
    description: 'An order was completed and invoiced, at the counter or on delivery',
    permission: 'ord.order.read',
    fields: ['orderId', 'orderNo', 'channel', 'branchId', 'customerId', 'billingDocumentNo', 'finalTotalPesewas', 'lines', 'placedAt', 'completedAt'],
  },
  {
    type: 'ord.OrderDispatched',
    version: 1,
    description: 'An order left on a delivery',
    permission: 'ord.order.read',
    fields: ['orderId', 'orderNo', 'branchId', 'customerId', 'billingDocumentNo', 'finalTotalPesewas', 'codDuePesewas', 'deliveryNo', 'dueDate'],
  },
  {
    type: 'pay.PaymentCleared',
    version: 1,
    description: 'A payment cleared',
    permission: 'pay.payment.read',
    fields: ['paymentId', 'branchId', 'methodKind', 'amountPesewas', 'customerId', 'receivedAt'],
  },
  {
    type: 'mdm.ProductChanged',
    version: 1,
    description: 'A product in the catalogue was created or changed',
    permission: 'mdm.product.read',
    fields: ['productId', 'sku', 'name', 'status', 'isSellable', 'onlineMode', 'changedFields', 'version'],
  },
];

/** The fields of a line of `ord.OrderCompleted` a receiver is sent: no cost, no price band. */
const LINE_FIELDS = ['lineNo', 'productId', 'qty', 'finalLineTotalPesewas'] as const;

export function catalogueEntry(type: string): CatalogueEntry | undefined {
  return EVENT_CATALOGUE.find((e) => e.type === type);
}

/** The event types a subscription names that are not in the catalogue, in the order given, each once. */
export function unknownEventTypes(types: readonly string[]): string[] {
  return [...new Set(types.filter((t) => catalogueEntry(t) === undefined))];
}

function pick(source: Readonly<Record<string, unknown>>, fields: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const field of fields) {
    if (field in source) out[field] = source[field];
  }
  return out;
}

/** What the receiver of `type` is sent from the event's payload: the catalogue's fields only. */
export function receiverPayload(entry: CatalogueEntry, payload: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const out = pick(payload, entry.fields);
  if (Array.isArray(out['lines'])) {
    out['lines'] = (out['lines'] as unknown[]).map((line) => pick((line ?? {}) as Record<string, unknown>, LINE_FIELDS));
  }
  return out;
}
