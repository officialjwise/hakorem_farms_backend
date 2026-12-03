import { describe, expect, it } from 'vitest';
import { dueByOf, judgePolicy, judgeProcess, judgeReject, judgeVerify, retentionCutoff } from './data-requests';

describe('a data-subject request (COMPLIANCE section 5.3)', () => {
  it('is due 30 Accra calendar days after the day it was received', () => {
    expect(dueByOf(new Date('2026-11-13T10:00:00Z'))).toBe('2026-12-13');
    expect(dueByOf(new Date('2026-12-31T23:59:59Z'))).toBe('2027-01-30');
    expect(dueByOf(new Date('2026-02-01T00:00:00Z'))).toBe('2026-03-03');
  });

  it('has its identity recorded once, while received', () => {
    expect(judgeVerify('RECEIVED')).toEqual({ ok: true });
    expect(judgeVerify('VERIFYING')).toEqual({ ok: false, refusal: 'ALREADY_VERIFIED' });
    expect(judgeVerify('PENDING_APPROVAL')).toEqual({ ok: false, refusal: 'PENDING_APPROVAL' });
    expect(judgeVerify('COMPLETED')).toEqual({ ok: false, refusal: 'NOT_OPEN' });
    expect(judgeVerify('REJECTED')).toEqual({ ok: false, refusal: 'NOT_OPEN' });
  });

  it('is carried out only once a person has recorded the requester is the subject', () => {
    expect(judgeProcess('RECEIVED')).toEqual({ ok: false, refusal: 'IDENTITY_NOT_VERIFIED' });
    expect(judgeProcess('VERIFYING')).toEqual({ ok: true });
    expect(judgeProcess('PENDING_APPROVAL')).toEqual({ ok: false, refusal: 'PENDING_APPROVAL' });
    expect(judgeProcess('IN_PROGRESS')).toEqual({ ok: false, refusal: 'NOT_OPEN' });
    expect(judgeProcess('COMPLETED')).toEqual({ ok: false, refusal: 'NOT_OPEN' });
  });

  it('is rejected only while open, never while a deletion waits on its approval', () => {
    expect(judgeReject('RECEIVED')).toEqual({ ok: true });
    expect(judgeReject('VERIFYING')).toEqual({ ok: true });
    expect(judgeReject('PENDING_APPROVAL')).toEqual({ ok: false, refusal: 'PENDING_APPROVAL' });
    expect(judgeReject('REJECTED')).toEqual({ ok: false, refusal: 'NOT_OPEN' });
  });
});

describe('a retention policy (COMPLIANCE section 7, abuse case 88)', () => {
  it('keeps a category a deletion request cannot remove at least 84 months, archived or kept', () => {
    expect(judgePolicy({ retainMonths: 84, actionAfter: 'ARCHIVE_OFFLINE', blocksDeletionRequest: true })).toEqual([]);
    expect(judgePolicy({ retainMonths: 120, actionAfter: 'KEEP', blocksDeletionRequest: true })).toEqual([]);
    expect(judgePolicy({ retainMonths: 83, actionAfter: 'ARCHIVE_OFFLINE', blocksDeletionRequest: true })).toEqual(['STATUTORY_MINIMUM']);
    expect(judgePolicy({ retainMonths: 12, actionAfter: 'PURGE', blocksDeletionRequest: true })).toEqual(['STATUTORY_MINIMUM', 'STATUTORY_ACTION']);
    expect(judgePolicy({ retainMonths: 84, actionAfter: 'ANONYMISE', blocksDeletionRequest: true })).toEqual(['STATUTORY_ACTION']);
  });

  it('lets any other category take any period and action', () => {
    expect(judgePolicy({ retainMonths: 1, actionAfter: 'PURGE', blocksDeletionRequest: false })).toEqual([]);
  });

  it('cuts off whole calendar months before now, the last day standing in for a missing one', () => {
    expect(retentionCutoff(new Date('2026-12-03T02:15:00Z'), 1).toISOString()).toBe('2026-11-03T02:15:00.000Z');
    expect(retentionCutoff(new Date('2026-03-31T00:00:00Z'), 1).toISOString()).toBe('2026-02-28T00:00:00.000Z');
    expect(retentionCutoff(new Date('2026-12-03T00:00:00Z'), 84).toISOString()).toBe('2019-12-03T00:00:00.000Z');
    expect(retentionCutoff(new Date('2028-02-29T12:00:00Z'), 12).toISOString()).toBe('2027-02-28T12:00:00.000Z');
  });
});
