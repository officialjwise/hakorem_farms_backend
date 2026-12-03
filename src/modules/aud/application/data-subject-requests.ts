import { createHash } from 'node:crypto';
import { createUuidV7Generator, type Clock } from '@hakorem/kernel';
import type { AuditTrail } from '../../../platform/audit/audit-trail';
import type { Actor } from '../../../platform/context/request-context';
import type { SubjectKeys } from '../../../platform/crypto/subject-keys';
import { databaseErrorOf, type Transaction, type UnitOfWork } from '../../../platform/database/unit-of-work';
import type { DocumentRegistry } from '../../../platform/documents/document-registry';
import type { NumberSeries } from '../../../platform/documents/number-series';
import { BusinessRuleError, NotFoundError, UnauthenticatedError, VersionConflictError } from '../../../platform/errors/api-error';
import type { Cursors } from '../../../platform/http/cursor';
import { registerMessages, translate } from '../../../platform/i18n/messages';
import type { Idempotency, StoredResponse } from '../../../platform/idempotency/idempotency';
import type { PersonalDataHolder, PersonalDataRegistry } from '../../../platform/privacy/personal-data';
import type { FileStore } from '../../../platform/storage/file-store';
import type { ApprovalHandler, ApprovalRecord, Approvals, Authoriser, PrincipalNames, PrincipalRef } from '../../iam';
import { dueByOf, judgeProcess, judgeReject, judgeVerify, type DataRequestKind, type DataRequestRefusal, type Judgement } from '../domain/data-requests';
import type { ComplianceStore, DataRequestRecord, DataSubjectType } from './compliance-store';

registerMessages({
  'aud.data_request_invalid': 'This data-subject request cannot take that step.',
});

export const DATA_REQUEST_READ = 'aud.data_request.read';
export const DATA_REQUEST_MANAGE = 'aud.data_request.manage';
/** Carrying a verified request out; its own permission because it always needs a fresh step-up (migration 0418, CR-007). */
export const DATA_REQUEST_PROCESS = 'aud.data_request.process';
/** The checker's permission of a deletion (the policy of DATA_DELETION names it, migration 0418). */
export const DATA_DELETION = 'DATA_DELETION';
const DOC_TYPE = 'DATA_SUBJECT_REQUEST';
const SELF_SERVICE_VIA = 'Storefront account';
const OPEN_REQUEST_INDEX = 'uq_data_request_open';

/** 422 DATA_REQUEST_INVALID, with the step's refusal as the detail code. */
export class DataRequestInvalidError extends BusinessRuleError {
  readonly code = 'DATA_REQUEST_INVALID';
  readonly messageKey = 'aud.data_request_invalid';

  constructor(refusal: DataRequestRefusal | 'ALREADY_OPEN', field = '/status') {
    super(`the data-subject request cannot take that step: ${refusal}`, [{ field, code: refusal, message: translate('aud.data_request_invalid') }]);
  }
}

/** The contract's `DataSubjectRequest`. */
export interface DataSubjectRequestView {
  readonly id: string;
  readonly requestNo: string | null;
  readonly kind: DataRequestKind;
  readonly subjectType: DataSubjectType;
  readonly subject: PrincipalRef;
  readonly status: DataRequestRecord['status'];
  readonly receivedAt: string;
  readonly receivedVia: string;
  readonly dueBy: string;
  readonly identityVerifiedBy: PrincipalRef | null;
  readonly approvalRequestId: string | null;
  readonly retainedCategories: readonly string[];
  readonly exportFileId: string | null;
  readonly completedAt: string | null;
  readonly rejectionReason: string | null;
}

/** The contract's `ApprovalPending`, for a deletion waiting on its checker. */
export interface DataDeletionPendingView {
  readonly status: 'PENDING_APPROVAL';
  readonly approvalRequestId: string;
  readonly kind: typeof DATA_DELETION;
  readonly subject: { readonly id: string; readonly docType: typeof DOC_TYPE; readonly number: string | null };
  readonly summary: string;
  readonly requestedAt: string;
}

export interface DataRequestCreate {
  readonly kind: DataRequestKind;
  readonly subjectType: DataSubjectType;
  readonly subjectId: string;
  readonly receivedVia: string;
  readonly receivedAt: string;
  readonly note?: string | undefined;
}

export interface IdentityVerification {
  readonly method: 'REGISTERED_PHONE_CODE' | 'PHOTO_ID_IN_PERSON' | 'REGISTERED_EMAIL_LINK';
  readonly note: string;
}

export interface DataRequestPage {
  readonly data: readonly DataSubjectRequestView[];
  readonly page: { readonly nextCursor: string | null; readonly limit: number; readonly hasMore: boolean };
}

const check = (judgement: Judgement): void => {
  if (!judgement.ok) throw new DataRequestInvalidError(judgement.refusal);
};

/**
 * Data-subject requests (FR-AUD-009, Act 843 sections 32, 33 and 35, COMPLIANCE section 5.3, ADR-0022, ADR-0121). A
 * request is logged by a holder of `aud.data_request.manage` (or by a signed-in customer for themselves), kept at the
 * home branch and numbered, and due 30 days after the day it was received. Nothing is released or changed until a
 * person records that the requester is the subject. An export gathers what every registered holder keeps on the
 * subject into one CONFIDENTIAL file, read only by a signed link, with a fresh step-up (abuse case 86). A deletion
 * waits for a different person holding `aud.data_request.approve` with a step-up (DATA_DELETION, abuse case 87); on
 * approval each holder anonymises its own mutable rows and the subject's keys are destroyed, so the personal fields of
 * the audit log become unreadable without a stored byte changing; financial, stock, audit and document rows are never
 * touched, and the categories kept for a statutory duty are named in `retainedCategories`. A correction is made
 * through the owning module's own audited edit and then recorded here as done. Every step is audited; the export, the
 * deletion asked for and the deletion done reach the daily exception report.
 */
export class DataSubjectRequests {
  private readonly nextId: () => string;

  constructor(
    private readonly uow: UnitOfWork,
    private readonly store: ComplianceStore,
    private readonly holders: PersonalDataRegistry,
    private readonly authoriser: Authoriser,
    private readonly approvals: Approvals,
    private readonly idempotency: Idempotency,
    private readonly audit: AuditTrail,
    private readonly documents: DocumentRegistry,
    private readonly numbers: NumberSeries,
    private readonly subjectKeys: SubjectKeys,
    private readonly files: FileStore,
    private readonly principals: PrincipalNames,
    private readonly cursors: Cursors,
    private readonly clock: Clock,
  ) {
    this.nextId = createUuidV7Generator(clock);
  }

  list(actor: Actor | undefined, q: { readonly status?: string | undefined; readonly kind?: string | undefined; readonly cursor?: string | undefined; readonly limit: number }): Promise<DataRequestPage> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      const home = await this.holders.homeBranchIn(tx);
      await this.authoriser.authorise(tx, actor, DATA_REQUEST_READ, { branchId: home.id });
      const filter = { status: q.status ?? null, kind: q.kind ?? null };
      const binding = { operationId: 'listDataSubjectRequests', principalId: actor!.principalId, filters: filter };
      const before = q.cursor === undefined ? null : this.cursors.decode(q.cursor, binding)['id']!;
      const found = await this.store.requests(tx, filter, before, q.limit + 1);
      const rows = found.slice(0, q.limit);
      const hasMore = found.length > q.limit;
      return { data: await this.views(tx, rows), page: { nextCursor: hasMore ? this.cursors.encode(binding, { id: rows.at(-1)!.id }) : null, limit: q.limit, hasMore } };
    });
  }

  get(actor: Actor | undefined, id: string): Promise<DataSubjectRequestView> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      const home = await this.holders.homeBranchIn(tx);
      await this.authoriser.authorise(tx, actor, DATA_REQUEST_READ, { branchId: home.id });
      const found = await this.store.request(tx, id);
      if (found === null) throw new NotFoundError(`no data-subject request ${id}`);
      return (await this.views(tx, [found]))[0]!;
    });
  }

  /** createDataSubjectRequest: 201, the request RECEIVED. */
  create(actor: Actor | undefined, body: DataRequestCreate, key: string): Promise<StoredResponse<DataSubjectRequestView>> {
    return this.write('createDataSubjectRequest', actor, body, key, async (tx) => {
      const home = await this.holders.homeBranchIn(tx);
      await this.authoriser.authorise(tx, actor, DATA_REQUEST_MANAGE, { branchId: home.id });
      return null;
    }, async (tx) => {
      const receivedAt = new Date(body.receivedAt);
      if (receivedAt.getTime() > this.clock.now().getTime()) throw new DataRequestInvalidError('RECEIVED_IN_FUTURE', '/receivedAt');
      const id = await this.logIn(tx, actor!, { ...body, receivedAt });
      return { status: 201, body: (await this.views(tx, [(await this.store.request(tx, id))!]))[0]! };
    });
  }

  /**
   * createMyDataRequest: a signed-in customer asks for their own export or deletion. It is logged RECEIVED like any
   * other; a person still records their identity before anything is released (the session alone is not enough: a
   * shared phone signed in is not the subject). 202 with the contract's `Accepted`.
   */
  createMine(actor: Actor | undefined, body: { readonly kind: 'EXPORT' | 'DELETION' }, key: string): Promise<StoredResponse<{ readonly status: 'ACCEPTED'; readonly message: string }>> {
    return this.write('createMyDataRequest', actor, body, key, async () => null, async (tx) => {
      let subjectId: string | null = null;
      for (const holder of this.holders.holdersOf('CUSTOMER')) subjectId ??= (await holder.subjectOfLoginIn?.(tx, actor!.principalId)) ?? null;
      if (subjectId === null) throw new DataRequestInvalidError('SUBJECT_UNKNOWN', '/kind');
      const now = this.clock.now();
      await this.logIn(tx, actor!, { kind: body.kind, subjectType: 'CUSTOMER', subjectId, receivedVia: SELF_SERVICE_VIA, receivedAt: now });
      return { status: 202, body: { status: 'ACCEPTED' as const, message: `We have received your request and will reply by ${dueByOf(now)}.` } };
    });
  }

  /** verifyDataSubjectIdentity: who confirmed the requester is the subject, how, and when (COMPLIANCE section 5.3). */
  verify(actor: Actor | undefined, id: string, body: IdentityVerification, key: string): Promise<StoredResponse<DataSubjectRequestView>> {
    return this.step('verifyDataSubjectIdentity', actor, id, body, key, async (tx, found) => {
      check(judgeVerify(found.status));
      await this.update(tx, found, {
        status: 'VERIFYING',
        identity_verified_by: actor!.principalId,
        identity_verified_at: this.clock.now(),
        identity_method: body.method,
        identity_note: body.note,
      }, actor!.principalId);
      await this.audited(tx, found, 'DATA_SUBJECT_IDENTITY_VERIFIED', { method: body.method });
      return { status: 200, body: await this.viewOf(tx, id) };
    });
  }

  /** rejectDataSubjectRequest: with the reason told to the requester. */
  reject(actor: Actor | undefined, id: string, body: { readonly reason: string }, key: string): Promise<StoredResponse<DataSubjectRequestView>> {
    return this.step('rejectDataSubjectRequest', actor, id, body, key, async (tx, found) => {
      check(judgeReject(found.status));
      await this.update(tx, found, { status: 'REJECTED', rejection_reason: body.reason }, actor!.principalId);
      await this.audited(tx, found, 'DATA_SUBJECT_REQUEST_REJECTED', {});
      return { status: 200, body: await this.viewOf(tx, id) };
    });
  }

  /**
   * processDataSubjectRequest. An export: the file is written outside any transaction (ADR-0044), then registered and
   * the request COMPLETED in one serializable transaction that checks the request has not moved; 200. A deletion: a
   * DATA_DELETION approval is asked for; 202, nothing changes until a different person approves. A correction: done
   * through the owning module's own edit beforehand; recorded COMPLETED here; 200.
   */
  async process(actor: Actor | undefined, id: string, key: string): Promise<StoredResponse<DataSubjectRequestView | DataDeletionPendingView>> {
    // The export's file is made first, outside any transaction (ADR-0044); nothing is claimed here, so a replay or a
    // refusal is answered by the transaction below, and a file made for a request that then moved is never registered.
    const prepared = await this.uow.run({ isolation: 'serializable' }, async (tx) => {
      const found = await this.authorisedRequest(tx, actor, id, DATA_REQUEST_PROCESS);
      if (found.kind !== 'EXPORT' || !judgeProcess(found.status).ok) return null;
      await this.authoriser.authorise(tx, actor, DATA_REQUEST_PROCESS, { branchId: found.branchId, stepUp: true });
      return { version: found.version, content: await this.exportContent(tx, found) };
    });
    const object = prepared === null ? null : await this.files.put('export', prepared.content, 'application/json');
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      const found = await this.authorisedRequest(tx, actor, id, DATA_REQUEST_PROCESS);
      const claim = await this.idempotency.claim(tx, { operationId: 'processDataSubjectRequest', principalId: actor!.principalId, key, request: { id } });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<DataSubjectRequestView | DataDeletionPendingView>;
      check(judgeProcess(found.status));
      await this.authoriser.authorise(tx, actor, DATA_REQUEST_PROCESS, { branchId: found.branchId, stepUp: true });
      let response: StoredResponse<DataSubjectRequestView | DataDeletionPendingView>;
      if (found.kind === 'EXPORT') {
        if (object === null || prepared === null || prepared.version !== found.version) throw new VersionConflictError(`data-subject request ${id} changed while its export was made`);
        const stored = await this.files.register(tx, {
          object,
          originalName: `${found.requestNo ?? found.id}.json`,
          contentType: 'application/json',
          purpose: 'EXPORT',
          classification: 'CONFIDENTIAL',
          ownerModule: 'aud',
          actorId: actor!.principalId,
        });
        await this.update(tx, found, { status: 'COMPLETED', export_file_id: stored.id, completed_at: this.clock.now(), completed_by: actor!.principalId }, actor!.principalId);
        // Abuse cases 9 and 86: a person's data leaving the system is always bulk, whatever its size (SEC-009).
        await this.audit.record(tx, {
          module: 'aud',
          action: 'EXPORT',
          entityType: 'DataSubjectRequest',
          entityId: found.id,
          branchId: found.branchId,
          after: { entity: 'DATA_SUBJECT_EXPORT', format: 'JSON', rowCount: this.holders.holdersOf(found.subjectType).length, bulk: true, fileId: stored.id },
          metadata: { requestNo: found.requestNo, subjectType: found.subjectType, subjectId: found.subjectId, identityVerifiedBy: found.identityVerifiedBy },
        });
        response = { status: 200, body: await this.viewOf(tx, id) };
      } else if (found.kind === 'DELETION') {
        response = { status: 202, body: await this.askForDeletion(tx, actor!, found) };
      } else {
        await this.update(tx, found, { status: 'COMPLETED', completed_at: this.clock.now(), completed_by: actor!.principalId }, actor!.principalId);
        await this.audited(tx, found, 'DATA_SUBJECT_CORRECTED', {});
        response = { status: 200, body: await this.viewOf(tx, id) };
      }
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  /** IAM's handler for DATA_DELETION (ADR-0017): the deletion runs in the approval's own transaction. */
  readonly approvalHandler: ApprovalHandler = {
    currentPayloadHash: async (tx, subjectDocumentId) => {
      const found = await this.store.request(tx, subjectDocumentId);
      if (found === null) throw new NotFoundError(`no data-subject request ${subjectDocumentId}`);
      return deletionHash(found);
    },
    onApproved: (tx, approval) => this.erase(tx, approval),
    onRejected: async (tx, approval) => {
      const found = await this.store.request(tx, approval.subjectDocumentId, true);
      if (found === null || found.status !== 'PENDING_APPROVAL' || found.approvalRequestId !== approval.id) return;
      await this.update(tx, found, { status: 'VERIFYING' }, approval.decidedBy ?? approval.requestedBy);
      await this.audited(tx, found, 'DATA_SUBJECT_ERASURE_REFUSED', { approvalRequestId: approval.id });
    },
  };

  private async askForDeletion(tx: Transaction, actor: Actor, found: DataRequestRecord): Promise<DataDeletionPendingView> {
    const summary = `Delete the personal data of ${found.subjectType.toLowerCase()} ${found.subjectId} (${found.requestNo ?? found.id})`;
    const approval = await this.approvals.request(tx, actor, {
      kind: DATA_DELETION,
      branchId: found.branchId,
      subjectDocumentId: found.id,
      payloadHash: deletionHash(found),
      summary,
    });
    await this.update(tx, found, { status: 'PENDING_APPROVAL', approval_request_id: approval.id }, actor.principalId);
    await this.audited(tx, found, 'DATA_SUBJECT_ERASURE_REQUESTED', { approvalRequestId: approval.id });
    return {
      status: 'PENDING_APPROVAL',
      approvalRequestId: approval.id,
      kind: DATA_DELETION,
      subject: { id: found.id, docType: DOC_TYPE, number: found.requestNo },
      summary,
      requestedAt: approval.requestedAt.toISOString(),
    };
  }

  /** The approved deletion: each holder anonymises its own rows, then every key of the subject is destroyed. */
  private async erase(tx: Transaction, approval: ApprovalRecord): Promise<void> {
    const found = await this.store.request(tx, approval.subjectDocumentId, true);
    if (found === null || found.status !== 'PENDING_APPROVAL' || found.approvalRequestId !== approval.id) {
      throw new DataRequestInvalidError('NOT_OPEN');
    }
    const checker = approval.decidedBy!;
    const holders = this.holders.holdersOf(found.subjectType);
    const keys = [{ type: found.subjectType, id: found.subjectId }];
    for (const holder of holders) keys.push(...(await holder.eraseIn(tx, found.subjectId)).subjectKeys);
    const reason = `Data-subject request ${found.requestNo ?? found.id}`;
    for (const subject of keys) await this.subjectKeys.destroy(tx, subject, checker, reason);
    const retained = (await this.store.policies(tx, null, 1_000)).filter((p) => p.blocksDeletionRequest).map((p) => p.dataCategory);
    const now = this.clock.now();
    await this.update(tx, found, { status: 'COMPLETED', retained_categories: retained, subject_key_destroyed_at: now, completed_at: now, completed_by: checker }, checker);
    await this.audited(tx, found, 'DATA_SUBJECT_ERASED', {
      approvalRequestId: approval.id,
      requestedBy: approval.requestedBy,
      approvedBy: checker,
      holders: holders.map((h) => h.name),
      subjectKeysDestroyed: keys.length,
      retainedCategories: retained,
    });
  }

  /** What every holder keeps on the subject, with what is retained for a statutory duty and why. */
  private async exportContent(tx: Transaction, found: DataRequestRecord): Promise<Buffer> {
    const sections: Record<string, unknown> = {};
    for (const holder of this.holders.holdersOf(found.subjectType)) sections[holder.name] = await holder.exportIn(tx, found.subjectId);
    const retained = (await this.store.policies(tx, null, 1_000))
      .filter((p) => p.blocksDeletionRequest)
      .map((p) => ({ category: p.dataCategory, retainMonths: p.retainMonths, legalBasis: p.legalBasis }));
    const document = {
      request: { requestNo: found.requestNo, kind: found.kind, receivedAt: found.receivedAt.toISOString(), dueBy: found.dueBy },
      subject: { type: found.subjectType, id: found.subjectId },
      generatedAt: this.clock.now().toISOString(),
      data: sections,
      keptForAStatutoryDuty: retained,
    };
    return Buffer.from(`${JSON.stringify(document, null, 2)}\n`, 'utf8');
  }

  /** Logs a request: its subject must be one a holder knows and not erased; one open request per subject and kind. */
  private async logIn(tx: Transaction, actor: Actor, body: Omit<DataRequestCreate, 'receivedAt'> & { readonly receivedAt: Date }): Promise<string> {
    const subject = await this.subjectOf(tx, body.subjectType, body.subjectId);
    if (subject.erased) throw new DataRequestInvalidError('SUBJECT_ERASED', '/subjectId');
    const home = await this.holders.homeBranchIn(tx);
    const id = this.nextId();
    const now = this.clock.now();
    await this.documents.register(tx, { id, docType: DOC_TYPE, ownerModule: 'aud', branchId: home.id, actorId: actor.principalId });
    await this.store.insertRequest(tx, {
      id,
      kind: body.kind,
      subjectType: body.subjectType,
      subjectId: body.subjectId,
      receivedAt: body.receivedAt,
      receivedVia: body.receivedVia,
      note: body.note ?? null,
      dueBy: dueByOf(body.receivedAt),
      branchId: home.id,
      now,
      actorId: actor.principalId,
    });
    const requestNo = await this.numbers.allocateIn(tx, { docType: DOC_TYPE, fiscalYear: now.getUTCFullYear(), branchId: home.id, branchCode: home.code, documentId: id });
    const created = (await this.store.request(tx, id))!;
    await this.update(tx, created, { request_no: requestNo }, actor.principalId);
    await this.audit.record(tx, {
      module: 'aud',
      action: 'CREATE',
      entityType: 'DataSubjectRequest',
      entityId: id,
      branchId: home.id,
      after: { requestNo, kind: body.kind, subjectType: body.subjectType, subjectId: body.subjectId, receivedVia: body.receivedVia, dueBy: dueByOf(body.receivedAt) },
    });
    return id;
  }

  private async subjectOf(tx: Transaction, subjectType: DataSubjectType, subjectId: string): Promise<{ readonly displayName: string; readonly erased: boolean }> {
    const holders: readonly PersonalDataHolder[] = this.holders.holdersOf(subjectType);
    if (holders.length === 0) throw new DataRequestInvalidError('SUBJECT_TYPE_NOT_HANDLED', '/subjectType');
    for (const holder of holders) {
      const known = await holder.describeIn(tx, subjectId);
      if (known !== null) return known;
    }
    throw new DataRequestInvalidError('SUBJECT_UNKNOWN', '/subjectId');
  }

  private async authorisedRequest(tx: Transaction, actor: Actor | undefined, id: string, permission = DATA_REQUEST_MANAGE): Promise<DataRequestRecord> {
    const home = await this.holders.homeBranchIn(tx);
    await this.authoriser.authorise(tx, actor, permission, { branchId: home.id });
    const found = await this.store.request(tx, id, true);
    if (found === null) throw new NotFoundError(`no data-subject request ${id}`);
    return found;
  }

  /** One state change of a request, idempotent, in a serializable transaction. */
  private step<B, R>(
    operationId: string,
    actor: Actor | undefined,
    id: string,
    body: B,
    key: string,
    work: (tx: Transaction, found: DataRequestRecord) => Promise<StoredResponse<R>>,
  ): Promise<StoredResponse<R>> {
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      const found = await this.authorisedRequest(tx, actor, id);
      const claim = await this.idempotency.claim(tx, { operationId, principalId: actor!.principalId, key, request: { id, ...body } });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<R>;
      const response = await work(tx, found);
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  private write<B extends object, R>(
    operationId: string,
    actor: Actor | undefined,
    body: B,
    key: string,
    authorise: (tx: Transaction) => Promise<null>,
    work: (tx: Transaction) => Promise<StoredResponse<R>>,
  ): Promise<StoredResponse<R>> {
    return this.uow
      .run({ isolation: 'serializable' }, async (tx) => {
        if (actor === undefined) throw new UnauthenticatedError(`no actor for ${operationId}`);
        await authorise(tx);
        const claim = await this.idempotency.claim(tx, { operationId, principalId: actor!.principalId, key, request: body });
        if (claim.kind === 'REPLAY') return claim.response as StoredResponse<R>;
        const response = await work(tx);
        await this.idempotency.complete(tx, claim.id, response);
        return response;
      })
      .catch((error: unknown) => {
        const failure = databaseErrorOf(error);
        if (failure?.code === '23505' && failure.constraint === OPEN_REQUEST_INDEX) throw new DataRequestInvalidError('ALREADY_OPEN', '/kind');
        throw error;
      });
  }

  private async update(tx: Transaction, found: DataRequestRecord, columns: Readonly<Record<string, unknown>>, actorId: string): Promise<void> {
    if (!(await this.store.updateRequest(tx, found.id, found.version, columns, actorId, this.clock.now()))) {
      throw new VersionConflictError(`data-subject request ${found.id} changed meanwhile`);
    }
    Object.assign(found, { version: found.version + 1 });
  }

  private audited(tx: Transaction, found: DataRequestRecord, action: string, metadata: Readonly<Record<string, unknown>>): Promise<string> {
    return this.audit.record(tx, {
      module: 'aud',
      action,
      entityType: 'DataSubjectRequest',
      entityId: found.id,
      branchId: found.branchId,
      metadata: { requestNo: found.requestNo, kind: found.kind, subjectType: found.subjectType, subjectId: found.subjectId, ...metadata },
    });
  }

  private async viewOf(tx: Transaction, id: string): Promise<DataSubjectRequestView> {
    return (await this.views(tx, [(await this.store.request(tx, id))!]))[0]!;
  }

  private async views(tx: Transaction, rows: readonly DataRequestRecord[]): Promise<DataSubjectRequestView[]> {
    const names = await this.principals.refs(tx, [...new Set(rows.flatMap((r) => (r.identityVerifiedBy === null ? [] : [r.identityVerifiedBy])))]);
    const views: DataSubjectRequestView[] = [];
    for (const r of rows) {
      let displayName = 'Unknown';
      for (const holder of this.holders.holdersOf(r.subjectType)) {
        const known = await holder.describeIn(tx, r.subjectId);
        if (known !== null) {
          displayName = known.displayName;
          break;
        }
      }
      views.push({
        id: r.id,
        requestNo: r.requestNo,
        kind: r.kind,
        subjectType: r.subjectType,
        subject: { id: r.subjectId, displayName },
        status: r.status,
        receivedAt: r.receivedAt.toISOString(),
        receivedVia: r.receivedVia,
        dueBy: r.dueBy,
        identityVerifiedBy: r.identityVerifiedBy === null ? null : (names.get(r.identityVerifiedBy) ?? { id: r.identityVerifiedBy, displayName: 'Unknown' }),
        approvalRequestId: r.approvalRequestId,
        retainedCategories: r.retainedCategories,
        exportFileId: r.exportFileId,
        completedAt: r.completedAt?.toISOString() ?? null,
        rejectionReason: r.rejectionReason,
      });
    }
    return views;
  }
}

/** What a deletion's approval binds to: the request and its subject as verified. A change voids the approval. */
function deletionHash(found: DataRequestRecord): string {
  const payload = JSON.stringify({ id: found.id, kind: found.kind, subjectType: found.subjectType, subjectId: found.subjectId, identityVerifiedBy: found.identityVerifiedBy, status: found.status === 'PENDING_APPROVAL' ? 'VERIFYING' : found.status });
  return createHash('sha256').update(payload).digest('hex');
}
