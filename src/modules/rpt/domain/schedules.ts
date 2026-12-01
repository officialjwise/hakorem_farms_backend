import { err, ok, type Result } from '@hakorem/kernel';
import { addDays } from './dashboard';
import { parameterShape } from './report-parameters';
import type { ReportCode } from './reports';

/**
 * A schedule's recurrence (FR-RPT-006: daily, weekly on a day, monthly), written as a five-field cron in Africa/Accra
 * (A-419): a minute (0 to 59) and an hour (0 to 23), then a day of the month (1 to 28) or `*`, the month `*`, and a day
 * of the week (0 Sunday to 6 Saturday) or `*`; not both days. Africa/Accra keeps UTC all year, with no summer time, so
 * an occurrence's instant is its Accra wall time read as UTC.
 */
export interface Recurrence {
  readonly minute: number;
  readonly hour: number;
  readonly dayOfMonth: number | null;
  readonly dayOfWeek: number | null;
}

/** What a schedule's parameters say: the day the report covers, relative to the occurrence (A-419). */
export type RelativeDate = 'TODAY' | 'YESTERDAY';
export const RELATIVE_DATES: readonly RelativeDate[] = ['TODAY', 'YESTERDAY'];

/** A schedule names at most this many recipients. */
export const MAX_RECIPIENTS = 20;

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

function field(text: string, min: number, max: number, star: boolean): number | null | undefined {
  if (text === '*') return star ? null : undefined;
  if (!/^\d{1,2}$/.test(text)) return undefined;
  const value = Number(text);
  return value >= min && value <= max ? value : undefined;
}

/** A cron read strictly; anything else (ranges, lists, steps, a month, both days) is CRON_UNSUPPORTED. */
export function readRecurrence(cron: string): Result<Recurrence, 'CRON_UNSUPPORTED'> {
  const parts = cron.split(' ');
  if (parts.length !== 5) return err('CRON_UNSUPPORTED');
  const minute = field(parts[0]!, 0, 59, false);
  const hour = field(parts[1]!, 0, 23, false);
  const dayOfMonth = field(parts[2]!, 1, 28, true);
  const month = field(parts[3]!, 1, 12, true);
  const dayOfWeek = field(parts[4]!, 0, 6, true);
  if (minute === undefined || minute === null || hour === undefined || hour === null || dayOfMonth === undefined || dayOfWeek === undefined || month !== null) return err('CRON_UNSUPPORTED');
  if (dayOfMonth !== null && dayOfWeek !== null) return err('CRON_UNSUPPORTED');
  return ok({ minute, hour, dayOfMonth, dayOfWeek });
}

/**
 * The latest occurrence at or before `now`, or null when it falls before `from` (a schedule's occurrences count from
 * when it was made, resumed or given a new cron, so a change never fires one already past). Only the latest is run: a
 * worker that was stopped for days sends the last missed occurrence once, not every one it missed (A-419).
 */
export function latestOccurrence(r: Recurrence, now: Date, from: Date): Date | null {
  const midnight = Math.floor(now.getTime() / MS_PER_DAY) * MS_PER_DAY;
  // A day of the month (1 to 28) recurs within 31 days and a day of the week within 7, so the walk back always ends.
  for (let back = 0; ; back += 1) {
    const at = new Date(midnight - back * MS_PER_DAY + (r.hour * 60 + r.minute) * MS_PER_MINUTE);
    if (at.getTime() > now.getTime()) continue;
    if (r.dayOfMonth !== null && at.getUTCDate() !== r.dayOfMonth) continue;
    if (r.dayOfWeek !== null && at.getUTCDay() !== r.dayOfWeek) continue;
    return at.getTime() >= from.getTime() ? at : null;
  }
}

/** A schedule's own parameters, read strictly: `relativeDate` and nothing else. */
export function readScheduleParameters(raw: Readonly<Record<string, unknown>>): Result<{ readonly relativeDate: RelativeDate }, { readonly field: string; readonly message: string }> {
  const unknown = Object.keys(raw).find((key) => key !== 'relativeDate');
  if (unknown !== undefined) return err({ field: `/parameters/${unknown}`, message: `a schedule does not take ${unknown}` });
  const relativeDate = raw['relativeDate'];
  if (!RELATIVE_DATES.includes(relativeDate as RelativeDate)) return err({ field: '/parameters/relativeDate', message: 'relativeDate must be TODAY or YESTERDAY' });
  return ok({ relativeDate: relativeDate as RelativeDate });
}

/**
 * The report's own parameters for one occurrence: the day the relative date names, from the occurrence's business date,
 * as each report reads it (a period of that one day, the stock as of it, a window of expiry dates on it), and the
 * schedule's branch. They are then read as any run's are (`reportParameters`), so a stock report scheduled for
 * YESTERDAY is refused as a run before today would be.
 */
export function runParameters(code: ReportCode, relativeDate: RelativeDate, occurrenceDay: string, branchId: string | null): Record<string, unknown> {
  const day = relativeDate === 'TODAY' ? occurrenceDay : addDays(occurrenceDay, -1);
  const branch = branchId === null ? {} : { branchId };
  switch (parameterShape(code)) {
    case 'NONE':
      return {};
    case 'AS_OF':
      return { to: day, ...branch };
    case 'PERIOD':
    case 'WINDOW':
    case 'RANGE':
      return { from: day, to: day, ...branch };
    case 'BALANCE_AS_OF':
      return { asOf: day, ...branch };
    case 'DAY':
      return { date: day, ...branch };
  }
}

/** What a report's parameters cover, in words: one day, a span of days, or today for a report of what stands now. */
export function coversOf(parameters: Readonly<Record<string, unknown>>): string {
  const from = typeof parameters['from'] === 'string' ? parameters['from'] : null;
  const day = parameters['date'] ?? parameters['asOf'];
  if (typeof day === 'string') return day;
  const to = typeof parameters['to'] === 'string' ? parameters['to'] : null;
  if (to === null) return 'today';
  return from === null || from === to ? to : `${from} to ${to}`;
}
