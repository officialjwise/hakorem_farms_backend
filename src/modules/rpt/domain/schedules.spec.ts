import { toBusinessDate } from '@hakorem/kernel';
import { describe, expect, it } from 'vitest';
import { coversOf, latestOccurrence, readRecurrence, readScheduleParameters, runParameters, type Recurrence } from './schedules';

const r = (cron: string): Recurrence => {
  const read = readRecurrence(cron);
  if (!read.ok) throw new Error(read.error);
  return read.value;
};
const at = (iso: string) => new Date(iso);
const LONG_AGO = at('2026-01-01T00:00:00Z');

describe('a schedule’s recurrence (FR-RPT-006, A-419)', () => {
  it('reads daily, weekly on a day and monthly on a day, and nothing else', () => {
    expect(r('0 7 * * *')).toEqual({ minute: 0, hour: 7, dayOfMonth: null, dayOfWeek: null });
    expect(r('30 6 * * 1')).toEqual({ minute: 30, hour: 6, dayOfMonth: null, dayOfWeek: 1 });
    expect(r('0 7 1 * *')).toEqual({ minute: 0, hour: 7, dayOfMonth: 1, dayOfWeek: null });
    for (const bad of ['0 7 * *', '0 7 * * * *', '*/5 7 * * *', '0 7,8 * * *', '0 7-9 * * *', '60 7 * * *', '0 24 * * *', '0 7 29 * *', '0 7 0 * *', '0 7 * 1 *', '0 7 1 * 1', '0 7 * * 7', '* 7 * * *', '0 * * * *', '0  7 * * *', 'a b c d e']) {
      expect(readRecurrence(bad), bad).toEqual({ ok: false, error: 'CRON_UNSUPPORTED' });
    }
  });

  it('finds the latest daily occurrence at or before now: 14 November at 07:00 is delivered once, whenever the scheduler fires that day', () => {
    expect(latestOccurrence(r('0 7 * * *'), at('2026-11-14T07:00:00Z'), LONG_AGO)).toEqual(at('2026-11-14T07:00:00Z'));
    expect(latestOccurrence(r('0 7 * * *'), at('2026-11-14T07:00:59Z'), LONG_AGO)).toEqual(at('2026-11-14T07:00:00Z'));
    expect(latestOccurrence(r('0 7 * * *'), at('2026-11-14T23:59:00Z'), LONG_AGO)).toEqual(at('2026-11-14T07:00:00Z'));
    expect(latestOccurrence(r('0 7 * * *'), at('2026-11-14T06:59:59Z'), LONG_AGO)).toEqual(at('2026-11-13T07:00:00Z'));
    // Africa/Accra keeps UTC: the occurrence's business date is its UTC date.
    expect(toBusinessDate(at('2026-11-14T07:00:00Z'))).toBe('2026-11-14');
  });

  it('finds a weekly and a monthly occurrence on its day', () => {
    // 2026-11-16 is a Monday.
    expect(latestOccurrence(r('0 6 * * 1'), at('2026-11-18T12:00:00Z'), LONG_AGO)).toEqual(at('2026-11-16T06:00:00Z'));
    expect(latestOccurrence(r('0 6 * * 1'), at('2026-11-16T05:00:00Z'), LONG_AGO)).toEqual(at('2026-11-09T06:00:00Z'));
    expect(latestOccurrence(r('0 7 1 * *'), at('2026-11-30T12:00:00Z'), LONG_AGO)).toEqual(at('2026-11-01T07:00:00Z'));
    expect(latestOccurrence(r('0 7 1 * *'), at('2026-12-01T06:00:00Z'), LONG_AGO)).toEqual(at('2026-11-01T07:00:00Z'));
  });

  it('runs nothing that falls before the schedule counts from', () => {
    expect(latestOccurrence(r('0 7 * * *'), at('2026-11-14T08:00:00Z'), at('2026-11-14T07:30:00Z'))).toBeNull();
    expect(latestOccurrence(r('0 7 * * *'), at('2026-11-14T08:00:00Z'), at('2026-11-14T07:00:00Z'))).toEqual(at('2026-11-14T07:00:00Z'));
  });
});

describe('a schedule’s parameters', () => {
  it('take a relative date and nothing else', () => {
    expect(readScheduleParameters({ relativeDate: 'YESTERDAY' })).toEqual({ ok: true, value: { relativeDate: 'YESTERDAY' } });
    expect(readScheduleParameters({ relativeDate: 'LAST_WEEK' })).toMatchObject({ ok: false, error: { field: '/parameters/relativeDate' } });
    expect(readScheduleParameters({})).toMatchObject({ ok: false, error: { field: '/parameters/relativeDate' } });
    expect(readScheduleParameters({ relativeDate: 'TODAY', from: '2026-11-01' })).toMatchObject({ ok: false, error: { field: '/parameters/from' } });
  });

  it("become each report's own for the occurrence's day", () => {
    const branch = '019a7a83-2aef-79e3-9f1b-a708a7ae1fe6';
    expect(runParameters('SALES_SUMMARY', 'YESTERDAY', '2026-11-14', branch)).toEqual({ from: '2026-11-13', to: '2026-11-13', branchId: branch });
    expect(runParameters('STOCK_ON_HAND', 'TODAY', '2026-11-14', null)).toEqual({ to: '2026-11-14' });
    expect(runParameters('EXPIRING_LOTS', 'TODAY', '2026-11-14', null)).toEqual({ from: '2026-11-14', to: '2026-11-14' });
    expect(runParameters('CUSTOMER_LIST', 'TODAY', '2026-11-14', branch)).toEqual({});
    expect(runParameters('PROFIT_AND_LOSS', 'YESTERDAY', '2026-11-14', null)).toEqual({ from: '2026-11-13', to: '2026-11-13' });
    expect(runParameters('BALANCE_SHEET', 'YESTERDAY', '2026-11-14', branch)).toEqual({ asOf: '2026-11-13', branchId: branch });
    expect(runParameters('DAILY_EXCEPTIONS', 'YESTERDAY', '2026-11-14', branch)).toEqual({ date: '2026-11-13', branchId: branch });
  });
});

describe('what a scheduled file covers, in words', () => {
  it('names one day, a span, or today', () => {
    expect(coversOf({ from: '2026-11-13', to: '2026-11-13' })).toBe('2026-11-13');
    expect(coversOf({ from: '2026-11-13', to: '2026-11-14' })).toBe('2026-11-13 to 2026-11-14');
    expect(coversOf({ to: '2026-11-14' })).toBe('2026-11-14');
    expect(coversOf({})).toBe('today');
    expect(coversOf({ asOf: '2026-11-13' })).toBe('2026-11-13');
    expect(coversOf({ date: '2026-11-13', branchId: 'b' })).toBe('2026-11-13');
  });
});
