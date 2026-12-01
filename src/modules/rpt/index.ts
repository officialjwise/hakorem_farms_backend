/**
 * RPT's public door (MODULE_BOUNDARIES, RPT card). No other module uses RPT's interface; the application module
 * imports the Nest module and the worker runs the exception sweep. B05x adds the owner dashboard and its tiles over
 * published views; B12 continued 3 the daily exception report (ADR-0103).
 */
export { RptModule } from './rpt.module';
export { Dashboards, type OwnerDashboardView } from './application/dashboards';
export { ExceptionProjector, EXCEPTION_PROJECTOR } from './application/exception-projector';
export { ExceptionSweep, type SweepReport } from './application/exception-sweep';
export { ExceptionReports, type DailyExceptionReportView, type ExceptionItemView } from './application/exception-reports';
export { Reports, type ReportRunView } from './application/reports';
export { ReportExports, type ExportPass } from './application/report-exports';
export { ReportingFacts, type DriftReport } from './application/reporting-facts';
export { ReportSchedules, type OccurrencePass } from './application/report-schedules';
export type { ProjectionDriftDetected, ScheduledReportReady } from './events';
