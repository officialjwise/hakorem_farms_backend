# ADR-0113: Outbound webhooks are fanned out from the outbox, signed over time and body, sent only to a checked public address, and carry only what the integration reads

- **Status:** Proposed (the owner reviews A-437 to A-440)
- **Date:** 2026-12-01
- **Session:** B12 continued 14
- **Deciders:** backend track; the owner reviews A-437 to A-440

## Context

FR-API-008 to FR-API-010 ask for webhook endpoints an integration subscribes to event types, each delivery an HTTPS
POST with an event id, a timestamp and an HMAC-SHA-256 signature over the raw body, retried with exponential backoff to
a dead letter and redelivered by a person, and an endpoint URL refused at save and at send when it is not HTTPS or
reaches a private, loopback or link-local address (SC-19). The opener adds: written to the outbox in the business
transaction, the signing secret encrypted at rest and never logged, replay-safe for the receiver, and a payload that
carries only what the integration's scope may read. Four questions are open: where the delivery is decided and where it
is sent; how the signature and the schedule are shaped (the SRS and `docs/API.md` section 14 differ); how a server
that resolves names is kept from being pointed at itself; and what a receiver is sent.

## Options considered

1. **A webhook per event in the business transaction.** Rejected: an external call inside a transaction (FR-API-005).
2. **The outbox dispatcher calls the receiver.** The dispatcher's retry and dead letter would serve, but one slow
   receiver would hold the dispatcher's pass for every other consumer, and its schedule (OUTBOX_*) is not SA-10's.
3. **Fan out from the outbox, send from a job.** An outbox consumer (`api.webhooks`) writes one
   `api.webhook_delivery` per subscribed endpoint, in the dispatcher's transaction with its inbox row; the worker's
   `webhook-send` job claims due deliveries (SKIP LOCKED, a token and a lease), resolves and checks the address, sends
   outside any transaction, and writes the outcome while its claim holds, as NTF's message sender does.

## Decision

Option 3, with these rules.

- **Signature** (docs/API.md section 14): `X-HaKorem-Signature: t=<unix seconds>,v1=<hex>`, v1 being HMAC-SHA-256 under
  the endpoint's secret of `<t>.<raw body>`. Signing the time lets a receiver refuse a replay outside its five-minute
  window; `X-HaKorem-Event-Id` and `X-HaKorem-Delivery-Id` (stable across retries and redelivery) let it deduplicate.
  This is the SRS's "X-Signature equal to the HMAC of the body" made replay-safe (A-437).
- **Schedule** (SA-10): eight attempts; the waits after each failure are 1, 5, 30 minutes, 2 hours, then 6 hours, the
  cap, with equal jitter of a quarter; the eighth failure is `DEAD` and publishes `api.WebhookDeliveryDead`; an
  endpoint whose last 20 deliveries died is set `DISABLED_FAILING`. `docs/API.md`'s 12- and 24-hour steps exceed the
  SRS's cap and are dropped (A-437). Any 2xx within 10 seconds is success; a redirect is not followed.
- **Address checks** (SC-19): the URL is `https://`, has no user name or password, names a host of more than one
  label, and every address the host resolves to is public (loopback, private and shared, link-local, unique-local,
  multicast, unspecified and reserved addresses refused; an IPv4 address carried in IPv6 judged as itself). Checked
  when saved (resolved before the transaction, after the caller is authorised) and again at every send; the transport
  connects to the address that was checked and to nothing else, with the URL's host as Host header and TLS name. A
  send-time refusal (DNS rebinding) sends nothing, disables the endpoint and is audited (abuse case 80).
- **What is sent** (A-438): a catalogue of subscribable events, each with the permission the integration must hold over
  the whole of the event's branch (or anywhere, for an event of no branch) and the fields a receiver is sent. A
  subscription is refused unless each type is readable at every branch the integration reaches; the fan-out and the
  sender check again, so a narrowed scope stops what is queued. The body is the envelope without `actorId`,
  `correlationId` and `causationId`.
- **Secret:** 32 random bytes, `whsec_` and base64url, answered once (a replay of the creation is 422
  `WEBHOOK_SECRET_SHOWN_ONCE`), sealed with a data key of its own under the key ring (ADR-0022), never changed (a new
  secret is a new endpoint), opened only by the sender to sign.
- **Ports:** the resolver (`AddressResolver`) and the transport (`WebhookTransport`) are adapter ports of the API module
  (FR-API-011's shape), not inter-module ports; MODULE_BOUNDARIES section 6 is unchanged.

## Consequences

- A receiver that is slow or down delays only its own endpoint's deliveries; the first endpoint that does not answer in
  a pass has the rest of its deliveries handed back for the next pass (the circuit).
- Each refused URL (at save and at send), each refused subscription, each endpoint saved and each redelivery is an
  audit row the daily exception report reads (abuse cases 80 to 82).
- Every business event of a catalogue type now has an `api.webhooks` outbox delivery, delivered quickly when no
  endpoint subscribes.
- The accounting export (FR-API-012) is not part of this decision; it moves to B12 continued 15 (A-441).
