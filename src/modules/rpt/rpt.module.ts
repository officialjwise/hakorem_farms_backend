import { Inject, Module, type OnModuleInit } from '@nestjs/common';
import type { Clock } from '@hakorem/kernel';
import { AuditFindings } from '../../platform/audit/audit-findings';
import { AuditTrail } from '../../platform/audit/audit-trail';
import { APP_CONFIG, type AppConfig } from '../../platform/config/app-config';
import { UnitOfWork } from '../../platform/database/unit-of-work';
import { DocumentRegistry } from '../../platform/documents/document-registry';
import { DomainEvents } from '../../platform/events/domain-events';
import { OutboxHistory } from '../../platform/events/outbox-history';
import { Cursors } from '../../platform/http/cursor';
import { Idempotency } from '../../platform/idempotency/idempotency';
import { CLOCK, LOGGER, REPORT_UNIT_OF_WORK } from '../../platform/platform.module';
import { FileStore } from '../../platform/storage/file-store';
import { Settings } from '../../platform/settings/settings';
import { ACTIVE_STAFF, Authoriser, IamModule, PRINCIPAL_NAMES, type ActiveStaff, type PrincipalNames } from '../iam';
import { MasterDataRefs, MdmModule } from '../mdm';
import { PurchaseOrders, PurModule } from '../pur';
import { DASHBOARD_STORE, type DashboardStore } from './application/dashboard-store';
import { Dashboards } from './application/dashboards';
import { ExceptionProjector } from './application/exception-projector';
import { ExceptionReports } from './application/exception-reports';
import { EXCEPTION_STORE, type ExceptionStore } from './application/exception-store';
import { ExceptionSweep } from './application/exception-sweep';
import { PgDashboardStore } from './infrastructure/pg-dashboard-store';
import { PgExceptionStore } from './infrastructure/pg-exception-store';
import { PgReportSource, PgReportStore } from './infrastructure/pg-report-store';
import { ReportExports } from './application/report-exports';
import { REPORT_SOURCE, REPORT_STORE, type ReportSource, type ReportStore } from './application/report-store';
import { Reports } from './application/reports';
import { ReportsController } from './interface/reports.controller';
import { DashboardController } from './interface/dashboard.controller';
import { ExceptionsController } from './interface/exceptions.controller';
import { SchedulesController } from './interface/schedules.controller';
import { FACT_STORE, type FactStore } from './application/fact-store';
import { ReportingFacts } from './application/reporting-facts';
import { ReportSchedules } from './application/report-schedules';
import { SCHEDULE_STORE, type ScheduleStore } from './application/schedule-store';
import { PgFactStore } from './infrastructure/pg-fact-store';
import { PgScheduleStore } from './infrastructure/pg-schedule-store';
import type { Logger } from 'pino';

/**
 * RPT (layer 11): reporting and dashboards. B05x builds the owner dashboard and the tiles whose data exists, each
 * read from other modules' published views only (ADR-0011, ADR-0023). B12 continued 3 builds the reporting schema's
 * first read model, the daily exception report (ADR-0103): the projector over the outbox (`ExceptionProjector`), the
 * sweep of the records that raise items without an event (`ExceptionSweep`) and the report, its items and their
 * reviews (`ExceptionReports`). B12 continued 7 builds the reports (`Reports`: definitions, runs on screen read on
 * the reporting connection, exports queued for the worker's `ReportExports`, ADR-0106). B12 continued 9 builds the
 * reporting facts and FR-RPT-010's nightly comparison (`ReportingFacts`, consumer `rpt.reporting-facts`) and the
 * scheduled reports (`ReportSchedules`, the worker's `report-schedules`), ADR-0108.
 */
@Module({
  imports: [IamModule, MdmModule, PurModule],
  controllers: [DashboardController, ExceptionsController, ReportsController, SchedulesController],
  providers: [
    { provide: DASHBOARD_STORE, useClass: PgDashboardStore },
    { provide: EXCEPTION_STORE, useClass: PgExceptionStore },
    { provide: REPORT_STORE, useClass: PgReportStore },
    { provide: REPORT_SOURCE, useClass: PgReportSource },
    { provide: FACT_STORE, useClass: PgFactStore },
    { provide: SCHEDULE_STORE, useClass: PgScheduleStore },
    {
      provide: ReportingFacts,
      useFactory: (uow: UnitOfWork, store: FactStore, source: ReportSource, events: DomainEvents, clock: Clock, logger: Logger) => new ReportingFacts(uow, store, source, events, clock, logger),
      inject: [UnitOfWork, FACT_STORE, REPORT_SOURCE, DomainEvents, CLOCK, LOGGER],
    },
    {
      provide: ReportSchedules,
      useFactory: (
        uow: UnitOfWork,
        store: ScheduleStore,
        reportStore: ReportStore,
        reports: Reports,
        authoriser: Authoriser,
        names: PrincipalNames,
        idempotency: Idempotency,
        audit: AuditTrail,
        cursors: Cursors,
        clock: Clock,
        staff: ActiveStaff,
      ) => new ReportSchedules(uow, store, reportStore, reports, authoriser, names, idempotency, audit, cursors, clock, staff),
      inject: [UnitOfWork, SCHEDULE_STORE, REPORT_STORE, Reports, Authoriser, PRINCIPAL_NAMES, Idempotency, AuditTrail, Cursors, CLOCK, ACTIVE_STAFF],
    },
    {
      provide: Reports,
      useFactory: (
        uow: UnitOfWork,
        reporting: UnitOfWork,
        store: ReportStore,
        source: ReportSource,
        authoriser: Authoriser,
        names: PrincipalNames,
        refs: MasterDataRefs,
        files: FileStore,
        idempotency: Idempotency,
        audit: AuditTrail,
        cursors: Cursors,
        clock: Clock,
        exceptions: ExceptionReports,
      ) => new Reports(uow, reporting, store, source, authoriser, names, refs, files, idempotency, audit, cursors, clock, exceptions),
      inject: [UnitOfWork, REPORT_UNIT_OF_WORK, REPORT_STORE, REPORT_SOURCE, Authoriser, PRINCIPAL_NAMES, MasterDataRefs, FileStore, Idempotency, AuditTrail, Cursors, CLOCK, ExceptionReports],
    },
    {
      provide: ReportExports,
      useFactory: (uow: UnitOfWork, reporting: UnitOfWork, store: ReportStore, reports: Reports, authoriser: Authoriser, files: FileStore, audit: AuditTrail, clock: Clock, logger: Logger, events: DomainEvents) =>
        new ReportExports(uow, reporting, store, reports, authoriser, files, audit, clock, logger, events),
      inject: [UnitOfWork, REPORT_UNIT_OF_WORK, REPORT_STORE, Reports, Authoriser, FileStore, AuditTrail, CLOCK, LOGGER, DomainEvents],
    },
    { provide: AuditFindings, useFactory: () => new AuditFindings() },
    { provide: OutboxHistory, useFactory: () => new OutboxHistory() },
    {
      provide: Dashboards,
      useFactory: (uow: UnitOfWork, reporting: UnitOfWork, store: DashboardStore, exceptions: ExceptionStore, authoriser: Authoriser, clock: Clock, config: AppConfig) =>
        new Dashboards(uow, reporting, store, exceptions, authoriser, clock, config.DASHBOARD_CACHE_SECONDS),
      inject: [UnitOfWork, REPORT_UNIT_OF_WORK, DASHBOARD_STORE, EXCEPTION_STORE, Authoriser, CLOCK, APP_CONFIG],
    },
    {
      provide: ExceptionProjector,
      useFactory: (uow: UnitOfWork, store: ExceptionStore, refs: MasterDataRefs, history: OutboxHistory, clock: Clock, settings: Settings) => new ExceptionProjector(uow, store, refs, history, clock, settings),
      inject: [UnitOfWork, EXCEPTION_STORE, MasterDataRefs, OutboxHistory, CLOCK, Settings],
    },
    {
      provide: ExceptionSweep,
      useFactory: (uow: UnitOfWork, store: ExceptionStore, projector: ExceptionProjector, findings: AuditFindings, orders: PurchaseOrders, refs: MasterDataRefs, clock: Clock) =>
        new ExceptionSweep(uow, store, projector, findings, orders, refs, clock),
      inject: [UnitOfWork, EXCEPTION_STORE, ExceptionProjector, AuditFindings, PurchaseOrders, MasterDataRefs, CLOCK],
    },
    {
      provide: ExceptionReports,
      useFactory: (
        uow: UnitOfWork,
        store: ExceptionStore,
        authoriser: Authoriser,
        names: PrincipalNames,
        registry: DocumentRegistry,
        idempotency: Idempotency,
        audit: AuditTrail,
        cursors: Cursors,
        clock: Clock,
      ) => new ExceptionReports(uow, store, authoriser, names, registry, idempotency, audit, cursors, clock),
      inject: [UnitOfWork, EXCEPTION_STORE, Authoriser, PRINCIPAL_NAMES, DocumentRegistry, Idempotency, AuditTrail, Cursors, CLOCK],
    },
  ],
  exports: [Dashboards, ExceptionProjector, ExceptionSweep, ExceptionReports, Reports, ReportExports, ReportingFacts, ReportSchedules],
})
export class RptModule implements OnModuleInit {
  constructor(
    @Inject(DomainEvents) private readonly events: DomainEvents,
    @Inject(ExceptionProjector) private readonly projector: ExceptionProjector,
    @Inject(ReportingFacts) private readonly facts: ReportingFacts,
  ) {}

  onModuleInit(): void {
    this.events.registerConsumer(this.projector.consumer);
    this.events.registerConsumer(this.facts.consumer);
  }
}
