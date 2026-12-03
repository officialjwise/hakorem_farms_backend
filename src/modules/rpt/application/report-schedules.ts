import { createUuidV7Generator, toBusinessDate, type Clock } from '@hakorem/kernel';
import type { AuditTrail } from '../../../platform/audit/audit-trail';
import type { Actor } from '../../../platform/context/request-context';
import type { Transaction, UnitOfWork } from '../../../platform/database/unit-of-work';
import { NotFoundError, ValidationFailedError, VersionConflictError } from '../../../platform/errors/api-error';
import type { Cursors } from '../../../platform/http/cursor';
import type { Idempotency, StoredResponse } from '../../../platform/idempotency/idempotency';
import type { ActiveStaff, Authoriser, PrincipalNames, PrincipalRef } from '../../iam';
import { isReportCode } from '../domain/reports';
import { latestOccurrence, MAX_RECIPIENTS, readRecurrence, readScheduleParameters, runParameters } from '../domain/schedules';
import { ReportScheduleInvalidError, type ScheduleRule } from './errors';
import type { ExportRequestRecord, ReportStore } from './report-store';
import type { Page, Reports } from './reports';
import type { ScheduleRecord, ScheduleStore } from './schedule-store';

export const SCHEDULE_READ = 'rpt.schedule.read';
export const SCHEDULE_MANAGE = 'rpt.schedule.manage';
export const CREATE_REPORT_SCHEDULE = 'createReportSchedule';
export const UPDATE_REPORT_SCHEDULE = 'updateReportSchedule';
export const LIST_REPORT_SCHEDULE_RECIPIENTS = 'listReportScheduleRecipients';

/** The contract's `ReportSchedule`. */
export interface ReportScheduleView {
  readonly id: string;
  readonly reportCode: string;
  readonly branchId: string | null;
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly cron: string;
  readonly format: 'PDF' | 'XLSX';
  readonly recipients: readonly PrincipalRef[];
  readonly isActive: boolean;
  readonly lastRunAt: string | null;
  readonly version: number;
}

export interface ScheduleCreate {
  readonly reportCode: string;
  readonly branchId?: string | undefined;
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly cron: string;
  readonly format: 'PDF' | 'XLSX';
  readonly recipientIds: readonly string[];
}

export interface ScheduleUpdate {
  readonly version: number;
  readonly cron?: string | undefined;
  readonly recipientIds?: readonly string[] | undefined;
  readonly isActive?: boolean | undefined;
}

export interface OccurrencePass {
  readonly occurrences: number;
  readonly exports: number;
  readonly skipped: number;
}

/** A recipient as the export path sees them: their own grants, no session, no step-up. */
const asRecipient = (principalId: string): Actor => ({ principalId, kind: 'USER', displayName: '', realm: 'STAFF', sessionId: null, steppedUpAt: null });

/** Staff in name order, then by id, the same on every call (CR-068). */
const byName = (a: PrincipalRef, b: PrincipalRef): number => a.displayName.localeCompare(b.displayName, 'en') || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * Scheduled reports (FR-RPT-006, ADR-0108, A-419, A-420). A schedule names a report, its branch, the day it covers
 * relative to each occurrence, a cron in Africa/Accra, the file's format and its recipients. Each occurrence runs once
 * (`rpt.report_schedule_occurrence`, keyed by the schedule and the instant: a scheduler firing twice collides) and asks
 * for one export per recipient who holds the report's permissions at that moment, made by the worker as that
 * recipient's own export, over the branches that recipient reads; a recipient who has lost them is skipped and named on
 * the occurrence, and the schedule goes on. A report whose export is bulk is never scheduled: a schedule cannot step up.
 * Read with `rpt.schedule.read`, made and changed with `rpt.schedule.manage`, keyed, versioned and audited.
 */
export class ReportSchedules {
  private readonly nextId: () => string;

  constructor(
    private readonly uow: UnitOfWork,
    private readonly store: ScheduleStore,
    private readonly reportStore: ReportStore,
    private readonly reports: Reports,
    private readonly authoriser: Authoriser,
    private readonly names: PrincipalNames,
    private readonly idempotency: Idempotency,
    private readonly audit: AuditTrail,
    private readonly cursors: Cursors,
    private readonly clock: Clock,
    private readonly staff: ActiveStaff,
  ) {
    this.nextId = createUuidV7Generator(clock);
  }

  /** listReportSchedules: the schedules at the branches the caller reads them at, and those at no branch. */
  list(actor: Actor | undefined, q: { readonly cursor?: string | undefined; readonly limit: number }): Promise<Page<ReportScheduleView>> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, SCHEDULE_READ);
      const branches = (await this.authoriser.scopes(tx, actor!, SCHEDULE_READ)).filter((g) => g.locationId === null).map((g) => g.branchId);
      const binding = { operationId: 'listReportSchedules', principalId: actor!.principalId, filters: {} };
      const after = q.cursor === undefined ? null : this.cursors.decode(q.cursor, binding)['id']!;
      const found = await this.store.page(tx, branches, after, q.limit + 1);
      const rows = found.slice(0, q.limit);
      const hasMore = found.length > q.limit;
      return { data: await this.views(tx, rows), page: { nextCursor: hasMore ? this.cursors.encode(binding, { id: rows.at(-1)!.id }) : null, limit: q.limit, hasMore } };
    });
  }

  /**
   * listReportScheduleRecipients (CR-068, A-465): the active staff who may be sent the report at the branch, judged as
   * `createReportSchedule` judges a recipient (they may run and export it there now), by id and display name only, in
   * name order. The caller manages schedules there and may run and export the report themselves, as a schedule's maker
   * must (403 otherwise); a report it does not know is 404 once authorised. A bulk report is never scheduled, so it has
   * no recipients. The day judged is today (a stock report is as of today only, A-411).
   */
  recipients(actor: Actor | undefined, q: { readonly reportCode: string; readonly branchId?: string | undefined; readonly cursor?: string | undefined; readonly limit: number }): Promise<Page<PrincipalRef>> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      const branchId = q.branchId?.toLowerCase() ?? null;
      await this.authoriser.authorise(tx, actor, SCHEDULE_MANAGE, branchId === null ? {} : { branchId });
      const definition = isReportCode(q.reportCode) ? (await this.reportStore.definitions(tx)).find((d) => d.code === q.reportCode) : undefined;
      if (definition === undefined) throw new NotFoundError(`report ${q.reportCode}`);
      const format = definition.formats.includes('PDF') ? 'PDF' : 'XLSX';
      const raw = runParameters(definition.code, 'TODAY', toBusinessDate(this.clock.now()), branchId);
      await this.reports.exportScopeIn(tx, actor!, definition.code, raw, format);
      const binding = { operationId: LIST_REPORT_SCHEDULE_RECIPIENTS, principalId: actor!.principalId, filters: { reportCode: definition.code, branchId } };
      const after = q.cursor === undefined ? null : this.cursors.decode(q.cursor, binding);
      if (definition.isBulk) return { data: [], page: { nextCursor: null, limit: q.limit, hasMore: false } };
      const staff = [...(await this.staff.list(tx))].sort(byName);
      const from = after === null ? 0 : staff.findIndex((s) => byName(s, { id: after['id'] ?? '', displayName: after['name'] ?? '' }) > 0);
      const found: PrincipalRef[] = [];
      for (const candidate of from === -1 ? [] : staff.slice(from)) {
        if (found.length > q.limit) break;
        if ((await this.reports.recipientScopeIn(tx, asRecipient(candidate.id), definition.code, raw, format)) !== null) found.push(candidate);
      }
      const rows = found.slice(0, q.limit);
      const hasMore = found.length > q.limit;
      const last = rows.at(-1);
      return { data: rows, page: { nextCursor: hasMore && last !== undefined ? this.cursors.encode(binding, { name: last.displayName, id: last.id }) : null, limit: q.limit, hasMore } };
    });
  }

  /** createReportSchedule: 201 with the schedule; its first occurrence is the first one after now. */
  create(actor: Actor | undefined, body: ScheduleCreate, key: string): Promise<StoredResponse<ReportScheduleView>> {
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      const branchId = body.branchId?.toLowerCase() ?? null;
      await this.authoriser.authorise(tx, actor, SCHEDULE_MANAGE, branchId === null ? {} : { branchId });
      const claim = await this.idempotency.claim(tx, { operationId: CREATE_REPORT_SCHEDULE, principalId: actor!.principalId, key, request: body });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<ReportScheduleView>;
      const recipientIds = body.recipientIds.map((id) => id.toLowerCase());
      await this.check(tx, actor!, { reportCode: body.reportCode, branchId, parameters: body.parameters, cron: body.cron, format: body.format, recipientIds });
      const id = this.nextId();
      const now = this.clock.now();
      const record = { id, reportCode: body.reportCode as ScheduleRecord['reportCode'], branchId, parameters: { ...body.parameters }, cron: body.cron, format: body.format, recipientIds, isActive: true, effectiveFrom: now, createdBy: actor!.principalId, at: now };
      await this.store.insert(tx, record);
      await this.audit.record(tx, { module: 'rpt', action: 'REPORT_SCHEDULE_CREATED', entityType: 'ReportSchedule', entityId: id, branchId, before: null, after: { reportCode: record.reportCode, cron: record.cron, format: record.format, recipientIds, parameters: record.parameters } });
      const response = { status: 201, body: (await this.views(tx, [(await this.store.find(tx, id, false))!]))[0]! };
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  /**
   * updateReportSchedule: the cron, the recipients or whether it runs, at the version read (409 otherwise). A new cron
   * or a resumed schedule counts its occurrences from now, so nothing already past is sent. Pausing or resuming alone
   * is never refused: a recipient who has left since is skipped when it runs.
   */
  update(actor: Actor | undefined, id: string, change: ScheduleUpdate, key: string): Promise<StoredResponse<ReportScheduleView>> {
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, SCHEDULE_MANAGE);
      const claim = await this.idempotency.claim(tx, { operationId: UPDATE_REPORT_SCHEDULE, principalId: actor!.principalId, key, request: { id, ...change } });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<ReportScheduleView>;
      const before = await this.store.find(tx, id, true);
      // A schedule at a branch the caller does not manage is not told apart from one that does not exist.
      if (before === null || (before.branchId !== null && !(await this.manages(tx, actor!, before.branchId)))) throw new NotFoundError(`report schedule ${id}`);
      if (before.version !== change.version) throw new VersionConflictError(`report schedule ${id} is at version ${String(before.version)}, not ${String(change.version)}`);
      const cron = change.cron ?? before.cron;
      const recipientIds = change.recipientIds?.map((r) => r.toLowerCase()) ?? before.recipientIds;
      const isActive = change.isActive ?? before.isActive;
      // A pause or a resumption is always allowed; a new cron or new recipients are checked as a new schedule is.
      if (change.cron !== undefined || change.recipientIds !== undefined) {
        await this.check(tx, actor!, { reportCode: before.reportCode, branchId: before.branchId, parameters: before.parameters, cron, format: before.format, recipientIds });
      }
      const now = this.clock.now();
      const restarts = cron !== before.cron || (isActive && !before.isActive);
      await this.store.update(tx, id, { cron, recipientIds, isActive, effectiveFrom: restarts ? now : before.effectiveFrom }, now, actor!.principalId);
      await this.audit.record(tx, {
        module: 'rpt',
        action: 'REPORT_SCHEDULE_UPDATED',
        entityType: 'ReportSchedule',
        entityId: id,
        branchId: before.branchId,
        before: { cron: before.cron, recipientIds: before.recipientIds, isActive: before.isActive },
        after: { cron, recipientIds, isActive },
      });
      const response = { status: 200, body: (await this.views(tx, [(await this.store.find(tx, id, false))!]))[0]! };
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  /**
   * The worker's `report-schedules` job: each active schedule's latest occurrence not yet run is run once, in one
   * transaction: the occurrence written first (a second run of the same occurrence collides on its key and does
   * nothing), then one export request per recipient who may run and export the report now.
   */
  async runDue(system: { readonly principalId: string }): Promise<OccurrencePass> {
    const now = this.clock.now();
    const schedules = await this.uow.run({ isolation: 'read committed' }, (tx) => this.store.active(tx));
    let occurrences = 0;
    let exports = 0;
    let skipped = 0;
    for (const schedule of schedules) {
      const recurrence = readRecurrence(schedule.cron);
      if (!recurrence.ok) continue;
      const at = latestOccurrence(recurrence.value, now, schedule.effectiveFrom);
      if (at === null || (schedule.lastRunAt !== null && schedule.lastRunAt.getTime() >= at.getTime())) continue;
      const done = await this.uow.run({ isolation: 'serializable' }, (tx) => this.occurIn(tx, schedule, at, system));
      if (done === null) continue;
      occurrences += 1;
      exports += done.exports;
      skipped += done.skipped;
    }
    return { occurrences, exports, skipped };
  }

  private async occurIn(tx: Transaction, schedule: ScheduleRecord, at: Date, system: { readonly principalId: string }): Promise<{ readonly exports: number; readonly skipped: number } | null> {
    if (await this.store.hasOccurrence(tx, schedule.id, at)) return null;
    const read = readScheduleParameters(schedule.parameters);
    const raw = read.ok ? runParameters(schedule.reportCode, read.value.relativeDate, toBusinessDate(at), schedule.branchId) : null;
    const now = this.clock.now();
    const requests: ExportRequestRecord[] = [];
    const skippedIds: string[] = [];
    for (const recipientId of schedule.recipientIds) {
      const scope = raw === null ? null : await this.reports.recipientScopeIn(tx, asRecipient(recipientId), schedule.reportCode, raw, schedule.format);
      if (scope === null || scope.definition.isBulk) {
        skippedIds.push(recipientId);
        continue;
      }
      requests.push({
        id: this.nextId(),
        reportCode: scope.definition.code,
        branchId: schedule.branchId,
        branchIds: scope.branchIds,
        parameters: { ...scope.parameters },
        format: schedule.format,
        countedRows: 0,
        isBulk: false,
        status: 'QUEUED',
        dataAsOf: now,
        requestedAt: now,
        requestedBy: recipientId,
        scheduleId: schedule.id,
      });
    }
    const written = await this.store.putOccurrence(tx, { scheduleId: schedule.id, occurrenceAt: at, exportRequestIds: requests.map((r) => r.id), skippedPrincipalIds: skippedIds, actorId: system.principalId });
    if (!written) return null;
    for (const request of requests) await this.reportStore.insertRequest(tx, request);
    return { exports: requests.length, skipped: skippedIds.length };
  }

  /** Every rule a schedule keeps, refused together (422), or the creator's own refusal to run the report (403). */
  private async check(tx: Transaction, actor: Actor, s: { readonly reportCode: string; readonly branchId: string | null; readonly parameters: Readonly<Record<string, unknown>>; readonly cron: string; readonly format: 'PDF' | 'XLSX'; readonly recipientIds: readonly string[] }): Promise<void> {
    const rules: ScheduleRule[] = [];
    const definition = isReportCode(s.reportCode) ? (await this.reportStore.definitions(tx)).find((d) => d.code === s.reportCode) : undefined;
    if (definition === undefined) throw new ReportScheduleInvalidError([{ field: '/reportCode', rule: 'REPORT_UNKNOWN' }]);
    if (definition.isBulk) rules.push({ field: '/reportCode', rule: 'BULK_REPORT' });
    if (!readRecurrence(s.cron).ok) rules.push({ field: '/cron', rule: 'CRON_UNSUPPORTED' });
    const read = readScheduleParameters(s.parameters);
    if (!read.ok) throw new ValidationFailedError(read.error.message, [{ field: read.error.field, code: 'INVALID', message: read.error.message }]);
    if (s.recipientIds.length === 0 || s.recipientIds.length > MAX_RECIPIENTS) rules.push({ field: '/recipientIds', rule: 'RECIPIENT_COUNT' });
    if (new Set(s.recipientIds).size !== s.recipientIds.length) rules.push({ field: '/recipientIds', rule: 'RECIPIENT_REPEATED' });
    const raw = runParameters(definition.code, read.value.relativeDate, toBusinessDate(this.clock.now()), s.branchId);
    // The maker must be able to run and export it themselves, over the schedule's branch: 403, or 422 for its dates.
    await this.reports.exportScopeIn(tx, actor, definition.code, raw, s.format);
    const known = await this.names.refs(tx, s.recipientIds);
    for (const [index, recipientId] of s.recipientIds.entries()) {
      if (!known.has(recipientId)) rules.push({ field: `/recipientIds/${String(index)}`, rule: 'RECIPIENT_UNKNOWN' });
      else if ((await this.reports.recipientScopeIn(tx, asRecipient(recipientId), definition.code, raw, s.format)) === null) rules.push({ field: `/recipientIds/${String(index)}`, rule: 'RECIPIENT_NOT_PERMITTED' });
    }
    if (rules.length > 0) throw new ReportScheduleInvalidError(rules);
  }

  private async manages(tx: Transaction, actor: Actor, branchId: string): Promise<boolean> {
    return (await this.authoriser.scopes(tx, actor, SCHEDULE_MANAGE)).some((g) => g.locationId === null && g.branchId === branchId);
  }

  private async views(tx: Transaction, rows: readonly ScheduleRecord[]): Promise<ReportScheduleView[]> {
    const names = await this.names.refs(tx, [...new Set(rows.flatMap((r) => r.recipientIds))]);
    return rows.map((r) => ({
      id: r.id,
      reportCode: r.reportCode,
      branchId: r.branchId,
      parameters: r.parameters,
      cron: r.cron,
      format: r.format,
      recipients: r.recipientIds.map((id) => names.get(id) ?? { id, displayName: '' }),
      isActive: r.isActive,
      lastRunAt: r.lastRunAt?.toISOString() ?? null,
      version: r.version,
    }));
  }
}
