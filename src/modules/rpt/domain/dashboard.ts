import { err, ok, type Result } from '@hakorem/kernel';

/** The longest period a time series answers, in days, both ends counted: a quarter. */
export const MAX_SERIES_DAYS = 92;
/** The days a series covers when no period is asked for, ending today: a month. */
export const DEFAULT_SERIES_DAYS = 30;
/** The days the owner dashboard's purchases and sales series cover, ending on its date: a week or a month (CR-013). */
export const DASHBOARD_PERIOD_DAYS = { WEEK: 7, MONTH: 30 } as const;
export type DashboardPeriod = keyof typeof DASHBOARD_PERIOD_DAYS;

const MS_PER_DAY = 86_400_000;

/**
 * A dashboard figure whose source module is not built yet (owner, 2026-11-15): the figure stays null in
 * `getOwnerDashboard` exactly while it is listed, with why and the phase that makes it live. A 200 with a zero for a
 * figure nothing records yet would be a placeholder; a null with its reason is the truth.
 */
export interface PendingFigure {
  /** The `OwnerDashboard` property that is null. */
  readonly figure: string;
  /** The module whose records the figure will come from. */
  readonly source: string;
  readonly reason: string;
  /** The build phase whose gate makes the figure live. */
  readonly phase: string;
}

/**
 * Every figure of the owner dashboard that has no source today, in the order of the `OwnerDashboard` schema. B8, B9a,
 * B9b and B12 each removed their own entries, and set the figure, with no contract change. B08 continued 1c made `cash`
 * live, from the ledger's published `fin.pub_cash_balance` (A-196); B09a continued 2g made the sales figures, the
 * sales series and top movers live, from ORD's published completed sales (A-234); B12 continued 10 made `alerts` and
 * `exceptionsToday` live, from the daily exception report (A-420). None is left; the list stays for the next figure.
 */
export const PENDING_FIGURES: readonly PendingFigure[] = [];

/** The most alerts the dashboard shows; the exception report lists the rest. */
export const DASHBOARD_ALERTS = 5;

/** A daily exception report item as the dashboard reads it. */
export interface AlertSource {
  readonly id: string;
  readonly kind: string;
  readonly severity: 'INFO' | 'REVIEW' | 'URGENT';
  readonly summary: string;
  readonly raisedAt: Date;
  readonly reviewed: boolean;
}

/** The contract's `DashboardAlert`. */
export interface DashboardAlert {
  readonly kind: string;
  readonly severity: 'INFO' | 'REVIEW' | 'URGENT';
  readonly summary: string;
  readonly link: string | null;
}

const ALERT_ORDER: Readonly<Record<AlertSource['severity'], number>> = { URGENT: 0, REVIEW: 1, INFO: 2 };

/**
 * The dashboard's alerts (FR-RPT-001, A-420): the day's exception items nobody has reviewed yet that need someone to
 * look (urgent or for review; an item only for information is not an alert), urgent first, then newest first, at most
 * DASHBOARD_ALERTS, each linking to the day's exception report.
 */
export function dashboardAlerts(items: readonly AlertSource[], date: string): DashboardAlert[] {
  return items
    .filter((i) => !i.reviewed && i.severity !== 'INFO')
    .sort((a, b) => ALERT_ORDER[a.severity] - ALERT_ORDER[b.severity] || b.raisedAt.getTime() - a.raisedAt.getTime() || a.id.localeCompare(b.id))
    .slice(0, DASHBOARD_ALERTS)
    .map((i) => ({ kind: i.kind, severity: i.severity, summary: i.summary, link: `/exceptions?date=${date}` }));
}

/** The sales channels in the contract's `Channel` order (FR-ORD-001). */
export const CHANNELS = ['POS', 'ONLINE', 'WHOLESALE', 'QUOTE'] as const;
export type SalesChannel = (typeof CHANNELS)[number];

/** The orders counted in the rows, added up (a count, never money). */
export function sumCounts(rows: ReadonlyArray<{ readonly count: number }>): number {
  return rows.reduce((sum, row) => sum + row.count, 0);
}

/** The month to date that ends on `date`: from the first of its month, both ends counted. */
export function monthToDate(date: string): Period {
  return { from: `${date.slice(0, 8)}01`, to: date };
}

/**
 * The receivables figures (FR-RPT-001, A-149, A-200): outstanding is the balance of trade receivables (1200, debits
 * less credits) and overdue the outstanding amount of issued documents past their due date, never more than what is
 * outstanding. A credit balance (customers owed money) is outstanding 0, never a negative figure.
 */
export function receivablesFigures(balance: bigint, overdueDocuments: bigint): { readonly outstanding: bigint; readonly overdue: bigint } {
  const outstanding = balance > 0n ? balance : 0n;
  return { outstanding, overdue: overdueDocuments < outstanding ? overdueDocuments : outstanding };
}

/** Whether a figure has a source yet. */
export function isPending(figure: string, pending: readonly PendingFigure[] = PENDING_FIGURES): boolean {
  return pending.some((p) => p.figure === figure);
}

/** A rule a requested period breaks. */
export interface PeriodRule {
  readonly field: string;
  readonly rule: 'FROM_AFTER_TO' | 'PERIOD_TOO_LONG' | 'IN_THE_FUTURE' | 'BEFORE_TODAY';
}

export interface Period {
  readonly from: string;
  readonly to: string;
}

/** The calendar date `days` after `date` (`YYYY-MM-DD`); Africa/Accra keeps no daylight saving, so days are 24 hours. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Days from one calendar date to another; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY);
}

/**
 * The period a time series covers, as business dates in Africa/Accra, both ends included. Missing ends default to
 * the 30 days ending today, or the 30 days ending `to` or starting `from`. A period may not end after today, start
 * after it ends, or cover more than 92 days.
 */
export function seriesPeriod(input: { readonly from?: string | undefined; readonly to?: string | undefined }, today: string): Result<Period, PeriodRule[]> {
  const to = input.to ?? (input.from === undefined ? today : minDate(addDays(input.from, DEFAULT_SERIES_DAYS - 1), today));
  const from = input.from ?? addDays(to, -(DEFAULT_SERIES_DAYS - 1));
  const rules: PeriodRule[] = [];
  if (daysBetween(today, from) > 0) return err([{ field: '/from', rule: 'IN_THE_FUTURE' }]);
  if (daysBetween(today, to) > 0) rules.push({ field: '/to', rule: 'IN_THE_FUTURE' });
  if (daysBetween(from, to) < 0) rules.push({ field: '/from', rule: 'FROM_AFTER_TO' });
  else if (daysBetween(from, to) + 1 > MAX_SERIES_DAYS) rules.push({ field: '/to', rule: 'PERIOD_TOO_LONG' });
  return rules.length > 0 ? err(rules) : ok({ from, to });
}

function minDate(a: string, b: string): string {
  return daysBetween(a, b) < 0 ? b : a;
}

/**
 * The dashboard's business date (today unless one is asked for, never after today), the day before it, and the week
 * or month its series cover, ending on it.
 */
export function dashboardDate(
  asked: string | undefined,
  today: string,
  period: DashboardPeriod = 'WEEK',
): Result<{ readonly date: string; readonly yesterday: string; readonly series: Period }, PeriodRule[]> {
  const date = asked ?? today;
  if (daysBetween(today, date) > 0) return err([{ field: '/date', rule: 'IN_THE_FUTURE' }]);
  return ok({ date, yesterday: addDays(date, -1), series: { from: addDays(date, -(DASHBOARD_PERIOD_DAYS[period] - 1)), to: date } });
}

/** One day of a series as the store sums it. */
export interface DayTotal {
  readonly date: string;
  readonly valuePesewas: bigint;
  readonly count: number;
}

/** Every business date of the period, in order, both ends included. */
export function periodDates(period: Period): string[] {
  const dates: string[] = [];
  for (let date = period.from; daysBetween(date, period.to) >= 0; date = addDays(date, 1)) dates.push(date);
  return dates;
}

/** The count of each day of the store's rows (two rows of one day add up), and the count of the period's days. */
export function countByDate(period: Period, days: readonly DayTotal[]): { readonly byDate: Map<string, number>; readonly total: number } {
  const dates = new Set(periodDates(period));
  const byDate = new Map<string, number>();
  for (const day of days) {
    if (dates.has(day.date)) byDate.set(day.date, (byDate.get(day.date) ?? 0) + day.count);
  }
  return { byDate, total: [...byDate.values()].reduce((sum, count) => sum + count, 0) };
}

/** Serialised live stock units standing on hand, counted per species. */
export interface SpeciesCount {
  readonly speciesId: string | null;
  readonly code: string | null;
  readonly name: string | null;
  readonly count: number;
}

/** The species in code order (a product without a species last), and the total head. */
export function animalsBySpecies(rows: readonly SpeciesCount[]): { readonly total: number; readonly bySpecies: SpeciesCount[] } {
  const bySpecies = [...rows].filter((row) => row.count > 0).sort((a, b) => (a.code ?? '￿').localeCompare(b.code ?? '￿'));
  return { total: bySpecies.reduce((sum, row) => sum + row.count, 0), bySpecies };
}

/**
 * The branches a dashboard read covers: the one asked for, or every branch where the reader holds the permission for
 * the whole branch. A grant limited to one location shows a location's stock, not a branch's dashboard, so it adds
 * no branch (A-149).
 */
export function dashboardBranches(asked: string | undefined, grants: ReadonlyArray<{ readonly branchId: string; readonly locationId: string | null }>): string[] {
  if (asked !== undefined) return [asked];
  return [...new Set(grants.filter((grant) => grant.locationId === null).map((grant) => grant.branchId))].sort();
}
