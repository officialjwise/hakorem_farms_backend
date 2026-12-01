import { createUuidV7Generator, Quantity, toBusinessDate, type Clock } from '@hakorem/kernel';
import type { Logger } from 'pino';
import type { Transaction, UnitOfWork } from '../../../platform/database/unit-of-work';
import type { AsyncConsumer, DomainEvents, EventEnvelope } from '../../../platform/events/domain-events';
import { balanceLineKey, valueBalanceLines } from '../../inv';
import { ageOn, daysToExpiry, driftWindow, salesDrift, stockDrift, sumPesewas, type Difference } from '../domain/facts';
import { addDays } from '../domain/dashboard';
import type { ProjectionDriftDetected } from '../events';
import type { FactStore, StockPositionLine } from './fact-store';
import type { ReportSource } from './report-store';

export const REPORTING_FACTS = 'rpt.reporting-facts';
export const PROJECTION_DRIFT_DETECTED = 'rpt.ProjectionDriftDetected';
/**
 * Every event that can change ORD's completed sales: a sale completed at the counter, on collection or on delivery, a
 * delivered or collected order completed when its document is settled (a payment cleared, a deposit allocated, a
 * credit note issued), and a void. Each names its order or its day.
 */
export const SALES_EVENTS = ['ord.OrderCompleted', 'ord.OrderCollected', 'ord.OrderDelivered', 'ord.OrderVoided', 'pay.PaymentCleared', 'pay.DepositAllocated', 'bil.CreditNoteIssued'] as const;
/** At most this many differences are listed on one event; all are counted. */
const LISTED_DIFFERENCES = 20;

export interface DriftReport {
  readonly from: string;
  readonly to: string;
  readonly sales: { readonly differences: number; readonly projected: string; readonly ofRecord: string };
  readonly stock: { readonly differences: number; readonly projected: string; readonly ofRecord: string };
  readonly drifted: boolean;
}

/**
 * The reporting facts (FR-RPT-009, FR-RPT-010, ADR-0023, ADR-0108). The daily sales totals are `rpt.sale_fact`, one row
 * per completed sale, written only by `rpt.refresh_sale_facts` from ORD's published completed sales, so the consumer,
 * a redelivery and a rebuild run the same statement: the consumer for the order and the day an event names, a rebuild
 * for every sale. The daily stock position is taken once per business date by the nightly job, as inventory values
 * each line (`valueBalanceLines`, the stock report's own), with the last movement the ledger had recorded (A-418). The
 * nightly comparison sets the facts of the last 92 days against their modules of record and, on any difference,
 * publishes `rpt.ProjectionDriftDetected` with both figures, logs it and corrects nothing.
 */
export class ReportingFacts {
  private readonly nextId: () => string;

  constructor(
    private readonly uow: UnitOfWork,
    private readonly store: FactStore,
    private readonly source: ReportSource,
    private readonly events: DomainEvents,
    private readonly clock: Clock,
    private readonly logger: Logger,
  ) {
    this.nextId = createUuidV7Generator(clock);
  }

  /** The asynchronous projector: one delivery per event, idempotent (a refresh replaces the rows of its keys). */
  readonly consumer: AsyncConsumer = {
    name: REPORTING_FACTS,
    eventTypes: SALES_EVENTS,
    isolation: 'serializable',
    handle: async (tx, event) => {
      await this.project(tx, event);
      await this.store.checkpoint(tx, REPORTING_FACTS, { id: event.id, recordedAt: event.recordedAt }, this.clock.now(), false);
    },
  };

  async project(tx: Transaction, event: EventEnvelope): Promise<void> {
    const orderId = (event.payload as Readonly<Record<string, unknown>>)['orderId'];
    await this.store.refreshSales(tx, typeof orderId === 'string' ? [orderId] : [], [toBusinessDate(event.occurredAt)]);
  }

  /** The sales facts rebuilt from ORD's published completed sales (FR-RPT-010: every projection can be rebuilt). */
  rebuild(): Promise<{ readonly sales: number }> {
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      const sales = await this.store.refreshSales(tx, null, null);
      await this.store.checkpoint(tx, REPORTING_FACTS, null, this.clock.now(), true);
      return { sales };
    });
  }

  /**
   * A business date's stock position, once (A-418): every published line at every branch, valued as inventory values
   * it, with its weight, age and days to expiry on that day, and the last movement recorded, all read in one snapshot.
   */
  closeStock(date: string): Promise<{ readonly taken: boolean; readonly lines: number }> {
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      if (await this.store.hasClose(tx, date)) return { taken: false, lines: 0 };
      const mark = await this.store.ledgerMark(tx);
      const stock = await this.source.stock(tx, await this.store.stockBranches(tx));
      const weights = await this.store.stockWeights(tx);
      const units = new Map(stock.units.map((u) => [u.stockUnitId, u] as const));
      const values = valueBalanceLines(
        stock.pools,
        stock.balances.map((b) => ({ ...b, unitBranchId: b.stockUnitId === null ? null : (units.get(b.stockUnitId)?.branchId ?? null) })),
      );
      const lines: StockPositionLine[] = stock.balances.map((b) => {
        const unit = b.stockUnitId === null ? undefined : units.get(b.stockUnitId);
        return {
          branchId: b.branchId,
          locationId: b.locationId,
          productId: b.productId,
          stockUnitId: b.stockUnitId,
          onHandQty: Quantity.parse(b.onHandQty).toDecimalString(),
          onHandWeightKg: Quantity.parse(weights.get(balanceLineKey(b)) ?? '0').toDecimalString(),
          valuePesewas: values.get(balanceLineKey(b))!.value.pesewas,
          ageDays: unit === undefined ? null : ageOn(unit.producedOn ?? unit.firstMovementOn, date),
          daysToExpiry: unit === undefined ? null : daysToExpiry(unit.expiresOn, date),
        };
      });
      return this.store.putClose(tx, { date, takenAt: this.clock.now(), mark, lines });
    });
  }

  /** FR-RPT-010: the facts of the window ending yesterday against their modules of record; nothing is corrected. */
  compare(today: string): Promise<DriftReport> {
    const window = driftWindow(today);
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      const sales = salesDrift(await this.store.projectedSales(tx, window.from, window.to), await this.store.recordedSales(tx, window.from, window.to));
      const stock = stockDrift(await this.store.stockChecks(tx, window.from, window.to));
      const salesFigures = await this.publishIn(tx, 'rpt.sale_fact', 'PESEWAS', window, sales);
      const stockFigures = await this.publishIn(tx, 'rpt.stock_position_fact', 'QTY', window, stock);
      return { ...window, sales: salesFigures, stock: stockFigures, drifted: sales.length + stock.length > 0 };
    });
  }

  /** The nightly job: yesterday's stock position taken, then the comparison (ADR-0067: the dates from the clock). */
  async nightly(): Promise<{ readonly stockLines: number; readonly drifted: boolean }> {
    const today = toBusinessDate(this.clock.now());
    const close = await this.closeStock(addDays(today, -1));
    const report = await this.compare(today);
    return { stockLines: close.lines, drifted: report.drifted };
  }

  private async publishIn(
    tx: Transaction,
    projection: ProjectionDriftDetected['projection'],
    measure: ProjectionDriftDetected['measure'],
    window: { readonly from: string; readonly to: string },
    differences: readonly Difference[],
  ): Promise<{ readonly differences: number; readonly projected: string; readonly ofRecord: string }> {
    const total = (pick: (d: Difference) => string) =>
      measure === 'PESEWAS' ? sumPesewas(differences.map(pick)).toString() : differences.reduce((sum, d) => sum.plus(Quantity.parse(pick(d))), Quantity.parse('0')).toDecimalString();
    const figures = { differences: differences.length, projected: total((d) => d.projected), ofRecord: total((d) => d.ofRecord) };
    if (differences.length === 0) return figures;
    const payload: ProjectionDriftDetected = {
      projection,
      from: window.from,
      to: window.to,
      measure,
      projectedTotal: figures.projected,
      ofRecordTotal: figures.ofRecord,
      differenceCount: differences.length,
      differences: differences.slice(0, LISTED_DIFFERENCES),
    };
    await this.events.publish<ProjectionDriftDetected>(tx, { type: PROJECTION_DRIFT_DETECTED, subjectType: 'ReportingProjection', subjectId: this.nextId(), occurredAt: this.clock.now(), payload });
    this.logger.error({ projection, from: window.from, to: window.to, differenceCount: differences.length, projectedTotal: figures.projected, ofRecordTotal: figures.ofRecord }, 'a reporting fact does not match its module of record: nothing was corrected');
    return figures;
  }
}
