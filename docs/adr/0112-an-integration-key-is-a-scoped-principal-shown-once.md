# ADR-0112: An integration's key is a principal scoped by role grants, shown once, and taken where the contract lists it

- **Status:** Proposed (the owner reviews A-432 to A-436)
- **Date:** 2026-12-01
- **Session:** B12 continued 13
- **Deciders:** backend track; the owner reviews A-432 to A-436

## Context

FR-API-007 asks for integrations with API keys: scoped permissions (the key is a principal with role grants, ADR-0016),
an expiry, a per-key rate limit, shown once and kept only as a SHA-256, rotation with a grace and immediate
revocation, 429 past the limit. Since B3 a bearer token has answered 401 (A-084). The B1 contract lists `apiKey` beside
`staffSession` on 539 of the 616 built operations, and the opener asks that a key with too wide a scope be refused and
that a key never reach a log line, an audit row, an outbox payload or a trace. Three questions are open: which
operations a key may call, how wide a key's scope may be, and how a key shown once survives an idempotent replay.

## Options considered

1. **Opt-in per operation.** A route takes a key only when it says so. Narrow, but it contradicts the contract (which
   lists `apiKey` on 539 operations) and would remove the scheme from hundreds of published operations.
2. **The contract's rule, made exact and enforced both ways.** A key is taken by a staff operation whose handler checks a
   fixed permission, and by nothing else; the contract generator fails when a fragment's `apiKey` and its route
   disagree. What a key may then do is decided, as for any caller, by its grants in the handler (ADR-0035); and what
   grants a key may be given is limited when they are given.
3. **Scopes as a list of permission codes on the key.** A second authorisation mechanism beside role grants; refused by
   ADR-0016, which makes a key a principal with role grants like any other.

## Decision

Option 2.

- **Where a key is taken.** `acceptsApiKey(spec)`: `SESSION`, the `STAFF` realm, a fixed `permission`, and none of
  `permissionByPolicy`, `acceptsLoginChallenge`, `allowedWithTemporaryPassword` or `refusesApiKey`. B1's contract already
  drew this line on 537 of the 539 operations; the 20 it left out (the counter's device operations, the file store,
  supplier payout details, `updateSetting`) keep it by `refusesApiKey: true` on their routes, and `approveRequest` and
  `rejectRequest` no longer list `apiKey` (a key never decides an approval). The guard reads a bearer key before any
  cookie; a key on any other route is 403 and audited (`API_KEY_NOT_ACCEPTED`). The contract generator checks every
  fragment lists `apiKey` exactly when its route takes a key.
- **Identity.** An integration (`api.integration`) owns one `API_KEY` principal. The actor a key binds has `kind:
  'API_KEY'`, no realm, no session and no step-up, so every step-up permission is refused by the policy engine.
- **Scope.** Role grants at whole branches, set only through IAM's `ApiCredentials.setScopeIn`, which refuses (422
  `INTEGRATION_SCOPE_TOO_WIDE`, every rule named) a role that needs a second factor, any permission that needs a step-up,
  any permission of IAM, AUD, API (administration), CAP (investors) or POS (the counter), and any permission its maker
  does not hold whole-branch at each branch named. Registering, changing, suspending or resuming an integration needs
  `api.integration.manage`, a step-up permission (A-433), at every branch named. A reader sees, and a manager changes, only an integration whose every branch
  they hold the permission at (404 alike otherwise).
- **The key.** `hk_live_` and eight letters or digits (the prefix, unique, shown in listings), a dot, and 32 random
  bytes in base64url. Only the SHA-256 of the whole key is stored (`iam.api_credential.key_hash`); authentication finds
  the row by prefix and compares in constant time. 1 to 600 calls a minute; an expiry at most a year ahead, a year when
  none is asked (A-433). Issuing, rotating and revoking need `iam.api_credential.manage`, a step-up permission (A-433): an
  Owner or Manager stops a leaked key with one fresh code. Rotation issues a new key and ends the old one 24 hours later (or
  at its own end, if sooner); a key's end and expiry only ever come sooner (database guard). Suspending an integration
  disables its principal, which ends every key and grant it has until it is resumed.
- **Shown once, replays included.** The secret is in the 201 or 200 answer only. The stored answer a replay would read
  holds the credential without it, and a replay is 422 `API_KEY_SHOWN_ONCE` (rotate or revoke the key instead).
- **Rate limit.** Per key, a fixed window of one minute in Redis, failing closed (503 when Redis is down); the console's
  per-person limit does not apply to keys.
- **Never written.** No log line, audit row, outbox payload, idempotency row or span holds a key: the log scrubber
  redacts the `Authorization` header by name and a key's secret inside any string, keeping its prefix; audit rows carry
  the prefix and the credential id only.
- **Detection.** Refusals of a known key (wrong secret, revoked, expired, suspended), the first call past the limit in a
  window, and a key on a route that takes none are audited at most once a minute per key and reason; every key issued
  or rotated and every scope set or refused is audited. The daily exception report's sweep reads them (threat model
  cases 77 to 79), with the policy engine's refusals of a key (`AUTHORISATION_FAILURE`, case 8, marked case 79).

## Consequences

- Every operation the contract lists with `apiKey` takes a key; what a key does is what its grants allow, checked in
  the handler. Integrations that write (the hotel's orders) are possible from the day a role for them is made; no such
  role is seeded.
- An unknown prefix is refused without an audit row (nothing to attribute it to); its log line holds the prefix only.
- Binds: `docs/data-model/iam.md` (`iam.api_credential`), `docs/data-model/api.md`, `docs/security/THREAT_MODEL.md`
  rows 77 to 79, `docs/API.md` (authentication), the IAM and API cards in `docs/MODULE_BOUNDARIES.md`.

## Verification

- `src/modules/iam/domain/integration-scope.spec.ts` (the scope rules, the key form, refusals, rotation's end).
- `test/integration/api/api-keys.integration.spec.ts` (FR-API-007's acceptance and abuse cases 77 to 79, each blocked and
  on the daily exception report); the contract generator's `apiKey` check.
