# ADR-0111: A payment and a check show the approval waiting on them, by role and never by person

- **Status:** Proposed (the owner reviews A-429 and A-430)
- **Date:** 2026-12-01
- **Session:** B12 continued 12
- **Deciders:** backend track; the owner reviews A-429 and A-430

## Context

CR-067 (the owner, 2026-12-01, after the frontend's F10r): staff ask for a payment's reversal or a check's resolution,
reload the page, see nothing waiting, and ask again. `reversePayment` and `resolveReconciliationBreak` answer
202 `ApprovalPending` once; `Payment` and `ReconciliationBreak` never say a request waits. The approval inbox
(`listApprovals`) needs `iam.approval.read`, which a Cashier or a Sales person reading payments does not hold, and
filters by kind and status, not by subject. A confirmation's subject is the check's `BREAK_RESOLUTION`, never the
payment, so the payment page cannot find it there at all. The request asks for the field on both reads, sent to every
caller who may read the record, with no new permission, naming who may decide it by role and never by person.

IAM owns the approvals (ADR-0017); PAY may read IAM only through its `index.ts`, additively (lane rules, the parent
session's brief). PAY already keeps its own record of each request: `pay.payment_reversal` and `pay.break_resolution`
carry the status `PENDING_APPROVAL` and the approval's id.

## Options considered

1. **A `subjectId` filter on `listApprovals` and a role list on `ApprovalRequest`** (CR-067 point 4). A second call
   for every page, and it needs `iam.approval.read`, so the Cashier would still see nothing: refused by the request's
   own preference.
2. **`pendingApproval` on both reads, from a new IAM read by subject.** PAY finds its waiting reversal and resolutions
   in its own tables, asks IAM through its door for the PENDING request of the kind on each subject, and IAM answers
   it with the permission its policy names at the branch and the codes of the roles that hold it there.
3. **Copy the approval's fields into PAY's own rows.** A second copy of IAM's facts that drifts on expiry and on
   cancellation by the maker (which PAY only hears through its handler): refused.

## Decision

Option 2.

- **IAM, additive:** `Approvals.waitingOnSubjectsIn(tx, kind, subjectIds)` answers, per subject, the request still
  PENDING (one at most, by the partial unique key) as `WaitingApproval`: its id, kind, summary, amount, requester (a
  `PrincipalRef`), when asked, its expiry, `status` `PENDING` or `EXPIRED` by the inbox's own rule (`shownStatus`),
  and `waitsOn`: the policy's approver permission at the branch, the sorted codes of the live roles that hold it
  through a current branch-wide grant at the branch of an active person **other than the requester** (A-429), and
  `requesterCanDecide: false`. It reads, it authorises nothing, and it changes no existing function's answer.
- **PAY, additive:** `PendingApprovals` reads the waiting reversals (`pay.payment_reversal`) and resolutions
  (`pay.break_resolution`, with the break's payment) unlocked, asks IAM by subject, and maps each to the contract's
  `PendingApproval` with its `action`: `REVERSE_NOT_RECEIVED` for `MOBILE_MONEY_NOT_RECEIVED`, `REVERSE_OTHER` for any
  other reason, `CONFIRM_RECEIVED` for `VERIFIED`, `HOLD_IN_SUSPENSE` for `UNIDENTIFIED_RECEIPT`, `RESOLVE` for `NONE`.
  A record shows its own first (a payment's reversal, a check's resolution), else the oldest about it (A-429).
- **Every read of the shapes answers it.** `Payment` and `ReconciliationBreak` carry `pendingApproval`, required and
  nullable, so every operation that answers them (the gets, the lists, `recordPayment`, `allocatePayment` and the rest)
  sends it. The caller's read is authorised first, as before; the field needs no further permission.
  `approvalRequestId` opens the request with `getApproval` only for a holder of `iam.approval.read`, unchanged.
- **Expiry.** A PAY request carries no expiry today (A-430): it reads `PENDING` until decided or cancelled. The read
  answers `EXPIRED` for any request past a stored `expiresAt`, so a policy that later sets one needs no change here.

## Consequences

- The console shows a lasting "waits for approval" notice on both pages after a reload, with no second call.
- A Cashier learns that a request waits, its summary, its amount and who asked (as the payment itself already shows
  who took it), never who may decide it by name. The summary and amount are the request's own; a payment reader could
  already read the payment's amount.
- Two to four more reads per page of payments or checks (each one key lookup); the lists stay one round trip.
- Contract 2.59.0, minor: one required, nullable field on two response shapes, two new component schemas.

## Verification

- `test/integration/pay/pending-approval.integration.spec.ts`: a waiting reversal on the payment (every reader) and
  on a check about it; a waiting resolution on the check and on its payment; each record's own first when both wait;
  null once approved, rejected or cancelled; `EXPIRED` past `expiresAt`; the role codes exclude the requester's; a
  Cashier and a Sales person see the field and are refused the request (403).
- `test/integration/pos/unverified-clearing.integration.spec.ts`: a waiting confirmation (`CONFIRM_RECEIVED`) on the
  check and on its payment, null once approved.
- `src/modules/pay/domain/pending-approval.spec.ts` (100 percent): the actions and which approval a record shows.
- `test/contract/b12c12/pending-approval.contract.spec.ts`: both shapes, null and waiting, and their pages.
