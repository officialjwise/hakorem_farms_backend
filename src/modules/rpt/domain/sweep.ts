import { formatCedis } from '@hakorem/kernel';
import type { ExceptionDraft } from './classify';
import { INVESTOR_ITEM_PERMISSION, type ExceptionKind } from './exception-kinds';

/**
 * The exception items whose source is a record rather than an event (ADR-0103): the audit trail's refusals and
 * exports, the nightly audit verification's runs, inventory's stock exception queue and PUR's order splitting rule.
 * The sweep reads them for a day and raises one item per record, keyed by the record, so a second sweep changes nothing.
 */

/**
 * IAM's audit of an integration's key refused (a wrong secret, revoked, expired, suspended: abuse case 77), past its
 * rate limit or presented where no key is taken (abuse case 79), at most once a minute per key and reason (ADR-0112).
 */
const API_KEY_REFUSALS = ['API_KEY_REFUSED', 'API_KEY_RATE_LIMITED', 'API_KEY_NOT_ACCEPTED'] as const;
/** IAM's audit of a key issued or rotated, and an integration's scope set or refused as too wide (abuse case 78). */
const API_ACCESS_CHANGES = ['API_KEY_ISSUED', 'API_SCOPE_SET', 'API_SCOPE_REFUSED'] as const;

/**
 * API's audit of its outbound webhooks (ADR-0113): a URL refused at save or at send (abuse case 80), a subscription
 * refused as wider than the integration reads or an endpoint set (abuse case 81), and a dead delivery sent again by a
 * person (abuse case 82).
 */
const WEBHOOK_FINDINGS = ['WEBHOOK_URL_REFUSED', 'WEBHOOK_SCOPE_REFUSED', 'WEBHOOK_ENDPOINT_SET', 'WEBHOOK_REDELIVERED'] as const;

const text = (value: unknown): string | null => (typeof value === 'string' ? value : null);

/** The price lookup's permission: its refusals are also abuse case 84 (R16 closed, ADR-0115). */
const PRICE_LOOKUP = 'mdm.price.resolve';

/** An audit event the sweep reads (`platform.audit_event`): who, what, and the after image when it was not sealed. */
export interface AuditFindingRow {
  readonly id: string;
  readonly occurredAt: Date;
  readonly actorId: string | null;
  readonly branchId: string | null;
  readonly module: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string | null;
  readonly metadata: Readonly<Record<string, unknown>> | null;
  readonly after: Readonly<Record<string, unknown>> | null;
}

/**
 * AUD's retention and data-subject requests (ADR-0121): a deletion asked for (abuse case 87, its maker), a deletion done
 * (87, its checker named), a retention policy changed (88), and a retention run that changed rows (90, ADR-0122:
 * customers or staff accounts anonymised are for review, a purge of carts, bodies or keys is information). The audit
 * rows carry no personal data.
 */
const DATA_PROTECTION_FINDINGS = ['DATA_SUBJECT_ERASURE_REQUESTED', 'DATA_SUBJECT_ERASED', 'RETENTION_POLICY_CHANGED', 'RETENTION_RUN'] as const;
/** The retention categories whose run anonymises people, read by a person the day after (ADR-0122, abuse case 90). */
const PEOPLE_CATEGORIES = ['CUSTOMER_PROFILE', 'STAFF_ACCOUNT'];

/** The audit actions the sweep reads: refusals and exports, integrations' keys and scopes (ADR-0112), webhooks (ADR-0113) and data protection (ADR-0121). */
export const AUDIT_FINDING_ACTIONS = ['AUTHORISATION_FAILURE', 'EXPORT', ...API_KEY_REFUSALS, ...API_ACCESS_CHANGES, ...WEBHOOK_FINDINGS, ...DATA_PROTECTION_FINDINGS] as const;

/** One webhook audit row as an exception item: who, which integration and endpoint, and what was refused or sent. */
function webhookFinding(row: AuditFindingRow, base: Pick<ExceptionDraft, 'sourceKey' | 'branchId' | 'actorId' | 'raisedAt' | 'restrictedTo'>): ExceptionDraft {
  const m = row.metadata ?? {};
  const a = row.after ?? {};
  const common = { ...base, sourceKind: row.action, subject: null, amountPesewas: null } as const;
  const ids = { auditEventId: row.id, integrationId: m['integrationId'] ?? null, endpointId: row.entityType === 'WebhookEndpoint' ? row.entityId : (m['endpointId'] ?? null) };
  if (row.action === 'WEBHOOK_URL_REFUSED') {
    const atSend = m['stage'] === 'SEND';
    return {
      ...common,
      kind: 'AUTHORISATION_FAILURE',
      severity: 'URGENT',
      abuseCases: [80],
      summary: atSend
        ? `A webhook endpoint's host ${text(m['host']) ?? ''} now resolves to an address that is not public (${text(m['problem']) ?? 'refused'}): nothing was sent and the endpoint was disabled`
        : `A webhook URL was refused (${text(m['problem']) ?? 'refused'})${text(m['host']) === null ? '' : ` for host ${text(m['host'])!}`}`,
      details: { ...ids, stage: m['stage'] ?? null, problem: m['problem'] ?? null, host: m['host'] ?? null, deliveryId: m['deliveryId'] ?? null },
    };
  }
  if (row.action === 'WEBHOOK_SCOPE_REFUSED') {
    const problems = (m['problems'] as { eventType?: string; reason?: string }[] | undefined) ?? [];
    return {
      ...common,
      kind: 'PERMISSION_CHANGE',
      severity: 'URGENT',
      abuseCases: [81],
      summary: `A webhook subscription wider than its integration reads was refused: ${problems.map((p) => `${p.eventType ?? '?'} (${p.reason ?? '?'})`).join(', ')}`,
      details: { ...ids, problems },
    };
  }
  if (row.action === 'WEBHOOK_ENDPOINT_SET') {
    const types = (a['eventTypes'] as unknown[] | undefined) ?? [];
    return {
      ...common,
      kind: 'PERMISSION_CHANGE',
      severity: 'REVIEW',
      abuseCases: [81],
      summary: `A webhook endpoint at ${text(a['host']) ?? 'a host'} ${m['change'] === 'CREATED' ? 'was added' : 'was changed'}: ${types.join(', ')}, ${text(a['status']) ?? ''}`.trim(),
      details: { ...ids, change: m['change'] ?? null, after: a },
    };
  }
  return {
    ...common,
    kind: 'BULK_EXPORT',
    severity: 'REVIEW',
    abuseCases: [82],
    summary: `A dead webhook delivery of ${text(m['eventType']) ?? 'an event'} was sent again by hand`,
    details: { ...ids, deliveryId: row.entityId, eventType: m['eventType'] ?? null, eventId: m['eventId'] ?? null },
  };
}

/** The document an audited export names, by the audit row's entity type; a report run otherwise. */
const EXPORT_DOC_TYPES: Readonly<Record<string, string>> = { ImportJob: 'IMPORT_JOB', AccountingExport: 'ACCOUNTING_EXPORT', DataSubjectRequest: 'DATA_SUBJECT_REQUEST' };

/** The permissions that change who may do what: a refusal of one is an attempt at a higher role (abuse case 16). */
const ACCESS_ADMINISTRATION: readonly string[] = ['iam.grant.manage', 'iam.role.manage'];

/** A refused report permission is also abuse case 76: a report asked beyond what its reader may see (B13 continued). */
const REPORT_PERMISSIONS = 'rpt.report.';

/** The record kinds CAP names when it refuses an investor's request for another investor's record. */
const CAP_REFUSED_DOC_TYPES: Readonly<Record<string, string>> = { InvestorDocument: 'INVESTOR_DOCUMENT' };

export function auditFinding(row: AuditFindingRow): ExceptionDraft | null {
  const base = { sourceKey: `audit:${row.id}`, branchId: row.branchId, actorId: row.actorId, raisedAt: row.occurredAt, restrictedTo: null } as const;
  if (row.action === 'AUTHORISATION_FAILURE') {
    const m = row.metadata ?? {};
    const permission = typeof m['permission'] === 'string' ? m['permission'] : 'a permission';
    const reason = typeof m['reason'] === 'string' ? m['reason'] : 'refused';
    return {
      ...base,
      kind: 'AUTHORISATION_FAILURE',
      sourceKind: `${row.module.toUpperCase()}_REFUSAL`,
      severity: 'REVIEW',
      // A refusal of an integration's key is also abuse case 79: a key used beyond its scope (ADR-0112); a price lookup
      // refused outside the channels the caller sells on is also abuse case 84 (R16 closed, ADR-0115).
      // A refused grant or role change is also abuse case 16: someone reaching for a higher role (B13 continued).
      abuseCases:
        m['actorKind'] === 'API_KEY' ? [8, 79] : permission === PRICE_LOOKUP ? [8, 84] : ACCESS_ADMINISTRATION.includes(permission) ? [8, 16] : permission.startsWith(REPORT_PERMISSIONS) ? [8, 76] : [8],
      // CAP's refusal of an investor's probe names the record asked for, for the investor books' readers only (case 8).
      ...(row.module === 'cap' && row.entityId !== null ? { subject: { id: row.entityId, docType: CAP_REFUSED_DOC_TYPES[row.entityType] ?? 'INVESTOR_RECORD' }, restrictedTo: INVESTOR_ITEM_PERMISSION } : { subject: null }),
      amountPesewas: null,
      summary: `A request needing ${permission} was refused (${reason})${text(m['channel']) === null ? '' : ` on channel ${text(m['channel'])!}`}`,
      details: { auditEventId: row.id, permission, reason, locationId: m['locationId'] ?? null, ...(m['channel'] === undefined ? {} : { channel: m['channel'], sellingPermission: m['sellingPermission'] ?? null }) },
    };
  }
  if ((API_KEY_REFUSALS as readonly string[]).includes(row.action)) {
    const m = row.metadata ?? {};
    const reason = text(m['reason']) ?? 'refused';
    const prefix = text(m['keyPrefix']) ?? 'a key';
    const what = row.action === 'API_KEY_RATE_LIMITED' ? 'went past its rate limit' : row.action === 'API_KEY_NOT_ACCEPTED' ? `was presented to ${text(m['operationId']) ?? 'an operation'}, which takes no key` : `was refused (${reason})`;
    return {
      ...base,
      kind: 'AUTHORISATION_FAILURE',
      sourceKind: row.action,
      // A wrong secret on a real key's prefix is someone holding or guessing at another's key.
      severity: row.action === 'API_KEY_REFUSED' && reason === 'BAD_SECRET' ? 'URGENT' : 'REVIEW',
      abuseCases: row.action === 'API_KEY_REFUSED' ? [77] : [79],
      subject: null,
      amountPesewas: null,
      summary: `API key ${prefix} ${what}`,
      details: { auditEventId: row.id, credentialId: row.entityId, keyPrefix: prefix, reason, operationId: m['operationId'] ?? null },
    };
  }
  if ((API_ACCESS_CHANGES as readonly string[]).includes(row.action)) {
    const m = row.metadata ?? {};
    const a = row.after ?? {};
    const summary =
      row.action === 'API_KEY_ISSUED'
        ? `API key ${text(a['keyPrefix']) ?? ''} issued${m['rotatedFrom'] === null || m['rotatedFrom'] === undefined ? '' : ' by rotation'}, ${String(a['rateLimitPerMinute'] ?? '?')} calls a minute`
        : row.action === 'API_SCOPE_SET'
          ? `An integration's reach set to ${((a['roleCodes'] as unknown[] | undefined) ?? []).join(', ')} at ${((a['branchIds'] as unknown[] | undefined) ?? []).length} branch(es)`
          : `An integration was refused a reach too wide: ${((m['problems'] as unknown[] | undefined) ?? []).length} rule(s) broken (${[...new Set(((m['problems'] as { reason?: string }[] | undefined) ?? []).map((p) => p.reason))].sort().join(', ')})`;
    return {
      ...base,
      kind: 'PERMISSION_CHANGE',
      sourceKind: row.action,
      severity: row.action === 'API_SCOPE_REFUSED' ? 'URGENT' : 'REVIEW',
      abuseCases: [78],
      subject: null,
      amountPesewas: null,
      summary,
      details: { auditEventId: row.id, integrationId: m['integrationId'] ?? null, principalId: m['principalId'] ?? null, entityId: row.entityId, after: row.action === 'API_SCOPE_REFUSED' ? { problems: m['problems'] ?? [] } : a },
    };
  }
  if ((WEBHOOK_FINDINGS as readonly string[]).includes(row.action)) {
    return webhookFinding(row, base);
  }
  if (row.action === 'EXPORT') {
    const a = row.after ?? {};
    const rows = typeof a['rowCount'] === 'number' ? a['rowCount'] : null;
    const bulk = a['bulk'] === true;
    const what = typeof a['entity'] === 'string' ? a['entity'] : row.entityType;
    return {
      ...base,
      kind: 'BULK_EXPORT',
      sourceKind: bulk ? 'BULK' : 'SMALL',
      severity: bulk ? 'REVIEW' : 'INFO',
      // An accounting export is a period's whole ledger leaving the system: abuse case 83 as well (ADR-0114).
      // A report's export is also abuse case 76: a report used to take data out (B13 continued).
      // A data-subject export is one person's data leaving the system: abuse case 86 as well (ADR-0121).
      abuseCases: row.entityType === 'AccountingExport' ? [9, 83] : row.entityType === 'ReportRun' ? [9, 76] : row.entityType === 'DataSubjectRequest' ? [9, 86] : [9],
      subject: row.entityId === null ? null : { id: row.entityId, docType: EXPORT_DOC_TYPES[row.entityType] ?? 'REPORT_RUN' },
      amountPesewas: null,
      summary: `${String(what).toLowerCase().replaceAll('_', ' ')} exported${rows === null ? '' : `: ${rows} rows`}`,
      details: { auditEventId: row.id, module: row.module, entity: what, rowCount: rows, bulk, format: a['format'] ?? null },
    };
  }
  if ((DATA_PROTECTION_FINDINGS as readonly string[]).includes(row.action)) {
    return dataProtectionFinding(row, base);
  }
  return null;
}

/** One data-protection audit row as an exception item: the request or the policy, who asked, and who approved. */
function dataProtectionFinding(row: AuditFindingRow, base: Pick<ExceptionDraft, 'sourceKey' | 'branchId' | 'actorId' | 'raisedAt' | 'restrictedTo'>): ExceptionDraft {
  const m = row.metadata ?? {};
  if (row.action === 'RETENTION_RUN') {
    const category = text(m['dataCategory']);
    const rows = typeof m['rowsAffected'] === 'number' ? m['rowsAffected'] : null;
    return {
      ...base,
      kind: 'DATA_PROTECTION',
      sourceKind: row.action,
      severity: category !== null && PEOPLE_CATEGORIES.includes(category) ? 'REVIEW' : 'INFO',
      abuseCases: [90],
      subject: null,
      amountPesewas: null,
      summary: `The retention job ${m['action'] === 'ANONYMISE' ? 'anonymised' : 'purged'} ${rows ?? 'some'} ${category ?? 'record'} row(s) past their period`,
      details: { auditEventId: row.id, policyId: row.entityId, dataCategory: category, action: m['action'] ?? null, rowsAffected: rows, cutoff: m['cutoff'] ?? null },
    };
  }
  if (row.action === 'RETENTION_POLICY_CHANGED') {
    const shortened = m['shortened'] === true;
    return {
      ...base,
      kind: 'DATA_PROTECTION',
      sourceKind: row.action,
      severity: shortened ? 'URGENT' : 'REVIEW',
      abuseCases: [88],
      subject: null,
      amountPesewas: null,
      summary: `The retention policy for ${text(m['dataCategory']) ?? 'a data category'} was changed${shortened ? ': its period was shortened' : ''}`,
      details: { auditEventId: row.id, policyId: row.entityId, dataCategory: m['dataCategory'] ?? null, blocksDeletionRequest: m['blocksDeletionRequest'] ?? null, shortened, after: row.after ?? null },
    };
  }
  const done = row.action === 'DATA_SUBJECT_ERASED';
  const requestNo = text(m['requestNo']);
  return {
    ...base,
    kind: 'DATA_PROTECTION',
    sourceKind: row.action,
    severity: 'REVIEW',
    abuseCases: [87],
    subject: row.entityId === null ? null : { id: row.entityId, docType: 'DATA_SUBJECT_REQUEST' },
    amountPesewas: null,
    summary: done ? `A data subject's personal data was erased (${requestNo ?? 'a data-subject request'})` : `A deletion of a data subject's personal data was asked for (${requestNo ?? 'a data-subject request'})`,
    details: {
      auditEventId: row.id,
      requestNo,
      subjectType: m['subjectType'] ?? null,
      approvalRequestId: m['approvalRequestId'] ?? null,
      requestedBy: m['requestedBy'] ?? null,
      approvedBy: m['approvedBy'] ?? null,
      retainedCategories: m['retainedCategories'] ?? null,
    },
  };
}

/** A run of the nightly audit verification that did not succeed (`platform.job_run`, ADR-0006). */
export interface VerificationRunRow {
  readonly id: string;
  readonly finishedAt: Date;
  readonly outcome: string;
  readonly summary: Readonly<Record<string, unknown>>;
}

export function verificationFailure(row: VerificationRunRow, headOfficeBranchId: string | null): ExceptionDraft {
  return {
    sourceKey: `job-run:${row.id}`,
    kind: 'AUDIT_INTEGRITY',
    sourceKind: `AUDIT_CHAIN_${row.outcome}`,
    severity: 'URGENT',
    abuseCases: [15],
    branchId: headOfficeBranchId,
    actorId: null,
    subject: null,
    amountPesewas: null,
    summary: `The audit chain's verification ended ${row.outcome}: the log may have been altered`,
    details: { jobRunId: row.id, outcome: row.outcome, report: row.summary },
    raisedAt: row.finishedAt,
    restrictedTo: null,
  };
}

/** A row of `inv.pub_stock_exception`: what inventory's triggers and services raised. */
export interface StockExceptionRow {
  readonly id: string;
  readonly kind: string;
  readonly branchId: string;
  readonly productId: string;
  readonly stockUnitId: string | null;
  readonly locationId: string | null;
  readonly movementId: string | null;
  readonly sourceDocumentId: string | null;
  readonly qty: string | null;
  readonly raisedAt: Date;
  readonly status: string;
  readonly actorId: string | null;
  /**
   * The person behind an exception no movement raised (migration 0415): a transfer's receiver, a temperature
   * reading's maker. Absent from rows read before it.
   */
  readonly raisedBy?: string | null;
  /** The value a transfer's shortfall holds in transit (ADR-0048). */
  readonly heldValuePesewas?: bigint | null;
}

const STOCK_EXCEPTION_KIND: Readonly<Record<string, { readonly kind: ExceptionKind; readonly cases: readonly number[]; readonly severity: 'REVIEW' | 'URGENT' }>> = {
  NEGATIVE_STOCK: { kind: 'NEGATIVE_STOCK', cases: [11, 36], severity: 'REVIEW' },
  SERIAL_CONFLICT: { kind: 'STOCK_EXCEPTION', cases: [11], severity: 'URGENT' },
  HOLD_CONFLICT: { kind: 'STOCK_EXCEPTION', cases: [11, 23], severity: 'URGENT' },
  RESERVATION_CONFLICT: { kind: 'STOCK_EXCEPTION', cases: [11, 24], severity: 'REVIEW' },
  TEMPERATURE_EXCURSION: { kind: 'STOCK_EXCEPTION', cases: [25], severity: 'URGENT' },
  TRANSFER_VARIANCE: { kind: 'STOCK_EXCEPTION', cases: [20], severity: 'REVIEW' },
  BALANCE_DRIFT: { kind: 'AUDIT_INTEGRITY', cases: [15], severity: 'URGENT' },
};

export function stockException(row: StockExceptionRow): ExceptionDraft {
  const known = STOCK_EXCEPTION_KIND[row.kind] ?? { kind: 'STOCK_EXCEPTION' as const, cases: [11], severity: 'REVIEW' as const };
  return {
    sourceKey: `stock-exception:${row.id}`,
    kind: known.kind,
    sourceKind: row.kind,
    severity: known.severity,
    abuseCases: [...known.cases],
    branchId: row.branchId,
    actorId: row.actorId ?? row.raisedBy ?? null,
    subject: row.sourceDocumentId === null ? { id: row.id, docType: 'STOCK_EXCEPTION' } : { id: row.sourceDocumentId, docType: 'STOCK_EXCEPTION' },
    amountPesewas: row.heldValuePesewas ?? null,
    summary: `${row.kind.toLowerCase().replaceAll('_', ' ')} raised${row.qty === null ? '' : ` for ${row.qty}`}${row.status === 'RESOLVED' ? ', since resolved' : ''}`,
    details: { stockExceptionId: row.id, productId: row.productId, stockUnitId: row.stockUnitId, locationId: row.locationId, movementId: row.movementId, qty: row.qty, status: row.status },
    raisedAt: row.raisedAt,
    restrictedTo: null,
  };
}

/** One run of PUR's order splitting rule (`PurchaseOrders.splitSuspectsIn`, A-168, abuse case 27). */
export interface SplitSuspectRow {
  readonly supplierId: string;
  readonly makerId: string;
  readonly orderIds: readonly string[];
  readonly totalPesewas: bigint;
  readonly firstAt: Date;
  readonly lastAt: Date;
}

export function orderSplitting(row: SplitSuspectRow, headOfficeBranchId: string | null): ExceptionDraft {
  const orders = [...row.orderIds].sort();
  return {
    sourceKey: `split:${row.makerId}:${row.supplierId}:${orders.join(',')}`,
    kind: 'ORDER_SPLITTING',
    sourceKind: null,
    severity: 'REVIEW',
    abuseCases: [27],
    branchId: headOfficeBranchId,
    actorId: row.makerId,
    subject: { id: orders[0]!, docType: 'PURCHASE_ORDER' },
    amountPesewas: row.totalPesewas,
    summary: `${orders.length} purchase orders to one supplier by one person within 7 days, each just under the approval limit, ${formatCedis(row.totalPesewas)} together`,
    details: { supplierId: row.supplierId, makerId: row.makerId, orderIds: orders, totalPesewas: Number(row.totalPesewas), firstAt: row.firstAt.toISOString(), lastAt: row.lastAt.toISOString() },
    raisedAt: row.lastAt,
    restrictedTo: null,
  };
}
