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

/** The parameters of a report of what stands now (stock on hand, ageing stock): the day it is as of, and the branch. */
export interface AsOfParameters {
  readonly to: string;
  readonly branchId?: string;
}

/** A balance sheet's parameters, as `getBalanceSheet` takes them: the day it is as of, and the branch. */
export interface BalanceAsOfParameters {
  readonly asOf: string;
  readonly branchId?: string;
}

/** The daily exception report's parameters, as `getDailyExceptionReport` takes them: the day, and the branch. */
export interface DayParameters {
  readonly date: string;
  readonly branchId?: string;
}

export type ReportParameters = PeriodParameters | AsOfParameters | BalanceAsOfParameters | DayParameters | Record<string, never>;

/** A parameter the request got wrong in shape (400) or a period a report cannot cover (422). */
export type ParameterProblem = { readonly kind: 'SHAPE'; readonly field: string; readonly message: string } | { readonly kind: 'PERIOD'; readonly rules: readonly PeriodRule[] };

/** How each report reads its parameters. */
export type Shape = 'NONE' | 'PERIOD' | 'AS_OF' | 'WINDOW' | 'RANGE' | 'BALANCE_AS_OF' | 'DAY';

const SHAPES: Readonly<Record<ReportCode, Shape>> = {
  SALES_SUMMARY: 'PERIOD',
  SALES_BY_CASHIER: 'PERIOD',
  PURCHASES: 'PERIOD',
  CUSTOMER_LIST: 'NONE',
  STOCK_ON_HAND: 'AS_OF',
  AGEING_STOCK: 'AS_OF',
  EXPIRING_LOTS: 'WINDOW',
  MORTALITY_RATE: 'PERIOD',
  FEED_CONVERSION: 'PERIOD',
  DELIVERY_PERFORMANCE: 'PERIOD',
  VAT_RETURN: 'PERIOD',
  PROFIT_AND_LOSS: 'RANGE',
  BALANCE_SHEET: 'BALANCE_AS_OF',
  TRIAL_BALANCE: 'RANGE',
  DAILY_EXCEPTIONS: 'DAY',
  EGG_SALES_BY_SHOP: 'PERIOD',
  EGG_CRATE_MARGIN: 'PERIOD',
  EGG_BREAKAGE: 'PERIOD',
  EGG_STOCK_VALUATION: 'AS_OF',
};

/** How a report reads its parameters: a period, an as-of day, a window of dates, or none. */
export function parameterShape(code: ReportCode): Shape {
  return SHAPES[code];
}

const ALLOWED: Readonly<Record<Shape, readonly string[]>> = {
  NONE: [],
  PERIOD: ['from', 'to', 'branchId'],
  AS_OF: ['to', 'branchId'],
  WINDOW: ['from', 'to', 'branchId'],
  RANGE: ['from', 'to', 'branchId'],
  BALANCE_AS_OF: ['asOf', 'branchId'],
  DAY: ['date', 'branchId'],
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isCalendarDate(value: unknown): value is string {
  return typeof value === 'string' && DATE.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

/**
 * A report's parameters, read strictly; anything a report does not take is refused by name.
 * - A period report (the sales, purchases, mortality, feed and delivery reports) takes `from` and `to` (both required)
 *   and an optional `branchId`; the period may not end after today, start after it ends, or span more than
 *   MAX_REPORT_DAYS.
 * - A report of what stands now (stock on hand, ageing stock) takes an optional `to`, today when left out, and an
 *   optional `branchId`; `to` must be today, since inventory publishes its position and values as they stand (A-411).
 * - Expiring lots takes a window of expiry dates, `from` and `to`, which may run into the future but not backwards or
 *   past MAX_REPORT_DAYS, and an optional `branchId`.
 * - The customer list takes none.
 * - The statement and exception exports take their operations' own (CR-062): the profit and loss and the trial balance
 *   a range, `from` no later than `to`, of any length; the balance sheet `asOf`; the daily exception report `date`;
 *   each an optional `branchId`.
 */
export function reportParameters(code: ReportCode, raw: Readonly<Record<string, unknown>>, today: string): Result<ReportParameters, ParameterProblem> {
  const shape = SHAPES[code];
  const unknown = Object.keys(raw).find((key) => !ALLOWED[shape].includes(key));
  if (unknown !== undefined) return err({ kind: 'SHAPE', field: `/parameters/${unknown}`, message: `${code} does not take ${unknown}` });
  if (shape === 'NONE') return ok({});
  const dates = shape === 'AS_OF' ? (raw['to'] === undefined ? [] : (['to'] as const)) : shape === 'BALANCE_AS_OF' ? (['asOf'] as const) : shape === 'DAY' ? (['date'] as const) : (['from', 'to'] as const);
  for (const key of dates) {
    if (!isCalendarDate(raw[key])) return err({ kind: 'SHAPE', field: `/parameters/${key}`, message: `${key} must be a calendar date (YYYY-MM-DD)` });
  }
  const branchId = raw['branchId'];
  if (branchId !== undefined && (typeof branchId !== 'string' || !UUID.test(branchId))) {
    return err({ kind: 'SHAPE', field: '/parameters/branchId', message: 'branchId must be a UUID' });
  }
  const branch = branchId === undefined ? {} : { branchId: branchId.toLowerCase() };
  const rules: PeriodRule[] = [];
  if (shape === 'AS_OF') {
    const to = (raw['to'] as string | undefined) ?? today;
    if (daysBetween(today, to) > 0) rules.push({ field: '/parameters/to', rule: 'IN_THE_FUTURE' });
    else if (daysBetween(to, today) > 0) rules.push({ field: '/parameters/to', rule: 'BEFORE_TODAY' });
    return rules.length > 0 ? err({ kind: 'PERIOD', rules }) : ok({ to, ...branch });
  }
  if (shape === 'BALANCE_AS_OF') return ok({ asOf: raw['asOf'] as string, ...branch });
  if (shape === 'DAY') return ok({ date: raw['date'] as string, ...branch });
  const period: Period = { from: raw['from'] as string, to: raw['to'] as string };
  if (shape === 'PERIOD' && daysBetween(today, period.to) > 0) rules.push({ field: '/parameters/to', rule: 'IN_THE_FUTURE' });
  if (daysBetween(period.from, period.to) < 0) rules.push({ field: '/parameters/from', rule: 'FROM_AFTER_TO' });
  else if (shape !== 'RANGE' && daysBetween(period.from, period.to) + 1 > MAX_REPORT_DAYS) rules.push({ field: '/parameters/to', rule: 'PERIOD_TOO_LONG' });
  if (rules.length > 0) return err({ kind: 'PERIOD', rules });
  return ok({ ...period, ...branch });
}
