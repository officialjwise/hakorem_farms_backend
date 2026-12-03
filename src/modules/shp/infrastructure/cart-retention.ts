import type { Transaction } from '../../../platform/database/unit-of-work';
import type { RetentionTarget } from '../../../platform/privacy/personal-data';

/**
 * SHP's retention target for `CART` (ADR-0122, DATA_CLASSIFICATION DC-23: carts are `WORK`, purged after their period
 * from the last change). Every cart unchanged since the cutoff and not under a live checkout loses its lines; one that
 * nothing else names is deleted, and one a checkout or an abandoned-cart reminder still names (both kept for their own
 * periods) stays as an empty shell with its contact phone cleared. Returns the carts purged. Never a checkout, a
 * reminder or any other row.
 */
export class CartRetention implements RetentionTarget {
  readonly category = 'CART';
  readonly action = 'PURGE' as const;

  async applyIn(tx: Transaction, cutoff: Date): Promise<number> {
    const { rows } = await tx.query<{ id: string; named: boolean; phone: boolean }>(
      `SELECT c.id,
              EXISTS (SELECT 1 FROM shp.checkout_session s WHERE s.cart_id = c.id)
                OR EXISTS (SELECT 1 FROM shp.abandoned_cart_notice n WHERE n.cart_id = c.id) AS named,
              c.contact_phone_e164 IS NOT NULL AS phone
         FROM shp.cart c
        WHERE c.updated_at < $1
          AND NOT EXISTS (SELECT 1 FROM shp.checkout_session s WHERE s.cart_id = c.id AND s.status IN ('STARTED', 'AWAITING_PAYMENT'))
          AND (c.contact_phone_e164 IS NOT NULL
               OR EXISTS (SELECT 1 FROM shp.cart_line l WHERE l.cart_id = c.id)
               OR NOT (EXISTS (SELECT 1 FROM shp.checkout_session s WHERE s.cart_id = c.id)
                       OR EXISTS (SELECT 1 FROM shp.abandoned_cart_notice n WHERE n.cart_id = c.id)))
        ORDER BY c.id FOR UPDATE OF c`,
      [cutoff],
    );
    if (rows.length === 0) return 0;
    const ids = rows.map((r) => r.id);
    await tx.query('DELETE FROM shp.cart_line WHERE cart_id = ANY($1::uuid[])', [ids]);
    await tx.query('DELETE FROM shp.cart WHERE id = ANY($1::uuid[])', [rows.filter((r) => !r.named).map((r) => r.id)]);
    const shells = rows.filter((r) => r.named && r.phone).map((r) => r.id);
    if (shells.length > 0) await tx.query('UPDATE shp.cart SET contact_phone_e164 = NULL, version = version + 1 WHERE id = ANY($1::uuid[])', [shells]);
    return rows.length;
  }
}
