import type { Transaction } from '../../../platform/database/unit-of-work';
import { balanceLineKey } from '../../inv';
import type { FactStore, StockPositionLine } from '../application/fact-store';
import type { SalesTotal, StockLineCheck } from '../domain/facts';

interface TotalRow {
  day: string;
  branch_id: string;
  channel: string;
  sales: number;
  gross: string;
}

const totalOf = (r: TotalRow): SalesTotal => ({ date: r.day, branchId: r.branch_id, channel: r.channel, sales: r.sales, grossPesewas: BigInt(r.gross) });

/**
 * RPT's reporting facts (migration 0391) on the application's or the worker's connection. They are written only
 * through `rpt.refresh_sale_facts` and `rpt.put_stock_close`; the modules of record are read through their published
 * views (`ord.pub_completed_sale`, `inv.pub_stock_on_hand`, `inv.pub_movement`), never their tables.
 */
export class PgFactStore implements FactStore {
  async refreshSales(tx: Transaction, orderIds: readonly string[] | null, dates: readonly string[] | null): Promise<number> {
    const { rows } = await tx.query<{ n: number }>('SELECT rpt.refresh_sale_facts($1::uuid[], $2::date[]) AS n', [orderIds === null ? null : [...orderIds], dates === null ? null : [...dates]]);
    return rows[0]!.n;
  }

  async projectedSales(tx: Transaction, from: string, to: string): Promise<SalesTotal[]> {
    const { rows } = await tx.query<TotalRow>(
      `SELECT to_char(f.business_date, 'YYYY-MM-DD') AS day, f.branch_id, f.channel, count(*)::int AS sales, sum(f.gross_pesewas)::text AS gross
         FROM rpt.sale_fact f
        WHERE f.business_date BETWEEN $1::date AND $2::date
        GROUP BY f.business_date, f.branch_id, f.channel`,
      [from, to],
    );
    return rows.map(totalOf);
  }

  async recordedSales(tx: Transaction, from: string, to: string): Promise<SalesTotal[]> {
    const { rows } = await tx.query<TotalRow>(
      `SELECT to_char(s.business_date, 'YYYY-MM-DD') AS day, s.branch_id, s.channel, count(*)::int AS sales, sum(s.gross_pesewas)::text AS gross
         FROM ord.pub_completed_sale s
        WHERE s.completed_at >= ($1::date::timestamp AT TIME ZONE 'Africa/Accra') AND s.completed_at < (($2::date + 1)::timestamp AT TIME ZONE 'Africa/Accra')
        GROUP BY s.business_date, s.branch_id, s.channel`,
      [from, to],
    );
    return rows.map(totalOf);
  }

  async hasClose(tx: Transaction, date: string): Promise<boolean> {
    const { rows } = await tx.query('SELECT 1 FROM rpt.stock_close WHERE as_of_date = $1::date', [date]);
    return rows.length > 0;
  }

  async stockBranches(tx: Transaction): Promise<string[]> {
    const { rows } = await tx.query<{ branch_id: string }>('SELECT DISTINCT b.branch_id FROM inv.pub_stock_on_hand b ORDER BY b.branch_id');
    return rows.map((r) => r.branch_id);
  }

  async stockWeights(tx: Transaction): Promise<Map<string, string>> {
    const { rows } = await tx.query<{ product_id: string; stock_unit_id: string | null; location_id: string; weight: string }>(
      'SELECT b.product_id, b.stock_unit_id, b.location_id, b.on_hand_weight_kg::text AS weight FROM inv.pub_stock_on_hand b',
    );
    return new Map(rows.map((r) => [balanceLineKey({ locationId: r.location_id, productId: r.product_id, stockUnitId: r.stock_unit_id }), r.weight] as const));
  }

  async ledgerMark(tx: Transaction): Promise<string | null> {
    // As text, to the microsecond: a JavaScript Date would drop the last three digits and lose the last movement.
    const { rows } = await tx.query<{ mark: string | null }>('SELECT max(m.recorded_at)::text AS mark FROM inv.pub_movement m');
    return rows[0]?.mark ?? null;
  }

  async putClose(tx: Transaction, close: { readonly date: string; readonly takenAt: Date; readonly mark: string | null; readonly lines: readonly StockPositionLine[] }): Promise<{ readonly taken: boolean; readonly lines: number }> {
    if (await this.hasClose(tx, close.date)) return { taken: false, lines: 0 };
    const lines = close.lines.map((l) => ({
      branch_id: l.branchId,
      location_id: l.locationId,
      product_ref: l.productId,
      stock_unit_ref: l.stockUnitId,
      on_hand_qty: l.onHandQty,
      on_hand_weight_kg: l.onHandWeightKg,
      value_pesewas: l.valuePesewas.toString(),
      age_days: l.ageDays,
      days_to_expiry: l.daysToExpiry,
    }));
    const { rows } = await tx.query<{ n: number }>('SELECT rpt.put_stock_close($1::date, $2, $3::timestamptz, $4::jsonb) AS n', [close.date, close.takenAt, close.mark, JSON.stringify(lines)]);
    return { taken: true, lines: rows[0]!.n };
  }

  async stockChecks(tx: Transaction, from: string, to: string): Promise<StockLineCheck[]> {
    // Each leg into the line's location adds, each leg out of it takes away, up to the last movement the close saw.
    const { rows } = await tx.query<{ day: string; branch_id: string; location_id: string; product_ref: string; stock_unit_ref: string | null; projected: string; ledger: string }>(
      `SELECT to_char(f.as_of_date, 'YYYY-MM-DD') AS day, f.branch_id, f.location_id, f.product_ref, f.stock_unit_ref, f.on_hand_qty::text AS projected,
              COALESCE((SELECT sum(CASE WHEN m.to_location_id = f.location_id THEN m.qty_base ELSE 0 END)
                             - sum(CASE WHEN m.from_location_id = f.location_id THEN m.qty_base ELSE 0 END)
                          FROM inv.pub_movement m
                         WHERE m.product_id = f.product_ref AND m.stock_unit_id IS NOT DISTINCT FROM f.stock_unit_ref
                           AND (m.to_location_id = f.location_id OR m.from_location_id = f.location_id)
                           AND m.recorded_at <= c.ledger_mark), 0)::text AS ledger
         FROM rpt.stock_position_fact f
         JOIN rpt.stock_close c ON c.as_of_date = f.as_of_date
        WHERE f.as_of_date BETWEEN $1::date AND $2::date`,
      [from, to],
    );
    return rows.map((r) => ({ date: r.day, branchId: r.branch_id, locationId: r.location_id, productId: r.product_ref, stockUnitId: r.stock_unit_ref, projectedQty: r.projected, ledgerQty: r.ledger }));
  }

  async checkpoint(tx: Transaction, projector: string, message: { readonly id: string; readonly recordedAt: Date } | null, at: Date, rebuilt: boolean): Promise<void> {
    await tx.query(
      `INSERT INTO rpt.projection_checkpoint (projector, last_message_id, last_processed_at, last_recorded_at, rebuilt_at)
       VALUES ($1, $2, $3, $4, CASE WHEN $5 THEN $3::timestamptz END)
       ON CONFLICT (projector) DO UPDATE
          SET last_message_id = COALESCE(EXCLUDED.last_message_id, rpt.projection_checkpoint.last_message_id),
              last_processed_at = EXCLUDED.last_processed_at,
              last_recorded_at = GREATEST(EXCLUDED.last_recorded_at, rpt.projection_checkpoint.last_recorded_at),
              rebuilt_at = COALESCE(EXCLUDED.rebuilt_at, rpt.projection_checkpoint.rebuilt_at)`,
      [projector, message?.id ?? null, at, message?.recordedAt ?? null, rebuilt],
    );
  }
}
