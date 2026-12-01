import { toBusinessDate } from '@hakorem/kernel';
import { feedShare, groupGrowth, headOf, type GrowthMember } from '../../liv';
import { identifiersLabel } from '../domain/operational';
import type { FeedFigures } from './report-store';

/** A group of the feed conversion report before it is named: a flock, or a pen's animals of one species. */
export interface FeedGroupFigures {
  readonly locationId: string | null;
  /** The flock's batch number, or the species of the pen's animals and their tags. */
  readonly kind: { readonly batchNo: string } | { readonly speciesId: string; readonly tags: readonly string[] };
  readonly feedKg: string | null;
  readonly gainKg: string | null;
  readonly conversion: string | null;
}

/**
 * Feed conversion by flock and by pen (FR-LIV-016, A-414), stated as LIV's growth read states it (`listGrowth`), from
 * LIV's and INV's published figures: a flock is its lot, counted when it had head at both ends of the period, its feed
 * its head-day share of every issue; a pen's animals of one species are those standing there at both ends, their feed
 * their head-day share of the issues to that pen. The gain and the ratio are LIV's own `groupGrowth`.
 */
export function feedGroups(f: FeedFigures): FeedGroupFigures[] {
  const weighingsOf = (unitId: string) => f.weighings.filter((w) => w.stockUnitId === unitId).map((w) => ({ at: w.measuredAt, day: toBusinessDate(w.measuredAt), kg: w.weightKg }));
  const feedOf = (issues: FeedFigures['feed'], unitIds: ReadonlySet<string>): string | null => {
    const byIssue = new Map<string, { qty: string; share: bigint; total: bigint }>();
    for (const row of issues) {
      const issue = byIssue.get(row.consumptionId) ?? { qty: row.qty, share: 0n, total: 0n };
      byIssue.set(row.consumptionId, { qty: issue.qty, share: issue.share + (unitIds.has(row.stockUnitId) ? row.headDays : 0n), total: issue.total + row.headDays });
    }
    const shared = [...byIssue.values()].filter((i) => i.share > 0n);
    return shared.length === 0 ? null : feedShare(shared);
  };
  const out: FeedGroupFigures[] = [];
  for (const batch of f.batches) {
    const lot = batch.stockUnitId;
    const headAt = (list: FeedFigures['atStart']) => list.filter((u) => u.stockUnitId === lot).reduce((sum, u) => sum + headOf('LOT', u.qty), 0n);
    const [headAtStart, headAtEnd] = [headAt(f.atStart), headAt(f.atEnd)];
    const members: GrowthMember[] = headAtStart > 0n && headAtEnd > 0n ? [{ head: headAtEnd, weighings: weighingsOf(lot) }] : [];
    const feedKg = feedOf(f.feed, new Set([lot]));
    if (members.length === 0 && feedKg === null) continue;
    const figures = groupGrowth(members, feedKg, 0n, headAtStart);
    const standing = [...f.atEnd, ...f.atStart].find((u) => u.stockUnitId === lot);
    out.push({ locationId: standing?.locationId ?? batch.locationId, kind: { batchNo: batch.batchNo }, feedKg, gainKg: figures.gainKg, conversion: figures.feedConversionRatio });
  }
  const animals = new Map(f.animals.map((a) => [a.stockUnitId, a] as const));
  const groups = new Map<string, { locationId: string; speciesId: string }>();
  for (const held of [...f.atStart, ...f.atEnd]) {
    const animal = animals.get(held.stockUnitId);
    if (animal !== undefined) groups.set(`${held.locationId}|${animal.speciesId}`, { locationId: held.locationId, speciesId: animal.speciesId });
  }
  for (const group of groups.values()) {
    const here = (list: FeedFigures['atStart']) => list.filter((u) => u.locationId === group.locationId && animals.get(u.stockUnitId)?.speciesId === group.speciesId);
    const startHere = here(f.atStart);
    const endHere = new Set(here(f.atEnd).map((u) => u.stockUnitId));
    const stayed = startHere.filter((u) => endHere.has(u.stockUnitId));
    const members: GrowthMember[] = stayed.map((u) => ({ head: headOf('SERIAL', u.qty), weighings: weighingsOf(u.stockUnitId) }));
    const ofSpecies = new Set(f.animals.filter((a) => a.speciesId === group.speciesId).map((a) => a.stockUnitId));
    const feedKg = feedOf(f.feed.filter((i) => i.locationId === group.locationId), ofSpecies);
    if (members.length === 0 && feedKg === null) continue;
    const figures = groupGrowth(members, feedKg, 0n, BigInt(startHere.length));
    const tagged = stayed.length > 0 ? stayed : [...startHere, ...here(f.atEnd)];
    out.push({
      locationId: group.locationId,
      kind: { speciesId: group.speciesId, tags: tagged.map((u) => animals.get(u.stockUnitId)!.tagNo) },
      feedKg,
      gainKg: figures.gainKg,
      conversion: figures.feedConversionRatio,
    });
  }
  return out;
}

/** The batch column of an animals' group: the species' name and their tags (`Goat G-0142 to G-0145`). */
export function animalsLabel(speciesName: string, tags: readonly string[]): string {
  return `${speciesName} ${identifiersLabel(tags)}`;
}
