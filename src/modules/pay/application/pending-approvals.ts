import type { Transaction } from '../../../platform/database/unit-of-work';
import type { Approvals, WaitingApproval } from '../../iam';
import { firstWaiting, REVERSAL_APPROVAL_KIND, RESOLUTION_APPROVAL_KIND, resolutionAction, reversalAction, type PendingAction } from '../domain/pending-approval';
import { jsonPesewas as json } from '../domain/tender';
import type { PaymentStore } from './payment-store';
import type { ReconciliationStore } from './reconciliation-store';

/** The contract's `PendingApproval` (CR-067). */
export interface PendingApprovalView {
  readonly approvalRequestId: string;
  readonly kind: 'PAYMENT_REVERSAL' | 'RECONCILIATION_BREAK';
  readonly status: 'PENDING' | 'EXPIRED';
  readonly action: PendingAction;
  readonly summary: string;
  readonly amountPesewas: number | null;
  readonly currency: 'GHS';
  readonly requestedBy: { readonly id: string; readonly displayName: string };
  readonly requestedAt: string;
  readonly expiresAt: string | null;
  readonly waitsOn: { readonly permission: string | null; readonly roleCodes: readonly string[]; readonly requesterCanDecide: false };
}

interface Shown {
  readonly id: string;
  readonly requestedAt: Date;
  readonly view: PendingApprovalView;
}

function shown(approval: WaitingApproval, kind: PendingApprovalView['kind'], action: PendingAction): Shown {
  return {
    id: approval.id,
    requestedAt: approval.requestedAt,
    view: {
      approvalRequestId: approval.id,
      kind,
      status: approval.status,
      action,
      summary: approval.summary,
      amountPesewas: approval.amountPesewas === null ? null : json(approval.amountPesewas),
      currency: 'GHS',
      requestedBy: approval.requestedBy,
      requestedAt: approval.requestedAt.toISOString(),
      expiresAt: approval.expiresAt?.toISOString() ?? null,
      waitsOn: { permission: approval.waitsOn.permission, roleCodes: approval.waitsOn.roleCodes, requesterCanDecide: false },
    },
  };
}

/**
 * A payment's and a check's waiting approval (CR-067, A-429, A-430): a reversal of the payment (`PAYMENT_REVERSAL`,
 * its subject the payment) and a resolution of a check (`RECONCILIATION_BREAK`, its subject the resolution), read from
 * PAY's own records and from IAM by subject through its door. A record shows its own first, else the oldest about it.
 * Read only, inside the caller's transaction, after the caller's read is authorised: it authorises nothing, and
 * `approvalRequestId` still opens only for `iam.approval.read`.
 */
export class PendingApprovals {
  constructor(
    private readonly payments: PaymentStore,
    private readonly reconciliation: ReconciliationStore,
    private readonly approvals: Approvals,
  ) {}

  /** Each payment's waiting approval: its reversal, else the oldest resolution of a check about it; null when nothing waits. */
  async ofPaymentsIn(tx: Transaction, paymentIds: readonly string[]): Promise<Map<string, PendingApprovalView | null>> {
    const { reversals, resolutions } = await this.waiting(tx, [], paymentIds);
    return new Map(paymentIds.map((id) => [id, firstWaiting(reversals.get(id), resolutions.filter((r) => r.paymentId === id).map((r) => r.shown))?.view ?? null]));
  }

  /** Each check's waiting approval: its resolution, else its payment's reversal; null when nothing waits. */
  async ofBreaksIn(tx: Transaction, breaks: readonly { readonly id: string; readonly paymentId: string | null }[]): Promise<Map<string, PendingApprovalView | null>> {
    const { reversals, resolutions } = await this.waiting(tx, breaks.map((b) => b.id), breaks.flatMap((b) => (b.paymentId === null ? [] : [b.paymentId])));
    return new Map(
      breaks.map((b) => {
        const reversal = b.paymentId === null ? undefined : reversals.get(b.paymentId);
        return [b.id, firstWaiting(resolutions.find((r) => r.breakId === b.id)?.shown, reversal === undefined ? [] : [reversal])?.view ?? null];
      }),
    );
  }

  private async waiting(tx: Transaction, breakIds: readonly string[], paymentIds: readonly string[]): Promise<{ reversals: Map<string, Shown>; resolutions: { breakId: string; paymentId: string | null; shown: Shown }[] }> {
    const reversalRows = paymentIds.length === 0 ? [] : await this.payments.pendingReversalsOf(tx, paymentIds);
    const resolutionRows = breakIds.length === 0 && paymentIds.length === 0 ? [] : await this.reconciliation.pendingResolutionsAbout(tx, breakIds, paymentIds);
    const reversalApprovals = await this.approvals.waitingOnSubjectsIn(tx, REVERSAL_APPROVAL_KIND, reversalRows.map((r) => r.paymentId));
    const resolutionApprovals = await this.approvals.waitingOnSubjectsIn(tx, RESOLUTION_APPROVAL_KIND, resolutionRows.map((r) => r.id));
    const reversals = new Map<string, Shown>();
    for (const r of reversalRows) {
      const approval = reversalApprovals.get(r.paymentId);
      if (approval !== undefined) reversals.set(r.paymentId, shown(approval, REVERSAL_APPROVAL_KIND, reversalAction(r.reasonCode)));
    }
    const resolutions = resolutionRows.flatMap((r) => {
      const approval = resolutionApprovals.get(r.id);
      return approval === undefined ? [] : [{ breakId: r.breakId, paymentId: r.paymentId, shown: shown(approval, RESOLUTION_APPROVAL_KIND, resolutionAction(r.posting)) }];
    });
    return { reversals, resolutions };
  }
}
