import { z } from 'zod';
import { EXCEPTION_KINDS } from '../domain/exception-kinds';

const CalendarDate = z.iso.date();

/** The query of a dashboard tile: one branch, or every branch the grants reach. Unknown parameters are refused. */
export const TileQuery = z.strictObject({ branchId: z.uuid().optional() });

/** The query of a time series tile: a branch and a period of business dates. */
export const SeriesQuery = z.strictObject({ branchId: z.uuid().optional(), from: CalendarDate.optional(), to: CalendarDate.optional() });

/** The query of a one-day tile: a branch and the business date. */
export const DayQuery = z.strictObject({ branchId: z.uuid().optional(), date: CalendarDate.optional() });

/** The query of `getOwnerDashboard`: a branch and the business date. */
export const DashboardQuery = z.strictObject({ branchId: z.uuid().optional(), date: CalendarDate.optional(), period: z.enum(['WEEK', 'MONTH']).optional() });

const ExceptionKindValue = z.enum(EXCEPTION_KINDS);
const SeverityValue = z.enum(['INFO', 'REVIEW', 'URGENT']);
const BooleanQuery = z.enum(['true', 'false']).transform((value) => value === 'true');

/** `getDailyExceptionReport`: the business date, and one branch or every branch the grants reach. */
export const DailyExceptionQuery = z.strictObject({ date: CalendarDate, branchId: z.uuid().optional() });

/** `listExceptions` (CR-059 point 3: `reviewed`). */
export const ExceptionListQuery = z.strictObject({
  date: CalendarDate.optional(),
  from: CalendarDate.optional(),
  to: CalendarDate.optional(),
  kind: ExceptionKindValue.optional(),
  severity: SeverityValue.optional(),
  actorId: z.uuid().optional(),
  branchId: z.uuid().optional(),
  reviewed: BooleanQuery.optional(),
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const ExceptionIdParam = z.uuid();

/** `ExceptionReviewCreate` (CR-059 point 1): the note, as `ReasonRequest.reason`. */
export const ExceptionReviewCreate = z.strictObject({ note: z.string().trim().min(1).max(500) });

/** `listReportDefinitions` and `listReportRuns`: a page. */
export const ReportPageQuery = z.strictObject({
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

/** `listReportScheduleRecipients` (CR-068): the report, its branch and a page. */
export const ReportRecipientQuery = z.strictObject({
  reportCode: z.string().min(1).max(64),
  branchId: z.uuid().optional(),
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

/** A report's code as the path names it: the handler authorises first, then answers 404 for one it does not know. */
export const ReportCodeParam = z.string().min(1).max(64);

/** `ReportRunRequest`: the parameters (read strictly per report by the handler) and the format. */
export const ReportRunCreate = z.strictObject({
  parameters: z.record(z.string(), z.unknown()),
  format: z.enum(['SCREEN', 'PDF', 'XLSX']),
});

export const ReportRunIdParam = z.uuid();

/** `listReportRuns`: a report, a person (only ever the caller), a time from, and a page. */
export const ReportRunsQuery = z.strictObject({
  reportCode: ReportCodeParam.optional(),
  createdBy: z.uuid().optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const ScheduleFormat = z.enum(['PDF', 'XLSX']);
const RecipientIds = z.array(z.uuid()).min(1).max(20);

/** `ReportScheduleCreate` (FR-RPT-006): the parameters are read strictly by the handler (a relative date only). */
export const ReportScheduleCreate = z.strictObject({
  reportCode: ReportCodeParam,
  branchId: z.uuid().optional(),
  parameters: z.record(z.string(), z.unknown()),
  cron: z.string().min(9).max(40),
  format: ScheduleFormat,
  recipientIds: RecipientIds,
});

/** `ReportScheduleUpdate`: the version read, and the cron, the recipients or whether it runs. */
export const ReportScheduleUpdate = z.strictObject({
  version: z.number().int().min(1),
  cron: z.string().min(9).max(40).optional(),
  recipientIds: RecipientIds.optional(),
  isActive: z.boolean().optional(),
});

export const ReportScheduleIdParam = z.uuid();
