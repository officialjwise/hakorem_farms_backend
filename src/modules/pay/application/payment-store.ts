import type { Transaction } from '../../../platform/database/unit-of-work';
import type { RefundDestination } from '../domain/refund';
import type { MethodKind } from '../domain/tender';

export const PAYMENT_STORE = Symbol('PAYMENT_STORE');

export type PaymentStatus = 'PENDING' | 'CLEARED' | 'FAILED' | 'REVERSED';
export type Verification = 'NOT_REQUIRED' | 'PROVIDER_CALLBACK' | 'PROVIDER_LOOKUP' | 'UNVERIFIED';

export interface PaymentRecord {
  readonly id: string;
  readonly paymentMethodId: string;
  readonly methodKind: MethodKind;
  readonly amountPesewas: bigint;
  readonly allocatedPesewas: bigint;
  readonly refundedPesewas: bigint;
  readonly customerId: string | null;
  readonly orderDocumentId: string | null;
  readonly shiftDocumentId: string | null;
  readonly registerRef: string | null;
  readonly registerCode: string | null;
  readonly provider: string | null;
  readonly providerReference: string | null;
  readonly externalReference: string | null;
  readonly payerPhoneMasked: string | null;
  readonly verification: Verification;
  readonly status: PaymentStatus;
  readonly receivedAt: Date;
  readonly clearedAt: Date | null;
  readonly failureReason: string | null;
  readonly reversesPaymentId: string | null;
  readonly bankAccountId: string | null;
  readonly chequeDueOn: string | null;
  /** The subject of a cleared cheque's clearing entry (`pay.ChequeCleared`), so a reversal mirrors it too. */
  readonly clearanceRef: string | null;
  readonly branchId: string;
  readonly createdBy: string;
  readonly createdAt: Date;
  /** The driver a cash-on-delivery payment is held by (ADR-0092, BL-096), read back for the payment's view; else null. */
  readonly heldByDriverId?: string | null;
}

export interface AllocationRecord {
  readonly id: string;
  readonly paymentId: string;
  readonly billingDocumentId: string;
  readonly amountPesewas: bigint;
  readonly direction: 'APPLY' | 'UNAPPLY';
  readonly reversesAllocationId?: string | null;
  readonly recordedAt?: Date;
  /** Written in the payment's own transaction, so its clearing entry credited it; otherwise applied from deposit later. */
  readonly atReceipt?: boolean;
}

export interface NewPayment {
  readonly id: string;
  readonly paymentMethodId: string;
  readonly methodKind: MethodKind;
  readonly amountPesewas: bigint;
  readonly customerId: string | null;
  readonly orderDocumentId: string | null;
  readonly shiftDocumentId: string | null;
  readonly register: { readonly id: string; readonly code: string } | null;
  readonly provider?: string | null;
  readonly providerReference?: string | null;
  readonly externalReference?: string | null;
  readonly payerPhoneMasked?: string | null;
  readonly verification: Verification;
  readonly status: 'PENDING' | 'CLEARED' | 'REVERSED';
  readonly receivedAt: Date;
  readonly clearedAt: Date | null;
  readonly branchId: string;
  readonly actorId: string;
  readonly bankAccountId?: string | null;
  readonly chequeDueOn?: string | null;
  /** Set only on a reversing payment, written REVERSED. */
  readonly reversesPaymentId?: string | null;
  /** Cash recorded on a shift that had stopped taking entries, as a late entry (ADR-0077 Amendments, 2026-11-18). */
  readonly lateEntry?: boolean;
  /** Cash collected on delivery and held by this driver until it is handed in at a till shift (B11 continued, A-339). */
  readonly driverId?: string | null;
  /** A driver's cash on delivery handed in at this till shift: it settles nothing (B11 continued 2, migration 0313). */
  readonly receivedFromDriverId?: string | null;
}

/** A reversal asked for (`pay.payment_reversal`), waiting for a different person's approval. */
export interface ReversalRecord {
  readonly id: string;
  readonly paymentId: string;
  readonly reasonCode: string;
  readonly note: string;
  readonly approvalRequestId: string | null;
  readonly reversingPaymentId: string | null;
  readonly status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
  readonly branchId: string;
  readonly createdBy: string;
}

/** One store credit entry (`pay.store_credit_entry`). */
export interface StoreCreditEntryRecord {
  readonly id: string;
  readonly customerId: string;
  readonly direction: 'ISSUE' | 'REDEEM' | 'EXPIRE';
  readonly amountPesewas: bigint;
  readonly sourceDocumentId: string;
  readonly branchId: string;
  readonly recordedAt: Date;
}

/** One attempt to collect through the provider port (`pay.provider_transaction`). */
export interface ChargeRecord {
  readonly id: string;
  readonly paymentId: string;
  readonly provider: string;
  readonly reference: string;
  readonly channel: 'MOBILE_MONEY' | 'CARD';
  readonly network: 'MTN' | 'TELECEL' | 'AIRTELTIGO' | null;
  readonly requestedPesewas: bigint;
  readonly confirmedPesewas: bigint | null;
  readonly status: 'INITIATED' | 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'ABANDONED';
  readonly awaitedUntil: Date;
  readonly releasedAt: Date | null;
  readonly createdAt: Date;
  readonly branchId: string;
  /** A card charge's hosted page, once opened (B09c); null for mobile money and a page not opened yet. */
  readonly pageUrl: string | null;
}

export interface ChargeChange {
  readonly status?: ChargeRecord['status'];
  readonly providerStatus?: string;
  readonly confirmedPesewas?: bigint;
  readonly verifiedAt?: Date;
  readonly lastCheckedAt?: Date;
  readonly releasedAt?: Date;
  /** Written once, on a card charge still open (`trg_provider_transaction_page`). */
  readonly pageUrl?: string;
}

export type WebhookOutcome =
  | 'ACCEPTED'
  | 'REJECTED_SIGNATURE'
  | 'REJECTED_STALE'
  | 'REJECTED_AMOUNT'
  | 'REJECTED_MALFORMED'
  | 'IGNORED_UNKNOWN_REFERENCE'
  | 'IGNORED_EVENT_TYPE'
  | 'REPLAYED'
  | 'DEFERRED_LOOKUP';

export interface WebhookRow {
  readonly id: string;
  readonly provider: string;
  readonly eventId: string | null;
  readonly eventType: string | null;
  readonly signatureValid: boolean;
  readonly withinTimeWindow: boolean | null;
  readonly payloadHash: Buffer;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly reference: string | null;
  readonly paymentId: string | null;
  readonly outcome: WebhookOutcome;
  readonly sourceIp: string | null;
  readonly correlationId: string | null;
  readonly receivedAt: Date;
  readonly actorId: string;
}

export type RefundStatus = 'REQUESTED' | 'PENDING_APPROVAL' | 'APPROVED' | 'PROCESSING' | 'PAID' | 'FAILED' | 'REJECTED';

export interface RefundRecord {
  readonly id: string;
  readonly originalPaymentId: string;
  readonly amountPesewas: bigint;
  readonly destination: RefundDestination;
  readonly reasonCode: string;
  readonly note: string | null;
  readonly creditNoteId: string | null;
  readonly isAutomatic: boolean;
  readonly approvalRequestId: string | null;
  readonly providerReference: string | null;
  readonly externalReference: string | null;
  readonly attempts: number;
  readonly nextAttemptAt: Date | null;
  readonly paidAt: Date | null;
  readonly paidBy: string | null;
  /** The open till shift a cash refund was paid out of (ADR-0077); null for every other payout. */
  readonly paidFromShiftId: string | null;
  readonly failureReason: string | null;
  readonly status: RefundStatus;
  readonly branchId: string;
  readonly createdAt: Date;
  readonly createdBy: string;
}

export interface RefundChange {
  readonly status?: RefundStatus;
  readonly approvalRequestId?: string;
  readonly providerReference?: string;
  readonly providerStatus?: string;
  readonly externalReference?: string;
  readonly attempts?: number;
  readonly nextAttemptAt?: Date | null;
  readonly paid?: { readonly at: Date; readonly by: string; readonly fromShiftId?: string | null };
  readonly failureReason?: string;
}

export type BreakKind =
  | 'UNMATCHED_PAYMENT'
  | 'UNVERIFIED_PAYMENT'
  | 'PROVIDER_AMOUNT_DIFFERS'
  | 'PROVIDER_REFERENCE_UNKNOWN'
  | 'PROVIDER_PAYMENT_MISSING'
  | 'REFUND_FAILED'
  | 'SETTLEMENT_AMOUNT_DIFFERS'
  | 'SETTLEMENT_NOT_FOUND'
  | 'BANK_LINE_UNMATCHED'
  | 'PROVIDER_PAID_AFTER_FAILURE'
  | 'PROVIDER_DISPUTE_OPENED';

export interface NewBreak {
  readonly id: string;
  readonly kind: BreakKind;
  readonly branchId: string | null;
  readonly paymentId: string | null;
  readonly refundId: string | null;
  readonly provider: string | null;
  readonly reference: string | null;
  readonly amountPesewas: bigint | null;
  readonly details: Readonly<Record<string, unknown>>;
  readonly raisedAt: Date;
  readonly actorId: string;
  /** The settlement report or bank statement a reconciliation line belongs to (B09a continued 1c). */
  readonly sourceDocumentId?: string | null;
  readonly settlementLineId?: string | null;
  readonly bankStatementLineId?: string | null;
}

export interface PaymentFilter {
  readonly branchIds: readonly string[];
  readonly status: PaymentStatus | null;
  readonly methodKind: MethodKind | null;
  readonly customerId: string | null;
  readonly orderId: string | null;
  readonly shiftId: string | null;
  readonly from: Date | null;
  readonly to: Date | null;
  readonly unallocatedOnly: boolean;
}

export interface RefundFilter {
  readonly branchIds: readonly string[];
  readonly status: RefundStatus | null;
  readonly createdBy: string | null;
  readonly from: Date | null;
  readonly to: Date | null;
}

/** A sale's tender taken from a payment the provider cleared (`pay.payment_order_link`, LEDGER). */
export interface OrderLinkRecord {
  readonly paymentId: string;
  readonly orderDocumentId: string;
  readonly shiftDocumentId: string;
  readonly customerId: string | null;
  readonly branchId: string;
  readonly recordedAt: Date;
  readonly actorId: string;
}

/** PAY's own tables (schema `pay`). Ledger rows are inserted only; the database's triggers keep the derived amounts. */
export interface PaymentStore {
  /** What a till shift took by payment method: its cleared payments, counted and summed, and what was refunded of them. */
  shiftTotals(tx: Transaction, shiftDocumentId: string): Promise<ShiftTenderRow[]>;
  insert(tx: Transaction, payment: NewPayment): Promise<void>;
  allocate(tx: Transaction, allocation: AllocationRecord & { readonly actorId: string; readonly reason?: string | null }): Promise<void>;
  payments(tx: Transaction, ids: readonly string[], forUpdate?: boolean): Promise<PaymentRecord[]>;
  /** The payments taken for an order: those that name it, and those a sale took as a tender by `pay.payment_order_link`. */
  paymentsOfOrder(tx: Transaction, orderDocumentId: string): Promise<PaymentRecord[]>;
  /** Links a cleared provider payment to the sale that takes it as a tender (ADR-0079); the database refuses a second. */
  insertOrderLink(tx: Transaction, link: OrderLinkRecord): Promise<void>;
  /** The order each of these payments was linked to by a sale, by payment id. */
  linkedOrders(tx: Transaction, paymentIds: readonly string[]): Promise<ReadonlyMap<string, string>>;
  allocationsOf(tx: Transaction, paymentIds: readonly string[]): Promise<AllocationRecord[]>;
  /** An allocation by id, and whether an unallocation has reversed it. */
  allocation(tx: Transaction, id: string): Promise<(AllocationRecord & { readonly reversed: boolean }) | null>;
  /** Payment ids matching the filter, newest first, below `beforeId`. */
  list(tx: Transaction, filter: PaymentFilter, beforeId: string | null, limit: number): Promise<string[]>;
  /** The unmatched queue: provider payments still pending, and payments with an open unmatched or amount break. */
  unmatched(tx: Transaction, branchIds: readonly string[], beforeId: string | null, limit: number): Promise<string[]>;
  markCleared(tx: Transaction, id: string, verification: Verification, at: Date, actorId: string): Promise<void>;
  markFailed(tx: Transaction, id: string, reason: string, actorId: string): Promise<void>;
  /** A pending cheque cleared at the bank, naming its clearing entry's subject. */
  markChequeCleared(tx: Transaction, id: string, clearanceRef: string, at: Date, actorId: string): Promise<void>;
  markReversed(tx: Transaction, id: string, actorId: string): Promise<void>;
  /** The allocations of a payment that no unallocation has reversed, oldest first. */
  activeAllocations(tx: Transaction, paymentId: string): Promise<AllocationRecord[]>;

  insertReversal(tx: Transaction, reversal: Omit<ReversalRecord, 'approvalRequestId' | 'reversingPaymentId' | 'status'>): Promise<void>;
  reversalByApproval(tx: Transaction, approvalRequestId: string): Promise<ReversalRecord | null>;
  /** The reversal of a payment that is not rejected (one at most), locked. */
  openReversalOf(tx: Transaction, paymentId: string): Promise<ReversalRecord | null>;
  /** The reversals still waiting for approval of any of the payments (one at most each), unlocked, for their reads (CR-067). */
  pendingReversalsOf(tx: Transaction, paymentIds: readonly string[]): Promise<{ readonly paymentId: string; readonly reasonCode: string }[]>;
  updateReversal(tx: Transaction, id: string, change: { readonly status?: ReversalRecord['status']; readonly approvalRequestId?: string; readonly reversingPaymentId?: string }, actorId: string): Promise<void>;

  insertStoreCredit(tx: Transaction, entry: Omit<StoreCreditEntryRecord, 'recordedAt'> & { readonly actorId: string }): Promise<void>;
  storeCreditBalance(tx: Transaction, customerId: string): Promise<bigint>;
  storeCreditEntries(tx: Transaction, customerId: string, limit: number): Promise<StoreCreditEntryRecord[]>;

  /** `createdAt` is the application clock's instant the charge was sent: its grace period runs from it (ADR-0067). */
  insertCharge(tx: Transaction, charge: Omit<ChargeRecord, 'confirmedPesewas' | 'status' | 'releasedAt' | 'pageUrl'> & { readonly actorId: string }): Promise<void>;
  chargeOfPayment(tx: Transaction, paymentId: string, forUpdate?: boolean): Promise<ChargeRecord | null>;
  chargeByReference(tx: Transaction, provider: string, reference: string, forUpdate?: boolean): Promise<ChargeRecord | null>;
  updateCharge(tx: Transaction, id: string, change: ChargeChange, actorId: string): Promise<void>;
  /** Charges still open (INITIATED or PENDING) created before `before`, oldest first. */
  openCharges(tx: Transaction, provider: string, before: Date, limit: number): Promise<ChargeRecord[]>;

  webhookSeen(tx: Transaction, provider: string, eventId: string): Promise<boolean>;
  insertWebhook(tx: Transaction, row: WebhookRow): Promise<void>;

  insertRefund(tx: Transaction, refund: Omit<RefundRecord, 'approvalRequestId' | 'providerReference' | 'externalReference' | 'attempts' | 'nextAttemptAt' | 'paidAt' | 'paidBy' | 'paidFromShiftId' | 'failureReason'>): Promise<void>;
  refunds(tx: Transaction, ids: readonly string[], forUpdate?: boolean): Promise<RefundRecord[]>;
  refundsOfPayment(tx: Transaction, paymentId: string): Promise<RefundRecord[]>;
  listRefunds(tx: Transaction, filter: RefundFilter, beforeId: string | null, limit: number): Promise<string[]>;
  updateRefund(tx: Transaction, id: string, change: RefundChange, actorId: string): Promise<void>;
  /** Provider refunds due an attempt or a status check now. */
  dueRefunds(tx: Transaction, now: Date, limit: number): Promise<RefundRecord[]>;

  /** Raises a break unless the same one is already open; answers whether it was raised. */
  raiseBreak(tx: Transaction, row: NewBreak): Promise<boolean>;
  /** Whether an unverified offline mobile money tender was verified and moved to the wallet (`pay.unverified_verification`, A-282). */
  tenderVerified(tx: Transaction, paymentId: string): Promise<boolean>;
  resolveRefundBreaks(tx: Transaction, refundId: string, note: string, at: Date, actorId: string): Promise<void>;
  lastSweepEnd(tx: Transaction, provider: string): Promise<Date | null>;
  insertSweep(tx: Transaction, row: { readonly id: string; readonly provider: string; readonly from: Date; readonly to: Date; readonly transactions: number; readonly cleared: number; readonly breaksRaised: number; readonly actorId: string }): Promise<void>;
}

/** One payment method's cleared payments in a till shift, as PAY stores them. */
export interface ShiftTenderRow {
  readonly paymentMethodId: string;
  readonly methodKind: MethodKind;
  readonly count: number;
  readonly amountPesewas: bigint;
  readonly refundedPesewas: bigint;
}
