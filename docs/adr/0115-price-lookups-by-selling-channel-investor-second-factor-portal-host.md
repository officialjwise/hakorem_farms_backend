# ADR-0115: Price lookups answer only where the caller sells, every investor signs in with a second factor, and the investor portal has its own host

- **Status:** Accepted (the owner's decisions 3 and 4 of 2026-12-02, and of 2026-11-23 on the portal's host; the readings in A-446 to A-448 approved by the owner on 2026-12-02)
- **Date:** 2026-12-02
- **Session:** B13
- **Deciders:** the owner (the three decisions); backend track (how each is built)
- **Amends:** ADR-0036 decision 6 (price lookup without scope), ADR-0016 (where each realm's session is accepted)

## Context

Three security items were left for B13 by the owner:

1. **Residual risk R16** (ADR-0036 decision 6): `resolvePrices` checked `mdm.price.resolve` without branch or channel scope, so any counter login could read wholesale, tier and contract prices. The owner decided on 2026-12-02 to scope lookups: a lookup returns only the lists the caller's role may sell from (a cashier sees retail, a wholesale role sees wholesale, contract prices only for that customer), and a refused lookup is audited.
2. **A-385**: an investor's portal login needed a password only. The owner decided on 2026-12-02 that every investor enrols an authenticator app (TOTP) at first login and needs its code to sign in, through IAM's existing TOTP and step-up machinery, never a new one.
3. **The portal's subdomain** (the owner, 2026-11-23, from the frontend's F12 and F10n): the investor portal moves to its own subdomain with its own host-only session cookie, separate from the console's, so neither session's cookie is sent to, or accepted by, the other.

## Options considered

For the lookup's scope:

- **(a) Filter the walk to the slots the caller may sell from** and answer whatever is left. A cashier asking for a wholesale price would get the base price back as if it were the wholesale one: a wrong answer that looks right.
- **(b) Refuse a lookup on a channel the caller does not sell on**, judged by the permission the channel's own selling operation checks, at the request's branch. A lookup then answers exactly what the selling operation would charge that caller, or nothing.
- **(c) New permissions per channel and per list kind.** More rows to grant and keep in step with the selling permissions, which already say who sells where.

For the investor's factor: (a) a new investor-only factor; (b) IAM's existing rule, extended to the investor realm. The owner ruled out (a).

For the portal's host: (a) one API host for every surface, relying on the realm in the cookie's name; (b) the portal on its own host, the API proxied there at its own `/v1`, so the browser binds the investor's `__Host-` cookie to that host, and the API also refusing each realm's session on the other's host.

## Decision

**Lookups, option (b).** `resolvePrices` first checks `mdm.price.resolve`, then that the caller holds the selling permission of the request's channel at its branch, a grant of the whole branch or of any place in it (a cashier's grant names the shop floor): `POS` needs `pos.sale.create`, `WHOLESALE` and `ONLINE` need `ord.order.create`, `QUOTE` needs `quo.quote.create` (MDM's `lookup-scope.ts`, under the pricing gate). Otherwise 403 `FORBIDDEN`, audited `AUTHORISATION_FAILURE` with the channel and the missing selling permission through IAM's new `Authoriser.refused`, and raised by the exception sweep with abuse cases 8 and 84. A customer's contract list is read only on a lookup that names that customer, as before. The selling modules price through `PricingService.resolveIn`, which takes no actor and is unchanged: nothing sellable changes. So the Owner and the Manager look up on every channel; the Cashier at the till only; Sales on wholesale, online and quote; the Accountant, who sells nothing, nowhere, though the role still holds `mdm.price.resolve` (A-446).

**Investors, option (b).** `afterPassword` treats the investor realm as one that needs TOTP, as the Owner's, Manager's and Accountant's roles do: a correct password answers `TOTP_ENROLMENT_REQUIRED` at first login and `TOTP_REQUIRED` afterwards. Every login with a second factor stamps the session's `steppedUpAt`; an investor session without it (one opened by password before the decision) authenticates nothing. A wrong code is the same `LOGIN_FAILED` audit and the same five tries per challenge as a staff login (A-447).

**Portal host, option (b).** `INVESTOR_PORTAL_HOST` names the portal's host (required by the API in staging and production). Requests to it take only investor sessions; every other host takes every session but an investor's. `loginInvestor` is served only there, `loginStaff` and `loginCustomer` never there (401 `UNAUTHENTICATED` before any password is checked); the refresh reads only the host's realm. IAM's `surface.ts` holds the rule, under a full-coverage gate. `infra/caddy/Caddyfile`, now in the repository, serves the portal's static files on `{$DOMAIN_INVESTORS}` and proxies the API at its own `/v1`, never rewriting a cookie (A-448).

## Consequences

- A screen that asked `resolvePrices` on a channel its user does not sell on now gets 403. The till asks `POS`, the order and quote screens their own channels, which their users sell on; a screen that showed the Accountant prices must read the price lists (`mdm.price_list.read`) instead. `mdm.price_list.read` still reads every list for its holders (the Owner, Manager, Accountant and Sales); R16 was about the lookup, and the list screens are list management.
- Every investor must enrol an authenticator before reading the portal; the two seeded investors with portal logins enrol at their first login, as staff with a TOTP role do. A lost authenticator is recovered with the recovery codes the enrolment gives, as for staff.
- The portal's frontend is served from its own host and calls the API at the same origin, `/v1`; the portal's origin goes in `CORS_ALLOWED_ORIGINS`. Provisioning its DNS record is B13 deploy's.
- No migration and no table change. Contract 2.63.0: descriptions and one error code on the three logins; no shape changed.

## Verification

`test/integration/mdm/price-lookup-scope.integration.spec.ts` (a wrong-role or wrong-branch refusal for each list kind, each audited; the selling door's answer equal to the Manager's lookup on every channel; case 84 on the daily exception report); `test/integration/iam/investor-second-factor.integration.spec.ts`; `test/integration/iam/investor-portal-host.integration.spec.ts`; unit tests beside `lookup-scope.ts`, `surface.ts`, the sweep and the configuration.
