import { describe, expect, it } from 'vitest';
import { breakFromView, classify, CLASSIFIED_EVENT_TYPES, OWNER_RETENTION_PERCENT, unlinkedTillReceipt, withoutPersonalData, type SourceEvent } from './classify';
import { EXCEPTION_KINDS, INVESTOR_ITEM_PERMISSION, SEVERITY_ORDER } from './exception-kinds';
import { approvalPairs, countRates, percent, plainCounts, valueRates } from './rates';
import { auditFinding, orderSplitting, stockException, verificationFailure } from './sweep';

const AT = new Date('2026-11-13T10:00:00Z');
const BRANCH = '019a7a83-2aef-79e3-9f1b-a708a7ae1fe6';
const ACTOR = '019a7a86-ac02-78a8-ade0-935170bb0c2f';
const OTHER = '019a7a86-4f35-7afd-b035-b8ab03a83188';
const DOC = '019a7b12-5b3e-7fd0-a508-05d2f3ff7eb0';

function event(type: string, payload: Record<string, unknown>, extra: Partial<SourceEvent> = {}): SourceEvent {
  return { id: '019a7b12-0000-7000-8000-000000000001', type, recordedAt: AT, actorId: ACTOR, branchId: BRANCH, subjectType: 'X', subjectId: DOC, payload, ...extra };
}

/** One full payload per event type the projector reads, as each module publishes it. */
const FULL: Record<string, Record<string, unknown>> = {
  'ord.SaleVoidRequested': { voidId: DOC, orderId: DOC, orderNo: 'SO-2026-DDW-004198', branchId: BRANCH, amountPesewas: 127500, reasonCode: 'WRONG_ITEM', approvalRequestId: DOC, requestedBy: ACTOR, cashierId: ACTOR, abuseCases: [1] },
  'ord.OrderVoided': { voidId: DOC, orderId: DOC, orderNo: 'SO-2026-DDW-004198', branchId: BRANCH, amountPesewas: 127500, reasonCode: 'WRONG_ITEM', creditNoteId: DOC, creditNoteNo: 'CN-1', approvalRequestId: DOC, requestedBy: ACTOR, voidedBy: OTHER, cashierId: ACTOR, abuseCases: [1] },
  'ord.PriceOverrideRequested': { orderId: DOC, orderNo: 'SO-1', branchId: BRANCH, approvalRequestId: DOC, requestedBy: ACTOR, salespersonId: ACTOR, variancePesewas: -5000, lines: [], abuseCases: [3] },
  'ord.PriceOverrideApproved': { orderId: DOC, branchId: BRANCH, approvalRequestId: DOC, requestedBy: ACTOR, approvedBy: OTHER, variancePesewas: 5000, abuseCases: [3] },
  'ord.ReturnSubmitted': { returnId: DOC, returnNo: 'RT-1', orderId: DOC, branchId: BRANCH, totalRefundPesewas: 917, reasonCode: 'DAMAGED', approvalRequestId: DOC, makerId: ACTOR, abuseCases: [12] },
  'ord.ReturnCompleted': { returnId: DOC, returnNo: 'RT-1', orderId: DOC, orderNo: 'SO-1', branchId: BRANCH, totalRefundPesewas: 917, reasonCode: 'DAMAGED', creditNoteId: DOC, creditNoteNo: 'CN-2', refundId: DOC, approvedBy: OTHER, makerId: ACTOR, abuseCases: [12] },
  'ord.CustomerConsentAnswered': { consentId: DOC, orderId: DOC, orderNo: 'SO-1', branchId: BRANCH, kind: 'HIGHER_TOTAL', accepted: true, method: 'PHONE', answeredBy: ACTOR },
  'ord.OrderDispatched': { orderId: DOC, orderNo: 'SO-1', branchId: BRANCH, contactPhone: '0244000000', backorderId: DOC, backorderNo: 'SO-1-B', backorderHeldQty: '5', deliveryNo: 'DL-1' },
  'ord.OrderCollected': { orderId: DOC, orderNo: 'SO-1', branchId: BRANCH, contactPhone: '0244000000', backorderId: DOC, backorderHeldQty: '2' },
  'pos.CashDropped': { shiftId: DOC, branchId: BRANCH, register: { id: DOC, code: 'T1' }, cashierId: ACTOR, movementId: DOC, kind: 'CASH_DROP', witnessId: null, unwitnessed: true, abuseCases: [17], amountsPesewas: { drop: 50000 } },
  'pos.ShiftClosed': { shiftId: DOC, branchId: BRANCH, register: { id: DOC, code: 'T1' }, cashierId: ACTOR, shiftNo: 'SH-1', approvedBy: OTHER, reason: 'count', declaredCashPesewas: 80000, expectedCashPesewas: 92000, overShortPesewas: -12000, overShortDirection: 'SHORT', abuseCases: [17], forceClosed: true, forceClosedBy: OTHER },
  'pos.ShiftForceClosed': { shiftId: DOC, branchId: BRANCH, register: { id: DOC, code: 'T1' }, cashierId: ACTOR, shiftNo: 'SH-1', forceClosedBy: OTHER, reason: 'left', expectedCashPesewas: 92000, closedAt: AT.toISOString(), abuseCases: [17] },
  'pos.CounterSaleFlagged': { saleId: DOC, shiftId: DOC, branchId: BRANCH, register: { id: DOC, code: 'T1' }, deviceId: DOC, cashierId: ACTOR, occurredAt: AT.toISOString(), recordedAt: AT.toISOString(), exceptionKind: 'RECEIPT_TOKEN_REFUSED', severity: 'URGENT', summary: "The receipt link's token was already sent with another sale", amountPesewas: 6000, claim: {}, fact: { reason: 'TOKEN_ALREADY_BOUND', saleId: DOC, boundSale: { saleId: DOC, shiftId: DOC, deviceId: DOC }, needsServerLink: true, customerPhoneGiven: true }, abuseCases: [37] },
  'pos.OfflineSaleFlagged': { saleId: DOC, shiftId: DOC, branchId: BRANCH, register: { id: DOC, code: 'T1' }, deviceId: DOC, cashierId: ACTOR, deviceCounter: 4, provisionalRef: 'P-T1-1', exceptionKind: 'STOCK_EXCEPTION', severity: 'URGENT', summary: 'Line 1: stock at the till went below zero', amountPesewas: 58900, claim: { buyerTin: 'C0000000000', qty: '1' }, fact: { stockExceptionKind: 'NEGATIVE_STOCK', stockExceptionId: DOC }, abuseCases: [11, 36] },
  'pos.OfflineShiftFlagged': { shiftId: DOC, branchId: BRANCH, register: { id: DOC, code: 'T1' }, deviceId: DOC, cashierId: ACTOR, exceptionKind: 'OFFLINE_SHIFT_TOO_OLD', severity: 'REVIEW', summary: 'too old', amountPesewas: 0, claim: {}, fact: {}, abuseCases: [10] },
  'pos.OfflineCashMovementFlagged': { movementId: DOC, shiftId: DOC, branchId: BRANCH, register: { id: DOC, code: 'T1' }, deviceId: DOC, cashierId: ACTOR, kind: 'CASH_DROP', exceptionKind: 'OFFLINE_LATE_CASH', severity: 'REVIEW', summary: 'late cash', amountPesewas: 20000, claim: {}, fact: {}, abuseCases: [17] },
  'pos.OfflineSaleRejected': { saleId: DOC, shiftId: DOC, branchId: BRANCH, register: { id: DOC, code: 'T1' }, deviceId: DOC, cashierId: ACTOR, deviceCounter: 5, provisionalRef: 'P-T1-2', rule: 'HASH_MISMATCH', receivedHash: 'a', recomputedHash: 'b', submitted: { buyerPhone: '0244' }, amountPesewas: 4000, abuseCases: [10] },
  'pos.DeviceCounterGap': { shiftId: DOC, branchId: BRANCH, register: { id: DOC, code: 'T1' }, deviceId: DOC, cashierId: ACTOR, missing: [3, 4], highestSynced: 5, abuseCases: [10] },
  'pos.TillClockOutOfTolerance': { saleId: DOC, shiftId: DOC, branchId: BRANCH, register: { id: DOC, code: 'T1' }, deviceId: DOC, cashierId: ACTOR, tillTime: AT.toISOString(), serverTime: AT.toISOString(), differenceSeconds: 400, toleranceSeconds: 300 },
  'pos.TillPinFlagged': { subjectId: DOC, branchId: BRANCH, register: { id: DOC, code: 'T1' }, deviceId: DOC, principalId: ACTOR, supervisorId: OTHER, shiftId: DOC, pinVersion: 2, exceptionKind: 'LOCKED_CASHIER_SIGNED_OUT', severity: 'REVIEW', summary: 'signed out', abuseCases: [35] },
  'pay.ReconciliationBreakRaised': { breakId: DOC, kind: 'PROVIDER_PAID_AFTER_FAILURE', branchId: BRANCH, paymentId: DOC, refundId: null, reference: 'MOMO-1', amountPesewas: 25000, severity: 'URGENT', abuseCases: [73], details: { payerPhone: '0244', paidAt: 'x' } },
  'pay.BreakResolutionRequested': { resolutionId: DOC, breakId: DOC, kind: 'UNMATCHED_PAYMENT', branchId: BRANCH, posting: 'NONE', amountPesewas: 100, approvalRequestId: DOC, requestedBy: ACTOR },
  'pay.PaymentReversalRequested': { reversalId: DOC, paymentId: DOC, branchId: BRANCH, amountPesewas: 30000, methodKind: 'BANK_TRANSFER', reasonCode: 'BOUNCED', approvalRequestId: DOC, requestedBy: ACTOR, abuseCases: [32] },
  'pay.RefundRequested': { refundId: DOC, paymentId: DOC, branchId: BRANCH, amountPesewas: 4500, approvalRequestId: DOC, requestedBy: ACTOR, creditNoteId: DOC, creditNoteMakerId: OTHER, abuseCases: [12] },
  'pay.WebhookRejected': { webhookEventId: DOC, provider: 'paystack', outcome: 'REJECTED_SIGNATURE', abuseCases: [5] },
  'pay.UnverifiedPaymentOverdue': { breakId: DOC, paymentId: DOC, branchId: BRANCH, amountPesewas: 25000, reference: 'MOMO', urgentFrom: AT.toISOString(), abuseCases: [4] },
  'whl.CreditOverrideApproved': { abuseCases: [14], creditOverrideId: DOC, orderId: DOC, customerId: DOC, limitPesewas: 100000, exposurePesewas: 130000, overLimitPesewas: 30000, reasons: ['OVER_LIMIT'], requestedBy: ACTOR, approvedBy: OTHER },
  'whl.BadDebtWrittenOff': { writeOffId: DOC, customerId: DOC, billingDocumentId: DOC, documentNo: 'INV-1', branchId: BRANCH, amountPesewas: 70000, reason: 'gone', requestedBy: ACTOR, approvedBy: OTHER, writtenOffOn: '2026-11-13' },
  'whl.WrittenOffCustomerPaid': { customerId: DOC, paymentId: DOC, sourceEventType: 'pay.PaymentCleared', amountPesewas: 10000, writtenOffPesewas: 70000 },
  'whl.StatementSendRequested': { sendId: DOC, statementId: DOC, channels: ['EMAIL'] },
  'bil.CreditNoteIssued': { billingDocumentId: DOC, documentNo: 'CN-3', branchId: BRANCH, customerId: DOC, originalDocumentId: DOC, grossPesewas: 9000, reasonCode: 'RETURN', approvalRequestId: DOC, abuseCases: [31] },
  'bil.DocumentSendRequested': { sendId: DOC, billingDocumentId: DOC, copyNo: 2, channels: ['SMS'] },
  'inv.GoodsReceived': { movementId: DOC, movementType: 'RECEIPT_PURCHASE', productId: DOC, stockUnitId: null, fromLocationId: DOC, toLocationId: DOC, qty: '1', valuePesewas: 75001, reasonCode: 'RECEIPT_ERROR', sourceDocumentId: DOC, reversesMovementId: DOC, requestedBy: OTHER },
  'inv.ProductionReceived': { movementId: DOC, movementType: 'RECEIPT_PURCHASE', productId: DOC, stockUnitId: null, fromLocationId: DOC, toLocationId: DOC, qty: '1', valuePesewas: 75001, reasonCode: 'RECEIPT_ERROR', sourceDocumentId: DOC, reversesMovementId: DOC, requestedBy: OTHER },
  'inv.CostCapitalised': { movementId: DOC, movementType: 'RECEIPT_PURCHASE', productId: DOC, stockUnitId: null, fromLocationId: DOC, toLocationId: DOC, qty: '1', valuePesewas: 75001, reasonCode: 'RECEIPT_ERROR', sourceDocumentId: DOC, reversesMovementId: DOC, requestedBy: OTHER },
  'inv.StockConsumedInProcessing': { movementId: DOC, movementType: 'RECEIPT_PURCHASE', productId: DOC, stockUnitId: null, fromLocationId: DOC, toLocationId: DOC, qty: '1', valuePesewas: 75001, reasonCode: 'RECEIPT_ERROR', sourceDocumentId: DOC, reversesMovementId: DOC, requestedBy: OTHER },
  'inv.ProcessingOutputReceived': { movementId: DOC, movementType: 'RECEIPT_PURCHASE', productId: DOC, stockUnitId: null, fromLocationId: DOC, toLocationId: DOC, qty: '1', valuePesewas: 75001, reasonCode: 'RECEIPT_ERROR', sourceDocumentId: DOC, reversesMovementId: DOC, requestedBy: OTHER },
  'inv.StockIssuedForSale': { movementId: DOC, movementType: 'RECEIPT_PURCHASE', productId: DOC, stockUnitId: null, fromLocationId: DOC, toLocationId: DOC, qty: '1', valuePesewas: 75001, reasonCode: 'RECEIPT_ERROR', sourceDocumentId: DOC, reversesMovementId: DOC, requestedBy: OTHER },
  'inv.SaleReturnReceived': { movementId: DOC, movementType: 'RECEIPT_PURCHASE', productId: DOC, stockUnitId: null, fromLocationId: DOC, toLocationId: DOC, qty: '1', valuePesewas: 75001, reasonCode: 'RECEIPT_ERROR', sourceDocumentId: DOC, reversesMovementId: DOC, requestedBy: OTHER },
  'inv.SupplierReturnIssued': { movementId: DOC, movementType: 'RECEIPT_PURCHASE', productId: DOC, stockUnitId: null, fromLocationId: DOC, toLocationId: DOC, qty: '1', valuePesewas: 75001, reasonCode: 'RECEIPT_ERROR', sourceDocumentId: DOC, reversesMovementId: DOC, requestedBy: OTHER },
  'inv.StockWrittenOff': { movementId: DOC, movementType: 'ADJUST_OUT', productId: DOC, stockUnitId: null, fromLocationId: DOC, toLocationId: DOC, qty: '3', valuePesewas: -6000, reasonCode: 'BREAKAGE', sourceDocumentId: DOC, reversesMovementId: DOC },
  'inv.StockGainRecorded': { movementId: DOC, movementType: 'ADJUST_IN', productId: DOC, qty: '1', valuePesewas: 2000, reasonCode: null, sourceDocumentId: DOC, reversesMovementId: null },
  'inv.OpeningStockLoaded': { movementId: DOC, movementType: 'OPENING_STOCK', productId: DOC, qty: '10', valuePesewas: 500000, sourceDocumentId: DOC },
  'inv.GoodsReceiptPosted': { goodsReceiptId: DOC, kind: 'PURCHASE', branchId: BRANCH, locationId: DOC, supplierId: DOC, purchaseOrderId: null, receivedAt: AT.toISOString(), lines: [] },
  'inv.ReservationReleased': { reservationId: DOC, holderDocumentId: DOC, productId: DOC, stockUnitId: DOC, locationId: DOC, qty: '1', reason: 'MANUAL' },
  'liv.MortalityReported': { mortalityRecordId: DOC, kind: 'DEATH', stockUnitId: DOC, branchId: BRANCH, locationId: DOC, head: 1, reasonCode: 'DISEASE', reportedBy: ACTOR, valuePesewas: 58900, thresholdPesewas: 50000, needsApproval: true, approvalKind: 'MORTALITY_WRITE_OFF', approvalRequestId: DOC, abuseCases: [2] },
  'liv.MortalityPhotoReused': { mortalityRecordId: DOC, branchId: BRANCH, stockUnitId: DOC, reportedBy: ACTOR, photoFileId: DOC, photoSha256: 'ab', earlierMortalityRecordIds: [DOC], matchedBy: 'SHA256', abuseCases: [2] },
  'prc.YieldVarianceFlagged': { processingOrderId: DOC, branchId: BRANCH, actorId: ACTOR, inputWeightKg: '20.000', expectedYieldPercent: '72.00', actualYieldPercent: '60.00', lines: [], abuseCases: [18] },
  'prc.ProcessingOrderReversed': { processingOrderId: DOC, processingReversalId: DOC, branchId: BRANCH, valuePesewas: 71400, thresholdPesewas: 50000, needsApproval: true, approvalRequestId: DOC, approvedBy: OTHER, reason: 'wrong carcass', actorId: ACTOR, abuseCases: [29] },
  'pur.SupplierPayoutChangeRequested': { payoutChangeId: DOC, supplierId: DOC, approvalRequestId: DOC, method: 'BANK', previousPayoutMasked: '****1234', payoutMasked: '****9876', requestedBy: ACTOR, abuseCase: 13 },
  'pur.SupplierPayoutChanged': { payoutChangeId: DOC, supplierId: DOC, approvalRequestId: DOC, method: 'BANK', previousPayoutMasked: null, payoutMasked: '****9876', requestedBy: ACTOR, approvedBy: OTHER, abuseCase: 13 },
  'pur.SupplierInvoiceMismatched': { supplierInvoiceId: DOC, supplierId: DOC, supplierInvoiceNo: 'SUP-7', purchaseOrderId: DOC, grossPesewas: 190000, lines: [] },
  'pur.SupplierInvoiceMatched': { supplierInvoiceId: DOC, supplierId: DOC, supplierInvoiceNo: 'SUP-8', purchaseOrderId: DOC, invoiceDate: '2026-11-12', grossPesewas: 200000, varianceApprovalRequestId: DOC },
  'pur.ExpenseInvoiceApproved': { supplierInvoiceId: DOC, supplierId: DOC, supplierInvoiceNo: 'EXP-1', grossPesewas: 3000, varianceApprovalRequestId: DOC },
  'pur.SupplierCreditNoteApproved': { creditNoteId: DOC, originalInvoiceId: DOC, supplierId: DOC, supplierInvoiceNo: 'SUP-8', grossPesewas: 8000, approvalRequestId: DOC, returns: [] },
  'pur.SupplierClaimRaised': { supplierClaimId: DOC, supplierId: DOC, purchaseOrderId: DOC, goodsReceiptId: DOC, receivedBy: OTHER, raisedBy: ACTOR, claimedPesewas: 5500, lines: [], abuseCases: [34] },
  'fin.FixedAssetDisposed': { fixedAssetId: DOC, disposalId: DOC, assetNo: 'FA-1', category: 'VEHICLE', disposedOn: '2026-11-13', costPesewas: 100, accumulatedPesewas: 10, proceedsPesewas: 50, gainPesewas: 0, lossPesewas: 40, proceedsMethod: 'CASH', abuseCases: [30] },
  'fin.TrialBalanceDriftDetected': { signedSumPesewas: -3, unbalancedEntries: [], controlBreaks: [], seriesGaps: [] },
  'cap.CapitalWithdrawn': { transactionId: DOC, transactionNo: 'CT-1', investorId: DOC, investorName: 'Kofi Mensah', kind: 'WITHDRAWAL', branchId: BRANCH, amountPesewas: 1000000, units: '10.0000', valueDate: '2026-11-13', postingDate: '2026-11-13', requestedBy: ACTOR, approvedBy: OTHER },
  'cap.CapitalContributed': { transactionId: DOC, transactionNo: 'CT-2', investorId: DOC, investorName: 'Ama Owusu', kind: 'CONTRIBUTION', branchId: BRANCH, amountPesewas: 500000, units: '5.0000', valueDate: '2026-09-30', postingDate: '2026-09-30', requestedBy: null, approvedBy: null },
  'cap.DistributionDeclared': { runId: DOC, runNo: 'DR-1', branchId: BRANCH, periodStart: '2026-07-01', periodEnd: '2026-09-30', distributablePesewas: 600000, draftedBy: ACTOR, approvedBy: OTHER, retentionRatePercent: '30.00', lines: [] },
  'cap.DistributionPaid': { paymentId: DOC, runId: DOC, runNo: 'DR-1', lineId: DOC, investorId: DOC, investorName: 'Kofi Mensah', bankAccountId: DOC, branchId: BRANCH, amountPesewas: 120000, externalReference: 'TRF-1' },
  'cap.InvestorPayoutChangeRequested': { payoutChangeId: DOC, investorId: DOC, approvalRequestId: DOC, method: 'MOBILE_MONEY', previousPayoutMasked: '024****000', payoutMasked: '055****111', requestedBy: ACTOR },
  'cap.InvestorPayoutChanged': { payoutChangeId: DOC, investorId: DOC, approvalRequestId: DOC, method: 'MOBILE_MONEY', previousPayoutMasked: '024****000', payoutMasked: '055****111', requestedBy: ACTOR, approvedBy: OTHER },
  'cap.LoanDrawn': { financingId: DOC, financingNo: 'FN-1', kind: 'LOAN', lenderName: 'Adinkra Rural Bank', bankAccountId: DOC, branchId: BRANCH, amountPesewas: 5000000, postingDate: '2026-11-01', recordedBy: ACTOR, approvedBy: OTHER },
  'cap.GrantReceived': { financingId: DOC, financingNo: 'FN-2', kind: 'GRANT', lenderName: 'Agric Fund', bankAccountId: DOC, branchId: BRANCH, amountPesewas: 2000000, postingDate: '2026-11-01', recordedBy: ACTOR, approvedBy: OTHER },
  'cap.LoanRepaid': { repaymentId: DOC, financingId: DOC, financingNo: 'FN-1', lenderName: 'Adinkra Rural Bank', branchId: BRANCH, principalPesewas: 100000, interestPesewas: 4500, postingDate: '2026-11-13', recordedBy: ACTOR },
  'cap.FinancingAccrualBlocked': { financingId: DOC, financingNo: 'FN-1', branchId: BRANCH, monthEnd: '2026-10-31' },
  'cst.OverheadAllocated': { runId: DOC, branchId: BRANCH, costElement: 'LABOUR', periodStart: '2026-10-01', periodEnd: '2026-10-31', totalPesewas: 30001, capitalisedPesewas: 30001, expensedPesewas: 0, makerId: ACTOR, checkerId: OTHER, movementIds: [], abuseCases: [72] },
  'rpt.ProjectionDriftDetected': { projection: 'rpt.sale_fact', from: '2026-08-31', to: '2026-11-30', measure: 'PESEWAS', projectedTotal: '94001', ofRecordTotal: '94000', differenceCount: 1, differences: [{ date: '2026-11-30', branchId: BRANCH, key: 'POS', projected: '94001', ofRecord: '94000' }] },
  'cst.ProjectionDriftDetected': { projection: 'cst.margin_fact', from: '2020-01-01', to: '2026-11-12', revenueProjectedPesewas: '100', revenueLedgerPesewas: '110', costOfSalesProjectedPesewas: '50', costOfSalesLedgerPesewas: '40' },
  'del.DriverCashRemitted': { reconciliationId: DOC, driverId: ACTOR, driverName: 'Kwesi Appiah', receivedBy: OTHER, shiftId: DOC, register: { id: DOC, code: 'T1' }, branchId: BRANCH, expectedPesewas: 154000, receivedPesewas: 144000, shortPesewas: 10000, overPesewas: 0, varianceDirection: 'SHORT', proofIds: [], abuseCases: [6, 43], handedInAt: AT.toISOString() },
  'del.DeliveryCompleted': { deliveryId: DOC, deliveryNo: 'DL-2', branchId: BRANCH, driverId: ACTOR, vehicleLocationId: DOC, proofId: DOC, codDuePesewas: 50000, codCollectedPesewas: 45000, codShortPesewas: 5000, codVarianceReasonCode: 'CUSTOMER_SHORT', returnedLines: [{ orderLineId: DOC }], returnedReasonCode: 'REFUSED', returnedCreditPesewas: 3000 },
  'del.DeliveryFailed': { deliveryId: DOC, deliveryNo: 'DL-3', branchId: BRANCH, driverId: ACTOR, attemptNo: 1, failureReasonCode: 'NOT_HOME', nextAction: 'REATTEMPT', occurredAt: AT.toISOString() },
  'del.DeliveryWrittenOff': { deliveryId: DOC, deliveryNo: 'DL-4', branchId: BRANCH, driverId: ACTOR, vehicleLocationId: DOC, reasonCode: 'LOST', valuePesewas: 22000, stockAdjustmentId: DOC, unaccounted: true, abuseCases: [48] },
  'del.DeliveryReturned': { deliveryId: DOC, deliveryNo: 'DL-5', branchId: BRANCH, driverId: ACTOR, vehicleLocationId: DOC, returnsLocationId: DOC },
  'del.DeliveryReassigned': { deliveryId: DOC, deliveryNo: 'DL-6', branchId: BRANCH, fromDriverId: ACTOR, toDriverId: OTHER, fromVehicleLocationId: DOC, toVehicleLocationId: DOC },
  'del.DeliveryRescheduled': { deliveryId: DOC, deliveryNo: 'DL-7', branchId: BRANCH, fromSlotId: DOC, toSlotId: DOC, slotDate: '2026-11-14', reattempt: true, reason: 'customer asked' },
  'del.DeliveryCancelled': { deliveryId: DOC, deliveryNo: 'DL-8', branchId: BRANCH, driverId: ACTOR, vehicleLocationId: DOC, returnsLocationId: DOC, reasonCode: 'CUSTOMER_CANCELLED' },
  'del.ProofFileReused': { deliveryId: DOC, deliveryNo: 'DL-9', branchId: BRANCH, driverId: ACTOR, proofId: DOC, file: 'SIGNATURE', fileId: DOC, sha256: 'cd', earlierFileIds: [DOC], earlierProofIds: [DOC], matchedBy: 'SHA256', abuseCases: [44] },
  'quo.QuoteIssued': { quoteId: DOC, quoteNo: 'QT-1', versionId: DOC, versionNo: 2, branchId: BRANCH, customerId: DOC, salespersonId: ACTOR, grossPesewas: 3900000, validUntil: '2026-11-20', holds: [{ quoteLineId: DOC, productId: DOC, askedQty: '20', heldQty: '20' }, { quoteLineId: DOC, productId: DOC, askedQty: '5', heldQty: '0' }] },
  'quo.QuoteWithdrawn': { quoteId: DOC, quoteNo: 'QT-2', branchId: BRANCH, salespersonId: ACTOR, withdrawnBy: ACTOR, reason: 'buyer silent', fromStatus: 'ISSUED', wasIssued: true, grossPesewas: 120000, heldReleasedQty: '4', abuseCase: 65 },
  'quo.AcceptedQuoteLapsed': { quoteId: DOC, quoteNo: 'QT-3', branchId: BRANCH, salespersonId: ACTOR, acceptedVersionId: DOC, acceptedAt: AT.toISOString(), acceptanceMethod: 'IN_PERSON', grossPesewas: 80000, heldReleasedQty: '2', abuseCase: 66 },
  'quo.QuoteLinkDecidedFromStaffAddress': { quoteId: DOC, quoteNo: 'QT-4', versionNo: 1, branchId: BRANCH, salespersonId: ACTOR, linkId: DOC, linkDecisionId: DOC, decision: 'ACCEPTED', staff: [{ principalId: ACTOR, sameBrowser: true }], sameBrowser: true, windowHours: 24, grossPesewas: 99000, abuseCase: 40 },
  'ntf.MessageSuppressed': { messageId: DOC, templateCode: 'RECEIPT', channel: 'SMS', reason: 'RATE_LIMITED', salesOrderId: DOC, sourceEventType: 'ord.OrderCompleted', abuseCases: [58] },
  'ntf.MessageFailed': { messageId: DOC, templateCode: 'RECEIPT', channel: 'SMS', attempts: 5, reason: 'provider', salesOrderId: null, failedAt: AT.toISOString() },
  'ntf.DeliveryReportRejected': { reportId: DOC, provider: 'hubtel', outcome: 'REJECTED_SIGNATURE', sourceIp: '10.0.0.1', abuseCases: [57, 59] },
  'iam.RoleGranted': { grantId: DOC, change: 'GRANTED', principalId: ACTOR, roleCode: 'SHOP_SUPERVISOR', branchId: BRANCH, locationId: null },
  'iam.RoleRevoked': { grantId: DOC, change: 'REVOKED', principalId: OTHER, roleCode: 'CASHIER', branchId: BRANCH, locationId: null },
  'iam.RoleChanged': { roleId: DOC, roleCode: 'MANAGER', change: 'UPDATED', added: ['x'], removed: [] },
};

describe('classify: every event the projector reads raises its kind with abuse cases, actor, amount and subject', () => {
  it('has a full payload in this spec for every event type it reads, and reads no other', () => {
    expect(Object.keys(FULL).sort()).toEqual([...CLASSIFIED_EVENT_TYPES]);
  });

  it.each(CLASSIFIED_EVENT_TYPES)('%s with its full payload raises at least one item of a known kind, tied to its event', (type) => {
    const items = classify(event(type, FULL[type]!));
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(EXCEPTION_KINDS).toContain(item.kind);
      expect(item.summary.length).toBeGreaterThan(0);
      expect(item.raisedAt).toEqual(AT);
      expect(item.details['sourceEvent']).toEqual({ id: '019a7b12-0000-7000-8000-000000000001', type });
      expect(JSON.stringify(item.details)).not.toMatch(/0244|C0000000000|10\.0\.0\.1/);
    }
  });

  it.each(CLASSIFIED_EVENT_TYPES)('%s with an empty payload never throws and keeps the envelope branch', (type) => {
    for (const item of classify(event(type, {}))) expect([BRANCH, null]).toContain(item.branchId);
  });

  it('an unknown event raises nothing', () => {
    expect(classify(event('ord.OrderPlaced', {}))).toEqual([]);
  });

  it('NTF names a document on every item: the order, else the message; a refused report its logged request (B13 continued, cases 57 to 63)', () => {
    const failed = (salesOrderId: string | null) => classify(event('ntf.MessageFailed', { ...FULL['ntf.MessageFailed'], salesOrderId, messageId: OTHER }))[0]!.subject;
    expect(failed(DOC)).toEqual({ id: DOC, docType: 'SALES_ORDER' });
    expect(failed(null)).toEqual({ id: OTHER, docType: 'MESSAGE' });
    expect(classify(event('ntf.MessageSuppressed', { ...FULL['ntf.MessageSuppressed'], salesOrderId: null, messageId: OTHER }))[0]!.subject).toEqual({ id: OTHER, docType: 'MESSAGE' });
    expect(classify(event('ntf.DeliveryReportRejected', { ...FULL['ntf.DeliveryReportRejected'], reportId: OTHER }))[0]).toMatchObject({ abuseCases: [57, 59], subject: { id: OTHER, docType: 'DELIVERY_REPORT' } });
  });

  it('a break resolution asked for names the resolution as its document (B13 continued, case 33)', () => {
    expect(classify(event('pay.BreakResolutionRequested', FULL['pay.BreakResolutionRequested']!))[0]).toMatchObject({ kind: 'RECONCILIATION_BREAK', abuseCases: [33], actorId: ACTOR, amountPesewas: 100n, subject: { id: DOC, docType: 'BREAK_RESOLUTION' } });
  });

  it('PUR names the maker on approvals by another: a credit note its requester, an invoice on a variance its keyer (B13 continued, case 28)', () => {
    expect(classify(event('pur.SupplierCreditNoteApproved', { ...FULL['pur.SupplierCreditNoteApproved'], requestedBy: OTHER }))[0]).toMatchObject({ kind: 'SUPPLIER_CREDIT_NOTE', abuseCases: [28], actorId: OTHER });
    expect(classify(event('pur.SupplierInvoiceMatched', { ...FULL['pur.SupplierInvoiceMatched'], varianceApprovalRequestId: DOC, createdBy: OTHER }))[0]).toMatchObject({ kind: 'SUPPLIER_VARIANCE', abuseCases: [28], actorId: OTHER });
    expect(classify(event('pur.SupplierInvoiceMatched', { ...FULL['pur.SupplierInvoiceMatched'], varianceApprovalRequestId: DOC }))[0]!.actorId).not.toBe(OTHER);
  });

  it('a ledger drift names the first entry that does not balance as its document, or none (B13 continued, case 15)', () => {
    const drift = (unbalancedEntries: unknown) => classify(event('fin.TrialBalanceDriftDetected', { ...FULL['fin.TrialBalanceDriftDetected'], unbalancedEntries }))[0]!;
    expect(drift([{ entryId: OTHER, entryNo: 'JNL-1' }, { entryId: DOC, entryNo: 'JNL-2' }])).toMatchObject({ kind: 'AUDIT_INTEGRITY', abuseCases: [15], amountPesewas: 3n, subject: { id: OTHER, docType: 'JOURNAL_ENTRY' } });
    for (const none of [[], [null], 'not a list']) expect(drift(none).subject).toBeNull();
  });

  it('a credit note issued on approval names its maker, not the approver who issued it (B13 continued, case 31)', () => {
    expect(classify(event('bil.CreditNoteIssued', { ...FULL['bil.CreditNoteIssued'], createdBy: OTHER }))[0]).toMatchObject({ kind: 'CREDIT_NOTE', abuseCases: [31], actorId: OTHER });
    expect(classify(event('bil.CreditNoteIssued', FULL['bil.CreditNoteIssued']!))[0]!.actorId).not.toBe(OTHER);
  });

  it('a refused webhook: WEBHOOK_REJECTED, URGENT, case 5, no person and no amount, its logged request as its document (B13 continued)', () => {
    const [refused] = classify(event('pay.WebhookRejected', FULL['pay.WebhookRejected']!));
    expect(refused).toMatchObject({ kind: 'WEBHOOK_REJECTED', sourceKind: 'REJECTED_SIGNATURE', severity: 'URGENT', abuseCases: [5], actorId: null, amountPesewas: null, subject: { id: DOC, docType: 'WEBHOOK_EVENT' } });
  });

  it('a void request and a void: SALE_VOID, abuse case 1, the cashier, GHS 1,275.00 and the sales order', () => {
    const [request] = classify(event('ord.SaleVoidRequested', FULL['ord.SaleVoidRequested']!));
    expect(request).toMatchObject({ kind: 'SALE_VOID', sourceKind: 'VOID_REQUESTED', abuseCases: [1], actorId: ACTOR, amountPesewas: 127500n, subject: { id: DOC, docType: 'SALES_ORDER' }, branchId: BRANCH, sourceKey: '019a7b12-0000-7000-8000-000000000001:SALE_VOID' });
    expect(request!.summary).toBe('Void of SO-2026-DDW-004198, GHS 1,275.00, requested');
    const [voided] = classify(event('ord.OrderVoided', FULL['ord.OrderVoided']!));
    expect(voided).toMatchObject({ sourceKind: 'VOIDED', actorId: ACTOR, details: { voidedBy: OTHER } });
  });

  it('an override is its size, never negative', () => {
    expect(classify(event('ord.PriceOverrideRequested', FULL['ord.PriceOverrideRequested']!))[0]!.amountPesewas).toBe(5000n);
  });

  it('a consent answered by the customer themselves raises nothing; by staff, CONSENT_RECORDED_BY_STAFF (case 42)', () => {
    expect(classify(event('ord.CustomerConsentAnswered', { ...FULL['ord.CustomerConsentAnswered'], method: 'SIGNED_LINK' }))).toEqual([]);
    expect(classify(event('ord.CustomerConsentAnswered', { ...FULL['ord.CustomerConsentAnswered'], method: 'CUSTOMER_ACCOUNT' }))).toEqual([]);
    const [staff] = classify(event('ord.CustomerConsentAnswered', { ...FULL['ord.CustomerConsentAnswered'], accepted: false }));
    expect(staff).toMatchObject({ kind: 'CONSENT_RECORDED_BY_STAFF', abuseCases: [42], actorId: ACTOR });
    expect(staff!.summary).toContain("customer's no");
  });

  it('a dispatch without a backorder hold raises nothing; with one, BACKORDER_HELD (cases 53, 67) and no phone number', () => {
    expect(classify(event('ord.OrderDispatched', { ...FULL['ord.OrderDispatched'], backorderHeldQty: '0' }))).toEqual([]);
    const [held] = classify(event('ord.OrderCollected', FULL['ord.OrderCollected']!));
    expect(held).toMatchObject({ kind: 'BACKORDER_HELD', sourceKind: 'COLLECTED', abuseCases: [53, 67] });
    expect(classify(event('ord.OrderDispatched', FULL['ord.OrderDispatched']!))[0]!.sourceKind).toBe('DISPATCHED');
  });

  it('a cash drop: unwitnessed REVIEW, witnessed INFO, both CASH_DROP under abuse case 17', () => {
    const [unwitnessed] = classify(event('pos.CashDropped', FULL['pos.CashDropped']!));
    expect(unwitnessed).toMatchObject({ kind: 'CASH_DROP', sourceKind: 'UNWITNESSED_CASH_DROP', severity: 'REVIEW', abuseCases: [17], amountPesewas: 50000n, actorId: ACTOR, subject: { docType: 'SHIFT' } });
    const { unwitnessed: _u, ...rest } = FULL['pos.CashDropped']!;
    const [witnessed] = classify(event('pos.CashDropped', { ...rest, witnessId: OTHER }));
    expect(witnessed).toMatchObject({ sourceKind: 'WITNESSED_CASH_DROP', severity: 'INFO', details: { witnessed: true } });
  });

  it('a shift closed exact raises nothing; short and over raise SHIFT_OVER_SHORT with the size', () => {
    expect(classify(event('pos.ShiftClosed', { ...FULL['pos.ShiftClosed'], overShortDirection: 'EXACT' }))).toEqual([]);
    expect(classify(event('pos.ShiftClosed', FULL['pos.ShiftClosed']!))[0]).toMatchObject({ kind: 'SHIFT_OVER_SHORT', sourceKind: 'FORCE_CLOSED_COUNT', amountPesewas: 12000n });
    const { forceClosed: _f, ...open } = FULL['pos.ShiftClosed']!;
    const [over] = classify(event('pos.ShiftClosed', { ...open, overShortDirection: 'OVER', overShortPesewas: 300 }));
    expect(over).toMatchObject({ sourceKind: 'OVER', amountPesewas: 300n });
    expect(over!.summary).toContain('over by GHS 3.00');
  });

  it("a till's findings take their own kinds: negative stock, late cash, late posting, refusals, a reused token", () => {
    const negative = classify(event('pos.OfflineSaleFlagged', FULL['pos.OfflineSaleFlagged']!))[0]!;
    expect(negative).toMatchObject({ kind: 'NEGATIVE_STOCK', sourceKind: 'STOCK_EXCEPTION', severity: 'URGENT', abuseCases: [11, 36], sourceKey: `stock-exception:${DOC}`, subject: { docType: 'SALES_ORDER' } });
    expect(negative.details['claim']).toEqual({ qty: '1' });
    const kinds: Record<string, string> = {
      PRICE_OVERRIDE: 'PRICE_OVERRIDE',
      NOT_PRICED_AT_SYNC: 'PRICE_OVERRIDE',
      UNIT_NOT_SOLD: 'STOCK_EXCEPTION',
      PROVISIONAL_REF_MISMATCH: 'OFFLINE_SALE_REVIEW',
      TENDERS_DIFFER: 'OFFLINE_SALE_REVIEW',
      BUYER_DETAILS_REFUSED: 'OFFLINE_SALE_REVIEW',
      UNMATCHED_PAYMENT: 'UNMATCHED_PAYMENT',
      OFFLINE_CASH_NOT_TAKEN: 'CASH_HANDED_IN_LATE',
      OFFLINE_LATE_CASH: 'CASH_HANDED_IN_LATE',
      OFFLINE_LATE_POSTING: 'LATE_POSTING',
      TILL_CLOCK_OUT_OF_TOLERANCE: 'LATE_POSTING',
      OFFLINE_SALE_TOO_OLD: 'LATE_POSTING',
      AUTHORISATION_FAILURE: 'AUTHORISATION_FAILURE',
      RECEIPT_TOKEN_REFUSED: 'RECEIPT_TOKEN_REFUSED',
      SOMETHING_NEW: 'OFFLINE_SALE_REVIEW',
    };
    for (const [sourceKind, kind] of Object.entries(kinds)) {
      const [item] = classify(event('pos.OfflineSaleFlagged', { ...FULL['pos.OfflineSaleFlagged'], exceptionKind: sourceKind, fact: {} }));
      expect(item).toMatchObject({ kind, sourceKind });
      expect(item!.sourceKey).toBe(`019a7b12-0000-7000-8000-000000000001:${kind}`);
    }
    expect(classify(event('pos.OfflineSaleFlagged', { ...FULL['pos.OfflineSaleFlagged'], fact: { stockExceptionKind: 'SERIAL_CONFLICT' } }))[0]!.kind).toBe('STOCK_EXCEPTION');
    // A live counter sale's refused receipt token (BL-133, A-398) is the same finding as a synced sale's, on the sale.
    expect(classify(event('pos.CounterSaleFlagged', FULL['pos.CounterSaleFlagged']!))[0]).toMatchObject({
      kind: 'RECEIPT_TOKEN_REFUSED',
      sourceKind: 'RECEIPT_TOKEN_REFUSED',
      severity: 'URGENT',
      abuseCases: [37],
      actorId: ACTOR,
      subject: { id: DOC, docType: 'SALES_ORDER' },
      amountPesewas: 6000n,
    });
    expect(classify(event('pos.OfflineShiftFlagged', { ...FULL['pos.OfflineShiftFlagged'], exceptionKind: 'OFFLINE_SHIFT_REFUSED' }))[0]!.kind).toBe('SYNC_REJECTED');
    expect(classify(event('pos.OfflineShiftFlagged', { ...FULL['pos.OfflineShiftFlagged'], exceptionKind: 'SHIFT_SEQ_DIFFERS' }))[0]!.kind).toBe('OFFLINE_SALE_REVIEW');
    expect(classify(event('pos.OfflineCashMovementFlagged', { ...FULL['pos.OfflineCashMovementFlagged'], exceptionKind: 'CASH_MOVEMENT_REJECTED' }))[0]!.kind).toBe('SYNC_REJECTED');
    expect(classify(event('pos.OfflineCashMovementFlagged', FULL['pos.OfflineCashMovementFlagged']!))[0]).toMatchObject({ kind: 'CASH_HANDED_IN_LATE', amountPesewas: 20000n, subject: { docType: 'SHIFT' } });
    expect(classify(event('pos.OfflineSaleFlagged', { severity: 'LOUD' }))[0]).toMatchObject({ severity: 'REVIEW', sourceKind: 'UNKNOWN', summary: 'UNKNOWN', subject: { id: DOC } });
  });

  it("a till's stock conflict names the case of what it ran into: a hold 23, a promise 24, a serial already sold 11 alone (B13 continued)", () => {
    const conflict = (stockExceptionKind: string) => classify(event('pos.OfflineSaleFlagged', { ...FULL['pos.OfflineSaleFlagged'], abuseCases: [11], fact: { stockExceptionKind, stockExceptionId: DOC } }))[0]!;
    expect(conflict('HOLD_CONFLICT')).toMatchObject({ kind: 'STOCK_EXCEPTION', abuseCases: [11, 23] });
    expect(conflict('RESERVATION_CONFLICT')).toMatchObject({ kind: 'STOCK_EXCEPTION', abuseCases: [11, 24] });
    expect(conflict('SERIAL_CONFLICT')).toMatchObject({ kind: 'STOCK_EXCEPTION', abuseCases: [11] });
  });

  it('a refused sync, a counter gap and the PIN: URGENT under cases 10 and 35, the submission never copied', () => {
    const [rejected] = classify(event('pos.OfflineSaleRejected', FULL['pos.OfflineSaleRejected']!));
    expect(rejected).toMatchObject({ kind: 'SYNC_REJECTED', severity: 'URGENT', abuseCases: [10], amountPesewas: 4000n });
    expect(rejected!.details['submitted']).toBeUndefined();
    expect(classify(event('pos.DeviceCounterGap', FULL['pos.DeviceCounterGap']!))[0]!.summary).toBe('Till sales 3, 4 have not arrived while later ones have');
    expect(classify(event('pos.TillPinFlagged', FULL['pos.TillPinFlagged']!))[0]).toMatchObject({ kind: 'AUTHORISATION_FAILURE', sourceKind: 'LOCKED_CASHIER_SIGNED_OUT', severity: 'REVIEW', abuseCases: [35], details: { supervisorId: OTHER } });
  });

  it("a break: its own kind beside RECONCILIATION_BREAK, keyed by the break so the sweep's view row is the same item", () => {
    const [paidAfterFailure] = classify(event('pay.ReconciliationBreakRaised', FULL['pay.ReconciliationBreakRaised']!));
    expect(paidAfterFailure).toMatchObject({ kind: 'RECONCILIATION_BREAK', sourceKind: 'PROVIDER_PAID_AFTER_FAILURE', severity: 'URGENT', abuseCases: [15, 33, 73], sourceKey: `break:${DOC}`, subject: { docType: 'PAYMENT' }, amountPesewas: 25000n });
    expect(paidAfterFailure!.details['breakDetails']).toEqual({ paidAt: 'x' });
    const [unmatched] = classify(event('pay.ReconciliationBreakRaised', { breakId: DOC, kind: 'UNMATCHED_PAYMENT', sourceDocumentId: DOC, amountPesewas: null }));
    expect(unmatched).toMatchObject({ kind: 'UNMATCHED_PAYMENT', severity: 'REVIEW', abuseCases: [4, 33], subject: { docType: 'PAYMENT_DOCUMENT' }, amountPesewas: null });
    expect(classify(event('pay.ReconciliationBreakRaised', {}))[0]).toMatchObject({ sourceKind: 'UNKNOWN', subject: null, sourceKey: `break:${DOC}` });
    const view = breakFromView({ id: DOC, kind: 'REFUND_FAILED', branchId: BRANCH, paymentId: null, refundId: DOC, reference: null, sourceDocumentId: null, amountPesewas: 4500n, raisedAt: AT });
    expect(view).toMatchObject({ sourceKey: `break:${DOC}`, kind: 'RECONCILIATION_BREAK', sourceKind: 'REFUND_FAILED', amountPesewas: 4500n, details: { sourceEvent: null, sourceView: 'pay.pub_reconciliation_break' } });
    expect(breakFromView({ id: DOC, kind: 'REFUND_FAILED', branchId: null, paymentId: null, refundId: null, reference: 'R', sourceDocumentId: null, amountPesewas: null, raisedAt: AT }).amountPesewas).toBeNull();
  });

  it('stock adjustments: case 7, a breakage 55, a reversal 21, a gain INFO; receipts without an order case 19', () => {
    expect(classify(event('inv.StockWrittenOff', FULL['inv.StockWrittenOff']!))[0]).toMatchObject({ kind: 'STOCK_ADJUSTMENT', severity: 'REVIEW', abuseCases: [7, 21, 55], amountPesewas: 6000n });
    expect(classify(event('inv.StockGainRecorded', FULL['inv.StockGainRecorded']!))[0]).toMatchObject({ severity: 'INFO', abuseCases: [7] });
    expect(classify(event('inv.GoodsReceiptPosted', { ...FULL['inv.GoodsReceiptPosted'], purchaseOrderId: DOC }))).toEqual([]);
    expect(classify(event('inv.GoodsReceiptPosted', { ...FULL['inv.GoodsReceiptPosted'], kind: 'HARVEST' }))).toEqual([]);
    expect(classify(event('inv.GoodsReceiptPosted', FULL['inv.GoodsReceiptPosted']!))[0]).toMatchObject({ kind: 'GOODS_RECEIPT_UNMATCHED', abuseCases: [19] });
  });

  it('a purchase receipt naming no order carries its value (B13 continued, case 19)', () => {
    expect(classify(event('inv.GoodsReceiptPosted', { ...FULL['inv.GoodsReceiptPosted'], totalValuePesewas: 110_000 }))[0]).toMatchObject({ kind: 'GOODS_RECEIPT_UNMATCHED', abuseCases: [19], amountPesewas: 110_000n });
  });

  it('any other movement reversed by hand with its reason is STOCK_ADJUSTMENT, cases 7 and 21, naming who asked; a document’s own correction, with no reason, is not (B13 continued)', () => {
    expect(classify(event('inv.GoodsReceived', FULL['inv.GoodsReceived']!))).toEqual([
      expect.objectContaining({ kind: 'STOCK_ADJUSTMENT', sourceKind: 'RECEIPT_PURCHASE', severity: 'REVIEW', abuseCases: [7, 21], actorId: OTHER, amountPesewas: 75001n, subject: { id: DOC, docType: 'STOCK_ADJUSTMENT' } }),
    ]);
    expect(classify(event('inv.StockIssuedForSale', { ...FULL['inv.StockIssuedForSale'], reasonCode: null }))).toEqual([]);
    expect(classify(event('inv.StockIssuedForSale', { ...FULL['inv.StockIssuedForSale'], reversesMovementId: null }))).toEqual([]);
  });

  it('an adjustment or reversal posted on approval names the person who asked, the poster in its details (B13 continued, cases 7 and 21)', () => {
    const asked = classify({ ...event('inv.StockWrittenOff', { ...FULL['inv.StockWrittenOff'], requestedBy: OTHER }) })[0];
    expect(asked).toMatchObject({ abuseCases: [7, 21, 55], actorId: OTHER });
    expect(asked!.details).toMatchObject({ postedBy: expect.any(String) });
    expect(asked!.details['postedBy']).not.toBe(OTHER);
    expect(classify(event('inv.StockWrittenOff', FULL['inv.StockWrittenOff']!))[0]!.actorId).toBe(asked!.details['postedBy']);
  });

  it('names cases 22, 39 and 46 (B12 continued 4): a stock take variance, an animal priced again from the pack, a failed refund', () => {
    const counted = { ...FULL['inv.StockWrittenOff'], movementType: 'STOCKTAKE_LOSS', reasonCode: 'COUNT_ERROR', reversesMovementId: null };
    expect(classify(event('inv.StockWrittenOff', counted))[0]).toMatchObject({ kind: 'STOCK_ADJUSTMENT', sourceKind: 'STOCKTAKE_LOSS', abuseCases: [7, 22] });
    expect(classify(event('inv.StockGainRecorded', { ...FULL['inv.StockGainRecorded'], movementType: 'STOCKTAKE_GAIN', reasonCode: 'FOUND_STOCK' }))[0]).toMatchObject({ severity: 'INFO', abuseCases: [7, 22] });
    const override = { ...FULL['pos.OfflineSaleFlagged'], exceptionKind: 'PRICE_OVERRIDE', severity: 'REVIEW', abuseCases: [3] };
    const repriced = classify(event('pos.OfflineSaleFlagged', { ...override, fact: { varianceReasonCode: 'CUSTOMER_LOYALTY', pricedFrom: { weightKg: '31.250', gradeId: null, weightSource: 'SCALE' } } }))[0];
    expect(repriced).toMatchObject({ kind: 'PRICE_OVERRIDE', abuseCases: [3, 39] });
    expect(classify(event('pos.OfflineSaleFlagged', { ...override, fact: { varianceReasonCode: 'OFFLINE_PACK_PRICE' } }))[0]).toMatchObject({ abuseCases: [3, 39] });
    expect(classify(event('pos.OfflineSaleFlagged', { ...override, fact: { varianceReasonCode: 'CUSTOMER_LOYALTY' } }))[0]).toMatchObject({ abuseCases: [3] });
    const failed = classify(event('pay.ReconciliationBreakRaised', { breakId: DOC, kind: 'REFUND_FAILED', refundId: DOC, amountPesewas: 4500 }))[0];
    expect(failed).toMatchObject({ kind: 'RECONCILIATION_BREAK', sourceKind: 'REFUND_FAILED', abuseCases: [15, 33, 46] });
    expect(breakFromView({ id: DOC, kind: 'REFUND_FAILED', branchId: BRANCH, paymentId: null, refundId: DOC, reference: null, sourceDocumentId: null, amountPesewas: 4500n, raisedAt: AT }).abuseCases).toEqual([15, 33, 46]);
  });

  it('mortality is REVIEW when it waits for approval and INFO when not; a reused photograph URGENT', () => {
    expect(classify(event('liv.MortalityReported', FULL['liv.MortalityReported']!))[0]).toMatchObject({ kind: 'MORTALITY', severity: 'REVIEW', abuseCases: [2], amountPesewas: 58900n, actorId: ACTOR, subject: { docType: 'MORTALITY_RECORD' } });
    const cull = classify(event('liv.MortalityReported', { ...FULL['liv.MortalityReported'], kind: 'CULL', needsApproval: false }))[0]!;
    expect(cull.severity).toBe('INFO');
    expect(cull.summary).toContain('culled');
    expect(classify(event('liv.MortalityPhotoReused', FULL['liv.MortalityPhotoReused']!))[0]).toMatchObject({ kind: 'MORTALITY_PHOTO_REUSED', severity: 'URGENT' });
    expect(classify(event('prc.ProcessingOrderReversed', { ...FULL['prc.ProcessingOrderReversed'], needsApproval: false }))[0]!.severity).toBe('INFO');
  });

  it('payout changes: a supplier case 13 for everyone, an investor case 70 for the investor books only', () => {
    expect(classify(event('pur.SupplierPayoutChanged', FULL['pur.SupplierPayoutChanged']!))[0]).toMatchObject({ kind: 'PAYOUT_DETAIL_CHANGE', sourceKind: 'SUPPLIER_CHANGED', severity: 'URGENT', abuseCases: [13], restrictedTo: null, details: { party: 'SUPPLIER', partyId: DOC } });
    expect(classify(event('pur.SupplierPayoutChanged', FULL['pur.SupplierPayoutChanged']!))[0]!.summary).toContain('none to ****9876');
    expect(classify(event('cap.InvestorPayoutChangeRequested', FULL['cap.InvestorPayoutChangeRequested']!))[0]).toMatchObject({ sourceKind: 'INVESTOR_REQUESTED', severity: 'REVIEW', abuseCases: [70], restrictedTo: INVESTOR_ITEM_PERMISSION });
  });

  it('an invoice raises SUPPLIER_VARIANCE (case 28) only when paid on an approved variance', () => {
    expect(classify(event('pur.SupplierInvoiceMatched', { ...FULL['pur.SupplierInvoiceMatched'], varianceApprovalRequestId: null }))).toEqual([]);
    expect(classify(event('pur.ExpenseInvoiceApproved', FULL['pur.ExpenseInvoiceApproved']!))[0]).toMatchObject({ sourceKind: 'EXPENSE_INVOICE', abuseCases: [28] });
  });

  it('a disposal at a gain raises nothing; at a loss, the loss', () => {
    expect(classify(event('fin.FixedAssetDisposed', { ...FULL['fin.FixedAssetDisposed'], lossPesewas: 0 }))).toEqual([]);
    expect(classify(event('fin.FixedAssetDisposed', FULL['fin.FixedAssetDisposed']!))[0]).toMatchObject({ kind: 'ASSET_DISPOSAL', amountPesewas: 40n, abuseCases: [30] });
  });

  it('CAP: a backdated contribution, a run not at 40 percent, withdrawals and loans, all for the investor books only', () => {
    const [backdated] = classify(event('cap.CapitalContributed', FULL['cap.CapitalContributed']!));
    expect(backdated).toMatchObject({ kind: 'BACKDATED_CONTRIBUTION', abuseCases: [69], amountPesewas: 500000n, details: { recordedOn: '2026-11-13', valueDate: '2026-09-30' }, restrictedTo: INVESTOR_ITEM_PERMISSION });
    expect(classify(event('cap.CapitalContributed', { ...FULL['cap.CapitalContributed'], valueDate: '2026-11-13' }))).toEqual([]);
    const run = classify(event('cap.DistributionDeclared', FULL['cap.DistributionDeclared']!));
    expect(run.map((i) => i.kind)).toEqual(['DISTRIBUTION', 'RETENTION_RATE']);
    expect(run[1]).toMatchObject({ abuseCases: [69], details: { retentionRatePercent: '30.00', ownerRatePercent: OWNER_RETENTION_PERCENT } });
    expect(classify(event('cap.DistributionDeclared', { ...FULL['cap.DistributionDeclared'], retentionRatePercent: '40.00' })).map((i) => i.kind)).toEqual(['DISTRIBUTION']);
    expect(classify(event('cap.DistributionDeclared', { ...FULL['cap.DistributionDeclared'], retentionRatePercent: '40' })).map((i) => i.kind)).toEqual(['DISTRIBUTION']);
    expect(classify(event('cap.FinancingAccrualBlocked', FULL['cap.FinancingAccrualBlocked']!))[0]).toMatchObject({ kind: 'ACCRUAL_BLOCKED', sourceKey: `accrual-blocked:${DOC}:2026-10-31`, abuseCases: [71] });
    expect(classify(event('cap.FinancingAccrualBlocked', {}))[0]!.sourceKey).toBe(`accrual-blocked:${DOC}:`);
    expect(classify(event('cap.CapitalWithdrawn', FULL['cap.CapitalWithdrawn']!))[0]).toMatchObject({ kind: 'CAPITAL_WITHDRAWAL', abuseCases: [68], actorId: ACTOR, details: { approvedBy: OTHER } });
    expect(classify(event('cap.LoanRepaid', FULL['cap.LoanRepaid']!))[0]!.amountPesewas).toBe(104500n);
    expect(classify(event('cap.GrantReceived', FULL['cap.GrantReceived']!))[0]!.sourceKind).toBe('GRANT_RECEIVED');
    for (const type of CLASSIFIED_EVENT_TYPES.filter((t) => t.startsWith('cap.'))) {
      for (const item of classify(event(type, FULL[type]!))) expect(item.restrictedTo === INVESTOR_ITEM_PERMISSION || item.kind === 'PAYOUT_DETAIL_CHANGE').toBe(true);
    }
  });

  it('CST: an allocation case 72, a drift URGENT with both differences summed', () => {
    expect(classify(event('cst.OverheadAllocated', FULL['cst.OverheadAllocated']!))[0]).toMatchObject({ kind: 'OVERHEAD_ALLOCATION', abuseCases: [72], actorId: ACTOR, amountPesewas: 30001n, details: { checkerId: OTHER } });
    expect(classify(event('cst.ProjectionDriftDetected', FULL['cst.ProjectionDriftDetected']!))[0]).toMatchObject({ kind: 'PROJECTION_DRIFT', amountPesewas: 20n, abuseCases: [15, 72] });
    expect(classify(event('rpt.ProjectionDriftDetected', FULL['rpt.ProjectionDriftDetected']!))[0]).toMatchObject({ kind: 'PROJECTION_DRIFT', sourceKind: 'rpt.sale_fact', amountPesewas: 1n, abuseCases: [15] });
    expect(classify(event('rpt.ProjectionDriftDetected', { projection: 'rpt.sale_fact', measure: 'PESEWAS', projectedTotal: '5', ofRecordTotal: '7' }))[0]!.amountPesewas).toBe(2n);
    const stock = classify(event('rpt.ProjectionDriftDetected', { projection: 'rpt.stock_position_fact', measure: 'QTY', projectedTotal: '13.000', ofRecordTotal: '12.000', differenceCount: 1 }))[0]!;
    expect([stock.amountPesewas, stock.summary]).toEqual([null, 'The daily stock position do not match their module of record for  to : 1 difference(s), nothing corrected']);
    expect(classify(event('cst.ProjectionDriftDetected', { revenueProjectedPesewas: '7', revenueLedgerPesewas: '5', costOfSalesProjectedPesewas: '1', costOfSalesLedgerPesewas: '4' }))[0]!.amountPesewas).toBe(5n);
  });

  it("DEL: an exact hand-in raises nothing; a short one URGENT; an over one REVIEW; a short proof and a part delivery each their own", () => {
    expect(classify(event('del.DriverCashRemitted', { ...FULL['del.DriverCashRemitted'], varianceDirection: 'EXACT' }))).toEqual([]);
    expect(classify(event('del.DriverCashRemitted', FULL['del.DriverCashRemitted']!))[0]).toMatchObject({ kind: 'DRIVER_VARIANCE', severity: 'URGENT', amountPesewas: 10000n, abuseCases: [6, 43, 47] });
    expect(classify(event('del.DriverCashRemitted', { ...FULL['del.DriverCashRemitted'], varianceDirection: 'OVER', shortPesewas: 0, overPesewas: 700 }))[0]).toMatchObject({ severity: 'REVIEW', amountPesewas: 700n });
    expect(classify(event('del.DeliveryCompleted', FULL['del.DeliveryCompleted']!)).map((i) => i.kind)).toEqual(['DRIVER_VARIANCE', 'PART_DELIVERY']);
    expect(classify(event('del.DeliveryCompleted', { ...FULL['del.DeliveryCompleted'], codShortPesewas: 0, returnedLines: [] }))).toEqual([]);
    expect(classify(event('del.DeliveryWrittenOff', { ...FULL['del.DeliveryWrittenOff'], unaccounted: false }))[0]).toMatchObject({ sourceKind: 'ACCOUNTED', severity: 'REVIEW' });
    expect(classify(event('del.DeliveryRescheduled', { ...FULL['del.DeliveryRescheduled'], reattempt: false }))[0]!.sourceKind).toBe('RESCHEDULED');
    expect(classify(event('del.ProofFileReused', FULL['del.ProofFileReused']!))[0]!.summary).toContain('signature');
    expect(classify(event('del.ProofFileReused', { ...FULL['del.ProofFileReused'], file: 'PHOTO' }))[0]!.summary).toContain('photograph');
  });

  it('QUO: a quote holding nothing raises nothing; a staff-address decision is URGENT in the same browser', () => {
    expect(classify(event('quo.QuoteIssued', { ...FULL['quo.QuoteIssued'], holds: [] }))).toEqual([]);
    expect(classify(event('quo.QuoteIssued', FULL['quo.QuoteIssued']!))[0]!.details['holds']).toHaveLength(1);
    expect(classify(event('quo.QuoteLinkDecidedFromStaffAddress', FULL['quo.QuoteLinkDecidedFromStaffAddress']!))[0]).toMatchObject({ kind: 'QUOTE_ACCEPTED_BY_STAFF', severity: 'URGENT', abuseCases: [40] });
    const declined = classify(event('quo.QuoteLinkDecidedFromStaffAddress', { ...FULL['quo.QuoteLinkDecidedFromStaffAddress'], decision: 'DECLINED', sameBrowser: false }))[0]!;
    expect(declined.severity).toBe('REVIEW');
    expect(declined.summary).toContain('declined');
    expect(classify(event('quo.QuoteWithdrawn', { ...FULL['quo.QuoteWithdrawn'], wasIssued: false }))[0]!.severity).toBe('INFO');
  });

  it('NTF: a rate-limited message REVIEW, any other INFO; a refused report without its source address', () => {
    expect(classify(event('ntf.MessageSuppressed', { ...FULL['ntf.MessageSuppressed'], reason: 'NO_LINK' }))[0]!.severity).toBe('INFO');
    expect(classify(event('ntf.DeliveryReportRejected', FULL['ntf.DeliveryReportRejected']!))[0]!.details['sourceIp']).toBeUndefined();
  });

  it("NTF: a till sale's receipt held back for want of a link is counted, never its own item (the owner, 2026-11-25)", () => {
    const unlinked = event('ntf.MessageSuppressed', { ...FULL['ntf.MessageSuppressed'], templateCode: 'SALE_RECEIPT', reason: 'NO_LINK', abuseCases: [60] });
    expect(classify(unlinked)).toEqual([]);
    expect(unlinkedTillReceipt(unlinked)).toEqual({ salesOrderId: DOC, branchId: BRANCH });
    expect(unlinkedTillReceipt(event('ntf.MessageSuppressed', { ...FULL['ntf.MessageSuppressed'], templateCode: 'SALE_RECEIPT', reason: 'NO_LINK' }, { branchId: null }))).toBeNull();
    expect(unlinkedTillReceipt(event('ntf.MessageSuppressed', { ...FULL['ntf.MessageSuppressed'], templateCode: 'SALE_RECEIPT', reason: 'NO_LINK', salesOrderId: null }))).toBeNull();
    // Every other message held back stays its own item: a rate-limited receipt, a cart reminder with no link.
    for (const other of [{ templateCode: 'SALE_RECEIPT', reason: 'RATE_LIMITED' }, { templateCode: 'CART_REMINDER', reason: 'NO_LINK' }]) {
      const e = event('ntf.MessageSuppressed', { ...FULL['ntf.MessageSuppressed'], ...other });
      expect(unlinkedTillReceipt(e)).toBeNull();
      expect(classify(e)).toEqual([expect.objectContaining({ kind: 'MESSAGE_SUPPRESSED', sourceKind: other.reason })]);
    }
    expect(unlinkedTillReceipt(event('ntf.MessageFailed', { ...FULL['ntf.MessageSuppressed'], templateCode: 'SALE_RECEIPT', reason: 'NO_LINK' }))).toBeNull();
  });

  it('IAM: a grant to oneself is marked, a revocation named, a role change counted (case 16)', () => {
    const [self] = classify(event('iam.RoleGranted', FULL['iam.RoleGranted']!, { branchId: null }));
    expect(self).toMatchObject({ kind: 'PERMISSION_CHANGE', sourceKind: 'GRANT_GRANTED', abuseCases: [16], branchId: BRANCH, details: { selfGrant: true } });
    expect(self!.summary).toContain('by themselves');
    const [revoked] = classify(event('iam.RoleRevoked', {}));
    expect(revoked).toMatchObject({ sourceKind: 'GRANT_REVOKED', branchId: BRANCH });
    expect(classify(event('iam.RoleGranted', {}))[0]!.sourceKind).toBe('GRANT_GRANTED');
    expect(classify(event('iam.RoleChanged', FULL['iam.RoleChanged']!))[0]!.summary).toBe('Role MANAGER updated: 1 permission(s) added, 0 removed');
  });

  it('IAM: a grant at the smoke-test branch is abuse case 85 as well as 16, an ordinary grant 16 alone (ADR-0116)', () => {
    const [atTest] = classify(event('iam.RoleGranted', { ...FULL['iam.RoleGranted']!, testBranch: true }));
    expect(atTest).toMatchObject({ kind: 'PERMISSION_CHANGE', sourceKind: 'GRANT_GRANTED', abuseCases: [16, 85], details: { testBranch: true } });
    expect(atTest!.summary).toContain('at the smoke-test branch');
    const [ordinary] = classify(event('iam.RoleGranted', FULL['iam.RoleGranted']!));
    expect(ordinary!.abuseCases).toEqual([16]);
    expect(ordinary!.details).not.toHaveProperty('testBranch');
    expect(ordinary!.summary).not.toContain('smoke-test');
  });

  it('removes contact and identity details at every depth, keeping words that only contain the letters', () => {
    expect(withoutPersonalData({ costing: 1, buyerTin: 'x', tin: 'y', TIN: 'z', contactPhone: '0244', ip: '1', nested: [{ email: 'a', ok: true }], sourceIp: '2', clientIp: '3' })).toEqual({ costing: 1, nested: [{ ok: true }] });
    expect(withoutPersonalData('plain')).toBe('plain');
  });

  it('names what it can when a payload carries only the fields that raise the item', () => {
    const minimal: [string, Record<string, unknown>][] = [
      ['fin.FixedAssetDisposed', { lossPesewas: 5 }],
      ['cap.DistributionDeclared', { retentionRatePercent: '10.00' }],
      ['del.DeliveryCompleted', { codShortPesewas: 1, returnedLines: [{}] }],
      ['quo.QuoteIssued', { holds: [{ heldQty: '1' }, { heldQty: 2 }] }],
      ['ord.OrderDispatched', { backorderHeldQty: '1' }],
      ['pur.SupplierInvoiceMatched', { varianceApprovalRequestId: DOC }],
    ];
    for (const [type, payload] of minimal) for (const item of classify(event(type, payload))) expect(item.summary).not.toMatch(/undefined|null/);
    expect(classify(event('quo.QuoteIssued', { holds: [{ heldQty: '1' }, { heldQty: 2 }] }))[0]!.details['holds']).toHaveLength(1);
  });

  it('takes amounts as integers or integer strings only', () => {
    expect(classify(event('pay.RefundRequested', { amountPesewas: 1.5 }))[0]!.amountPesewas).toBeNull();
    expect(classify(event('pay.RefundRequested', { amountPesewas: '-7' }))[0]!.amountPesewas).toBe(-7n);
    expect(classify(event('pay.RefundRequested', { amountPesewas: 'seven' }))[0]!.amountPesewas).toBeNull();
  });
});

describe('the sweep: records that raise items without an event', () => {
  const row = { id: DOC, occurredAt: AT, actorId: ACTOR, branchId: BRANCH, module: 'iam', entityType: 'Permission', entityId: null, metadata: null, after: null };

  it('an authorisation refusal is AUTHORISATION_FAILURE, abuse case 8, with the permission asked for', () => {
    expect(auditFinding({ ...row, action: 'AUTHORISATION_FAILURE', metadata: { permission: 'fin.report.read', reason: 'NO_GRANT', locationId: null } })).toMatchObject({ kind: 'AUTHORISATION_FAILURE', sourceKind: 'IAM_REFUSAL', abuseCases: [8], actorId: ACTOR, sourceKey: `audit:${DOC}`, summary: 'A request needing fin.report.read was refused (NO_GRANT)' });
    expect(auditFinding({ ...row, action: 'AUTHORISATION_FAILURE' })!.summary).toBe('A request needing a permission was refused (refused)');
  });

  it('a report export, and a refused report permission, are also case 76 (B13 continued)', () => {
    expect(auditFinding({ ...row, action: 'EXPORT', entityType: 'ReportRun', after: { entity: 'CUSTOMER_LIST', rowCount: 150, bulk: true } })).toMatchObject({ kind: 'BULK_EXPORT', abuseCases: [9, 76] });
    expect(auditFinding({ ...row, action: 'AUTHORISATION_FAILURE', metadata: { permission: 'rpt.report.export.bulk', reason: 'NO_GRANT' } })).toMatchObject({ kind: 'AUTHORISATION_FAILURE', abuseCases: [8, 76] });
  });

  it('a data-subject export is BULK_EXPORT and case 86; an erasure asked or done is DATA_PROTECTION, case 87, and a policy change case 88 (ADR-0121)', () => {
    const dsr = { ...row, module: 'aud', entityType: 'DataSubjectRequest', entityId: DOC };
    expect(auditFinding({ ...dsr, action: 'EXPORT', after: { entity: 'DATA_SUBJECT_EXPORT', format: 'JSON', rowCount: 1, bulk: true } })).toMatchObject({
      kind: 'BULK_EXPORT',
      severity: 'REVIEW',
      abuseCases: [9, 86],
      subject: { id: DOC, docType: 'DATA_SUBJECT_REQUEST' },
    });
    const meta = { requestNo: 'DSR-2026-DDW-000001', kind: 'DELETION', subjectType: 'CUSTOMER', subjectId: DOC, approvalRequestId: DOC };
    expect(auditFinding({ ...dsr, action: 'DATA_SUBJECT_ERASURE_REQUESTED', metadata: meta })).toMatchObject({
      kind: 'DATA_PROTECTION',
      sourceKind: 'DATA_SUBJECT_ERASURE_REQUESTED',
      severity: 'REVIEW',
      abuseCases: [87],
      actorId: ACTOR,
      subject: { id: DOC, docType: 'DATA_SUBJECT_REQUEST' },
      summary: "A deletion of a data subject's personal data was asked for (DSR-2026-DDW-000001)",
      details: { requestNo: 'DSR-2026-DDW-000001', subjectType: 'CUSTOMER', approvalRequestId: DOC },
    });
    const erased = auditFinding({ ...dsr, action: 'DATA_SUBJECT_ERASED', metadata: { ...meta, requestedBy: 'maker', approvedBy: 'checker', retainedCategories: ['FINANCIAL_DOCUMENT'] } })!;
    expect(erased).toMatchObject({ kind: 'DATA_PROTECTION', abuseCases: [87], details: { requestedBy: 'maker', approvedBy: 'checker', retainedCategories: ['FINANCIAL_DOCUMENT'] } });
    expect(JSON.stringify(erased)).not.toContain('subjectId');
    const policy = { ...row, module: 'aud', entityType: 'RetentionPolicy', entityId: DOC, action: 'RETENTION_POLICY_CHANGED' };
    expect(auditFinding({ ...policy, metadata: { dataCategory: 'CUSTOMER_PROFILE', blocksDeletionRequest: false, shortened: true } })).toMatchObject({
      kind: 'DATA_PROTECTION',
      severity: 'URGENT',
      abuseCases: [88],
      summary: 'The retention policy for CUSTOMER_PROFILE was changed: its period was shortened',
    });
    expect(auditFinding({ ...policy, metadata: { dataCategory: 'CART', blocksDeletionRequest: false, shortened: false } })).toMatchObject({ severity: 'REVIEW', summary: 'The retention policy for CART was changed' });
  });

  it('a data-protection row with no metadata or entity still makes an item that names nothing it does not know (ADR-0121)', () => {
    const bare = { ...row, module: 'aud', entityId: null, metadata: null };
    expect(auditFinding({ ...bare, entityType: 'RetentionPolicy', action: 'RETENTION_POLICY_CHANGED' })).toMatchObject({
      severity: 'REVIEW',
      summary: 'The retention policy for a data category was changed',
      details: { policyId: null, dataCategory: null, blocksDeletionRequest: null, shortened: false, after: null },
    });
    for (const [action, summary] of [
      ['DATA_SUBJECT_ERASURE_REQUESTED', "A deletion of a data subject's personal data was asked for (a data-subject request)"],
      ['DATA_SUBJECT_ERASED', "A data subject's personal data was erased (a data-subject request)"],
    ] as const) {
      expect(auditFinding({ ...bare, entityType: 'DataSubjectRequest', action })).toMatchObject({
        kind: 'DATA_PROTECTION',
        subject: null,
        summary,
        details: { requestNo: null, subjectType: null, approvalRequestId: null, requestedBy: null, approvedBy: null, retainedCategories: null },
      });
    }
  });

  it('a retention run that changed rows is case 90: people anonymised for review, a purge for information (ADR-0122)', () => {
    const run = { ...row, module: 'aud', entityType: 'RetentionPolicy', entityId: DOC, action: 'RETENTION_RUN' };
    expect(auditFinding({ ...run, metadata: { dataCategory: 'CUSTOMER_PROFILE', action: 'ANONYMISE', rowsAffected: 3, cutoff: '2023-12-03T04:00:00.000Z' } })).toMatchObject({
      kind: 'DATA_PROTECTION',
      sourceKind: 'RETENTION_RUN',
      severity: 'REVIEW',
      abuseCases: [90],
      subject: null,
      summary: 'The retention job anonymised 3 CUSTOMER_PROFILE row(s) past their period',
      details: { policyId: DOC, dataCategory: 'CUSTOMER_PROFILE', action: 'ANONYMISE', rowsAffected: 3, cutoff: '2023-12-03T04:00:00.000Z' },
    });
    expect(auditFinding({ ...run, metadata: { dataCategory: 'STAFF_ACCOUNT', action: 'ANONYMISE', rowsAffected: 1 } })).toMatchObject({ severity: 'REVIEW' });
    expect(auditFinding({ ...run, metadata: { dataCategory: 'CART', action: 'PURGE', rowsAffected: 12 } })).toMatchObject({ severity: 'INFO', summary: 'The retention job purged 12 CART row(s) past their period' });
    expect(auditFinding({ ...run, entityId: null, metadata: null })).toMatchObject({
      severity: 'INFO',
      summary: 'The retention job purged some record row(s) past their period',
      details: { policyId: null, dataCategory: null, action: null, rowsAffected: null, cutoff: null },
    });
  });

  it('a refused grant or role change is also case 16, someone reaching for a higher role (B13 continued)', () => {
    for (const permission of ['iam.grant.manage', 'iam.role.manage']) {
      expect(auditFinding({ ...row, action: 'AUTHORISATION_FAILURE', metadata: { permission, reason: 'SELF_GRANT' } })).toMatchObject({ kind: 'AUTHORISATION_FAILURE', abuseCases: [8, 16], actorId: ACTOR });
    }
  });

  it("an investor's probe of another investor's record (CAP's refusal) names the record and is kept for the investor books' readers (B13 continued, case 8)", () => {
    const probe = { ...row, module: 'cap', action: 'AUTHORISATION_FAILURE', entityType: 'InvestorDocument', entityId: OTHER, metadata: { realm: 'INVESTOR', reason: 'NOT_OWN_DOCUMENT' } };
    expect(auditFinding(probe)).toMatchObject({ kind: 'AUTHORISATION_FAILURE', sourceKind: 'CAP_REFUSAL', abuseCases: [8], actorId: ACTOR, subject: { id: OTHER, docType: 'INVESTOR_DOCUMENT' }, restrictedTo: 'cap.capital.read' });
    expect(auditFinding({ ...probe, entityType: 'InvestorPortal' })).toMatchObject({ subject: { id: OTHER, docType: 'INVESTOR_RECORD' }, restrictedTo: 'cap.capital.read' });
    expect(auditFinding({ ...probe, entityId: null })).toMatchObject({ subject: null, restrictedTo: null });
  });

  it('a price lookup refused outside the channels the caller sells on is also case 84, naming the channel (R16 closed)', () => {
    const finding = auditFinding({ ...row, action: 'AUTHORISATION_FAILURE', metadata: { permission: 'mdm.price.resolve', reason: 'NO_GRANT', channel: 'WHOLESALE', sellingPermission: 'ord.order.create', locationId: null } })!;
    expect(finding).toMatchObject({ kind: 'AUTHORISATION_FAILURE', abuseCases: [8, 84], summary: 'A request needing mdm.price.resolve was refused (NO_GRANT) on channel WHOLESALE' });
    expect(finding.details).toMatchObject({ channel: 'WHOLESALE', sellingPermission: 'ord.order.create' });
    expect(auditFinding({ ...row, action: 'AUTHORISATION_FAILURE', metadata: { permission: 'mdm.price.resolve', reason: 'NO_GRANT' } })!.abuseCases).toEqual([8, 84]);
    expect(auditFinding({ ...row, action: 'AUTHORISATION_FAILURE', metadata: { permission: 'mdm.price.resolve', reason: 'OUT_OF_SCOPE', channel: 'POS' } })!.details).toMatchObject({ channel: 'POS', sellingPermission: null });
  });

  it('a refusal of an integration key by the policy engine is also case 79 (ADR-0112)', () => {
    expect(auditFinding({ ...row, action: 'AUTHORISATION_FAILURE', metadata: { permission: 'ord.order.create', reason: 'NO_GRANT', actorKind: 'API_KEY' } })!.abuseCases).toEqual([8, 79]);
  });

  it('a refused, flooding or misplaced key is AUTHORISATION_FAILURE: case 77 (URGENT for a wrong secret) or 79', () => {
    const key = { ...row, entityType: 'ApiCredential', entityId: DOC };
    expect(auditFinding({ ...key, action: 'API_KEY_REFUSED', metadata: { keyPrefix: 'hk_live_AAAA0000', reason: 'BAD_SECRET', operationId: 'listStockOnHand' } })).toMatchObject({ kind: 'AUTHORISATION_FAILURE', sourceKind: 'API_KEY_REFUSED', severity: 'URGENT', abuseCases: [77], summary: 'API key hk_live_AAAA0000 was refused (BAD_SECRET)', details: { credentialId: DOC } });
    expect(auditFinding({ ...key, action: 'API_KEY_REFUSED', metadata: { reason: 'REVOKED' } })).toMatchObject({ severity: 'REVIEW', summary: 'API key a key was refused (REVOKED)' });
    expect(auditFinding({ ...key, action: 'API_KEY_RATE_LIMITED', metadata: { keyPrefix: 'hk_live_AAAA0000', reason: 'LIMIT' } })).toMatchObject({ severity: 'REVIEW', abuseCases: [79], summary: 'API key hk_live_AAAA0000 went past its rate limit' });
    expect(auditFinding({ ...key, action: 'API_KEY_NOT_ACCEPTED', metadata: { keyPrefix: 'hk_live_AAAA0000', operationId: 'getCurrentSession' } })).toMatchObject({ abuseCases: [79], summary: 'API key hk_live_AAAA0000 was presented to getCurrentSession, which takes no key' });
    expect(auditFinding({ ...key, action: 'API_KEY_NOT_ACCEPTED' })!.summary).toBe('API key a key was presented to an operation, which takes no key');
  });

  it('a key issued, a scope set and a scope refused are PERMISSION_CHANGE, case 78', () => {
    const base = { ...row, entityType: 'ApiCredential', entityId: DOC };
    expect(auditFinding({ ...base, action: 'API_KEY_ISSUED', after: { keyPrefix: 'hk_live_AAAA0000', rateLimitPerMinute: 60 }, metadata: { rotatedFrom: null } })).toMatchObject({ kind: 'PERMISSION_CHANGE', sourceKind: 'API_KEY_ISSUED', severity: 'REVIEW', abuseCases: [78], summary: 'API key hk_live_AAAA0000 issued, 60 calls a minute' });
    expect(auditFinding({ ...base, action: 'API_KEY_ISSUED', metadata: { rotatedFrom: DOC } })!.summary).toBe('API key  issued by rotation, ? calls a minute');
    expect(auditFinding({ ...base, action: 'API_SCOPE_SET', after: { roleCodes: ['INTEGRATION_STOCK'], branchIds: [BRANCH] } })!.summary).toBe("An integration's reach set to INTEGRATION_STOCK at 1 branch(es)");
    expect(auditFinding({ ...base, action: 'API_SCOPE_SET' })!.summary).toBe("An integration's reach set to  at 0 branch(es)");
    const refused = auditFinding({ ...base, action: 'API_SCOPE_REFUSED', metadata: { problems: [{ reason: 'STEP_UP' }, { reason: 'ADMINISTRATION' }, { reason: 'STEP_UP' }] } });
    expect(refused).toMatchObject({ severity: 'URGENT', abuseCases: [78], summary: 'An integration was refused a reach too wide: 3 rule(s) broken (ADMINISTRATION, STEP_UP)' });
    expect(auditFinding({ ...base, action: 'API_SCOPE_REFUSED' })!.summary).toBe('An integration was refused a reach too wide: 0 rule(s) broken ()');
  });

  it('a webhook URL refused at save or at send is AUTHORISATION_FAILURE, URGENT, case 80 (ADR-0113)', () => {
    const hook = { ...row, module: 'api', entityType: 'WebhookEndpoint', entityId: DOC };
    expect(auditFinding({ ...hook, action: 'WEBHOOK_URL_REFUSED', metadata: { integrationId: ACTOR, stage: 'SAVE', problem: 'LOOPBACK', host: '127.0.0.1' } })).toMatchObject({
      kind: 'AUTHORISATION_FAILURE',
      sourceKind: 'WEBHOOK_URL_REFUSED',
      severity: 'URGENT',
      abuseCases: [80],
      summary: 'A webhook URL was refused (LOOPBACK) for host 127.0.0.1',
      details: { integrationId: ACTOR, endpointId: DOC, stage: 'SAVE', problem: 'LOOPBACK', deliveryId: null },
    });
    expect(auditFinding({ ...hook, entityId: null, action: 'WEBHOOK_URL_REFUSED' })).toMatchObject({ summary: 'A webhook URL was refused (refused)', details: { integrationId: null, endpointId: null, stage: null, problem: null, host: null } });
    expect(auditFinding({ ...hook, action: 'WEBHOOK_URL_REFUSED', metadata: { stage: 'SEND', problem: 'PRIVATE', host: 'erp.example.com', deliveryId: DOC } })!.summary).toBe(
      "A webhook endpoint's host erp.example.com now resolves to an address that is not public (PRIVATE): nothing was sent and the endpoint was disabled",
    );
    expect(auditFinding({ ...hook, action: 'WEBHOOK_URL_REFUSED', metadata: { stage: 'SEND' } })!.summary).toBe("A webhook endpoint's host  now resolves to an address that is not public (refused): nothing was sent and the endpoint was disabled");
  });

  it('a webhook subscription refused or an endpoint set is PERMISSION_CHANGE, case 81, and a redelivery BULK_EXPORT, case 82', () => {
    const hook = { ...row, module: 'api', entityType: 'WebhookEndpoint', entityId: DOC };
    expect(auditFinding({ ...hook, action: 'WEBHOOK_SCOPE_REFUSED', metadata: { problems: [{ eventType: 'pay.PaymentCleared', reason: 'NOT_IN_SCOPE' }, {}] } })).toMatchObject({
      kind: 'PERMISSION_CHANGE',
      severity: 'URGENT',
      abuseCases: [81],
      summary: 'A webhook subscription wider than its integration reads was refused: pay.PaymentCleared (NOT_IN_SCOPE), ? (?)',
    });
    expect(auditFinding({ ...hook, action: 'WEBHOOK_SCOPE_REFUSED' })!.summary).toBe('A webhook subscription wider than its integration reads was refused: ');
    expect(auditFinding({ ...hook, action: 'WEBHOOK_ENDPOINT_SET', after: { host: '203.0.113.10', eventTypes: ['ord.OrderPlaced'], status: 'ACTIVE' }, metadata: { change: 'CREATED' } })).toMatchObject({
      kind: 'PERMISSION_CHANGE',
      severity: 'REVIEW',
      abuseCases: [81],
      summary: 'A webhook endpoint at 203.0.113.10 was added: ord.OrderPlaced, ACTIVE',
      details: { change: 'CREATED' },
    });
    expect(auditFinding({ ...hook, action: 'WEBHOOK_ENDPOINT_SET' })!.summary).toBe('A webhook endpoint at a host was changed: ,');
    const delivery = { ...hook, entityType: 'WebhookDelivery' };
    expect(auditFinding({ ...delivery, action: 'WEBHOOK_REDELIVERED', metadata: { integrationId: ACTOR, endpointId: BRANCH, eventType: 'ord.OrderPlaced', eventId: DOC } })).toMatchObject({
      kind: 'BULK_EXPORT',
      severity: 'REVIEW',
      abuseCases: [82],
      summary: 'A dead webhook delivery of ord.OrderPlaced was sent again by hand',
      details: { endpointId: BRANCH, deliveryId: DOC, eventType: 'ord.OrderPlaced', eventId: DOC },
    });
    expect(auditFinding({ ...delivery, action: 'WEBHOOK_REDELIVERED' })).toMatchObject({ summary: 'A dead webhook delivery of an event was sent again by hand', details: { endpointId: null, eventType: null, eventId: null } });
  });

  it('an export is BULK_EXPORT (case 9): REVIEW over 100 rows, INFO otherwise, with its row count', () => {
    expect(auditFinding({ ...row, module: 'mdm', action: 'EXPORT', entityType: 'ImportJob', entityId: DOC, after: { entity: 'CUSTOMERS', rowCount: 412, bulk: true, format: 'XLSX' } })).toMatchObject({ kind: 'BULK_EXPORT', severity: 'REVIEW', abuseCases: [9], summary: 'customers exported: 412 rows', subject: { id: DOC, docType: 'IMPORT_JOB' }, details: { rowCount: 412 } });
    expect(auditFinding({ ...row, module: 'rpt', action: 'EXPORT', entityType: 'ReportRun', entityId: DOC, after: {} })).toMatchObject({ severity: 'INFO', summary: 'reportrun exported', subject: { docType: 'REPORT_RUN' } });
    expect(auditFinding({ ...row, action: 'EXPORT' })!.subject).toBeNull();
    // B12 continued 15 (ADR-0114, A-444): a period's ledger exported is always bulk, and abuse case 83 as well as 9.
    expect(auditFinding({ ...row, module: 'api', action: 'EXPORT', entityType: 'AccountingExport', entityId: DOC, after: { entity: 'ACCOUNTING_EXPORT', rowCount: 6, bulk: true, format: 'CSV_GENERIC_JOURNAL' } })).toMatchObject({
      kind: 'BULK_EXPORT',
      sourceKind: 'BULK',
      severity: 'REVIEW',
      abuseCases: [9, 83],
      summary: 'accounting export exported: 6 rows',
      subject: { id: DOC, docType: 'ACCOUNTING_EXPORT' },
      details: { module: 'api', entity: 'ACCOUNTING_EXPORT', rowCount: 6, bulk: true, format: 'CSV_GENERIC_JOURNAL' },
    });
    expect(auditFinding({ ...row, action: 'CREATE' })).toBeNull();
  });

  it('a failed audit verification is AUDIT_INTEGRITY, URGENT, case 15, at the head office', () => {
    expect(verificationFailure({ id: DOC, finishedAt: AT, outcome: 'DRIFT', summary: { tampered: 1 } }, BRANCH)).toMatchObject({ kind: 'AUDIT_INTEGRITY', severity: 'URGENT', abuseCases: [15], branchId: BRANCH, sourceKey: `job-run:${DOC}` });
  });

  it("stock exceptions by inventory's kind: negative stock its own kind, a balance drift AUDIT_INTEGRITY", () => {
    const base = { id: DOC, branchId: BRANCH, productId: DOC, stockUnitId: null, locationId: DOC, movementId: DOC, sourceDocumentId: null, qty: '2.000', raisedAt: AT, status: 'OPEN', actorId: null };
    expect(stockException({ ...base, kind: 'NEGATIVE_STOCK' })).toMatchObject({ kind: 'NEGATIVE_STOCK', abuseCases: [11, 36], sourceKey: `stock-exception:${DOC}`, subject: { id: DOC, docType: 'STOCK_EXCEPTION' }, summary: 'negative stock raised for 2.000' });
    expect(stockException({ ...base, kind: 'TRANSFER_VARIANCE', status: 'RESOLVED', qty: null, sourceDocumentId: DOC }).summary).toBe('transfer variance raised, since resolved');
    expect(stockException({ ...base, kind: 'BALANCE_DRIFT' }).kind).toBe('AUDIT_INTEGRITY');
    expect(stockException({ ...base, kind: 'SOMETHING_NEW' })).toMatchObject({ kind: 'STOCK_EXCEPTION', abuseCases: [11] });
  });

  it('names the person and value behind an exception no movement raised (B13 continued, migration 0415): the movement’s actor first, then the receiver or reader', () => {
    const base = { id: DOC, branchId: BRANCH, productId: DOC, stockUnitId: null, locationId: DOC, movementId: null, sourceDocumentId: DOC, qty: '0.200', raisedAt: AT, status: 'OPEN', actorId: null };
    expect(stockException({ ...base, kind: 'TRANSFER_VARIANCE', raisedBy: OTHER, heldValuePesewas: 2_400n })).toMatchObject({ kind: 'STOCK_EXCEPTION', abuseCases: [20], actorId: OTHER, amountPesewas: 2_400n, subject: { id: DOC } });
    expect(stockException({ ...base, kind: 'TEMPERATURE_EXCURSION', raisedBy: OTHER, heldValuePesewas: null })).toMatchObject({ abuseCases: [25], actorId: OTHER, amountPesewas: null });
    expect(stockException({ ...base, kind: 'NEGATIVE_STOCK', actorId: ACTOR, raisedBy: OTHER })).toMatchObject({ actorId: ACTOR, amountPesewas: null });
    expect(stockException({ ...base, kind: 'HOLD_CONFLICT', raisedBy: null })).toMatchObject({ abuseCases: [11, 23], actorId: null });
  });

  it('order splitting is one item per run (case 27): the maker, the orders in order, the total', () => {
    const item = orderSplitting({ supplierId: DOC, makerId: ACTOR, orderIds: ['b', 'a', 'c'], totalPesewas: 570000n, firstAt: AT, lastAt: AT }, BRANCH);
    expect(item).toMatchObject({ kind: 'ORDER_SPLITTING', abuseCases: [27], actorId: ACTOR, amountPesewas: 570000n, sourceKey: `split:${ACTOR}:${DOC}:a,b,c`, subject: { id: 'a', docType: 'PURCHASE_ORDER' } });
    expect(item.summary).toBe('3 purchase orders to one supplier by one person within 7 days, each just under the approval limit, GHS 5,700.00 together');
  });
});

describe('the detection rates (FR-RPT-008)', () => {
  it('a cashier with 4 voids in 40 sales shows a void rate of 10.00 percent beside everyone', () => {
    const voids = Array.from({ length: 4 }, () => ({ actorId: ACTOR, amountPesewas: 1000n }));
    const rows = countRates(voids, new Map([[ACTOR, 40], [OTHER, 60]]));
    expect(rows).toEqual([
      { actorId: ACTOR, count: 4, amountPesewas: 4000n, ratePercent: '10.00', comparisonRatePercent: '4.00' },
      { actorId: OTHER, count: 0, amountPesewas: 0n, ratePercent: '0.00', comparisonRatePercent: '4.00' },
    ].sort((a, b) => (a.actorId < b.actorId ? -1 : 1)));
    expect(countRates([{ actorId: ACTOR, amountPesewas: 1n }], new Map())[0]).toMatchObject({ ratePercent: null, comparisonRatePercent: null });
  });

  it('two users approving each other 9 times of 10 are a pair at 90.00 percent', () => {
    const decisions = [...Array.from({ length: 9 }, () => ({ makerId: ACTOR, checkerId: OTHER })), { makerId: ACTOR, checkerId: 'c' }, { makerId: OTHER, checkerId: ACTOR }];
    expect(approvalPairs(decisions)).toEqual([
      { makerId: ACTOR, checkerId: OTHER, count: 9, frequencyPercent: '90.00' },
      ...[
        { makerId: ACTOR, checkerId: 'c', count: 1, frequencyPercent: '10.00' },
        { makerId: OTHER, checkerId: ACTOR, count: 1, frequencyPercent: '100.00' },
      ].sort((a, b) => (a.makerId < b.makerId ? -1 : a.makerId > b.makerId ? 1 : a.checkerId < b.checkerId ? -1 : 1)),
    ]);
    expect(approvalPairs([{ makerId: 'b', checkerId: 'x' }, { makerId: 'a', checkerId: 'y' }, { makerId: 'a', checkerId: 'x' }]).map((r) => `${r.makerId}${r.checkerId}`)).toEqual(['ax', 'ay', 'bx']);
    expect(approvalPairs([{ makerId: 'a', checkerId: 'x' }, { makerId: 'a', checkerId: 'y' }, { makerId: 'b', checkerId: 'x' }]).map((r) => `${r.makerId}${r.checkerId}`)).toEqual(['ax', 'ay', 'bx']);
  });

  it('a value rate: GHS 120.00 short of GHS 8,200.00 expected is 1.46 percent', () => {
    expect(valueRates([{ actorId: ACTOR, amountPesewas: 12000n, basePesewas: 820000n }, { actorId: OTHER, amountPesewas: 0n, basePesewas: 0n }])).toEqual(
      [
        { actorId: ACTOR, count: 1, amountPesewas: 12000n, ratePercent: '1.46', comparisonRatePercent: '1.46' },
        { actorId: OTHER, count: 1, amountPesewas: 0n, ratePercent: null, comparisonRatePercent: '1.46' },
      ].sort((a, b) => (a.actorId < b.actorId ? -1 : 1)),
    );
    expect(valueRates([{ actorId: ACTOR, amountPesewas: 5n, basePesewas: 10n }, { actorId: ACTOR, amountPesewas: 5n, basePesewas: 10n }])[0]).toMatchObject({ count: 2, amountPesewas: 10n, ratePercent: '50.00' });
  });

  it('counts with no fair base carry no rate; percent rounds half-up once and refuses nothing to divide by', () => {
    expect(plainCounts([{ actorId: OTHER, amountPesewas: 3n }, { actorId: ACTOR, amountPesewas: 2n }, { actorId: OTHER, amountPesewas: 1n }]).map((r) => [r.actorId === OTHER, r.count, r.amountPesewas, r.ratePercent])).toEqual(
      [[false, 1, 2n, null], [true, 2, 4n, null]].sort((a, b) => ((a[0] ? OTHER : ACTOR) < (b[0] ? OTHER : ACTOR) ? -1 : 1)),
    );
    expect(percent(1n, 3n)).toBe('33.33');
    expect(percent(2n, 3n)).toBe('66.67');
    expect(percent(1n, 0n)).toBeNull();
    expect(percent(-1n, 3n)).toBeNull();
  });

  it('orders severities most urgent first', () => {
    expect(['INFO', 'URGENT', 'REVIEW'].sort((a, b) => SEVERITY_ORDER[a as 'INFO'] - SEVERITY_ORDER[b as 'INFO'])).toEqual(['URGENT', 'REVIEW', 'INFO']);
  });
});
