import type { Clock } from '@hakorem/kernel';
import { createUuidV7Generator } from '@hakorem/kernel';
import type { Logger } from 'pino';
import type { AuditTrail } from '../../../platform/audit/audit-trail';
import type { Actor } from '../../../platform/context/request-context';
import type { Transaction, UnitOfWork } from '../../../platform/database/unit-of-work';
import type { Cursors } from '../../../platform/http/cursor';
import type { Idempotency, StoredResponse } from '../../../platform/idempotency/idempotency';
import type { FileStore } from '../../../platform/storage/file-store';
import type { ExportPeriod, JournalExportSource } from '../../fin';
import type { Authoriser, PrincipalNames } from '../../iam';
import type { MasterDataRefs } from '../../mdm';
import { exportFileName, journalTotals, periodProblem, tieProblems, type AccountingExportFormat, type JournalTotals } from '../domain/accounting-export';
import type { AccountingExportAdapter, AccountingExportRecord, AccountingExportStore, ExportFileLine } from './accounting-export-store';
import { AccountingExportInvalidError } from './errors';
import type { Page } from './integrations';

export const ACCOUNTING_EXPORT_READ = 'api.accounting_export.read';
export const ACCOUNTING_EXPORT_CREATE = 'api.accounting_export.create';

export interface AccountingExportView {
  readonly id: string;
  readonly branch: { readonly id: string; readonly code: string; readonly name: string } | null;
  readonly period: { readonly id: string; readonly fiscalYear: number; readonly periodNo: number };
  readonly format: AccountingExportFormat;
  readonly entriesCount: number;
  readonly file: { readonly id: string; readonly originalName: string; readonly contentType: string };
  readonly contentHash: string;
  readonly recordedAt: string;
  readonly actor: { readonly id: string; readonly displayName: string };
}

export interface AccountingExportRequest {
  readonly periodId: string;
  readonly format: AccountingExportFormat;
  readonly branchId?: string | undefined;
}

/** What the read transaction found: an export already made at this version, or a file ready to store. */
type Prepared =
  | { readonly kind: 'EXISTS'; readonly period: ExportPeriod }
  | { readonly kind: 'NEW'; readonly period: ExportPeriod; readonly branchIds: readonly string[]; readonly totals: JournalTotals; readonly content: Buffer; readonly fileName: string };

/**
 * The accounting export (FR-API-012, ADR-0114, A-442 to A-444): a LOCKED or CLOSED period's journal lines, read through
 * FIN's door from its published views, written by the adapter the request names into one file, stored and hashed. The
 * file's debit and credit totals must equal the trial balance FIN answers for the period and scope, to the pesewa, or
 * nothing is stored. One export per period, scope, format and period version: asking again answers the same export.
 * Every export needs a fresh step-up and the permission whole-branch at every branch its lines name, and is audited
 * `EXPORT` with its row count, which the daily exception report raises as `BULK_EXPORT` (abuse cases 9 and 83).
 */
export class AccountingExports {
  private readonly nextId: () => string;
  private readonly adapters: ReadonlyMap<AccountingExportFormat, AccountingExportAdapter>;

  constructor(
    private readonly uow: UnitOfWork,
    private readonly store: AccountingExportStore,
    private readonly ledger: JournalExportSource,
    private readonly refs: MasterDataRefs,
    private readonly files: FileStore,
    private readonly authoriser: Authoriser,
    private readonly names: PrincipalNames,
    private readonly idempotency: Idempotency,
    private readonly audit: AuditTrail,
    private readonly cursors: Cursors,
    private readonly clock: Clock,
    private readonly logger: Logger,
    adapters: readonly AccountingExportAdapter[],
  ) {
    this.nextId = createUuidV7Generator(clock);
    this.adapters = new Map(adapters.map((a) => [a.format, a] as const));
  }

  list(actor: Actor | undefined, q: { readonly cursor?: string | undefined; readonly limit: number }): Promise<Page<AccountingExportView>> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, ACCOUNTING_EXPORT_READ);
      const readable = await this.wholeBranches(tx, actor!, ACCOUNTING_EXPORT_READ);
      const binding = { operationId: 'listAccountingExports', principalId: actor!.principalId, filters: {} };
      const before = q.cursor === undefined ? null : this.cursors.decode(q.cursor, binding)['id']!;
      const found = await this.store.page(tx, readable, before, q.limit + 1);
      const rows = found.slice(0, q.limit);
      const hasMore = found.length > q.limit;
      return { data: await this.views(tx, rows), page: { nextCursor: hasMore ? this.cursors.encode(binding, { id: rows.at(-1)!.id }) : null, limit: q.limit, hasMore } };
    });
  }

  /** createAccountingExport: 201 with the export, the same one for the same period, scope, format and version. */
  async create(actor: Actor | undefined, body: AccountingExportRequest, key: string): Promise<StoredResponse<AccountingExportView>> {
    const branchId = body.branchId ?? null;
    const adapter = this.adapters.get(body.format)!;
    // Read committed, not serializable: a whole period's lines would take a relation-wide predicate lock and make the
    // farm's postings conflict (ADR-0005). Nothing posts into a LOCKED or CLOSED period, and the second transaction
    // refuses the export if the period's version moved meanwhile (a reopen), so every read here sees one fixed ledger.
    const prepared = await this.uow.run({ isolation: 'read committed' }, (tx) => this.prepare(tx, actor, body, branchId, adapter));
    // The object is written before the transaction that registers it, never inside one (ADR-0044).
    const object = prepared.kind === 'NEW' ? await this.files.put('accounting-export', prepared.content, adapter.contentType) : null;
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, ACCOUNTING_EXPORT_CREATE, branchId === null ? {} : { branchId });
      const claim = await this.idempotency.claim(tx, { operationId: 'createAccountingExport', principalId: actor!.principalId, key, request: { ...body, branchId } });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<AccountingExportView>;
      const period = await this.ledger.periodIn(tx, body.periodId);
      // Reopened, relocked or closed since it was read: its lines may have changed, so nothing read may be stored.
      if (period === null || period.version !== prepared.period.version || periodProblem(period.status) !== null) throw new AccountingExportInvalidError(['PERIOD_CHANGED']);
      const versionKey = { periodId: period.id, branchId, format: body.format, periodVersion: period.version };
      let record = await this.store.findByVersion(tx, versionKey);
      const repeated = record !== null;
      if (record === null) {
        if (prepared.kind !== 'NEW' || object === null) throw new AccountingExportInvalidError(['PERIOD_CHANGED']);
        const stored = await this.files.register(tx, {
          object,
          originalName: prepared.fileName,
          contentType: adapter.contentType,
          purpose: 'EXPORT',
          classification: 'CONFIDENTIAL',
          ownerModule: 'api',
          actorId: actor!.principalId,
        });
        record = {
          id: this.nextId(),
          branchIds: prepared.branchIds,
          ...versionKey,
          entriesCount: prepared.totals.rows,
          debitPesewas: prepared.totals.debitPesewas,
          creditPesewas: prepared.totals.creditPesewas,
          fileId: stored.id,
          contentHash: object.sha256,
          recordedAt: this.clock.now(),
          actorId: actor!.principalId,
        };
        await this.store.insert(tx, record);
      }
      // FR-API-012 and abuse cases 9 and 83: who, what, the row count; always bulk (a period's whole ledger, A-444).
      await this.audit.record(tx, {
        module: 'api',
        action: 'EXPORT',
        entityType: 'AccountingExport',
        entityId: record.id,
        branchId: branchId ?? (await this.refs.headOfficeBranchIn(tx)),
        before: null,
        after: {
          entity: 'ACCOUNTING_EXPORT',
          format: record.format,
          rowCount: record.entriesCount,
          bulk: true,
          fileId: record.fileId,
          periodId: record.periodId,
          periodVersion: record.periodVersion,
          branchId,
          repeated,
        },
      });
      const response = { status: 201, body: (await this.views(tx, [record]))[0]! };
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  /** The read half of an export: who may, which period, which lines, whether they tie, and the file they make. */
  private async prepare(tx: Transaction, actor: Actor | undefined, body: AccountingExportRequest, branchId: string | null, adapter: AccountingExportAdapter): Promise<Prepared> {
    await this.authoriser.authorise(tx, actor, ACCOUNTING_EXPORT_CREATE, branchId === null ? {} : { branchId });
    const period = await this.ledger.periodIn(tx, body.periodId);
    if (period === null) throw new AccountingExportInvalidError(['PERIOD_UNKNOWN']);
    const notLocked = periodProblem(period.status);
    if (notLocked !== null) throw new AccountingExportInvalidError([notLocked]);
    const lines = await this.ledger.linesIn(tx, period.id, branchId);
    const branchIds = branchId === null ? [...new Set(lines.map((l) => l.branchId))].sort() : [branchId];
    // Every branch whose lines would leave in the file, held whole-branch (a grant at one location covers no branch
    // here): a refusal is audited like any other.
    for (const id of branchIds) await this.authoriser.authorise(tx, actor, ACCOUNTING_EXPORT_CREATE, { branchId: id });
    if ((await this.store.findByVersion(tx, { periodId: period.id, branchId, format: body.format, periodVersion: period.version })) !== null) return { kind: 'EXISTS', period };
    const totals = journalTotals(lines);
    const trialBalance = await this.ledger.trialBalanceTotalsIn(tx, { from: period.startDate, to: period.endDate, branchId });
    const problems = tieProblems(totals, trialBalance, branchId === null);
    if (problems.length > 0) {
      // Never written: the ledger and its own trial balance disagree, which the nightly ledger check also reports.
      this.logger.error({ periodId: period.id, branchId, problems, file: { debit: totals.debitPesewas.toString(), credit: totals.creditPesewas.toString() }, trialBalance: { debit: trialBalance.debitPesewas.toString(), credit: trialBalance.creditPesewas.toString() } }, 'accounting export does not tie to the trial balance');
      throw new AccountingExportInvalidError(problems);
    }
    const branches = await this.refs.branchesIn(tx, branchIds);
    const fileLines: ExportFileLine[] = lines.map((l) => ({ ...l, branchCode: branches.get(l.branchId)!.code }));
    const scopeCode = branchId === null ? null : branches.get(branchId)!.code;
    return { kind: 'NEW', period, branchIds, totals, content: adapter.render(fileLines), fileName: exportFileName(period, scopeCode, adapter.extension) };
  }

  /** The whole branches where the actor holds the permission now (a grant at one location covers no export). */
  private async wholeBranches(tx: Transaction, actor: Actor, permission: string): Promise<readonly string[]> {
    return [...new Set((await this.authoriser.scopes(tx, actor, permission)).filter((s) => s.locationId === null).map((s) => s.branchId))].sort();
  }

  private async views(tx: Transaction, records: readonly AccountingExportRecord[]): Promise<AccountingExportView[]> {
    const branchIds = [...new Set(records.flatMap((r) => (r.branchId === null ? [] : [r.branchId])))];
    const branches = await this.refs.branchesIn(tx, branchIds);
    const people = await this.names.refs(tx, [...new Set(records.map((r) => r.actorId))]);
    const periods = new Map<string, ExportPeriod>();
    const views: AccountingExportView[] = [];
    for (const r of records) {
      const period = periods.get(r.periodId) ?? (await this.ledger.periodIn(tx, r.periodId))!;
      periods.set(r.periodId, period);
      const file = (await this.files.find(tx, r.fileId))!;
      const branch = r.branchId === null ? null : branches.get(r.branchId)!;
      views.push({
        id: r.id,
        branch: branch === null ? null : { id: branch.id, code: branch.code, name: branch.name },
        period: { id: period.id, fiscalYear: period.fiscalYear, periodNo: period.periodNo },
        format: r.format,
        entriesCount: r.entriesCount,
        file: { id: file.id, originalName: file.originalName, contentType: file.contentType },
        contentHash: `sha256:${r.contentHash.toString('hex')}`,
        recordedAt: r.recordedAt.toISOString(),
        actor: people.get(r.actorId) ?? { id: r.actorId, displayName: '' },
      });
    }
    return views;
  }
}
