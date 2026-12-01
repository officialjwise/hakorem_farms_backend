import { describe, expect, it } from 'vitest';
import { cedisCell, exportFileName, journalTotals, periodProblem, tieProblems } from './accounting-export';

const MAX = 9_007_199_254_740_991n;

describe('which periods an accounting export takes (A-442)', () => {
  it('takes a LOCKED or a CLOSED period, whose lines cannot change at its version', () => {
    expect(periodProblem('LOCKED')).toBeNull();
    expect(periodProblem('CLOSED')).toBeNull();
  });

  it('refuses an OPEN period, still taking postings, and a FUTURE one', () => {
    expect(periodProblem('OPEN')).toBe('PERIOD_NOT_LOCKED');
    expect(periodProblem('FUTURE')).toBe('PERIOD_NOT_LOCKED');
  });
});

describe('a file\'s totals, summed exactly from its lines (FR-API-012)', () => {
  it('sums each side of GHS 12,500.00 and GHS 375.05 debits against one GHS 12,875.05 credit to the pesewa', () => {
    const totals = journalTotals([
      { side: 'D', amountPesewas: 1_250_000n },
      { side: 'D', amountPesewas: 37_505n },
      { side: 'C', amountPesewas: 1_287_505n },
    ]);
    expect(totals).toEqual({ rows: 3, debitPesewas: 1_287_505n, creditPesewas: 1_287_505n });
  });

  it('answers nil totals and no rows for a period with no lines', () => {
    expect(journalTotals([])).toEqual({ rows: 0, debitPesewas: 0n, creditPesewas: 0n });
  });

  it('keeps the largest amount the ledger holds exact, with no float in between', () => {
    expect(journalTotals([{ side: 'D', amountPesewas: MAX }, { side: 'C', amountPesewas: MAX }])).toEqual({ rows: 2, debitPesewas: MAX, creditPesewas: MAX });
  });
});

describe('the file ties to the trial balance for the period, to the pesewa (FR-API-012)', () => {
  const tb = { debitPesewas: 1_287_505n, creditPesewas: 1_287_505n };

  it('finds nothing wrong when every total equals the trial balance', () => {
    expect(tieProblems({ rows: 3, debitPesewas: 1_287_505n, creditPesewas: 1_287_505n }, tb, true)).toEqual([]);
  });

  it('names a farm-wide file whose debits and credits differ by one pesewa, and each side that misses the trial balance', () => {
    expect(tieProblems({ rows: 3, debitPesewas: 1_287_506n, creditPesewas: 1_287_505n }, tb, true)).toEqual(['UNBALANCED', 'DEBITS_DIFFER_FROM_TRIAL_BALANCE']);
    expect(tieProblems({ rows: 3, debitPesewas: 1_287_505n, creditPesewas: 1_287_504n }, tb, true)).toEqual(['UNBALANCED', 'CREDITS_DIFFER_FROM_TRIAL_BALANCE']);
  });

  it('lets one branch\'s file be unbalanced, as long as each side equals that branch\'s trial balance', () => {
    const branch = { debitPesewas: 250_000n, creditPesewas: 0n };
    expect(tieProblems({ rows: 1, debitPesewas: 250_000n, creditPesewas: 0n }, branch, false)).toEqual([]);
    expect(tieProblems({ rows: 1, debitPesewas: 250_001n, creditPesewas: 1n }, branch, false)).toEqual(['DEBITS_DIFFER_FROM_TRIAL_BALANCE', 'CREDITS_DIFFER_FROM_TRIAL_BALANCE']);
  });
});

describe('an amount in a cell, as cedis to the pesewa', () => {
  it('writes whole cedis, one pesewa, and ten pesewas with two places', () => {
    expect(cedisCell(1_250_000n)).toBe('12500.00');
    expect(cedisCell(1n)).toBe('0.01');
    expect(cedisCell(37_510n)).toBe('375.10');
  });

  it('writes nil as 0.00 and the largest amount exactly', () => {
    expect(cedisCell(0n)).toBe('0.00');
    expect(cedisCell(MAX)).toBe('90071992547409.91');
  });

  it('refuses a negative amount: direction is a column, never a sign', () => {
    expect(() => cedisCell(-1n)).toThrow(RangeError);
  });
});

describe('the file\'s name', () => {
  it('names the year and the month, and the branch for one branch', () => {
    expect(exportFileName({ fiscalYear: 2026, periodNo: 10 }, null, 'csv')).toBe('journal-2026-10.csv');
    expect(exportFileName({ fiscalYear: 2026, periodNo: 3 }, 'DDW', 'csv')).toBe('journal-2026-03-DDW.csv');
  });
});
