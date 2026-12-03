import { currentActor } from '../../../platform/context/request-context';
import type { Transaction } from '../../../platform/database/unit-of-work';
import type { RetentionTarget } from '../../../platform/privacy/personal-data';

/**
 * NTF's retention target for `NOTIFICATION_BODY` (ADR-0122, DATA_CLASSIFICATION DC-29: the body is kept 12 months,
 * then removed; the message record stays for its own period). Clears the rendered body of every message created and
 * last changed before the cutoff that is no longer waiting to be sent; migration 0421 lets the body go from a value to
 * NULL and nowhere else (L-3). The retention job is the only caller. A failed message whose body is gone can no longer
 * be retried (`BODY_REMOVED`). Returns the messages cleared.
 */
export class MessageBodyRetention implements RetentionTarget {
  readonly category = 'NOTIFICATION_BODY';
  readonly action = 'PURGE' as const;

  async applyIn(tx: Transaction, cutoff: Date): Promise<number> {
    const actor = currentActor();
    if (actor === undefined) throw new Error('the message body retention runs inside the scheduler, never without an actor');
    const { rowCount } = await tx.query(
      `UPDATE ntf.message SET rendered_body = NULL, updated_by = $2, version = version + 1
        WHERE rendered_body IS NOT NULL AND created_at < $1 AND updated_at < $1 AND status IN ('SENT', 'DELIVERED', 'FAILED', 'SUPPRESSED')`,
      [cutoff, actor.principalId],
    );
    return rowCount ?? 0;
  }
}
