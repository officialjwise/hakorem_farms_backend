import type { Transaction } from '../../../platform/database/unit-of-work';
import type { SalesTotal, StockLineCheck } from '../domain/facts';

export const FACT_STORE = Symbol('FACT_STORE');

/** A line of a day's stock position as it is written. */
export interface StockPositionLine {
  readonly branchId: string;
  readonly locationId: string;
  readonly productId: string;
  readonly stockUnitId: string | null;
  readonly onHandQty: string;
  readonly onHandWeightKg: string;
  readonly valuePesewas: bigint;
  readonly ageDays: number | null;
  readonly daysToExpiry: number | null;
}

/** RPT's reporting facts (migration 0391), written only through their functions; the module of record read beside them. */
export interface FactStore {
  /** The sales facts of the orders and the business dates named (both null: every one) made again from ORD's view. */
  refreshSales(tx: Transaction, orderIds: readonly string[] | null, dates: readonly string[] | null): Promise<number>;
  /** The projected daily sales totals over the days. */
  projectedSales(tx: Transaction, from: string, to: string): Promise<SalesTotal[]>;
  /** ORD's own daily totals of completed sales over the same days (ord.pub_completed_sale). */
  recordedSales(tx: Transaction, from: string, to: string): Promise<SalesTotal[]>;
  /** Whether a day's stock position has been taken. */
  hasClose(tx: Transaction, date: string): Promise<boolean>;
  /** Every branch with a published stock line. */
  stockBranches(tx: Transaction): Promise<string[]>;
  /** The weight on hand of every published line, keyed by location, product and stock unit. */
  stockWeights(tx: Transaction): Promise<Map<string, string>>;
  /** When the last movement the database holds was recorded, to the microsecond as PostgreSQL writes it, or null. */
  ledgerMark(tx: Transaction): Promise<string | null>;
  /** A day's stock position, once: 0 lines written when it was taken already. */
  putClose(tx: Transaction, close: { readonly date: string; readonly takenAt: Date; readonly mark: string | null; readonly lines: readonly StockPositionLine[] }): Promise<{ readonly taken: boolean; readonly lines: number }>;
  /** Each line of each close over the days, with the ledger's quantity there summed up to the close's mark. */
  stockChecks(tx: Transaction, from: string, to: string): Promise<StockLineCheck[]>;
  /** The projector's position, for the health endpoint's lag. */
  checkpoint(tx: Transaction, projector: string, message: { readonly id: string; readonly recordedAt: Date } | null, at: Date, rebuilt: boolean): Promise<void>;
}
