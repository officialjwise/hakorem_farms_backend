import { err, ok, type Result } from '@hakorem/kernel';
import { daysBetween, type Period, type PeriodRule } from './dashboard';
import type { ReportCode } from './reports';

/** The longest period a report covers, as the dashboard's series (A-149): 92 days, both ends included. */
export const MAX_REPORT_DAYS = 92;

/** The parameters of a dated report: a period in Africa/Accra business dates, and one branch or every branch read. */
export interface PeriodParameters {
  readonly from: string;
  readonly to: string;
  readonly branchId?: string;
}

export type ReportParameters = PeriodParameters | Record<string, never>;

/** A parameter the request got wrong in shape (400) or a period a report cannot cover (422). */
export type ParameterProblem = { readonly kind: 'SHAPE'; readonly field: string; readonly message: string } | { readonly kind: 'PERIOD'; readonly rules: readonly PeriodRule[] };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isCalendarDate(value: unknown): value is string {
  return typeof value === 'string' && DATE.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

/**
 * A report's parameters, read strictly: the dated reports take `from` and `to` (both required) and an optional
 * `branchId`; the customer list takes none. Anything else is refused by name. A period may not end after today, start
 * after it ends, or span more than MAX_REPORT_DAYS.
 */
export function reportParameters(code: ReportCode, raw: Readonly<Record<string, unknown>>, today: string): Result<ReportParameters, ParameterProblem> {
  const allowed = code === 'CUSTOMER_LIST' ? [] : ['from', 'to', 'branchId'];
  const unknown = Object.keys(raw).find((key) => !allowed.includes(key));
  if (unknown !== undefined) return err({ kind: 'SHAPE', field: `/parameters/${unknown}`, message: `${code} does not take ${unknown}` });
  if (code === 'CUSTOMER_LIST') return ok({});
  for (const key of ['from', 'to'] as const) {
    if (!isCalendarDate(raw[key])) return err({ kind: 'SHAPE', field: `/parameters/${key}`, message: `${key} must be a calendar date (YYYY-MM-DD)` });
  }
  const branchId = raw['branchId'];
  if (branchId !== undefined && (typeof branchId !== 'string' || !UUID.test(branchId))) {
    return err({ kind: 'SHAPE', field: '/parameters/branchId', message: 'branchId must be a UUID' });
  }
  const period: Period = { from: raw['from'] as string, to: raw['to'] as string };
  const rules: PeriodRule[] = [];
  if (daysBetween(today, period.to) > 0) rules.push({ field: '/parameters/to', rule: 'IN_THE_FUTURE' });
  if (daysBetween(period.from, period.to) < 0) rules.push({ field: '/parameters/from', rule: 'FROM_AFTER_TO' });
  else if (daysBetween(period.from, period.to) + 1 > MAX_REPORT_DAYS) rules.push({ field: '/parameters/to', rule: 'PERIOD_TOO_LONG' });
  if (rules.length > 0) return err({ kind: 'PERIOD', rules });
  return ok(branchId === undefined ? period : { ...period, branchId: branchId.toLowerCase() });
}


