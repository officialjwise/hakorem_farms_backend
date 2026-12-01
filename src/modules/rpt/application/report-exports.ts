import type { Clock } from '@hakorem/kernel';
import type { Logger } from 'pino';
import type { AuditTrail } from '../../../platform/audit/audit-trail';
import type { Actor } from '../../../platform/context/request-context';
import type { UnitOfWork } from '../../../platform/database/unit-of-work';
import type { DomainEvents } from '../../../platform/events/domain-events';
import type { FileStore } from '../../../platform/storage/file-store';
import type { Authoriser } from '../../iam';
import type { ReportParameters } from '../domain/report-parameters';
import { isBulkExport } from '../domain/reports';
import { coversOf } from '../domain/schedules';
import type { ScheduledReportReady } from '../events';
import type { ExportRequestRecord, ReportStore, RunRecord } from './report-store';
import { isTimeout, REPORT_EXPORT_BULK, reportFile, reportFileName, type Reports } from './reports';

export const SCHEDULED_REPORT_READY = 'rpt.ScheduledReportReady';
/** At most this many exports are made in one pass of the job. */
const EXPORTS_PER_PASS = 5;
/** An export taken this long ago and still not finished belongs to a worker that stopped: it is taken again. */
const STALE_AFTER_MS = 10 * 60_000;

export interface ExportPass {
  readonly ready: number;
  readonly failed: number;
}

/**
 * The worker's `report-exports` job (FR-RPT-005, ADR-0023, ADR-0106): each queued export read again on the reporting
 * connection over the branches its asker read when they asked, made into a PDF or a workbook, written to the private
 * store (purpose EXPORT, confidential), and recorded as a finished run with its file, the request removed and the
 * export audited with its row count and whether it was bulk, in one transaction. The asker must still hold the export
 * permission (and the bulk one for a bulk export); an export that has grown past the bulk threshold since it was
 * counted, without having been cleared as bulk, is not made (FAILED `BULK_NOT_CLEARED`). Nothing is retried in place:
 * a failure is recorded and the asker runs it again.
 */
export class ReportExports {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly reporting: UnitOfWork,
    private readonly store: ReportStore,
    private readonly reports: Reports,
    private readonly authoriser: Authoriser,
    private readonly files: FileStore,
    private readonly audit: AuditTrail,
    private readonly clock: Clock,
    private readonly logger: Logger,
    private readonly events: DomainEvents,
  ) {}

  async run(): Promise<ExportPass> {
    const now = this.clock.now();
    const taken = await this.uow.run({ isolation: 'read committed' }, (tx) => this.store.takeRequests(tx, EXPORTS_PER_PASS, now, new Date(now.getTime() - STALE_AFTER_MS)));
    let ready = 0;
    let failed = 0;
    for (const request of taken) {
      if (await this.make(request)) ready += 1;
      else failed += 1;
    }
    return { ready, failed };
  }

  /** One export; true when its file was made. */
  private async make(request: ExportRequestRecord): Promise<boolean> {
    const started = this.clock.now();
    const asker: Actor = { principalId: request.requestedBy, kind: 'USER', displayName: '', realm: 'STAFF', sessionId: null, steppedUpAt: null };
    try {
      const permitted = await this.uow.run({ isolation: 'read committed' }, async (tx) => {
        const found = (await this.store.definitions(tx)).find((d) => d.code === request.reportCode)!;
        const allowed =
          (await this.reports.mayRun(tx, asker, found)) &&
          (await this.authoriser.holds(tx, asker, found.exportPermissionCode)) &&
          (!request.isBulk || (await this.authoriser.holds(tx, asker, REPORT_EXPORT_BULK)));
        // The investor books as the asker reads them now, among the branches they read when they asked (CR-062).
        return allowed ? { definition: found, investorBranchIds: await this.reports.investorBranchesIn(tx, asker, found.code, request.branchIds) } : null;
      });
      if (permitted === null) return await this.fail(request, started, 'NO_LONGER_PERMITTED');
      const definition = permitted.definition;
      const scope = { branchIds: request.branchIds, investorBranchIds: permitted.investorBranchIds };
      const figures = await this.reporting.run({ isolation: 'read committed' }, (rtx) => this.reports.read(rtx, request.reportCode, request.parameters as ReportParameters, scope));
      const result = await this.uow.run({ isolation: 'read committed' }, (tx) => this.reports.tabulate(tx, figures));
      const rowCount = result.rows.length;
      if (!request.isBulk && isBulkExport(definition.isBulk, rowCount)) return await this.fail(request, started, 'BULK_NOT_CLEARED');
      const dataAsOf = started;
      const file = reportFile(definition, request.parameters, result, request.format, dataAsOf);
      // The object is written before the transaction that registers it, never inside one (ADR-0044).
      const object = await this.files.put('report', file.content, file.contentType);
      await this.uow.run({ isolation: 'serializable' }, async (tx) => {
        const stored = await this.files.register(tx, {
          object,
          originalName: reportFileName(request.reportCode, request.parameters, request.format),
          contentType: file.contentType,
          purpose: 'EXPORT',
          classification: 'CONFIDENTIAL',
          ownerModule: 'rpt',
          actorId: request.requestedBy,
        });
        const run = this.runOf(request, started, { status: 'READY', failureCode: null, rowCount, fileId: stored.id, dataAsOf });
        await this.store.insertRun(tx, run);
        await this.store.deleteRequest(tx, request.id);
        // FR-RPT-005 and abuse case 9: who, the parameters and the row count; bulk read by the exception report's sweep.
        await this.audit.record(tx, {
          module: 'rpt',
          action: 'EXPORT',
          entityType: 'ReportRun',
          entityId: request.id,
          branchId: request.branchId,
          actorId: request.requestedBy,
          before: null,
          after: { entity: request.reportCode, format: request.format, rowCount, bulk: request.isBulk, fileId: stored.id, parameters: request.parameters },
        });
        // A scheduled report is announced to its recipient in the same transaction (FR-RPT-006, A-420).
        if (request.scheduleId !== undefined && request.scheduleId !== null) {
          const payload: ScheduledReportReady = {
            runId: request.id,
            scheduleId: request.scheduleId,
            reportCode: request.reportCode,
            reportName: definition.name,
            format: request.format,
            recipientId: request.requestedBy,
            branchId: request.branchId,
            covers: coversOf(request.parameters),
          };
          await this.events.publish<ScheduledReportReady>(tx, { type: SCHEDULED_REPORT_READY, subjectType: 'ReportRun', subjectId: request.id, branchId: request.branchId, occurredAt: this.clock.now(), payload });
        }
      });
      return true;
    } catch (error) {
      const code = isTimeout(error) ? 'TIMED_OUT' : 'EXPORT_FAILED';
      this.logger.error({ err: error, reportRunId: request.id, reportCode: request.reportCode, code }, 'report export failed');
      return this.fail(request, started, code);
    }
  }

  private async fail(request: ExportRequestRecord, started: Date, failureCode: string): Promise<false> {
    await this.uow.run({ isolation: 'serializable' }, async (tx) => {
      await this.store.insertRun(tx, this.runOf(request, started, { status: 'FAILED', failureCode, rowCount: 0, fileId: null, dataAsOf: started }));
      await this.store.deleteRequest(tx, request.id);
    });
    return false;
  }

  private runOf(request: ExportRequestRecord, started: Date, outcome: Pick<RunRecord, 'status' | 'failureCode' | 'rowCount' | 'fileId' | 'dataAsOf'>): RunRecord {
    return {
      id: request.id,
      reportCode: request.reportCode,
      branchId: request.branchId,
      parameters: request.parameters,
      format: request.format,
      isBulk: request.isBulk,
      durationMs: Math.max(0, this.clock.now().getTime() - started.getTime()),
      requestedAt: request.requestedAt,
      actorId: request.requestedBy,
      scheduleId: request.scheduleId ?? null,
      ...outcome,
    };
  }
}
