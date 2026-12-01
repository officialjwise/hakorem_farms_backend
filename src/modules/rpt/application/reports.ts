import { createUuidV7Generator, toBusinessDate, type Clock } from '@hakorem/kernel';
import type { AuditTrail } from '../../../platform/audit/audit-trail';
import type { Actor } from '../../../platform/context/request-context';
import type { Transaction, UnitOfWork } from '../../../platform/database/unit-of-work';
import { renderPdf } from '../../../platform/documents/pdf-writer';
import { ApiError, ForbiddenError, NotFoundError, ValidationFailedError } from '../../../platform/errors/api-error';
import type { Cursors } from '../../../platform/http/cursor';
import type { Idempotency, StoredResponse } from '../../../platform/idempotency/idempotency';
import { FORMAT_CONTENT_TYPE, FORMAT_EXTENSION, writeSheet } from '../../../platform/spreadsheet/spreadsheet';
import type { FileStore } from '../../../platform/storage/file-store';
import type { Authoriser, PrincipalNames, PrincipalRef } from '../../iam';
import { balanceSheet, profitAndLoss, trialBalance } from '../../fin';
import { balanceLineKey, valueBalanceLines } from '../../inv';
import type { MasterDataRefs } from '../../mdm';
import { addDays, type Period } from '../domain/dashboard';
import { reportParameters, type BalanceAsOfParameters, type DayParameters, type ReportParameters } from '../domain/report-parameters';
import { pdfLines, sheetRows } from '../domain/report-files';
import { dailyExceptionsTable, statementTable, trialBalanceTable, vatReturn } from '../domain/finance';
import { ageingStock, deliveryPerformance, dueDeliveries, expiringLots, feedConversionReport, mortalityRate, stockOnHand } from '../domain/operational';
import { customerList, isBulkExport, isReportCode, purchases, REPORT_CODES, salesByCashier, salesSummary, type ReportCode, type ReportFormat, type Tabular } from '../domain/reports';
import { ReportPeriodInvalidError } from './errors';
import type { DefinitionRecord, DeliveryRow, ExportRequestRecord, FeedFigures, PenMortalityRow, ReportSource, ReportStore, RunRecord, StatementAccountRow, StockFigures, EggLossRow, EggSaleRow, EggUnitRow, TaxedLineRow, TaxLedgerRow, TaxLevyRow } from './report-store';
import type { DailyFigures, ExceptionReports } from './exception-reports';
import { animalsLabel, feedGroups } from './feed-groups';
import { CRATE_UNIT, eggBreakage, eggCrateMargin, eggSalesByShop, eggStockValuation, type Crate } from '../domain/eggs';

export const REPORT_READ = 'rpt.report.read';
export const REPORT_EXPORT_BULK = 'rpt.report.export.bulk';
/** The customer list shows customers' names and phones: its reader must be able to read customers at all. */
const CUSTOMER_READ = 'mdm.customer.read';
export const RUN_REPORT = 'runReport';
/** A report file's link lives five minutes, as every export link (threat model abuse case 9); each issue is logged. */
export const REPORT_LINK_TTL_SECONDS = 300;
/** PostgreSQL's code for a statement cancelled by its timeout (FR-RPT-004). */
const QUERY_CANCELED = '57014';

export interface ReportDefinitionView {
  readonly code: ReportCode;
  readonly name: string;
  readonly category: DefinitionRecord['category'];
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly formats: readonly ReportFormat[];
  readonly canExport: boolean;
  readonly isBulk: boolean;
}

export interface ReportRunView {
  readonly id: string;
  readonly reportCode: ReportCode;
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly format: ReportFormat;
  readonly status: 'READY' | 'QUEUED' | 'FAILED';
  readonly rowCount: number | null;
  readonly result: Tabular | null;
  readonly file: { readonly url: string; readonly expiresAt: string } | null;
  readonly dataAsOf: string;
  readonly createdAt: string;
  readonly createdBy: PrincipalRef;
}

export interface RunListQuery {
  readonly reportCode?: string | undefined;
  readonly createdBy?: string | undefined;
  readonly from?: string | undefined;
  readonly cursor?: string | undefined;
  readonly limit: number;
}

export interface Page<T> {
  readonly data: T[];
  readonly page: { readonly nextCursor: string | null; readonly limit: number; readonly hasMore: boolean };
}

/** What a report read from the reporting connection, before names are put to ids. */
type Figures =
  | { readonly code: 'SALES_SUMMARY'; readonly orders: Awaited<ReturnType<ReportSource['completedOrders']>>; readonly payments: Awaited<ReturnType<ReportSource['orderPayments']>> }
  | { readonly code: 'SALES_BY_CASHIER'; readonly orders: Awaited<ReturnType<ReportSource['completedOrders']>>; readonly voiders: string[] }
  | { readonly code: 'PURCHASES'; readonly receipts: Awaited<ReturnType<ReportSource['goodsReceipts']>>; readonly invoices: Awaited<ReturnType<ReportSource['supplierInvoices']>> }
  | { readonly code: 'CUSTOMER_LIST'; readonly customers: Awaited<ReturnType<ReportSource['customers']>> }
  | { readonly code: 'STOCK_ON_HAND' | 'AGEING_STOCK' | 'EXPIRING_LOTS'; readonly stock: StockFigures; readonly branchIds: readonly string[]; readonly today: string; readonly window: Period | null }
  | { readonly code: 'MORTALITY_RATE'; readonly pens: PenMortalityRow[] }
  | { readonly code: 'FEED_CONVERSION'; readonly feed: FeedFigures }
  | { readonly code: 'DELIVERY_PERFORMANCE'; readonly deliveries: DeliveryRow[]; readonly now: Date }
  | { readonly code: 'VAT_RETURN'; readonly levies: TaxLevyRow[]; readonly ledger: TaxLedgerRow[]; readonly lines: TaxedLineRow[] }
  | { readonly code: 'PROFIT_AND_LOSS' | 'BALANCE_SHEET' | 'TRIAL_BALANCE'; readonly accounts: StatementAccountRow[] }
  | { readonly code: 'DAILY_EXCEPTIONS'; readonly date: string; readonly branchId: string | undefined; readonly figures: DailyFigures }
  | { readonly code: 'EGG_SALES_BY_SHOP'; readonly lines: EggSaleRow[] }
  | { readonly code: 'EGG_CRATE_MARGIN'; readonly units: EggUnitRow[]; readonly lines: EggSaleRow[]; readonly losses: EggLossRow[] }
  | { readonly code: 'EGG_BREAKAGE'; readonly units: EggUnitRow[]; readonly losses: EggLossRow[] }
  | { readonly code: 'EGG_STOCK_VALUATION'; readonly units: EggUnitRow[]; readonly eggStock: StockFigures; readonly branchIds: readonly string[] };

/**
 * The branches a report reads, and among them those where its reader also reads the investor books (the daily exception
 * report's investor items, CR-062); decided on the application's connection, as the run or the export's maker.
 */
export interface ReadScope {
  readonly branchIds: readonly string[];
  readonly investorBranchIds: readonly string[];
}

/** Who may run a report, and over which branches. */
export interface RunScope {
  readonly definition: DefinitionRecord;
  readonly parameters: ReportParameters;
  readonly branchIds: readonly string[];
  readonly investorBranchIds: readonly string[];
}

/** Each egg product's crate, for those that have one. */
function crateMap(units: readonly EggUnitRow[]): ReadonlyMap<string, Crate> {
  return new Map(units.flatMap((u) => (u.crate === null ? [] : [[u.productId, u.crate] as const])));
}

/** The counter channel: SALES_BY_CASHIER counts counter sales only (the contract's "Counter sales by cashier"). */
const COUNTER = 'POS';

/**
 * The report runs (FR-RPT-004, FR-RPT-005, ADR-0023, ADR-0106). A report is read on the reporting connection
 * (`hk_report`: published views and RPT's projections only, a statement timeout, a lower connection limit), so a heavy
 * one cannot slow the counter; names are put to its ids through the modules' own interfaces. On screen, the run answers
 * at once and is recorded with its row count. An export is counted when it is asked for, so a bulk export (the
 * customer list, or more than 100 rows) needs `rpt.report.export.bulk` with a fresh step-up before anything is queued;
 * the worker makes the file (`ReportExports`), records the run with its file and audits the export with its row count,
 * which the daily exception report reads as BULK_EXPORT. No report row is stored: a replay answers the run without it.
 */
export class Reports {
  private readonly nextId: () => string;

  constructor(
    private readonly uow: UnitOfWork,
    private readonly reporting: UnitOfWork,
    private readonly store: ReportStore,
    private readonly source: ReportSource,
    private readonly authoriser: Authoriser,
    private readonly names: PrincipalNames,
    private readonly refs: MasterDataRefs,
    private readonly files: FileStore,
    private readonly idempotency: Idempotency,
    private readonly audit: AuditTrail,
    private readonly cursors: Cursors,
    private readonly clock: Clock,
    private readonly exceptions: ExceptionReports,
  ) {
    this.nextId = createUuidV7Generator(clock);
  }

  /** listReportDefinitions: the reports the caller may run, in the catalogue's order, each saying whether they may export it. */
  listDefinitions(actor: Actor | undefined, q: { readonly cursor?: string | undefined; readonly limit: number }): Promise<Page<ReportDefinitionView>> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, REPORT_READ);
      const views: ReportDefinitionView[] = [];
      for (const definition of sortedDefinitions(await this.store.definitions(tx))) {
        if (!(await this.mayRun(tx, actor!, definition))) continue;
        views.push({
          code: definition.code,
          name: definition.name,
          category: definition.category,
          parameters: definition.parameters,
          formats: definition.formats,
          canExport: await this.authoriser.holds(tx, actor!, definition.exportPermissionCode),
          isBulk: definition.isBulk,
        });
      }
      const binding = { operationId: 'listReportDefinitions', principalId: actor!.principalId, filters: {} };
      const after = q.cursor === undefined ? null : this.cursors.decode(q.cursor, binding)['code']!;
      const start = after === null ? 0 : views.findIndex((v) => v.code === after) + 1;
      const page = views.slice(start, start + q.limit);
      const hasMore = views.length > start + q.limit;
      return { data: page, page: { nextCursor: hasMore ? this.cursors.encode(binding, { code: page.at(-1)!.code }) : null, limit: q.limit, hasMore } };
    });
  }

  /**
   * runReport: on screen, 201 with the rows and totals (or FAILED when the reporting connection's timeout cancelled
   * it); as PDF or XLSX, 202 QUEUED for the worker. Every run is recorded and audited.
   */
  async run(actor: Actor | undefined, code: string, body: { readonly parameters: Readonly<Record<string, unknown>>; readonly format: ReportFormat }, key: string): Promise<StoredResponse<ReportRunView>> {
    const requestedAt = this.clock.now();
    const scope = await this.uow.run({ isolation: 'read committed' }, async (tx) => this.scopeIn(tx, actor, code, body.parameters, body.format));
    const started = this.clock.now();
    let figures: Figures | null = null;
    let failure: string | null = null;
    try {
      figures = await this.reporting.run({ isolation: 'read committed' }, (rtx) => this.read(rtx, scope.definition.code, scope.parameters, scope));
    } catch (error) {
      if (!isTimeout(error)) throw error;
      failure = 'TIMED_OUT';
    }
    const dataAsOf = started;
    const durationMs = Math.max(0, this.clock.now().getTime() - started.getTime());
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      const result = figures === null ? null : await this.tabulate(tx, figures);
      const rowCount = result?.rows.length ?? 0;
      const bulk = body.format !== 'SCREEN' && isBulkExport(scope.definition.isBulk, rowCount);
      if (bulk) await this.authoriser.authorise(tx, actor, REPORT_EXPORT_BULK);
      const claim = await this.idempotency.claim(tx, { operationId: RUN_REPORT, principalId: actor!.principalId, key, request: { code, body } });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<ReportRunView>;
      const id = this.nextId();
      const branchId = 'branchId' in scope.parameters ? (scope.parameters.branchId ?? null) : null;
      const createdBy = (await this.names.refs(tx, [actor!.principalId])).get(actor!.principalId) ?? { id: actor!.principalId, displayName: actor!.displayName };
      const base = { id, reportCode: scope.definition.code, parameters: { ...scope.parameters }, format: body.format, dataAsOf: dataAsOf.toISOString(), createdAt: requestedAt.toISOString(), createdBy };
      let response: StoredResponse<ReportRunView>;
      if (body.format === 'SCREEN' || failure !== null) {
        const run: RunRecord = {
          id, reportCode: scope.definition.code, branchId, parameters: { ...scope.parameters }, format: body.format, status: failure === null ? 'READY' : 'FAILED',
          failureCode: failure, rowCount, isBulk: false, fileId: null, durationMs, dataAsOf, requestedAt, actorId: actor!.principalId,
        };
        await this.store.insertRun(tx, run);
        await this.audit.record(tx, { module: 'rpt', action: 'REPORT_RUN', entityType: 'ReportRun', entityId: id, branchId, before: null, after: { reportCode: run.reportCode, format: run.format, status: run.status, rowCount, parameters: run.parameters } });
        response = { status: 201, body: { ...base, status: run.status, rowCount: failure === null ? rowCount : null, result: null, file: null } };
        await this.idempotency.complete(tx, claim.id, response);
        // The rows go to the caller only, never into the stored response (A-407).
        return failure === null ? { status: 201, body: { ...response.body, result } } : response;
      }
      const request: ExportRequestRecord = {
        id, reportCode: scope.definition.code, branchId, branchIds: scope.branchIds, parameters: { ...scope.parameters }, format: body.format,
        countedRows: rowCount, isBulk: bulk, status: 'QUEUED', dataAsOf, requestedAt, requestedBy: actor!.principalId,
      };
      await this.store.insertRequest(tx, request);
      response = { status: 202, body: { ...base, status: 'QUEUED', rowCount: null, result: null, file: null } };
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  /** getReportRun: one of the caller's own runs, an export's file as a five-minute signed link; anyone else's is 404. */
  getRun(actor: Actor | undefined, id: string): Promise<ReportRunView> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, REPORT_READ);
      const run = await this.store.run(tx, id);
      if (run !== null && run.actorId === actor!.principalId) return this.runView(tx, run, true);
      const request = run === null ? await this.store.request(tx, id) : null;
      if (request !== null && request.requestedBy === actor!.principalId) return (await this.requestViews(tx, [request]))[0]!;
      throw new NotFoundError(`report run ${id}`);
    });
  }

  /** listReportRuns: the caller's own runs and queued exports, newest first; a file's link comes from getReportRun. */
  listRuns(actor: Actor | undefined, q: RunListQuery): Promise<Page<ReportRunView>> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, REPORT_READ);
      const filters = { reportCode: q.reportCode ?? null, from: q.from ?? null };
      const binding = { operationId: 'listReportRuns', principalId: actor!.principalId, filters };
      // Nobody lists anyone else's runs: another person named answers an empty page.
      if (q.createdBy !== undefined && q.createdBy.toLowerCase() !== actor!.principalId) return { data: [], page: { nextCursor: null, limit: q.limit, hasMore: false } };
      const before = q.cursor === undefined ? null : this.cursors.decode(q.cursor, binding)['id']!;
      const entries = await this.store.runsOf(tx, actor!.principalId, { reportCode: filters.reportCode, from: filters.from === null ? null : new Date(filters.from) }, before, q.limit + 1);
      const page = entries.slice(0, q.limit);
      const data: ReportRunView[] = [];
      for (const entry of page) data.push(entry.kind === 'RUN' ? await this.runView(tx, entry.run, false) : (await this.requestViews(tx, [entry.request]))[0]!);
      const hasMore = entries.length > q.limit;
      return { data, page: { nextCursor: hasMore ? this.cursors.encode(binding, { id: data.at(-1)!.id }) : null, limit: q.limit, hasMore } };
    });
  }

  // Shared with the worker.

  /** The figures of a report, read on the reporting connection. */
  async read(rtx: Transaction, code: ReportCode, parameters: ReportParameters, scope: ReadScope): Promise<Figures> {
    const branchIds = scope.branchIds;
    const period = (): Period => ({ from: (parameters as Period).from, to: (parameters as Period).to });
    switch (code) {
      case 'SALES_SUMMARY':
        return { code, orders: await this.source.completedOrders(rtx, period(), branchIds), payments: await this.source.orderPayments(rtx, period(), branchIds) };
      case 'SALES_BY_CASHIER':
        return { code, orders: (await this.source.completedOrders(rtx, period(), branchIds)).filter((o) => o.channel === COUNTER), voiders: await this.source.voiders(rtx, period(), branchIds) };
      case 'PURCHASES':
        return { code, receipts: await this.source.goodsReceipts(rtx, period(), branchIds), invoices: await this.source.supplierInvoices(rtx, period(), branchIds) };
      case 'CUSTOMER_LIST':
        return { code, customers: await this.source.customers(rtx) };
      case 'STOCK_ON_HAND':
      case 'AGEING_STOCK':
      case 'EXPIRING_LOTS':
        return { code, stock: await this.source.stock(rtx, branchIds), branchIds, today: toBusinessDate(this.clock.now()), window: code === 'EXPIRING_LOTS' ? period() : null };
      case 'MORTALITY_RATE':
        return { code, pens: await this.source.penMortality(rtx, period(), branchIds) };
      case 'FEED_CONVERSION':
        return { code, feed: await this.source.feed(rtx, period(), branchIds) };
      case 'DELIVERY_PERFORMANCE':
        return { code, deliveries: await this.source.deliveries(rtx, period(), branchIds), now: this.clock.now() };
      case 'VAT_RETURN':
        return { code, levies: await this.source.taxLevies(rtx), ledger: await this.source.taxLedger(rtx, period(), branchIds), lines: await this.source.taxedLines(rtx, period(), branchIds) };
      case 'PROFIT_AND_LOSS':
      case 'TRIAL_BALANCE':
        return { code, accounts: await this.source.statementAccounts(rtx, period(), branchIds) };
      case 'BALANCE_SHEET': {
        // As getBalanceSheet reads it: everything up to and including the day, as the range ending on it.
        const asOf = (parameters as BalanceAsOfParameters).asOf;
        return { code, accounts: await this.source.statementAccounts(rtx, { from: addDays(asOf, -1), to: asOf }, branchIds) };
      }
      case 'DAILY_EXCEPTIONS': {
        const day = parameters as DayParameters;
        const query = { date: day.date, branchId: day.branchId };
        return { code, date: day.date, branchId: day.branchId, figures: await this.exceptions.dailyFiguresIn(rtx, query, { branchIds, investorBranchIds: scope.investorBranchIds }) };
      }
      case 'EGG_SALES_BY_SHOP':
        return { code, lines: await this.source.eggSaleLines(rtx, period(), branchIds) };
      case 'EGG_CRATE_MARGIN':
        return { code, units: await this.source.eggUnits(rtx), lines: await this.source.eggSaleLines(rtx, period(), branchIds), losses: await this.source.eggLosses(rtx, period(), branchIds) };
      case 'EGG_BREAKAGE':
        return { code, units: await this.source.eggUnits(rtx), losses: await this.source.eggLosses(rtx, period(), branchIds) };
      case 'EGG_STOCK_VALUATION':
        return { code, units: await this.source.eggUnits(rtx), eggStock: await this.source.stock(rtx, branchIds), branchIds };
    }
  }

  /** The rows and totals, the ids named through the modules' interfaces on the application's connection. */
  async tabulate(tx: Transaction, figures: Figures): Promise<Tabular> {
    switch (figures.code) {
      case 'SALES_SUMMARY': {
        const methods = await this.refs.paymentMethodsIn(tx, [...new Set(figures.payments.map((p) => p.paymentMethodId))]);
        return salesSummary(
          figures.orders,
          figures.payments.map((p) => ({ orderId: p.orderId, method: methods.get(p.paymentMethodId)?.name ?? p.paymentMethodId, amountPesewas: p.amountPesewas })),
        );
      }
      case 'SALES_BY_CASHIER': {
        const ids = [...new Set([...figures.orders.flatMap((o) => (o.salespersonId === null ? [] : [o.salespersonId])), ...figures.voiders])];
        const names = new Map([...(await this.names.refs(tx, ids)).entries()].map(([id, ref]) => [id, ref.displayName]));
        return salesByCashier(figures.orders.map((o) => ({ cashierId: o.salespersonId, grossPesewas: o.grossPesewas })), figures.voiders, names);
      }
      case 'PURCHASES': {
        const supplierIds = [...new Set([...figures.receipts.flatMap((r) => (r.supplierId === null ? [] : [r.supplierId])), ...figures.invoices.map((i) => i.supplierId)])];
        const suppliers = await this.refs.suppliersIn(tx, supplierIds);
        const supplier = (id: string | null) => (id === null ? '' : (suppliers.get(id)?.name ?? id));
        return purchases([
          ...figures.receipts.map((r) => ({ date: r.date, kind: 'GOODS_RECEIPT' as const, reference: r.deliveryNoteRef ?? r.receiptNo ?? r.goodsReceiptId, supplier: supplier(r.supplierId), valuePesewas: r.valuePesewas })),
          ...figures.invoices.map((i) => ({ date: i.date, kind: i.kind === 'INVOICE' ? ('SUPPLIER_INVOICE' as const) : ('SUPPLIER_CREDIT_NOTE' as const), reference: i.supplierInvoiceNo, supplier: supplier(i.supplierId), valuePesewas: i.netPesewas })),
        ]);
      }
      case 'CUSTOMER_LIST':
        return customerList(figures.customers.map((c) => ({ publicId: c.publicId, name: c.name, phone: c.phone, tier: c.tierCode })));
      case 'STOCK_ON_HAND':
      case 'AGEING_STOCK':
      case 'EXPIRING_LOTS':
        return this.stockReport(tx, figures);
      case 'MORTALITY_RATE': {
        const pens = await this.refs.locationsIn(tx, figures.pens.map((p) => p.locationId));
        return mortalityRate(figures.pens.map((p) => ({ pen: pens.get(p.locationId)?.name ?? p.locationId, headDays: p.headDays, deaths: p.deaths, lossPesewas: p.lossPesewas })));
      }
      case 'FEED_CONVERSION': {
        const groups = feedGroups(figures.feed);
        const pens = await this.refs.locationsIn(tx, groups.flatMap((g) => (g.locationId === null ? [] : [g.locationId])));
        const species = await this.refs.speciesIn(tx, groups.flatMap((g) => ('speciesId' in g.kind ? [g.kind.speciesId] : [])));
        return feedConversionReport(
          groups.map((g) => ({
            pen: g.locationId === null ? '' : (pens.get(g.locationId)?.name ?? g.locationId),
            batch: 'batchNo' in g.kind ? g.kind.batchNo : animalsLabel(species.get(g.kind.speciesId)?.name ?? g.kind.speciesId, g.kind.tags),
            feedKg: g.feedKg,
            gainKg: g.gainKg,
            conversion: g.conversion,
          })),
        );
      }
      case 'DELIVERY_PERFORMANCE': {
        const due = dueDeliveries(figures.deliveries, figures.now);
        const ids = [...new Set(due.flatMap((d) => (d.driverId === null ? [] : [d.driverId])))];
        const names = new Map([...(await this.names.refs(tx, ids)).entries()].map(([id, ref]) => [id, ref.displayName]));
        return deliveryPerformance(due, names);
      }
      case 'VAT_RETURN':
        return vatReturn(figures.levies, figures.ledger, figures.lines);
      case 'PROFIT_AND_LOSS':
      case 'BALANCE_SHEET': {
        const statement = figures.code === 'PROFIT_AND_LOSS' ? profitAndLoss(figures.accounts) : balanceSheet(figures.accounts);
        return statementTable(figures.code, statement);
      }
      case 'TRIAL_BALANCE': {
        const tb = trialBalance(figures.accounts);
        const types = new Map(figures.accounts.map((a) => [a.code, a.type] as const));
        return trialBalanceTable(
          tb.lines.map((l) => ({ ...l, type: types.get(l.code)! })),
          tb.totals,
          tb.balanced,
        );
      }
      case 'DAILY_EXCEPTIONS': {
        const view = await this.exceptions.dailyViewIn(tx, { date: figures.date, branchId: figures.branchId }, figures.figures);
        return dailyExceptionsTable(
          view.items.map((i) => ({
            kind: i.kind,
            severity: i.severity,
            raisedAt: i.raisedAt,
            actor: i.actor?.displayName ?? null,
            subjectDocument: i.subjectDocument === null ? null : `${i.subjectDocument.docType} ${i.subjectDocument.number ?? i.subjectDocument.id}`,
            amountPesewas: i.amountPesewas === null ? null : BigInt(i.amountPesewas),
            summary: i.summary,
            abuseCases: i.abuseCases,
            review: i.review === null ? null : `Reviewed by ${i.review.reviewedBy.displayName} on ${i.review.reviewedAt}: ${i.review.note}`,
          })),
          view.countLines.map((c) => ({ code: c.code, count: c.count, summary: c.summary, abuseCases: c.abuseCases })),
        );
      }
      case 'EGG_SALES_BY_SHOP': {
        const branch = await this.branchNames(tx, figures.lines.map((l) => l.branchId));
        return eggSalesByShop(
          figures.lines.map((l) => ({ branch: branch(l.branchId), channel: l.channel, byTheCrate: l.soldUom === CRATE_UNIT, qty: l.soldQty, eggs: l.eggs, netPesewas: l.netPesewas, taxPesewas: l.taxPesewas })),
        );
      }
      case 'EGG_CRATE_MARGIN': {
        const branch = await this.branchNames(tx, [...figures.lines.map((l) => l.branchId), ...figures.losses.map((l) => l.branchId)]);
        return eggCrateMargin(
          figures.lines.map((l) => ({ branch: branch(l.branchId), productId: l.productId, eggs: l.eggs, netPesewas: l.netPesewas, costPesewas: l.costPesewas })),
          figures.losses.flatMap((l) => (l.valuePesewas === null ? [] : [{ branch: branch(l.branchId), productId: l.productId, eggs: l.eggs, valuePesewas: l.valuePesewas }])),
          crateMap(figures.units),
        );
      }
      case 'EGG_BREAKAGE': {
        const branch = await this.branchNames(tx, figures.losses.map((l) => l.branchId));
        return eggBreakage(
          figures.losses.map((l) => ({ branch: branch(l.branchId), stage: l.stage, reasonCode: l.reasonCode, reason: l.reason, productId: l.productId, eggs: l.eggs, valuePesewas: l.valuePesewas })),
          crateMap(figures.units),
        );
      }
      case 'EGG_STOCK_VALUATION':
        return this.eggStockReport(tx, figures);
    }
  }

  /** Where the reader also reads the investor books, among the branches a report reads (CR-062). */
  async investorBranchesIn(tx: Transaction, actor: Actor, code: ReportCode, branchIds: readonly string[]): Promise<string[]> {
    return code === 'DAILY_EXCEPTIONS' ? this.exceptions.investorBranchesIn(tx, actor, branchIds) : [];
  }

  /** Whether the actor may run the report at all: its own permission, and for the customer list the customer read too. */
  async mayRun(tx: Transaction, actor: Actor, definition: DefinitionRecord): Promise<boolean> {
    if (!(await this.authoriser.holds(tx, actor, definition.permissionCode))) return false;
    return definition.code !== 'CUSTOMER_LIST' || this.authoriser.holds(tx, actor, CUSTOMER_READ);
  }

  /**
   * The scope an export of the report would have for the actor: the definition, the parameters as read and the whole
   * branches they read it at; 403 when they may not run or export it there, 400 or 422 for its parameters (a schedule's
   * maker, FR-RPT-006).
   */
  exportScopeIn(tx: Transaction, actor: Actor, code: string, raw: Readonly<Record<string, unknown>>, format: 'PDF' | 'XLSX'): Promise<RunScope> {
    return this.scopeIn(tx, actor, code, raw, format);
  }

  /** As `exportScopeIn`, null instead of any refusal: a schedule's recipient who may not have the report now is skipped. */
  async recipientScopeIn(tx: Transaction, actor: Actor, code: string, raw: Readonly<Record<string, unknown>>, format: 'PDF' | 'XLSX'): Promise<RunScope | null> {
    try {
      return await this.scopeIn(tx, actor, code, raw, format);
    } catch (error) {
      if (error instanceof ApiError) return null;
      throw error;
    }
  }

  // Private.

  /** The stock reports: every published line valued as inventory values it, then the lines at the run's branches named. */
  private async stockReport(tx: Transaction, figures: Extract<Figures, { readonly stock: StockFigures }>): Promise<Tabular> {
    const units = new Map(figures.stock.units.map((u) => [u.stockUnitId, u] as const));
    const values = valueBalanceLines(
      figures.stock.pools,
      figures.stock.balances.map((b) => ({ ...b, unitBranchId: b.stockUnitId === null ? null : (units.get(b.stockUnitId)?.branchId ?? null) })),
    );
    const scoped = new Set(figures.branchIds);
    const lines = figures.stock.balances.filter((b) => scoped.has(b.branchId));
    const products = await this.refs.productsIn(tx, [...new Set(lines.map((l) => l.productId))]);
    const locations = await this.refs.locationsIn(tx, [...new Set(lines.map((l) => l.locationId))]);
    const named = lines.map((l) => {
      const unit = l.stockUnitId === null ? undefined : units.get(l.stockUnitId);
      const product = products.get(l.productId);
      return { line: l, unit, product, location: locations.get(l.locationId)?.name ?? l.locationId, value: values.get(balanceLineKey(l))!.value.pesewas };
    });
    if (figures.code === 'STOCK_ON_HAND') {
      return stockOnHand(
        named.map((n) => ({
          location: n.location,
          product: n.product?.name ?? n.line.productId,
          uom: n.product?.baseUom ?? '',
          tracking: n.unit?.tracking ?? null,
          identifier: n.unit?.identifier ?? null,
          qty: n.line.onHandQty,
          valuePesewas: n.value,
        })),
      );
    }
    // A lot of goods: ageing leaves out a flock, which ages as livestock, not as stock on a shelf (A-412).
    const lots = named
      .filter((n) => n.unit?.tracking === 'LOT' && (figures.code === 'EXPIRING_LOTS' || (n.product?.speciesId ?? null) === null))
      .map((n) => ({
        lot: n.unit!.identifier,
        product: n.product?.name ?? n.line.productId,
        location: n.location,
        receivedOn: n.unit!.producedOn ?? n.unit!.firstMovementOn ?? figures.today,
        expiresOn: n.unit!.expiresOn,
        qty: n.line.onHandQty,
        valuePesewas: n.value,
      }));
    return figures.code === 'AGEING_STOCK' ? ageingStock(lots, figures.today) : expiringLots(lots, figures.window!, figures.today);
  }

  /** A branch's name by id, as MDM names it; the id when it has none. */
  private async branchNames(tx: Transaction, ids: readonly string[]): Promise<(id: string) => string> {
    const branches = await this.refs.branchesIn(tx, [...new Set(ids)]);
    return (id) => branches.get(id)?.name ?? id;
  }

  /** Eggs on hand: every published line valued as inventory values it (as the stock reports), the eggs at the run's branches named. */
  private async eggStockReport(tx: Transaction, figures: Extract<Figures, { readonly code: 'EGG_STOCK_VALUATION' }>): Promise<Tabular> {
    const stock = figures.eggStock;
    const units = new Map(stock.units.map((u) => [u.stockUnitId, u] as const));
    const values = valueBalanceLines(
      stock.pools,
      stock.balances.map((b) => ({ ...b, unitBranchId: b.stockUnitId === null ? null : (units.get(b.stockUnitId)?.branchId ?? null) })),
    );
    const crates = new Map(figures.units.map((u) => [u.productId, u.crate] as const));
    const scoped = new Set(figures.branchIds);
    const lines = stock.balances.filter((b) => scoped.has(b.branchId) && crates.has(b.productId));
    const products = await this.refs.productsIn(tx, [...new Set(lines.map((l) => l.productId))]);
    const locations = await this.refs.locationsIn(tx, [...new Set(lines.map((l) => l.locationId))]);
    const branch = await this.branchNames(tx, lines.map((l) => l.branchId));
    return eggStockValuation(
      lines.map((l) => ({
        branch: branch(l.branchId),
        location: locations.get(l.locationId)?.name ?? l.locationId,
        product: products.get(l.productId)?.name ?? l.productId,
        crate: crates.get(l.productId)!,
        qty: l.onHandQty,
        valuePesewas: values.get(balanceLineKey(l))!.value.pesewas,
      })),
    );
  }

  private async scopeIn(tx: Transaction, actor: Actor | undefined, code: string, raw: Readonly<Record<string, unknown>>, format: ReportFormat): Promise<RunScope> {
    await this.authoriser.authorise(tx, actor, REPORT_READ);
    const definition = isReportCode(code) ? (await this.store.definitions(tx)).find((d) => d.code === code) : undefined;
    if (definition === undefined) throw new NotFoundError(`report ${code}`);
    const read = reportParameters(definition.code, raw, toBusinessDate(this.clock.now()));
    if (!read.ok) {
      if (read.error.kind === 'PERIOD') throw new ReportPeriodInvalidError(read.error.rules);
      throw new ValidationFailedError(read.error.message, [{ field: read.error.field, code: 'INVALID', message: read.error.message }]);
    }
    const branchId = 'branchId' in read.value ? read.value.branchId : undefined;
    await this.authoriser.authorise(tx, actor, definition.permissionCode, branchId === undefined ? {} : { branchId });
    if (definition.code === 'CUSTOMER_LIST') await this.authoriser.authorise(tx, actor, CUSTOMER_READ);
    if (!definition.formats.includes(format)) {
      const message = `${definition.code} answers ${definition.formats.join(' or ')} only; its screen is its own operation`;
      throw new ValidationFailedError(message, [{ field: '/format', code: 'INVALID', message }]);
    }
    if (format !== 'SCREEN') await this.authoriser.authorise(tx, actor, definition.exportPermissionCode, branchId === undefined ? {} : { branchId });
    // Whole branches where the caller holds both the report read and the report's own permission (ADR-0017).
    const whole = async (permission: string) => new Set((await this.authoriser.scopes(tx, actor!, permission)).filter((g) => g.locationId === null).map((g) => g.branchId));
    const reads = await whole(REPORT_READ);
    const own = await whole(definition.permissionCode);
    const branchIds = [...reads].filter((b) => own.has(b)).sort();
    if (branchId !== undefined && !branchIds.includes(branchId)) throw new ForbiddenError(`${definition.code} at ${branchId}: no whole-branch grant`);
    const scoped = branchId === undefined ? branchIds : [branchId];
    return { definition, parameters: read.value, branchIds: scoped, investorBranchIds: await this.investorBranchesIn(tx, actor!, definition.code, scoped) };
  }

  private async runView(tx: Transaction, run: RunRecord, withLink: boolean): Promise<ReportRunView> {
    const createdBy = (await this.names.refs(tx, [run.actorId])).get(run.actorId) ?? { id: run.actorId, displayName: '' };
    let file: ReportRunView['file'] = null;
    if (withLink && run.fileId !== null) {
      const stored = await this.files.find(tx, run.fileId);
      if (stored !== null) {
        const link = await this.files.signedLink(tx, stored, 'rpt.report.download', REPORT_LINK_TTL_SECONDS);
        file = { url: link.url, expiresAt: link.expiresAt.toISOString() };
      }
    }
    return {
      id: run.id,
      reportCode: run.reportCode,
      parameters: run.parameters,
      format: run.format,
      status: run.status,
      rowCount: run.status === 'FAILED' ? null : run.rowCount,
      result: null,
      file,
      dataAsOf: run.dataAsOf.toISOString(),
      createdAt: run.requestedAt.toISOString(),
      createdBy,
    };
  }

  private async requestViews(tx: Transaction, requests: readonly ExportRequestRecord[]): Promise<ReportRunView[]> {
    const names = await this.names.refs(tx, [...new Set(requests.map((r) => r.requestedBy))]);
    return requests.map((r) => ({
      id: r.id,
      reportCode: r.reportCode,
      parameters: r.parameters,
      format: r.format,
      status: 'QUEUED' as const,
      rowCount: null,
      result: null,
      file: null,
      dataAsOf: r.dataAsOf.toISOString(),
      createdAt: r.requestedAt.toISOString(),
      createdBy: names.get(r.requestedBy) ?? { id: r.requestedBy, displayName: '' },
    }));
  }
}

/** Whether PostgreSQL cancelled the statement for its timeout. */
export function isTimeout(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === QUERY_CANCELED;
}

function sortedDefinitions(definitions: readonly DefinitionRecord[]): DefinitionRecord[] {
  return [...definitions].sort((a, b) => REPORT_CODES.indexOf(a.code) - REPORT_CODES.indexOf(b.code));
}

/** What a file is named and how it is shown: `purchases-2026-11-10-to-2026-11-11.xlsx`. */
export function reportFileName(code: ReportCode, parameters: Readonly<Record<string, unknown>>, format: 'PDF' | 'XLSX'): string {
  const stem = code.toLowerCase().replaceAll('_', '-');
  const day = parameters['asOf'] ?? parameters['date'];
  const span = typeof parameters['from'] === 'string' && typeof parameters['to'] === 'string' ? `-${parameters['from']}-to-${parameters['to']}` : typeof day === 'string' ? `-${day}` : '';
  return `${stem}${span}.${format === 'PDF' ? 'pdf' : FORMAT_EXTENSION.XLSX}`;
}

/** The file's bytes and content type: the same rows and totals as the screen. */
export function reportFile(definition: DefinitionRecord, parameters: Readonly<Record<string, unknown>>, result: Tabular, format: 'PDF' | 'XLSX', dataAsOf: Date): { readonly content: Buffer; readonly contentType: string } {
  if (format === 'XLSX') return { content: writeSheet('XLSX', definition.name, sheetRows(result)), contentType: FORMAT_CONTENT_TYPE.XLSX };
  const covers =
    typeof parameters['from'] === 'string'
      ? [`${String(parameters['from'])} to ${String(parameters['to'])}`]
      : typeof parameters['asOf'] === 'string'
        ? [`As of ${parameters['asOf']}`]
        : typeof parameters['date'] === 'string'
          ? [`${parameters['date']}`]
          : [];
  return { content: renderPdf(pdfLines(definition.name, [...covers, `Data as of ${dataAsOf.toISOString()}`], result)), contentType: 'application/pdf' };
}

export type { Figures };
