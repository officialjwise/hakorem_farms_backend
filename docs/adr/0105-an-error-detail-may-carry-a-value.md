# ADR-0105: An error detail may carry a value the caller needs, starting with the order a card 503 placed

- **Status:** Proposed
- **Date:** 2026-11-25
- **Session:** B12g
- **Deciders:** backend track, on the parent session's decision of 2026-11-25 on CR-065 (A-403); the owner reviews

## Context

CR-065 point 2 (the frontend's F10p): when `placeOrder` by card has placed the order but Paystack's hosted page cannot
be opened, the answer is 503 `PAYMENT_PROVIDER_UNAVAILABLE` (A-287 (d)) and names no order, so the shop cannot tell
the customer which order is waiting or track it. The parent session decided the 503's `details` carry the order's
number and its tracking token, the same token `placeOrder` would have answered. The envelope (ADR-0029, `docs/API.md`
section 10.1) gives each detail `field`, `code` and `message`: `message` is a translated sentence safe to show and
`field` a JSON pointer to an input, so neither may carry a value. Leaving it undecided means either a second envelope
shape on one operation or a value smuggled into `message`.

## Options considered

1. **A value inside `message`.** No schema change; `message` stops being a translated sentence and a client must parse
   it. Rejected.
2. **A 503 body of its own** (`PlaceOrderResult` with a 503). Breaks the one-envelope rule for every non-2xx (ADR-0029).
3. **An optional `value` on the shared `ErrorDetail`.** One new optional string, absent unless the error names a value;
   but `ErrorDetail` sits in the closure of every operation, the meat pack label operations among them, which the
   owner froze byte for byte on 2026-11-17 (`test/contract/b9/ids-barcodes.contract.spec.ts`). Rejected for that.
4. **The same envelope, with a detail that may carry a value, on the operation that needs it.** `ErrorWithValues`
   (`ErrorBodyWithValues`, `ErrorDetailWithValue`): the fields of `Error` exactly, each detail with an optional
   `value`, referenced only by `placeOrder`'s 503. One envelope on the wire; no other operation's contract moves.

## Decision

Option 4.

- `ErrorWithValues`, `ErrorBodyWithValues` and `ErrorDetailWithValue` in `contract/planned/openapi.planned.yaml`:
  `Error`'s fields exactly, `ErrorDetailWithValue.value` a string, optional, not in `required`. `placeOrder`'s 503 is
  the only response that references them (examples `orderPlaced` and `nothingPlaced`); every other response keeps
  `Error`. In code, `ErrorDetail.value` is optional in `src/platform/errors/api-error.ts`, and only SHP's error sets it.
  Contract 2.53.0, minor.
- The first and only use: SHP's `CardPageUnavailableError` (503 `PAYMENT_PROVIDER_UNAVAILABLE`), raised by
  `Checkouts.place` when `ProviderPayments.openCardPage` cannot open the page after the order committed. `details`:
  `{ field: null, code: ORDER_NO, value: <order number> }` and `{ field: null, code: TRACKING_TOKEN, value: <the tracking
  token of this answer> }`. A replay that is still 503 names the same order with the token the replay mints (as a
  replayed 201 does; every token stays valid, ADR-0074). A 503 with nothing placed is PAY's own and has no details.
- A value is never a secret of the farm. A customer's own token may be carried only to that customer, in the answer to
  their own request; it is never logged (the error is logged by type and message only, `log-scrubber.ts`), stored in
  the idempotency row (only the 201 is stored, without the token) or audited.

## Consequences

- The frontend's generated client gains three schemas used by one response; nothing it reads today changes.
- A new use of `value` is a decision recorded against this ADR (its Amendments): that operation's error response
  references `ErrorWithValues`, and its description and `docs/API.md` section 10 name the codes that carry a value.
- Forbidden: a value that is a secret of the farm, a value in `message`, a second error envelope.

## Verification

`test/integration/pay/card-payments.integration.spec.ts`, "CR-065": the 503 with the order placed names its number
and a token that tracks it, a replay the same, no log line or idempotency row holding the token; a 503 with nothing
placed has empty `details`. The contract test of every error envelope runs against the regenerated contract.
