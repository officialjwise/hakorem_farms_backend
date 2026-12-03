# Session openers

The exact opening message for each remaining backend session, B2 to B13. Paste one into a fresh Claude Code session **opened in `backend/`** (`~/Desktop/hakorem-farms/backend/`), after the previous session's pull request is merged. Opened there, the session loads the sixteen `hakorem-*` skills from `backend/.claude/skills/`; opened at the workspace root it does not (A-079, confirmed by the owner on 2026-11-14). Every path in an opener is relative to `backend/`; the frontend's contract requests are at `../frontend/docs/CONTRACT_REQUESTS.md`.

Each opener follows the pattern B0 set in `docs/sessions/B00-architecture.md` ("Next session") and the session protocol in `docs/SHARED_BRIEF.md`: read `CLAUDE.md`, the shared brief and only the session's section of `docs/BUILD_PROMPT.md`; read only the latest report in `docs/sessions/`; from B4 onward read the frontend's contract requests; confirm phase, scope and gate in three lines; execute that session only; stop at the gate; write `docs/sessions/<ID>-<slug>.md`.

## How to use this file

1. Open the Claude Code session in `backend/`. Check that the previous session's report exists in `docs/sessions/` and its pull request is merged.
2. Open `docs/sessions/<previous>.md`, section "Next session". **If it differs from the opener here, the report wins**: the previous session knew what actually happened. Update this file afterwards so the two agree.
3. Paste the message from the fenced block, nothing before or after it.
4. When the session ends, check its report's "Next session" message against the next opener here.

## Reference table

| Session | Report | Branch | BUILD_PROMPT section | Gate |
| --- | --- | --- | --- | --- |
| B2 | `B02-foundation.md` | `b02-foundation` | B2 — Foundation | One-command setup works on a clean machine; CI green |
| B3 | `B03-platform-slice.md` | `b03-platform-slice` | B3 — Platform and the first vertical slice | The slice passes all four test layers; the frontend logs in against the real API |
| B4 | `B04-master-data-pricing.md` | `b04-master-data-pricing` | B4 to B12 | A price resolves for every band, channel and tier; an unresolvable request becomes a quote |
| B4 continued | `B04c-master-data-continued.md` | `b04c-master-data-continued` | B4 to B12 | The tax calculator's exact cases pass (built; the session split, A-097) |
| B4 continued (d) | `B04d-master-data-promotions.md` | `b04d-master-data-promotions` | B4 to B12 | Promotions stack by their rules and a coupon limit holds under concurrency (built; the session split, A-103) |
| B04d continued | `B04d-continued-master-data.md` | `b04d-continued-master-data` | B4 to B12 | Every catalogue write refuses the wrong role; the catalogue, price lists, tax scheme and promotions are seeded through services, and `calculateTax` answers on a fresh setup (built; the session split, A-108) |
| B04d continued 2 | `B04d2-parties-locations.md` | `b04d2-parties-locations` | B4 to B12 | Every branch, location, customer and assignment write refuses the wrong role; branches, locations and customers are seeded through services, and nothing in the MDM seed is written as SQL (built; the session split, A-114) |
| B04d continued 3 | `B04d3-reference-data.md` | `b04d3-reference-data` | B4 to B12 | Every remaining master data write refuses the wrong role; reason codes are a fixed list; `quoteDelivery` returns a zone's exact fee or "delivery unavailable"; the payment methods, zones and their seed are written through services (built) |
| B4 continued (e) | `B04e-iam-carry-overs.md` | `b04e-iam-carry-overs` | B4 to B12 | User, role-reading and grant administration refuse the wrong role; the IAM seed is written through the IAM services (built; the session split, A-121) |
| B04e continued | `B04e2-auth-approvals.md` | `b04e2-auth-approvals` | B4 to B12 | Role writes, the approval endpoints, customer registration and phone verification, and password reset with CR-004 point 3's error codes are live, each with a wrong-role refusal (built) |
| B04e continued 2 | `B04e3-file-store-imports.md` | `b04e3-file-store-imports` | B4 to B12 | The file store with uploads, the malware scanner and `evidence_file_id` are live, each with a wrong-role refusal (built; the session split, A-125) |
| B04e continued 3 | `B04e4-product-images-imports.md` | `b04e4-product-images-imports` | B4 to B12 | Product images attach through the file store with compressed public variants and a hidden original, each write with a wrong-role refusal (built; the session split, A-127) |
| B04e continued 4 | `B04e5-mdm-imports-exports.md` | `b04e5-mdm-imports-exports` | B4 to B12 | MDM's imports and exports run with a dry run that writes nothing, apply all or none, and audit exports with their row count, step-up above the bulk threshold and a signed expiring link, each write with a wrong-role refusal (built for the customer sheet; the session split, A-129) |
| B04e continued 5 | `B04e6-mdm-import-sheets.md` | `b04e6-mdm-import-sheets` | B4 to B12 | The product, supplier, location and price list entry sheets import with a dry run that writes nothing and apply all or none through each entity's own service, and export audited with their row count, each with a wrong-role refusal (built) |
| B5 | `B05-inventory-ledger.md` | `b05-inventory-ledger` | B4 to B12 | The movement ledger and its database invariants, each proved by its own test; valuation at 100 percent; a lot traces both ways (built; the session split, A-131) |
| B05 continued | `B05b-inventory-documents.md` | `b05b-inventory-documents` | B4 to B12 | On-hand from movements matches a hand count of the seeded farm; a lot traces both ways over the API; every goods receipt write refuses the wrong role (built; the session split, A-138) |
| B05 continued 2 | `B05c-inventory-control.md` | `b05c-inventory-control` | B4 to B12 | Every movement reversal, transfer and adjustment write refuses the wrong role; an adjustment at or above the threshold waits for a different person; a transfer balances received plus variance to dispatched (built; the session split, A-140) |
| B05 continued 3 | `B05d-inventory-counts-holds.md` | `b05d-inventory-counts-holds` | B4 to B12 | A stock take posts its variances from blind counts, overlapping cycle counts are refused, a hold blocks a sale until released, each write with a wrong-role refusal (built; the session split, A-143) |
| B05 continued 3b | `B05d2-inventory-reservations-exceptions.md` | `b05d2-inventory-reservations-exceptions` | B4 to B12 | An expired reservation is released by the job exactly as reserved, under concurrency; one active reservation per animal; an exception is resolved through the adjustment path; each write with a wrong-role refusal (built; ADR-0048 built with it, A-145) |
| B05 continued 4 | `B05e-inventory-cold-chain-opening.md` | `b05e-inventory-cold-chain-opening` | B4 to B12 | The B5 gate in full: on-hand from movements matches a hand count of the seeded farm; stock cannot go negative outside allowed types; a lot traces both ways; every INV write refuses the wrong role |
| B05x | `B05x-dashboard-branches-labels.md` | `b05x-dashboard-branches-labels` | B4 to B12 | getOwnerDashboard answers in one request with its sourceless figures null and listed; every tile whose data exists answers exactly on the seeded farm, the rest are contract-only and scheduled; a branch deactivates with its refusals and lists stay within grants; lot and product label data answers; every operation refuses the wrong role (built) |
| B6 | `B06-livestock-processing.md` | `b06-livestock-processing` | B4 to B12 | A processing order produces lots whose costs sum exactly to input cost plus direct processing cost (built; the session split, A-154) |
| B06m | `B06m-master-data-requests.md` | `b06m-master-data-requests` | B4 to B12 | The draft price list preview answers exactly by the engine's identity and refuses the wrong role; price list examples agree; CR-011 answered (built) |
| B06 continued | `B06b-livestock-packs.md` | `b06b-livestock-packs` | B4 to B12 | Every LIV write built refuses the wrong role; a withdrawal hold blocks sale and processing and nobody releases it early; mortality at or above the threshold waits for a photograph and a different approver; feed and veterinary cost spread by head-days sum exactly to the value issued (built; the session split, A-158) |
| B06 continued 2 | `B06c-livestock-growth-breeding.md` | `b06c-livestock-growth-breeding` | B4 to B12 | Every remaining LIV write refuses the wrong role; a move starts only where the animal is; average daily gain and feed conversion match a hand calculation; a batch closes only when empty; a birth registers its offspring at nil cost linked to the dam; the feed, medicine and ration seed is counted by hand (built) |
| B06 continued 3 | `B06d-packs-labels.md` | `b06d-packs-labels` | B4 to B12 | Pack weights equal the lot weight and a pack label encodes the lot and the weight; a completed order reverses only while its outputs are unsold; every pack write refuses the wrong role; the Farm hand sees no cost on any LIV or PRC operation its grants reach (built) |
| B06u | `B06u-uom-conversions.md` | `b06u-uom-conversions` | B4 to B12 | Alternative units convert exactly, an inexact factor is refused by the database, conversions list in the contract, writes refuse the wrong role (built) |
| B7 | `B07-procurement-suppliers.md` | `b07-procurement-suppliers` | B4 to B12 | Three-way match blocks payment on disagreement (built; the session split, A-165) |
| B07 continued | `B07b-supplier-register.md` | `b07b-supplier-register` | B4 to B12 | A payout change waits for a different approver and the old details stay in force; a disguised document is refused; a rejected requisition cannot be converted; every write refuses the wrong role (built; the session split, A-167) |
| B07 continued 1b | `B07b2-supplier-credit-scores.md` | `b07b2-supplier-credit-scores` | B4 to B12 | A credit note cannot exceed its invoice's uncredited amount; an approved variance lets a mismatched invoice be paid; a payment's remittance data is answered once; the score matches a hand calculation; every write refuses the wrong role (built) |
| B06r | `B06r-processing-reversal-approval.md` | `b06r-processing-reversal-approval` | B4 to B12 | A processing reversal waits for a second approver at or above the threshold and is refused once a pack is sold or moved; a farm hand finds an animal by tag, reports and submits a death with its EVIDENCE photograph, and a manager approves it whatever its value; a reused photograph is flagged (built) |
| B07 continued 2 | `B07c-storefront-checkout.md` | `b07c-storefront-checkout` | B4 to B12 | The shared sort pages without skipping or repeating; checkout reserves stock and releases it on timeout; a live animal cannot be added to a cart; the catalogue exposes no cost; every staff write refuses the wrong role (built; the session split, A-179) |
| B07 continued 3 | `B07c3-console-sort.md` | `b07c3-console-sort` | B4 to B12 | The four console lists sort through the shared keyset by CR-019's fields, each indexed, any other 400, and page without skipping or repeating; every read refuses the wrong role (built; six fields declined, A-181) |
| B8 | `B08-ledger-billing.md` | `b08-ledger-billing` | B4 to B12 | Trial balance sums to zero on a seeded day; an unbalanced journal is rejected by the database; numbering is gap-free under concurrent load (built and passed; the session split after its gate, A-187) |
| B08 continued | `B08c-ledger-interface.md` | `b08c-ledger-interface` | B4 to B12 | An entry written inside a savepoint keeps its lines; every chart and period operation refuses the wrong role and the Owner approving their own reopen; a period locks, closes and refuses postings through the API (built; the session split, A-189) |
| B08 continued 1b | `B08c1b-journals-rules-banks.md` | `b08c1b-journals-rules-banks` | B4 to B12 | Every journal, manual journal, rule and determination operation refuses the wrong role and a maker approving their own manual journal or rule change; a manual journal posts nothing until a different person approves it, then exactly one balanced entry as entered; `fin.ManualJournalApproved` has its matrix row (built; the session split before its bank accounts, A-192) |
| B08 continued 1b2 | `B08c1b2-bank-accounts.md` | `b08c1b2-bank-accounts` | B4 to B12 | Every bank account operation refuses the wrong role; a bank account's number is stored encrypted and shown only as its last four digits; a supplier payment naming a bank account posts to that account's own subledger party (built; ADR-0057, A-193, A-194) |
| B08 continued 1c | `B08c1c-statements-assets.md` | `b08c1c-statements-assets` | B4 to B12 | The four statements tie to the trial balance on the seeded day, each read refusing the wrong role; year close leaves 3200 at zero and 3100 increased by the year's profit; the cash figure answers from the ledger (built; the session split before fixed assets, A-198) |
| B08 continued 1c2 | `B08c1c2-fixed-assets.md` | `b08c1c2-fixed-assets` | B4 to B12 | Depreciation spreads exactly and posts once per period under concurrent runs; every fixed asset write refuses the wrong role; disposal posts its exact gain or loss; the statements still tie on the seeded day (built; ADR-0059, A-199) |
| B08 continued 2 | `B08c2-billing-documents.md` | `b08c2-billing-documents` | B4 to B12 | A billing document posts exact levy lines and a fourth levy needs data only; numbering stays gap-free under concurrent issue; the trial balance still sums to zero on the seeded day (built; the session split before rendering and the archive, A-201) |
| B08 continued 2b | `B08c2b-documents-archive.md` | `b08c2b-documents-archive` | B4 to B12 | A reprint is byte-identical apart from its reprint marker and the archive's hash holds; every issued document of the seeded day is archived once; a template version keeps issued documents unchanged; every write refuses the wrong role (built; the session split before statements, A-203) |
| B08 continued 2c | `B08c2c-statements-remittance.md` | `b08c2c-statements-remittance` | B4 to B12 | A supplier remittance advice is rendered from the data fixed with `pur.SupplierRemittanceReady` and archived once, linked from the payment; a template preview renders without archiving or numbering anything; every preview and archive read refuses the wrong role (built; the session split before statements, A-206; sends moved to B11, ADR-0062) |
| B9a | `B09a-order-core-payments.md` | `b09a-order-core-payments` | B4 to B12 | Every payment edge case in the brief passes; an order on any channel posts stock, document, payment and ledger in one transaction (sale posting built and proved; the session split, A-209) |
| B09a continued | `B09a2-payments-provider.md` | `b09a2-payments-provider` | B4 to B12 | Every payment edge case in the brief passes; a webhook is accepted only signed, in its window, unseen and with its amount re-verified; every PAY write refuses the wrong role (built; the session split, A-211) |
| B09a continued 1b | `B09a2b-payments-reconciliation.md` | `b09a2b-payments-reconciliation` | B4 to B12 | A cheque clears 1130 to 1100 or bounces and reopens its item; a reversal posts the mirror of its journal with a different approver; store credit is never redeemed beyond its balance; the trial balance still sums to zero; every PAY write built refuses the wrong role (built; the session split before settlement and bank reconciliation, A-213) |
| B09a continued 1c | `B09a2c-payments-settlement.md` | `b09a2c-payments-settlement` | B4 to B12 | A settlement of three payments with a fee posts 1100, 6910 and 1120 exactly and an extra line raises a break; a bank transfer clears only from its matched statement line; a break resolves only through an approved posting; the trial balance still sums to zero; every reconciliation write refuses the wrong role (built; the session split before the refund against a credit note, A-215) |
| B09a continued 1d | `B09a2d-payments-credit-refunds.md` | `b09a2d-payments-credit-refunds` | B4 to B12 | A refund against a credit note on a paid document posts Dr 1200, never beyond the credit note's amount less what was refunded, held by the database under concurrency, approved by someone other than both makers; a cheque is refunded through a bank payout; the trial balance still sums to zero (built, A-216, ADR-0066) |
| B09a continued 2 | `B09a3-orders-online.md` | `b09a3-orders-online` | B4 to B12 | The real Paystack sandbox run: every edge case against Paystack's test mode, every difference reported and fixed in the fake and the adapter test-first; the Settlements API's answer recorded; CR-029 (`Cart.checkoutId`) built (built; the session split before the order endpoints, A-219) |
| B09t2 | `B09t2-dates-from-clock.md` | `b09t2-dates-from-clock` | B4 to B12 | No seed row or test depends on a fixed calendar date real time will pass; the suite passes forced to 2026-12-31 and 2027-03-01 apart from named container-clock artifacts; the refund payout check uses an application-written instant; merged before 2026-12-01 |
| B09a continued 2b | `B09a3b-orders-online.md` | `b09a3b-orders-online` | B4 to B12 | Built and split (A-224, A-225): every ORD read and write built refuses the wrong role and another branch; an order is entered PLACED priced by the engine to the pesewa; a confirmation reserves every line or keeps the order PLACED naming each shortfall, the last stock confirmed once under concurrency |
| B09a continued 2c | `B09a3c-orders-reversals.md` | `b09a3c-orders-reversals` | B4 to B12 | The order endpoints and online placement post through SalePosting in one transaction; a void needs a supervisor who is not the cashier; a return never exceeds what was sold; the dashboard's sales figures answer exactly; every ORD write refuses the wrong role |
| B09a continued 2d | `B09a3d-orders-returns.md` | `b09a3d-orders-returns` | B4 to B12 | Built and split (A-228, A-229): a return never exceeds what was sold less what was returned, by trigger under concurrency, and is refunded against its own credit note by a different approver; every return write refuses the wrong role |
| B09a continued 2e | `B09a3e-orders-online.md` | `b09a3e-orders-online` | B4 to B12 | Built and split (A-230, A-231): a price outside the band or below list beyond the seller's limit is approved by a different user, on createOrder and on the sale posting alike, held by the database; the proforma is issued once and posts nothing; every new write refuses the wrong role |
| B09a continued 2f | `B09a3f-orders-online.md` | `b09a3f-orders-online` | B4 to B12 | Built and split (A-232, A-233): an online order is placed from a checkout and confirmed in the clearing's transaction only by its own money, the checkout's hold handed to it whole; it is cancelled when the hold ends first or the charge fails; the customer reads only their own orders; every ORD write refuses the wrong role |
| B09a continued 2g | `B09a3g-dashboard-seed.md` | `b09a3g-dashboard-seed` | B4 to B12 | The dashboard's six B9a figures and two tiles answer exactly from completed orders through a published view, every wrong role refused; the seeded trading day posts through SalePosting and keeps the B5 hand count and the trial balance (built) |
| B09x | `B09x-contract-requests.md` | `b09x-contract-requests` | B4 to B12 | Every list operation has a named empty example (CR-005) and the seeded role matrix is published in the contract, generated from the IAM seed and checked in CI so it cannot drift (CR-023); no existing shape changes (built; the session split before CR-028, A-241) |
| B09x continued | `B09x2-shop-profile.md` | `b09x2-shop-profile` | B4 to B12 | The business profile is stored and changed only through AUD's audited, step-up write; getShopProfile answers anonymously and cacheably with the contact fields only, its keys listed exactly by a test; the seed uses invented, clearly fictional numbers; every write refuses the wrong role |
| B09q | `B09q-ids-barcodes.md` | `b09q-ids-barcodes` | B4 to B12 | TOTP the only QR; no product barcode, lookup or label barcode while meat pack labels stay as built; server-generated SKUs; unguessable customer and supplier public IDs; no identifier reads anything without authorisation; contract 2.0.0 with every example updated |
| B09q continued | `B09q2-no-id-is-a-key.md` | `b09q2-no-id-is-a-key` | B4 to B12 | Knowing a public ID, a SKU or a UUID reads nothing without authorisation, per operation that takes one, as an anonymous caller and as another customer; every link sent to a customer carries its own long random token (built) |
| B09e | `B09e-eggs.md` | `b09e-eggs` | B4 to B12 | Built and split (A-259 to A-262): a crate and a single egg each carry their own price on the price list while stock stays in eggs; a bought lot's cost is valued by its place in the delivery, so a crate bought at GHS 47.50 posts exactly 4,750 (ADR-0075); quantity breaks counted in the selling unit and stored in eggs; orders, the counter and online sale take a line in crates; the seeded eggs counted per egg |
| B09e continued | `B09e2-eggs-lines-lots.md` | `b09e2-eggs-lines-lots` | B4 to B12 | Goods receipts and transfers take a line in crates or eggs, converted by the server through MasterDataRefs.toBaseIn; every bought lot has a received date and sells oldest first by expiry, then by received date, wherever the server picks a lot; reorder points counted in the selling unit and stored in eggs; every write refuses the wrong role |
| B09e continued 2 | `B09e3-eggs-claims.md` | `b09e3-eggs-claims` | B4 to B12 | Built and split (A-269 to A-271): a rejected quantity carries its reason (CRACKED, BROKEN, DIRTY, SHORT, WRONG_ITEM_DELIVERED, QUALITY_REJECTED), refused without one and on nothing rejected (CR-035); breakage reasons for stock adjustments; a purchase order line defaults to the last price paid; every write refuses the wrong role |
| B09e continued 3 | `B09e4-eggs-claim.md` | `b09e4-eggs-claim` | B4 to B12 | A claim raised from a posted receipt drafts the supplier credit note from the rejected lines and their cost, never keyed by hand, linked both ways, moving no stock, on the supplier's account until settled, maker and checker apart (CR-036); every write refuses the wrong role |
| B9b | `B09b-pos-shifts-offline.md` | `b09b-pos-shifts-offline` | B4 to B12 | Split (A-273 (a)): registers, shifts, cash movements, X and Z, blind close; a shift close reconciles to the pesewa |
| B09b continued | `B09b2-pos-devices-counter.md` | `b09b2-pos-devices-counter` | B4 to B12 | Split (A-274): a device enrolled and revoked; a counter sale on the cashier's own open shift with change from cash only; no cash into or out of a till but through its open shift, whoever calls PAY (ADR-0077); a cash refund only out of an open shift; the unwitnessed drop |
| B09b continued 1b | `B09b2b-pos-force-close-held.md` | `b09b2b-pos-force-close-held` | B4 to B12 | Split (A-275): a force close by a manager who is not the cashier, posting nothing until a third person counts the drawer, mutation-checked; ADR-0077's force-closed column proved with the real operation; the audit anchor at each sign-off |
| B09b continued 1c | `B09b2c-pos-held-provider-tender.md` | `b09b2c-pos-held-provider-tender` | B4 to B12 | Held sales re-priced on recall with exact pesewas, recalled once, lapsing at close; a mobile money or card tender at the counter only as a payment the provider cleared, never allocated twice nor another customer's or another shift's |
| B09b continued 2 | `B09b3-pos-offline-sync.md` | `b09b3-pos-offline-sync` | B4 to B12 | Split (A-277 (a)): the offline pack with each unit priced by its own entry (CR-031, CR-032 point 6, CR-038), the 5.2 settings seeded, a crate and a single egg sold at the counter at their own prices |
| B09b continued 2b | `B09b3b-pos-offline-sync.md` | `b09b3b-pos-offline-sync` | B4 to B12 | Split after its gate (A-278 (a)): 500 queued offline transactions sync exactly once; ADR-0027's five conflict tests; nothing in sync refuses a sale; an offline sale issued at its occurred_at; a crate and a single egg synced at their own prices |
| B09b continued 2c | `B09b3c-pos-offline-queue.md` | `b09b3c-pos-offline-queue` | B4 to B12 | A shift opened offline is applied once at sync with its till time; a batch's cash movements applied exactly once on their own open shift, never refused for being late; an unverified mobile money tender recorded UNVERIFIED with its break only while the branch allows it |
| B09b continued 3 | `B09b4-pos-till-pin.md` | `b09b4-pos-till-pin` | B4 to B12 | The till PIN's verifier, attempt limit and supervisor sign-out as the owner set them (CR-032); a drop witnessed only by a supervisor's PIN, with a read of who is signed in at the branch (owner, 2026-11-18); offline overrides flagged, beyond the cashier's limit only with a supervisor's PIN (the owner's decision 3) (built, A-280) |
| B09b continued 3b | `B09b4b-pos-late-cash-negative-stock.md` | `b09b4b-pos-late-cash-negative-stock` | B4 to B12 | Split (A-281 (a)): late cash on a closed or force-closed shift recorded on that shift as a late entry, its over or short moved by a post-close adjustment, never another shift's, exact pesewas by SQL over the journal lines (built) |
| B09b continued 3c | `B09b4c-pos-negative-stock-clearing.md` | `b09b4c-pos-negative-stock-clearing` | B4 to B12 | An offline sale below zero valued at the last known cost and trued up when stock arrives, with a count task, online sales unchanged; the unverified mobile money tender in its own clearing account until verified, then moved to 1110 once; each with exact pesewas and quantities by SQL |
| B09b continued 4 | `B09b5-pos-receipts.md` | `b09b5-pos-receipts` | B4 to B12 | The receipt link by its token alone (CR-033 points 1 and 2); a reused token recorded and refused once per sale (split, A-284 (a)) |
| B09b continued 4b | `B09b5b-pos-tin-invoice-animal-price.md` | `b09b5b-pos-tin-invoice-animal-price` | B4 to B12 | The business buyer's TIN on the VAT invoice; an invoice paid at the till inside the shift; the receipt link's revoke (split: CR-052 moved to B09b continued 4c, A-285 (a)) |
| B09b continued 4c | `B09b5c-pos-animal-price.md` | `b09b5c-pos-animal-price` | B4 to B12 | Each sellable animal priced in the offline pack from its own latest weight and grade (CR-052); a weight changed since the pack posts the price charged and is flagged, REVIEW within the cashier's limit and URGENT beyond it |
| B09c | `B09c-card-payment.md` | `b09c-card-payment` | B4 to B12 | Card payment online through the provider port with every payment edge case, no card details on our servers, and the card cases run against the real sandbox |
| B08 continued 2d | `B08c2d-customer-statements.md` | `b08c2d-customer-statements` | B4 to B12 | A customer statement for a period ties to the customer's documents and the ledger's 1200 for that customer and period, opening plus movements equal to closing to the pesewa, and is rendered after commit and archived once; every statement write refuses the wrong role |
| B09u | `B09u-units-supplier-account.md` | `b09u-units-supplier-account` | B4 to B12 | Every unit has a singular and a plural name and the seeded eggs are counted in a unit named egg, figures unchanged; a receipt line against an order line is valued by the server unless typed (CR-040); a Manager approves a supplier credit note the Owner raised and the Accountant drafted; the supplier balance (CR-042); invoice approval refuses its maker (CR-043); CR-044's descriptions; every write refuses the wrong role |
| B10 | `B10-quotations-wholesale.md` | `b10-quotations-wholesale` | B4 to B12 | Built and split (A-311): quote revisions are versioned and an issued version never changes; below the margin floor a different person approves; the quote link opens only its live version and accepts once; an accepted quote converts to exactly one order that keeps every link, through to its proforma |
| B10 continued | `B10c-credit-control.md` | `b10c-credit-control` | B4 to B12 | Built and split (A-315): a credit limit blocks with an audited override by a different person, exact at the limit, one pesewa over and past terms by one day, exposure tied to SQL; an account past the overdue threshold is held and released only by an Owner or Manager who did not ask; every write refuses the wrong role |
| B10 continued 2 | `B10c2-ageing-dunning-standing-orders.md` | `b10c2-ageing-dunning-standing-orders` | B4 to B12 | Ageing as at a date from due dates and allocations ties to SQL and to 1200; the statement's ageing summary; each dunning level once per invoice; one standing order run per date; the quote archived once on issue and the pipeline reconciling to listQuotes; every write refuses the wrong role |
| B10 continued 3 | `B10c3-standing-orders-quote-pipeline.md` | `b10c3-standing-orders-quote-pipeline` | B4 to B12 | Built and split (A-322): one standing order run per date however often the job runs, a held account's run skipped, a crash mid-run survived; a bad-debt write-off by maker and checker held by the database posting Dr 6940 Cr 1200 exactly and closing the open item in BIL and the ageing; every write refuses the wrong role |
| B10 continued 4 | `B10c4-quote-pipeline.md` | `b10c4-quote-pipeline` | B4 to B12 | Built and split (A-327): several live links per quote version, each revoked on its own, the quote decided once across them and every link closed on replace, accept or expiry; the device and staff session behind each decision through a link, flagged for the exception report (abuse case 40); listMyQuotes the caller's own; the token shown once; BL-093; every write refuses the wrong role |
| B10 continued 5 | `B10c5-quote-document-pipeline.md` | `b10c5-quote-document-pipeline` | B4 to B12 | The quote archived once on issue and the pipeline reconciling to listQuotes; subject to stock with exact quantities (after ADR-0019); UAT scenario 2's dry run with every difference; every write refuses the wrong role |
| B11 | `B11-fulfilment-delivery.md` | `b11-fulfilment-delivery` | B4 to B12 | A catch-weight order re-prices at pick; cash on delivery lands against the driver; the outbox guarantees the customer notification |
| B11 continued | `B11b-dispatch-delivery.md` | `b11b-dispatch-delivery` | B4 to B12 | Cash on delivery lands against the driver and the outbox guarantees the customer notification (inserted by B11, A-336) |
| B10 continued 6 | `B10c6-margin-staff-acceptance-storekeeper.md` | `b10c6-margin-staff-acceptance-storekeeper` | B4 to B12 | Margin is (price less cost) over price everywhere, markup named markup, UAT scenario 2's 30.75 percent exact; a possible staff acceptance flagged by address and browser, never by a cookie, never blocked; the Storekeeper reads their own branch's orders without money through their own read (inserted by the owner, 2026-11-23) |
| B11 continued 2 | `B11c-driver-run-returns-notifications.md` | `b11c-driver-run-returns-notifications` | B4 to B12 | The driver's cash is handed in once at a till shift and a short hand-in shows on the variance report; part of a crate is refunded pro rata; the outbox's customer messages are sent, each once (inserted by B11 continued, A-341; built to the driver's cash and split, A-346) |
| B11 continued 3 | `B11c3-driver-run-failures-returns-notifications.md` | `b11c3-driver-run-failures-returns-notifications` | B4 to B12 | A run closes only when every item on the van is accounted for; credit-terms dispatch is credit-checked and invoiced as dispatched; part of a crate is refunded pro rata; the outbox's customer messages are sent, each once (inserted by B11 continued 2, A-346; built to the driver's run and its close rule and split, A-348) |
| B11 continued 4 | `B11c4-returns-dispatch-notifications.md` | `b11c4-returns-dispatch-notifications` | B4 to B12 | Every item on the van is delivered, returned to stock or written off with a reason, the unaccounted on the driver variance report; credit-terms dispatch is credit-checked and invoiced as dispatched; part of a crate is refunded pro rata; the outbox's customer messages are sent, each once (inserted by B11 continued 3, A-348; built to the van's two other ways out and split, A-361) |
| B11 continued 5 | `B11c5-dispatch-returns-notifications.md` | `b11c5-dispatch-returns-notifications` | B4 to B12 | A failed delivery is reattempted, reassigned or cancelled and a part delivery credits what came back; partial dispatch charges the fee once; credit-terms dispatch is credit-checked and invoiced as dispatched; part of a crate is refunded pro rata; the outbox's customer messages are sent, each once (inserted by B11 continued 4, A-361; built to reassignment and slot booking and split, A-363) |
| B11 continued 6 | `B11c6-dispatch-returns-notifications.md` | `b11c6-dispatch-returns-notifications` | B4 to B12 | A dispatched delivery is cancelled and a part delivery credits what came back; partial dispatch charges the fee once and an extra delivery is its own fee line; credit-terms dispatch is credit-checked and invoiced as dispatched; part of a crate is refunded pro rata; the outbox's customer messages are sent, each once (inserted by B11 continued 5, A-363); built to the cancellation, the part delivery and the driver's queue and split, A-365) |
| B11 continued 7 | `B11c7-dispatch-returns-notifications.md` | `b11c7-dispatch-returns-notifications` | B4 to B12 | Partial dispatch charges the fee once and an extra delivery is its own fee line; credit-terms dispatch is credit-checked and invoiced as dispatched; a collection order is handed over and paid at the till; part of a crate is refunded pro rata; the outbox's customer messages are sent, each once (inserted by B11 continued 6, A-365) |
| B11 continued 8 | `B11c8-dispatch-returns-notifications.md` | `b11c8-dispatch-returns-notifications` | B4 to B12 | An order on credit terms is credit-checked at dispatch and at collection and invoiced on the quantities actually sent, with its terms' due date; part of a crate is refunded pro rata; the outbox's customer messages are sent, each once (inserted by B11 continued 7, A-367; built and split, A-371: the order on account and the rest of dispatch) |
| B11 continued 9 | `B11c9-returns-notifications.md` | `b11c9-returns-notifications` | B4 to B12 | Part of a crate returned as single eggs is refunded pro rata with the pieces adding up; the outbox's customer messages (dispatch, on the way, delivered, rescheduled, cancelled, part delivered, collected, the receipt SMS and the tracking SMS) are sent, each once (inserted by B11 continued 8, A-371; built to the returns, then split, A-373) |
| B11 continued 10 | `B11c10-notifications.md` | `b11c10-notifications` | B4 to B12 | The outbox's customer messages (dispatch, on the way, delivered, rescheduled, cancelled, part delivered, collected) are sent, each once, only to the order's own contact; a failed message shows as failed (inserted by B11 continued 9, A-373; split by A-375: the receipt and tracking SMS and the reminders are B11 continued 11's) |
| B11 continued 11 | `B11c11-notifications.md` | `b11c11-notifications` | B4 to B12 | The receipt SMS and the tracking SMS are sent once, only to the record's own contact, each with a fresh token from the sending worker; a document send reaches only the document's own party; a failed reminder shows as failed on its channel; CR-039's crate and single egg price exactly (inserted by B11 continued 10, A-375; built to preferences, opt-outs, quiet hours, triggers and in-app notifications and split, A-377) |
| B11 continued 12 | `B11c12-notifications.md` | `b11c12-notifications` | B4 to B12 | The receipt SMS and the tracking SMS are sent once, only to the record's own contact, each with a fresh token from the sending worker; a document send reaches only the document's own party; a failed reminder shows as failed on its channel; CR-039's crate and single egg price exactly (inserted by B11 continued 11, A-377) |
| B11 continued 13 | `B11c13-notifications.md` | `b11c13-notifications` | B4 to B12 | A document send reaches only the document's own customer or supplier and a failed send is retried without a second archive row; the remittance advice goes once per payment to its own supplier; a failed reminder shows as failed on its channel; CR-039's crate and single egg price exactly (inserted by B11 continued 12, A-379) |
| B11u | `B11u-uat-scenario-2-corrections.md` | `b11u-uat-scenario-2-corrections` | B4 to B12 | A quoted line posts list to 4000 and the difference to 4210 (none at list) with the customer's document unchanged; a quote holds its count capped at what is available, released with the quote and handed to the order with no gap; the estimate taxes the delivery fee as the invoice does, to the pesewa; conversion takes no tags, picking names them; the buyer sees min(requested, available now); a withdrawn quote is its own outcome outside the win rate (inserted by the parent session on the owner's decision of 2026-11-23) |
| B11u continued | `B11u2-uat-scenario-2-rest.md` | `b11u2-uat-scenario-2-rest` | B4 to B12 | UAT scenario 2 runs as written at the desk, including a delivery: a quote converts to a delivery order (its fee once, credit-checked at dispatch); the backorder keeps its first order's hold with no gap; the quote's cost is its animals', 13,200.00 and 30.75 exactly with other goats in the pens; the credit estimate includes the fee's tax, 17,172.00; an order line carries its band; an accepted quote's hold ends 7 days after acceptance (inserted by the parent session on the owner's decision of 2026-11-24) |
| B12 | `B12-capital-costing-reporting.md` | `b12-capital-costing-reporting` | B4 to B12 | A distribution matches a hand calculation on unit-days and ties exactly to the ledger |
| B12 continued | `B12c-cap-cst-rpt-api.md` | `b12c-cap-cst-rpt-api` | B4 to B12 | UAT scenario 4's portal steps 4.10 and 4.11 pass and a loan's interest and repayments match FR-CAP-015 (split after CAP, A-386: the exception report is B12 continued 2's) |
| B12 continued 2 | `B12c2-cst-rpt-api.md` | `b12c2-cst-rpt-api` | B4 to B12 | FR-CST-001 to FR-CST-008 pass on the real engine and the margin projection ties to the ledger on the seeded trading day (split after CST, A-389: the exception report is B12 continued 3's) |
| B12 continued 3 | `B12c3-rpt-api.md` | `b12c3-rpt-api` | B4 to B12 | The daily exception report answers an item kind for every abuse case named, each with its abuse case numbers, actor, amount and subject document (passed; split after the exception report, A-391: the reports, exports, dashboard and API are B12 continued 4's) |
| B12 continued 4 | `B12c4-rpt-reports-api.md` | `b12c4-rpt-reports-api` | B4 to B12 | `pnpm db:seed` gives two investors a portal login with no usable password, a posted CST run and an exception item of every kind on the seed's day; every abuse case 1 to 73 is on a kind or stated prevented; the checkout holding threshold is the Owner's audited setting (passed; split after them, A-395) |
| B12f | `B12f-f10o-approver-receipt-sms.md` | `b12f-f10o-approver-receipt-sms` | B4 to B12 | An approved quote version names its approver (`QuoteVersion.approvedBy`), every other version null, never on the buyer's views, the approver's issue still refused; a till sale with the buyer's phone and a till link gets one receipt text, never two, none without a phone, `NO_LINK` without a till link; a live sale whose till makes no link sends none, the reason recorded (inserted by the parent session on the owner's decisions of 2026-11-24, from the frontend's F10o) |
| B12 continued 5 | `B12c5-rpt-reports-api.md` | `b12c5-rpt-reports-api` | B4 to B12 | Split after BL-133 (A-399): a live counter sale's till makes its receipt link, so a live sale with the buyer's phone and its till's token gets one receipt text, none without a phone, `NO_LINK` without a token, a replay one, a synced sale one; a refused token never refuses the sale |
| B12 continued 6 | `B12c6-rpt-reports-api.md` | `b12c6-rpt-reports-api` | B4 to B12 | Split after the owner's decision and CR-064 (A-401): five live till sales without a receipt token and one with a refused token show one count line of 5 for the branch and day (case 60) and one `RECEIPT_TOKEN_REFUSED` item, every seeded kind still present; the store's read of an order says what the customer is asked, with no money (CR-064) |
| B12g | `B12g-f10p-bad-debt-card-return.md` | `b12g-f10p-bad-debt-card-return` | B4 to B12 | A Manager or an Owner who did not ask approves a partial bad-debt write-off, Dr 6940 Cr 1200 exactly, the maker refused (`MAKER_CANNOT_CHECK`), every other role refused; the remainder stays owed and keeps ageing by its original due date, tying to 1200; Paystack returns the customer to the fixed `/checkout/return` with no token or order id; a 503 with the order placed names its number and tracking token (inserted by the parent session on the owner's decisions of 2026-11-25, from the frontend's F10p) |
| B12 continued 7 | `B12c7-rpt-reports-api.md` | `b12c7-rpt-reports-api` | B4 to B12 | Report definitions and runs on the reporting connection; runReport answers every listed code (SALES_SUMMARY, SALES_BY_CASHIER, PURCHASES, CUSTOMER_LIST) in its contract example's columns, on screen and as PDF and XLSX through the worker; a bulk export needs step-up and reaches the exception report (built; the session split, A-410) |
| B12 continued 8 | `B12c8-rpt-reports-api.md` | `b12c8-rpt-reports-api` | B4 to B12 | runReport answers the six operational codes (STOCK_ON_HAND, AGEING_STOCK, EXPIRING_LOTS, MORTALITY_RATE, FEED_CONVERSION, DELIVERY_PERFORMANCE) in their contract examples' columns, each tied to its module of record, on screen and as PDF and XLSX (built; the session split, A-416) |
| B12 continued 9 | `B12c9-rpt-reports-api.md` | `b12c9-rpt-reports-api` | B4 to B12 | The reporting facts and FR-RPT-010's drift report a 1-pesewa change and correct nothing; schedules deliver once per occurrence; runReport answers the egg reports, the VAT return (tied to the ledger's tax accounts to the pesewa) and the statement and exception exports in their examples' columns as PDF and XLSX; the owner dashboard answers within NFR-023 from the hk_report connection with `alerts` and `exceptionsToday` no longer pending; the public API's keys and signed webhooks pass their abuse tests (inserted by B12 continued 8, A-416) |
| B12 continued 10 | `B12c10-rpt-reports-api.md` | `b12c10-rpt-reports-api` | B4 to B12 | (split after the ledger reports, A-423: the egg reports and the public API are B12 continued 11's) runReport answers the egg reports, the VAT return (tied to the ledger's tax accounts to the pesewa) and the statement and exception exports in their examples' columns as PDF and XLSX; the owner dashboard answers within NFR-023 from the hk_report connection with `alerts` and `exceptionsToday` no longer pending; the public API's keys and signed webhooks pass their abuse tests (inserted by B12 continued 9, A-298) |
| B12 continued 11 | `B12c11-rpt-eggs-api.md` | `b12c11-rpt-eggs-api` | B4 to B12 | runReport answers EGG_SALES_BY_SHOP, EGG_CRATE_MARGIN (margin over the selling price), EGG_BREAKAGE and EGG_STOCK_VALUATION in their contract examples' columns, on screen and as PDF and XLSX, each tied to its module of record; the public API's keys and signed webhooks pass their abuse tests (inserted by B12 continued 10, A-423; CR-067 added by the parent session, 2026-12-01; split by B12 continued 11, A-428: the egg reports built, CR-067 and the public API to B12 continued 12) |
| B12 continued 12 | `B12c12-pay-api.md` | `b12c12-pay-api` | B4 to B12 | getPayment and getReconciliationBreak answer `pendingApproval` (CR-067) for every reader, null once decided or cancelled, `EXPIRED` past `expiresAt`, opening nothing without `iam.approval.read`; BL-108 (built in B12 continued 3) confirmed: its test holds and its break reaches the daily exception report; the public API's keys and signed webhooks pass their abuse tests (inserted by B12 continued 11, A-428; BL-108 corrected by the parent session, 2026-12-01; split by B12 continued 12, A-431: CR-067 and BL-108's confirmation built, the public API to B12 continued 13) |
| B12 continued 13 | `B12c13-public-api.md` | `b12c13-public-api` | B4 to B12 | Integrations and their API keys (hashed, scoped, revocable, rotated, rate-limited per key failing closed, never in a log line) pass their abuse tests (cases 77 to 79), each reaching the daily exception report; the seeded API client has no usable secret (inserted by B12 continued 12, A-431; split by B12 continued 13 after its keys, A-436) |
| B12 continued 14 | `B12c14-webhooks-export.md` | `b12c14-webhooks-export` | B4 to B12 | (split after the outbound webhooks, A-441: the accounting export is B12 continued 15's) Signed outbound webhooks (replay-safe, written to the outbox in the business transaction, retried with exponential backoff and a dead letter, refused to private addresses at save and at send) and the accounting export pass their abuse tests (cases 80 onward), each reaching the daily exception report (inserted by B12 continued 13, A-436) |
| B12 continued 15 | `B12c15-accounting-export.md` | `b12c15-accounting-export` | B4 to B12 | The accounting export (FR-API-012): a period's journals exported through the accounting export port in a neutral format, read from FIN's published views only, whose debit and credit totals are equal and equal the trial balance for the period to the pesewa; idempotent by period and version (running it twice returns the same export); audited with its row count, a step-up permission, on the daily exception report as an export (inserted by B12 continued 14, A-441) |
| B13 | `B13-hardening-deploy.md` | `b13-hardening-deploy` | B13 — Hardening, smoke suite and deploy | The repository part (the owner, 2026-12-02): R16 closed by scoped price lookups, every investor on a second factor, the investor portal on its own host with its own cookie; every abuse case with its two tests, indexed; k6 and the smoke suite against the local stack, figures marked local; runbooks, data migration dry run, retention and data-subject requests, the local restore drill timed, BL-134, the release checklist and the branch protection steps (split after (a), A-449: the owner's security decisions built, R16 closed, the investor's second factor and the portal's own host; (b) to (d) are B13 continued's) |
| B13 continued | `B13c-hardening-ops.md` | `b13c-hardening-ops` | B13 — Hardening, smoke suite and deploy | Every abuse case 1 to 84 with its two tests, indexed (blocked or visible, and on the daily exception report under its kind with actor, amount, subject document and case number); k6 for every target and the smoke suite under 60 s against the local stack, figures marked local; the ZAP baseline locally or its exact command; one runbook per failure mode, data migration with a dry run, retention and data-subject requests, the local restore drill timed, BL-134, the purge step, the release checklist with the owner's review order and the branch protection steps (inserted by B13, A-449) |
| B13 continued 2 | `B13c2-hardening-ops.md` | `b13c2-hardening-ops` | B13 — Hardening, smoke suite and deploy | k6 for every target in the non-functional table and the smoke suite under 60 seconds against the local Compose stack, the figures marked local; the ZAP baseline locally or the exact command for B13 deploy; one runbook per failure mode; data migration with a dry run; retention and data-subject requests; the local restore drill, timed; BL-134 tested; the purge step; the release checklist and review order; the branch protection steps; `caddy validate` of `infra/caddy/Caddyfile` in CI with a pinned Caddy, under an ADR |
| B13 continued 3 | `B13c3-operations.md` | `b13c3-operations` | B13 — Hardening, smoke suite and deploy | **Split by B13 continued 3 (A-463):** `caddy validate` of `infra/caddy/Caddyfile` in CI with a pinned Caddy, under an ADR (ADR-0119); BL-134 tested; one runbook per failure mode (BL-144, BL-145 among them); the purge step. The rest is B13 continued 4's |
| B13 continued 4 | `B13c4-operations.md` | `b13c4-operations` | B13 — Hardening, smoke suite and deploy | **Split by B13 continued 4 (A-468):** CR-068 (`listReportScheduleRecipients`, 2.64.0) and data migration with a dry run (the import templates with their generated `lists` sheet, and `pnpm cutover:dry-run` validating a whole cut-over folder without writing, ADR-0120). The rest is B13 continued 5's |
| B13 continued 5 | `B13c5-operations.md` | `b13c5-operations` | B13 — Hardening, smoke suite and deploy | **Split by B13 continued 5 (A-479):** data-subject requests for customers (export, deletion under maker-checker anonymising in place and destroying the subject keys, correction recorded) and the retention policies with their statutory floors, the daily job and its first target (ADR-0121, 2.65.0), threat model rows 86 to 88 on the daily exception report. The rest is B13 continued 6's |
| B13 continued 6 | `B13c6-operations.md` | `b13c6-operations` | B13 — Hardening, smoke suite and deploy | **Split by B13 continued 6 (A-486):** the five retention targets of BL-150 (carts, customer profiles kept while any module answers for the customer, message bodies, sessions, staff accounts), each registered by its owning module, test-first, never touching a `LEDGER` row or a posted document (ADR-0122, 2.66.0), threat model rows 89 and 90 on the daily exception report. The rest is B13 continued 7's |
| B13 continued 7 | `B13c7-operations.md` | `b13c7-operations` | B13 — Hardening, smoke suite and deploy | The local restore drill, timed, in OPERATIONS 9.6's format, re-applying the erasures completed after the backup (BL-151); the release checklist and the owner's release review order in `docs/DEPLOYMENT.md`; the exact branch protection steps after launch (inserted by B13 continued 6, A-486) |
| B13 decisions | `B13e-owner-decisions.md` | `b13e-owner-decisions` | B13 — Hardening, smoke suite and deploy | The owner's decisions 2 to 4 and 6 of 2026-12-02 built test-first: an export's bulk judged by its content (personal data above 100 rows needs step-up and an audit entry; figures only never bulk), each new control with its wrong-role test; mortality as deaths over opening head count plus animals added, a percentage with head-days beside it, checked against a hand-worked figure; webhook retries back off for up to 24 hours, the end checked on the application clock, the failed delivery on the daily exception report and resent by hand, audited, with its wrong-role test; the three public API manage permissions narrowed to the Owner (decision 6): grants in a migration and the role list, the seed, the Manager refused and the Owner allowed on each of the 11 operations, an ADR-0112 amendment naming that the Manager can no longer revoke a leaked key; the contract changelog entries, (6) LOUD; the owner's decisions 2 to 5 of 2026-12-03 (A-469 to A-472): the smallest VPS size holding every target for 50 cashiers across the farm, measured locally in size-limited containers and marked local estimate, no target loosened; buckets never created by the app, a missing one stopping startup with a clear error; the Accountant's staff read narrowed to names and roles, test-first, LOUD if a response loses fields; a minimum supported client version, additive, under an ADR, configured per deployment |
| B13 local | `B13l-local-testing.md` | `b13l-local-testing` | B13 — Hardening, smoke suite and deploy | One command starts Postgres, Redis, the object store, the API and the worker on a Mac with the demo farm; Kasoa and KNUST created by a development-only demo step through the API's own service, refused elsewhere and unchanged when run twice; one demo login per role with generated secrets in an ignored mode-600 file and a local authenticator-code command; Paystack in test mode from the owner's `.env`, messages captured and never sent; reset and stop; `docs/LOCAL_TESTING.md` run from a clean checkout with the time to a working login, the Mac-only steps named; the frontend's three local origins (`localhost:4173` console and till, `127.0.0.1:4174` investor portal, `localhost:3100` shop) allowed in development only, a loopback origin refusing to start a production or staging configuration, tested (inserted by the owner's plan change of 2026-12-03, A-473; after it the build stops and waits for the owner) |
| B13 deploy | `B13d-deploy.md` | `b13d-deploy` | B13 — Hardening, smoke suite and deploy | Every non-functional target met and evidenced on the live server; the smoke suite's real Paystack sandbox payment delivered by webhook to the deployed endpoint posts exactly once; the hand-paid sandbox card cases; ZAP baseline on staging; the restore drill on the real server timed; the seven UAT scenarios on staging driven by someone non-technical; the owner's release sign-off; branch protection after launch (inserted by the owner, 2026-12-02, A-445; on hold since the owner's plan change of 2026-12-03, A-473) |
| B09r | `B09r-reconciliation-real-files.md` | `b09r-reconciliation-real-files` | B4 to B12 | Settlements read from Paystack's Settlements API and the bank parser written against the bank's real export; every matching rule names its source file; no real file committed; runs once the live key has produced a real Paystack settlement and the owner has provided the bank's statement export, after B13 deploy (the owner, 2026-12-02); until then matching stays on the provisional rules |

The gates come from the amended schedule in `docs/adr/0026-session-schedule-amendment.md`. Its three further assignments were **confirmed by the owner on 2026-11-13, exactly as proposed** (A-040 in `docs/ASSUMPTIONS.md`, resolved): the online store split across B7, B9a and B11; the daily exception report in B12; retention and data-subject requests in B13. The openers below build them that way.

A session takes as long as its phase takes.

---

## B2 — Foundation

Branch `b02-foundation`. Report `docs/sessions/B02-foundation.md`. Gate: one-command setup on a clean machine, CI green.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B2 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (B01's).
For the foundation, also read docs/MODULE_BOUNDARIES.md section 7 (the lint rule and the data checks),
docs/TEST_STRATEGY.md, docs/ENGINEERING_STANDARDS.md, docs/ONBOARDING.md section 4 (what pnpm setup must do),
and ADR-0001, ADR-0008, ADR-0012, ADR-0013, ADR-0024 and ADR-0025.
Do not read any other document unless this phase needs it.

Owner decision of 2026-11-13, so you need not go back through docs/ASSUMPTIONS.md: A-040 is resolved.
All three further assignments in ADR-0026 are confirmed exactly as proposed, with no changes: the online
store in B7 (catalogue, cart, checkout reservation), with order placement and online payment in B9a and
abandoned-cart messaging in B11; retention and data-subject requests in B13; the daily exception report in B12.
SA-13 is also confirmed, with a delivery split recorded in ADR-0026: zones and fees in B4, the slot table and
slot generation in B7, slot capacity and the rest of DEL in B11. The B01 report's "zone and fee only" text
about checkout is stale; ADR-0026 and docs/ASSUMPTIONS.md are current.

Confirm in three lines: the phase, its scope, and its gate.
First, because this is a fresh session, run Run 2 of docs/prompts/SKILLS_VERIFICATION.md (tasks T01 to T32,
one at a time) and record which skill loads for each.
Try once more to verify the Prism mock, bounded rather than as a long-running server: start it in the
background, wait a few seconds, curl one endpoint, then kill it. If that is refused too, say so and
leave it. The frontend verifies it in F2.
Then execute B02 only, on branch b02-foundation, including the two-session advisory-lock test that ADR-0005
and ASSUMPTIONS A-060 require: the kernel first (Money, Weight, Quantity,
Result, UUIDv7, Clock, and allocate, with the ADR-0028 tests 1, 2 and 4 named exactly as the ADR
gives them), then the workspace, typed configuration, Docker Compose, migrations runner, the error
envelope with correlation id, logging and tracing, the test harness and the four test scripts, CI,
and pnpm setup. No module code. Before claiming the gate, delete node_modules and the Docker volumes,
run pnpm setup and watch it come up, and add the CI job that does the same from a fresh checkout.
Stop at the gate and write docs/sessions/B02-foundation.md.
```

## B3 — Platform and the first vertical slice

Branch `b03-platform-slice`. Report `docs/sessions/B03-platform-slice.md`. Gate: the slice passes all four test layers and the frontend can log in against the real API.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B3 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B02-foundation.md).
For the platform, also read docs/security/SECURITY_ARCHITECTURE.md, docs/API.md, and ADR-0006, ADR-0009,
ADR-0010, ADR-0014, ADR-0016, ADR-0017, ADR-0022, ADR-0024 and ADR-0029, and the platform and iam
dictionaries in docs/data-model/. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B03 only, on branch b03-platform-slice: authentication, authorisation with the
maker-checker rule, the audit trail with its hash chain, the outbox and inbox, the ports (observability,
storage, queue, notifications, payments) with one adapter each, and then the Product create, read and
list slice through every layer with unit, integration, contract and end-to-end tests. Keep the slice
small and exemplary: every module session copies its shape. Write the exact login flow into the report,
with token lifetimes and cookie attributes, because the frontend needs it to switch off its stub.
Stop at the gate and write docs/sessions/B03-platform-slice.md.
```

## B4 — Master data and the pricing engine

Branch `b04-master-data-pricing`. Report `docs/sessions/B04-master-data-pricing.md`. Gate: a price resolves for every band, channel and customer tier in the catalogue, and an unresolvable request becomes a quote rather than an error.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B03-platform-slice.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the MDM requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/mdm.md, the MDM card in docs/MODULE_BOUNDARIES.md, and ADR-0004, ADR-0020, ADR-0021
and ADR-0001. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate. Confirm that all sixteen hakorem skills are loaded.
Before building: remove the multer override if @nestjs/platform-express 11.2.10 has passed the 14-day floor
(A-076). Copy the B3 Product slice's shape for every endpoint: domain, application with the policy engine and
idempotency, infrastructure, interface with @Operation, and the operation moved from the planned file into
openapi/<operationId>.yaml (ADR-0031).
Also build what B3 left to B4 (A-087): the file store with uploads, the malware scanner and evidence_file_id on
iam.approval_request; user and grant administration; customer registration and phone verification; password
reset; and the approval endpoints over the existing mechanism. Regenerate the seeded farm through the new MDM and
IAM services (A-085).
Then execute B04 only, on branch b04-master-data-pricing: master data (catalogue, categories, units,
species, grades, weight bands, customers, suppliers, branches, locations, payment methods, delivery
zones, reason codes), price lists in approved effective-dated versions, the pricing engine with the
fixed resolution order and the typed quote-required result, promotions and coupons, and the tax
calculator with named levies per ADR-0020 (exact tests for exclusive and inclusive prices, the
GHS 459.00 beef split into 382.50, 57.38, 9.56 and 9.56, a compounding levy, zero-rated and exempt
categories, and an incomplete scheme version that cannot be activated). Seed the farm.
Stop at the gate and write docs/sessions/B04-master-data-pricing.md.
```

## B4 continued — The rest of master data, tax, promotions and the B3 carry-overs

Branch `b04c-master-data-continued`. Report `docs/sessions/B04c-master-data-continued.md`. B4 built the pricing sub-domain and passed its gate (`docs/sessions/B04-master-data-pricing.md`); this session finishes MDM and the items B3 left. Gate: the tax calculator's exact cases pass (exclusive and inclusive prices, the GHS 459.00 beef split into 382.50, 57.38, 9.56 and 9.56, a compounding levy, zero-rated and exempt categories, an incomplete scheme version refused); promotions apply only to tier, channel and base prices and stack by their rules, and a coupon limited to 100 refuses the 101st under 20 concurrent redemptions; the A-087 operations are live, each with a wrong-role refusal; the seeded farm is written through the MDM and IAM services.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B04-master-data-pricing.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the MDM requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/mdm.md, the MDM card in docs/MODULE_BOUNDARIES.md, and ADR-0020, ADR-0036 and ADR-0004
(the promotions part). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Before building: remove the multer override if
@nestjs/platform-express 11.2.10 has passed the 14-day floor (A-076). Copy the B3 Product slice's shape
for every endpoint, with the fragment moved from the planned file (scripts/contract/move-to-code.ts).
Then execute B04 continued only, on branch b04c-master-data-continued: the A-087 items (the file store
with uploads, the malware scanner and evidence_file_id on iam.approval_request; user and grant
administration; customer registration and phone verification; password reset; approveRequest,
rejectRequest, listApprovals and getApproval over the existing mechanism); the rest of master data
(categories, species, grades, weight bands, customers and addresses, tiers, suppliers, branches,
locations, payment methods, delivery zones, reason codes, assignCustomerPriceList, updateProduct, the
price list listings); promotions and coupons in the engine after the base price; and the tax calculator
with named levies per ADR-0020 with the exact tests above. Regenerate the seeded farm, B3's slice and
B4's, through the new services (A-085), keeping src/seed/reference-pricing.ts as the price definition.
Coverage (NFR-015, docs/TEST_STRATEGY.md section 6): put the tax calculator under
src/modules/mdm/domain/tax/ and uncomment its 100 percent gate in vitest.config.mts; put the promotion
rules under src/modules/mdm/domain/pricing/, where B4's gate already covers them. Fill every branch the
gates expose; the gate does not pass on a lowered number.
Stop at the gate and write docs/sessions/B04c-master-data-continued.md.
```

## B4 continued (d) — Promotions, the rest of master data and the MDM seed

**Split on 2026-11-15 (A-103):** B04d built promotions and coupons and passed that part of the gate; the rest of master data and the MDM seed moved to "B04d continued" below, which carries the rest of this gate.

Branch `b04d-master-data-promotions`, from `b04c-master-data-continued` (stacked; nothing is merged until the owner approves). Report `docs/sessions/B04d-master-data-promotions.md`. B04 continued built the tax sub-domain and split (A-097, ADR-0026 Amendments). Gate: promotions apply only to tier, channel and base prices and stack by their rules (two in one stack group, only the larger applies; an exclusive 10 percent with a 5 percent in another group applies only the exclusive one), and a coupon limited to 100 refuses the 101st under 20 concurrent redemptions without exceeding 100; every master data write refuses the wrong role; the seeded farm's MDM data, its tax scheme version 1 included, is written through the MDM services, and `calculateTax` answers on a fresh `pnpm run setup`.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B04c-master-data-continued.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the MDM requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/mdm.md, the MDM card in docs/MODULE_BOUNDARIES.md, and ADR-0004 (the promotions part),
ADR-0036 and ADR-0039. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Before building: remove the multer override if @nestjs/platform-express 11.2.10 has passed the 14-day
floor (A-076). Copy the B3 Product slice's shape for every endpoint, with the fragment moved from the
planned file (scripts/contract/move-to-code.ts), and the tax slice's shape for maker-checker documents.
Then execute B04d only, on branch b04d-master-data-promotions, branched from b04c-master-data-continued:
promotions and coupons in the engine after the base price (FR-MDM-018), the promotion rules under
src/modules/mdm/domain/pricing/ where the 100 percent gate already covers them, the coupon limit held by
a row lock in the database, the discount a separate recorded adjustment on the line; the rest of master
data (categories, units of measure with CR-003's displayDecimals, species, grades, weight bands,
customers and addresses, tiers, suppliers, branches, locations, payment methods, delivery zones, reason
codes, assignCustomerPriceList, updateProduct, the price list listings); and the MDM seed through the
new services (A-085), including tax scheme version 1 with the ADR-0020 seed matrix drafted by the
seeded Accountant and approved by the seeded Owner, keeping src/seed/reference-pricing.ts as the price
definition. Imports and exports (FR-MDM-019, FR-MDM-020) need the file store, which is B04e's: build
them there or record them as deferred. Write the failing tests first for every money and permission rule.
Stop at the gate, write docs/sessions/B04d-master-data-promotions.md, push, and open a stacked pull
request against b04c-master-data-continued.
```

## B04d continued — The rest of master data and the MDM seed

Branch `b04d-continued-master-data`, from `b04d-master-data-promotions` (stacked; nothing is merged until the owner approves). Report `docs/sessions/B04d-continued-master-data.md`. B04d built promotions and coupons (FR-MDM-018, ADR-0040, contract 1.6.0) and split at that sub-domain boundary (A-103, ADR-0026 Amendments). Gate: every master data write refuses the wrong role; the seeded farm's MDM data, its tax scheme version 1 included, is written through the MDM services, and `calculateTax` answers on a fresh `pnpm run setup`. When this gate passes, B04d's gate as a whole has passed.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B04d-master-data-promotions.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the MDM requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/mdm.md, the MDM card in docs/MODULE_BOUNDARIES.md, ADR-0036, ADR-0039 and ADR-0040.
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Before building: remove the multer override if @nestjs/platform-express 11.2.10 has passed the 14-day
floor (A-076). Copy the B3 Product slice's shape for every endpoint, with the fragment moved from the
planned file (scripts/contract/move-to-code.ts), and the promotion slice's shape (B04d) for lists,
updates with a version and maker-checker documents.
Then execute B04d continued only, on branch b04d-continued-master-data, branched from
b04d-master-data-promotions: the rest of master data (categories, units of measure with CR-003's
displayDecimals, species, grades, weight bands, customers and addresses, tiers, suppliers, branches,
locations, payment methods, delivery zones, reason codes, assignCustomerPriceList, updateProduct, the
price list listings), each write with a wrong-role refusal; and the MDM seed through the services (A-085),
including tax scheme version 1 with the ADR-0020 seed matrix drafted by the seeded Accountant and approved
by the seeded Owner, keeping src/seed/reference-pricing.ts as the price definition, and seeded promotions
through Promotions. Imports and exports (FR-MDM-019, FR-MDM-020) need the file store, which is B04e's:
build them there or record them as deferred. Write the failing tests first for every money and permission
rule. Stop at the gate, write docs/sessions/B04d-continued-master-data.md, push, and open a stacked pull
request against b04d-master-data-promotions.
```

## B04d continued 2 — Parties, locations and the rest of the MDM seed

Branch `b04d2-parties-locations`, from `b04d-continued-master-data` (stacked; nothing is merged until the owner approves). Report `docs/sessions/B04d2-parties-locations.md`. B04d continued built the catalogue (categories, units with CR-003, species, grades, weight bands, `updateProduct`; contract 1.7.0) and the seed through services for the catalogue, the price lists, tax scheme version 1 and the promotions (ADR-0041), then split at that sub-domain boundary (A-108, ADR-0026 Amendments). Gate: every remaining master data write refuses the wrong role; branches, locations and customers are seeded through the MDM services, the caterer's contract list is assigned through `assignCustomerPriceList`, and no part of the MDM seed is written as SQL. When this gate passes, B04d's gate as a whole has passed.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B04d-continued-master-data.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the MDM requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/mdm.md, the MDM card in docs/MODULE_BOUNDARIES.md, ADR-0036, ADR-0040 and ADR-0041.
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Before building: remove the multer override if @nestjs/platform-express 11.2.10 has passed the 14-day
floor (A-076). Copy the catalogue slice's shape (B04d continued: CatalogueAdmin, PgCatalogueStore,
CatalogueController) for every endpoint, with the fragment moved from the planned file
(scripts/contract/move-to-code.ts).
Then execute B04d continued 2 only, on branch b04d2-parties-locations, branched from
b04d-continued-master-data: customers and addresses (FR-MDM-008, with Ghana phone normalisation), tiers,
suppliers (FR-MDM-007), branches and locations (FR-MDM-006, the parent in the same branch, enforced by the
database too), payment methods (FR-MDM-009), delivery zones and quoteDelivery (FR-MDM-010), reason codes
(FR-MDM-011, a fixed list seeded by migration), the price list listings and updates (listPriceLists,
updatePriceList, archivePriceList, listPriceListVersions, listPriceListEntries), assignCustomerPriceList
(FR-MDM-021) and archiveProduct, each write with a wrong-role refusal; and the rest of the MDM seed
through the services (A-085, ADR-0041): branches, locations and customers move from src/seed/farm-b3.ts
and src/seed/farm-b4.ts into src/seed/farm-mdm.ts, and the caterer's list is assigned through
assignCustomerPriceList, replacing the interim SQL there. Imports and exports (FR-MDM-019, FR-MDM-020)
need the file store, which is B04e's: build them there or record them as deferred. Write the failing
tests first for every money and permission rule. Stop at the gate, write
docs/sessions/B04d2-parties-locations.md, push, and open a stacked pull request against
b04d-continued-master-data.
```

## B04d continued 3 — Suppliers and the reference data

Branch `b04d3-reference-data`, from `b04d2-parties-locations` (stacked; nothing is merged until the owner approves). Report `docs/sessions/B04d3-reference-data.md`. B04d continued 2 built branches and locations, customers with their tiers and addresses, and `assignCustomerPriceList` (contract 1.8.0, ADR-0042), and moved the rest of the MDM seed onto the services, then split at that sub-domain boundary (A-114, ADR-0026 Amendments). Gate: every remaining master data write refuses the wrong role; reason codes are a fixed list seeded by migration with no write operation; `quoteDelivery` returns exactly 1,500 pesewas for an address in a zone whose fee is 1,500, and "delivery unavailable" (not zero) for an address in none; payment methods and delivery zones are seeded through the MDM services. When this gate passes, B04d's gate as a whole has passed.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B04d2-parties-locations.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the MDM requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/mdm.md, the MDM card in docs/MODULE_BOUNDARIES.md, ADR-0036, ADR-0041 and ADR-0042.
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Before building: remove the multer override if @nestjs/platform-express 11.2.10 has passed the 14-day
floor (A-076). Copy the parties and locations slice's shape (B04d continued 2: AdminKit, PartiesAdmin,
PgPartiesStore, PartiesController) for every endpoint, with the fragment moved from the planned file
(scripts/contract/move-to-code.ts).
Then execute B04d continued 3 only, on branch b04d3-reference-data, branched from
b04d2-parties-locations: suppliers (FR-MDM-007, phones normalised as customers' are), payment methods
(FR-MDM-009), delivery zones and quoteDelivery (FR-MDM-010, with the expand migration that adds
delivery_zone_id to mdm.customer_address and resolves it at save, A-112), reason codes (FR-MDM-011, a fixed
list seeded by migration), the price list listings and updates (listPriceLists, updatePriceList,
archivePriceList, listPriceListVersions, listPriceListEntries) and archiveProduct, each write with a
wrong-role refusal; and their seed through the services (A-085, ADR-0041): the payment methods and a
Dodowa delivery zone. Imports and exports (FR-MDM-019, FR-MDM-020) need the file store, which is B04e's:
build them there or record them as deferred. Write the failing tests first for every money and permission
rule (a zone fee is exact pesewas). Stop at the gate, write docs/sessions/B04d3-reference-data.md, push,
and open a stacked pull request against b04d2-parties-locations.
```

## B4 continued (e) — The B3 carry-overs in IAM

**Built, and split (A-121).** B04e built user, role-reading and grant administration and moved the IAM seed onto the services (ADR-0043); the rest moved to the two sections that follow. The opener below is kept as it was run.

Branch `b04e-iam-carry-overs`, from `b04d3-reference-data` (stacked). Report `docs/sessions/B04e-iam-carry-overs.md`. Gate: the A-087 operations are live (the file store with uploads, the malware scanner and `evidence_file_id` on `iam.approval_request`; user and grant administration; customer registration and phone verification; password reset with CR-004 point 3's error codes; `approveRequest`, `rejectRequest`, `listApprovals` and `getApproval` over the existing mechanism), each with a wrong-role refusal; the IAM seed is written through the IAM services. When this gate passes, B04 continued's gate as a whole has passed.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B04d3-reference-data.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the IAM requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/iam.md, the IAM card in docs/MODULE_BOUNDARIES.md, ADR-0017, ADR-0034, ADR-0035 and A-057
in docs/ASSUMPTIONS.md. Use docs/prompts/module-build-prompt.md as the recipe, and run
hakorem-security-review on every operation: they are authentication, uploads and permissions.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B04e only, on branch b04e-iam-carry-overs, branched from b04d3-reference-data: the
A-087 items listed in the gate, MDM's imports and exports if B04d continued 3 deferred them, and the IAM seed through
the IAM services (A-085). Write the failing tests first for every permission rule.
Stop at the gate, write docs/sessions/B04e-iam-carry-overs.md, push, and open a stacked pull request
against b04d3-reference-data.
```

## B04e continued — Roles, approvals and the customer realm

**Built** (contract 1.11.0, A-122, A-123): the whole gate, with no split. The opener below is kept as it was run.

Branch `b04e2-auth-approvals`, from `b04e-iam-carry-overs` (stacked; nothing is merged until the owner approves). Report `docs/sessions/B04e2-auth-approvals.md`. B04e built user, role-reading and grant administration (contract 1.10.0, A-120) and moved the IAM seed onto the services (ADR-0043), then split at that sub-domain boundary (A-121, ADR-0026 Amendments). Gate: `createRole` and `updateRole` (step-up, system roles not deletable), `listApprovals`, `getApproval`, `approveRequest`, `rejectRequest` and `cancelApprovalRequest` over the existing mechanism, `registerCustomer` and `verifyCustomerPhone` (FR-IAM-019: an identical answer for a known phone, a 6th wrong code refused even if correct), and `requestPasswordReset` and `resetPassword` (FR-IAM-020, with CR-004 point 3's named error codes for a wrong, used or expired token) are live, each write with a wrong-role refusal.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B04e-iam-carry-overs.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the IAM requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/iam.md, the IAM card in docs/MODULE_BOUNDARIES.md, ADR-0017, ADR-0034, ADR-0035 and
ADR-0043. Use docs/prompts/module-build-prompt.md as the recipe, and run hakorem-security-review on every
operation: they are authentication, approvals and permissions.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Copy the user and grant slice's shape (B04e: AccessAdmin, PgAccessStore, AccessController) for every
endpoint, with the fragment moved from the planned file (scripts/contract/move-to-code.ts).
Then execute B04e continued only, on branch b04e2-auth-approvals, branched from b04e-iam-carry-overs:
role writes (createRole, updateRole), the approval endpoints over the existing Approvals mechanism
(listApprovals, getApproval, approveRequest, rejectRequest, cancelApprovalRequest), customer registration
and phone verification (FR-IAM-019), and password reset (FR-IAM-020) with CR-004 point 3's error codes.
Notification delivery is B11's: send the codes through the existing notification port and record what
waits. Write the failing tests first for every permission rule. Stop at the gate, write
docs/sessions/B04e2-auth-approvals.md, push, and open a stacked pull request against b04e-iam-carry-overs.
```

## B04e continued 2 — The file store, uploads and MDM imports

**Built in part** (contract 1.12.0, ADR-0044, A-124): the file store, the scanner and `evidence_file_id`. The session split at the boundary between the file store and its consumers (A-125); product images and the imports and exports are B04e continued 3's. The opener below is kept as it was run.

Branch `b04e3-file-store-imports`, from `b04e2-auth-approvals` (stacked). Report `docs/sessions/B04e3-file-store-imports.md`. Gate: `uploadFile`, `getFile` and `createFileSignedUrl` are live on the platform file store (size cap before the body is read, type by content sniffing, a random key, scan status `PENDING` until the malware scanner (A-057) says `CLEAN`, signed expiring URLs logged), `iam.approval_request.evidence_file_id` exists with its foreign key, product images attach through it, and MDM's imports and exports (FR-MDM-019, FR-MDM-020) run with a dry-run preview, each write with a wrong-role refusal. When this gate passes, B04e's and B04 continued's gates as a whole have passed.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B04e2-auth-approvals.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the MDM and DOC requirement blocks' file and import requirements in docs/SRS.md
(FR-MDM-019, FR-MDM-020 and the DOC upload requirements, nothing else), docs/data-model/iam.md,
docs/data-model/mdm.md, the platform and MDM cards in docs/MODULE_BOUNDARIES.md, ADR-0025, ADR-0032 and
A-057 in docs/ASSUMPTIONS.md. Use docs/prompts/module-build-prompt.md as the recipe, and run
hakorem-security-review on every operation: they are uploads, exports and permissions.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B04e continued 2 only, on branch b04e3-file-store-imports, branched from b04e2-auth-approvals:
the file store with uploadFile, getFile and createFileSignedUrl, the malware scanner (A-057),
evidence_file_id on iam.approval_request, product images, and MDM's imports and exports with a dry run.
Write the failing tests first for every permission rule. Stop at the gate, write
docs/sessions/B04e3-file-store-imports.md, push, and open a stacked pull request against b04e2-auth-approvals.
```

## B04e continued 3 — Product images and MDM imports and exports

**Built in part** (contract 1.13.0, ADR-0045, A-126): product photographs, their public variants and the gallery operations. The session split at the boundary between the photographs and the spreadsheet imports and exports (A-127); the imports and exports are B04e continued 4's. The opener below is kept as it was run.

Branch `b04e4-product-images-imports`, from `b04e3-file-store-imports` (stacked). Report `docs/sessions/B04e4-product-images-imports.md`. B04e continued 2 built the file store (contract 1.12.0, ADR-0044, A-124): `uploadFile`, `getFile` and `createFileSignedUrl` in the DOC module over the platform `FileStore`, the ClamAV scan in the worker, and `evidence_file_id`, then split at the boundary between the file store and its consumers (A-125, ADR-0026 Amendments). Gate: `addProductImage` (and the other product image operations the contract plans) attaches a CLEAN `PRODUCT_IMAGE` file through `mdm.product_image`, re-encoded into variants at 320, 640 and 1280 pixels (WebP with a JPEG fallback) in `platform.stored_file_variant`, none above 200 KB at 640 pixels for a 4 MB JPEG, the original never served publicly (FR-DOC-005); and MDM's imports and exports (FR-MDM-019, FR-MDM-020: `listImportJobs`, `createImportJob`, `getImportJob`, `listImportErrors`, `applyImportJob`, `cancelImportJob`, `createExportJob`) run with a dry run that writes nothing, apply all or none, and audit exports with their row count, step-up above the bulk threshold and a signed expiring link, each write with a wrong-role refusal. When this gate passes, B04e's and B04 continued's gates as a whole have passed.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B04e3-file-store-imports.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read FR-MDM-019, FR-MDM-020, FR-DOC-005 and SEC-009 in docs/SRS.md (nothing else),
docs/data-model/mdm.md (product images, import jobs and their errors), docs/data-model/platform.md
(the file store tables), the platform, MDM and DOC cards in docs/MODULE_BOUNDARIES.md, ADR-0041, ADR-0044
and A-124 and A-125 in docs/ASSUMPTIONS.md. Use docs/prompts/module-build-prompt.md as the recipe, and run
hakorem-security-review on every operation: they are uploads, exports and permissions.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B04e continued 3 only, on branch b04e4-product-images-imports, branched from
b04e3-file-store-imports: product images through the file store with their variants (an image library
needs an ADR), and MDM's imports and exports with a dry run (a spreadsheet library needs an ADR). Reuse
the platform FileStore and the DOC upload; do not add a second upload path. Write the failing tests first
for every permission rule. Stop at the gate, write docs/sessions/B04e4-product-images-imports.md, push,
and open a stacked pull request against b04e3-file-store-imports.
```

## B04e continued 4 — MDM imports and exports

**Built in part** (contract 1.14.0, ADR-0046, A-128): the import and export mechanism (the spreadsheet codec, the seven operations, the job rules in the database) with the customer sheet, and that part of the gate passed. The session split at the boundary between the mechanism and the remaining sheets (A-129); those are B04e continued 5's, and opening stock is B5's. The opener below is kept as it was run.

Branch `b04e5-mdm-imports-exports`, from `b04e4-product-images-imports` (stacked). Report `docs/sessions/B04e5-mdm-imports-exports.md`. B04e continued 3 built product photographs (contract 1.13.0, ADR-0045, A-126): the worker's variants in `platform.stored_file_variant`, `addProductImage` and `removeProductImage` over `mdm.product_image`, then split at the boundary between the photographs and the spreadsheet imports (A-127, ADR-0026 Amendments). Gate: MDM's imports and exports (FR-MDM-019, FR-MDM-020: `listImportJobs`, `createImportJob`, `getImportJob`, `listImportErrors`, `applyImportJob`, `cancelImportJob`, `createExportJob`) run over an `IMPORT` file from the file store with a dry run that writes nothing, apply all or none in one transaction, and audit exports with their row count, step-up above the bulk threshold (SEC-009) and a signed expiring link, each write with a wrong-role refusal. `OPENING_STOCK` writes stock, which INV owns and B5 builds: decide with an assumption whether its dry run and apply wait for B5. When this gate passes, B04e's and B04 continued's gates as a whole have passed.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B04e4-product-images-imports.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read FR-MDM-019, FR-MDM-020 and SEC-009 in docs/SRS.md (nothing else), docs/data-model/mdm.md
(import jobs and their errors, and the tables of the entities an import writes), docs/data-model/platform.md
(the file store tables), the platform, MDM and DOC cards in docs/MODULE_BOUNDARIES.md, ADR-0041, ADR-0044,
ADR-0045 and A-124 to A-127 in docs/ASSUMPTIONS.md. Use docs/prompts/module-build-prompt.md as the recipe, and
run hakorem-security-review on every operation: they are uploads, exports and permissions.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B04e continued 4 only, on branch b04e5-mdm-imports-exports, branched from
b04e4-product-images-imports: MDM's imports and exports with a dry run (a spreadsheet library needs an ADR),
reading the IMPORT file through the platform FileStore; do not add a second upload path. Write the failing
tests first for every permission rule. Stop at the gate, write docs/sessions/B04e5-mdm-imports-exports.md,
push, and open a stacked pull request against b04e4-product-images-imports.
```

## B04e continued 5 — The remaining MDM import sheets

**Built** (contract 1.15.0, A-130): the product, supplier, location and price list entry sheets, and the gate passed. With it B04e's and B04 continued's gates as a whole have passed. The opener below is kept as it was run.

Branch `b04e6-mdm-import-sheets`, from `b04e5-mdm-imports-exports` (stacked). Report `docs/sessions/B04e6-mdm-import-sheets.md`. B04e continued 4 built the import and export mechanism (contract 1.14.0, ADR-0046, A-128): `src/platform/spreadsheet/` (XLSX and CSV on Node's zlib, no dependency), `MdmImports` with the seven operations over `mdm.import_job` (HK009), and one `EntitySheet`, `CustomerSheet`, which applies rows through `PartiesAdmin.createCustomerIn` and `updateCustomerIn`; then it split at the boundary between the mechanism and the remaining sheets (A-129, ADR-0026 Amendments). Gate: the `PRODUCT`, `SUPPLIER`, `LOCATION` and `PRICE_LIST_ENTRY` sheets each import with a dry run that writes nothing and apply all rows or none through the entity's own service in the import's transaction (an `...In` method like `createCustomerIn`), and export audited with their row count and a fresh step-up, each with a wrong-role refusal and its own row-error tests; `AVAILABLE_ENTITIES` then lists every entity but `OPENING_STOCK`, which stays 422 `IMPORT_ENTITY_NOT_AVAILABLE` until B5. When this gate passes, B04e's and B04 continued's gates as a whole have passed.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B04e5-mdm-imports-exports.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read FR-MDM-019 and FR-MDM-020 in docs/SRS.md and the requirements of the entities a sheet
writes (FR-MDM-001 products, the supplier, location and price list entry requirements; nothing else),
docs/data-model/mdm.md (import jobs and the tables of products, suppliers, locations and price list entries),
the MDM card in docs/MODULE_BOUNDARIES.md, ADR-0046 and A-128 and A-129 in docs/ASSUMPTIONS.md. Use
docs/prompts/module-build-prompt.md as the recipe, and run hakorem-security-review on every sheet: they are
imports, exports and permissions.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B04e continued 5 only, on branch b04e6-mdm-import-sheets, branched from
b04e5-mdm-imports-exports: one EntitySheet each for products, suppliers, locations and price list entries
(price list entries into a draft version, never an active one), each writing through the entity's own
service in the import's transaction. Reuse MdmImports and the platform spreadsheet codec; do not add a
dependency. Write the failing tests first for every permission rule and every price. Stop at the gate,
write docs/sessions/B04e6-mdm-import-sheets.md, push, and open a stacked pull request against
b04e5-mdm-imports-exports.
```

## B5 — Inventory and the stock movement ledger

**Built in part; the session split** (A-131, ADR-0026 Amendments): the movement ledger and every database invariant, valuation under its 100 percent gate, `Stock.postIn`, `Lineage` and `BalanceReconciliation`, contract unchanged at 1.15.0. The rest is B05 continued, below. The opener is kept as it was run.

Branch `b05-inventory-ledger`. Report `docs/sessions/B05-inventory-ledger.md`. Gate: on-hand derived from movements matches a hand count, stock cannot go negative outside the allowed movement types, and a lot traces in both directions. B5 also builds the `OPENING_STOCK` import sheet, deferred from B04e continued 4 (A-128).

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B04e6-mdm-import-sheets.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the INV requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/inv.md, the INV card in docs/MODULE_BOUNDARIES.md, and ADR-0002, ADR-0005,
ADR-0018, ADR-0019 and ADR-0027 (the stock exception part). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B05 only, on branch b05-inventory-ledger: the append-only movement ledger with the balance
trigger, movement types and reason codes, locations and virtual locations, stock units and lineage,
cost pools with specific identification and weighted average, reservations and holds, goods receipts,
transfers, adjustments with approval, stock take, stock exceptions, and the tests ADR-0002 requires,
each rejection path as its own integration test (negative stock, double sale of a serial unit, sale
under hold, update and delete refused). Extend the seed with stock. Build the OPENING_STOCK import sheet
too (A-128): MDM sits below INV, so the sheet is INV's, registered with MdmImports through a port MDM
defines and INV implements (like ProductUsageCheck; a new port needs an ADR), posting OPENING_BALANCE
movements in the import's transaction; read ADR-0046 for the mechanism.
Coverage (NFR-015, docs/TEST_STRATEGY.md section 6): put stock valuation under
src/modules/inv/domain/valuation/ and uncomment its 100 percent gate in vitest.config.mts before the
gate passes. Fill every branch it exposes; the gate does not pass on a lowered number.
Stop at the gate and write docs/sessions/B05-inventory-ledger.md.
```

## B05 continued — Stock documents, the INV endpoints, opening stock and the seed

**Built in part; the session split** (A-138, ADR-0026 Amendments): goods receipts (migration 0047, permissions 0048 and 0049, six operations), stock on hand at cost, a stock unit and the trace over HTTP, CR-001 and CR-003 point 2 (contract 1.16.0), and the seed with stock through the services; the hand count of the seeded farm and the two-way trace over the API pass. The rest is B05 continued 2, below. The opener is kept as it was run.

Branch `b05b-inventory-documents`, from `b05-inventory-ledger` (stacked). Report `docs/sessions/B05b-inventory-documents.md`. B5 built the ledger core (A-131): migrations 0042 to 0046, schema `inv` with every stock invariant in the triggers of 0044 (SQLSTATE HK010, the rule as the constraint name), MDM's published functions `location_stock_facts` and `product_tracking` (ADR-0047), `src/modules/inv/domain/valuation/` under its gate, `Stock.postIn` (serializable only; refusals arrive as `INSUFFICIENT_STOCK`, `STOCK_UNIT_NOT_AVAILABLE`, `STOCK_UNIT_ON_HOLD`, `STOCK_UNIT_RESERVED`, `STOCK_MOVEMENT_ALREADY_REVERSED`; the ADR-0003 posting event through the outbox), `Lineage.linkIn` and `trace`, and `BalanceReconciliation.run` (raises `BALANCE_DRIFT`, corrects nothing; not yet scheduled). Gate: the B5 gate in full: on-hand derived from movements matches a hand count of the seeded farm, stock cannot go negative outside the allowed movement types, and a lot traces in both directions over the API, with every INV write refusing the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B05-inventory-ledger.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the INV requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/inv.md, the INV card in docs/MODULE_BOUNDARIES.md, ADR-0002, ADR-0005, ADR-0018,
ADR-0019, ADR-0027 (the stock exception part), ADR-0046 and ADR-0047, A-128 and A-131 to A-134 in
docs/ASSUMPTIONS.md, and migration 0044. Use docs/prompts/module-build-prompt.md as the recipe, and run
hakorem-security-review on adjustments, write-offs and the opening stock import.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B05 continued only, on branch b05b-inventory-documents, branched from b05-inventory-ledger:
goods receipts, transfers with in-transit and receipt variance, adjustments with approval at the
threshold (maker and checker differ), stock takes with blind counts and cycle counts that refuse
overlapping scopes, the hold, reservation and exception services with the reservation expiry job,
temperature readings with automatic quarantine, reorder and expiry alerts (and the refusal to sell an
expired lot), the scheduling of the nightly recompute, and the INV endpoints of the contract with their
permissions, each write with a wrong-role refusal; answer CR-001 and CR-003 point 2 on the stock lines.
Post every movement through Stock.postIn; never write a projection. Build the OPENING_STOCK import sheet
(A-128): the sheet is INV's, registered with MdmImports through a port MDM defines and INV implements
(a new port needs an ADR), posting OPENING_BALANCE movements in the import's transaction. Extend the seed
with stock through the services. Keep the valuation gate at 100 percent. Stop at the gate and write
docs/sessions/B05b-inventory-documents.md.
```

## B05 continued 2 — Transfers, adjustments, stock takes, holds, cold chain, alerts and opening stock

**Built in part; the session split** (A-140, ADR-0026 Amendments): the movement reads and their reversal with approval, transfers through in-transit with receipt variance, and adjustments with approval at the threshold (migrations 0050 to 0053, 15 operations, contract 1.17.0). The rest is B05 continued 3 and B05 continued 4, below. The opener is kept as it was run.

Branch `b05c-inventory-control`, from `b05b-inventory-documents` (stacked). Report `docs/sessions/B05c-inventory-control.md`. B05 continued built goods receipts (migration 0047: `inv.goods_receipt`, its lines and `inv.goods_receipt_animal`, frozen once posted; `GoodsReceipts.createIn` and `postIn` posting through `Stock.postIn`), stock on hand at cost with each line's exact share of its pool (`domain/valuation/pool-lines.ts`, under the 100 percent gate), `getStockUnit`, `traceStockUnit`, MDM's `MasterDataRefs`, `Authoriser.scopes` for narrowing lists to a reader's grants, the permissions `inv.stock.read` and `inv.goods_receipt.*` (A-135), contract 1.16.0, and the seed with stock (`src/seed/farm-inv.ts`, its hand count in `SEED_HAND_COUNT`). Gate: the B5 gate in full: on-hand derived from movements matches a hand count of the seeded farm, stock cannot go negative outside the allowed movement types, and a lot traces in both directions over the API, with every INV write refusing the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B05b-inventory-documents.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the INV requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/inv.md, the INV card in docs/MODULE_BOUNDARIES.md, ADR-0002, ADR-0005, ADR-0017,
ADR-0018, ADR-0019, ADR-0027 (the stock exception part), ADR-0046 and ADR-0047, A-128, A-131 to A-138
in docs/ASSUMPTIONS.md, and migrations 0044 and 0047. Use docs/prompts/module-build-prompt.md as the
recipe, and run hakorem-security-review on adjustments, write-offs and the opening stock import.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B05 continued 2 only, on branch b05c-inventory-control, branched from b05b-inventory-documents:
transfers with in-transit and receipt variance, adjustments with approval at the threshold (maker and
checker differ), stock takes with blind counts and cycle counts that refuse overlapping scopes, the hold,
reservation and exception services with the reservation expiry job, temperature readings with automatic
quarantine, reorder and expiry alerts (and the refusal to sell an expired lot), the scheduling of the
nightly recompute, and the remaining INV endpoints of the contract (movements and their reversal, stock
units and their movements, availability, holds, reservations, exceptions, transfers, adjustments, stock
takes, reorder rules, alerts, temperature readings) with their permissions, each write with a wrong-role
refusal. Post every movement through Stock.postIn; never write a projection. Build the OPENING_STOCK
import sheet (A-128): the sheet is INV's, registered with MdmImports through a port MDM defines and INV
implements (a new port needs an ADR), posting OPENING_BALANCE movements in the import's transaction; then
decide whether a goods receipt of kind OPENING stays refused (A-136). Extend the seed through the services
where these documents need it. Keep the valuation gate at 100 percent. Run the B5 gate in full, stop at
it and write docs/sessions/B05c-inventory-control.md.
```

## B05 continued 3 — Stock takes, holds, reservations and exceptions

Branch `b05d-inventory-counts-holds`, from `b05c-inventory-control` (stacked). Report `docs/sessions/B05d-inventory-counts-holds.md`. B05 continued 2 built movements and their reversal (`StockMovements`, `inv.stock_reversal`, approval kind `STOCK_REVERSAL`), transfers (`StockTransfers`, through the branch's `IN_TRANSIT` location, a shortfall as `ADJUST_LOSS` with a `TRANSFER_VARIANCE` exception) and adjustments (`StockAdjustments`, approval kind `STOCK_WRITE_OFF`, the threshold copied onto the document from `Approvals.judgeIn`), with the shared command and view helpers in `application/stock-command.ts`, the line rules in `domain/stock-documents.ts`, `valueAtAverage` under the valuation gate, migrations 0050 to 0053 and contract 1.17.0 (A-139). Gate: a stock take posts a gain or loss per variance from blind counts and its variance value at or above the threshold waits for approval; a cycle count of an overlapping scope is refused; a hold blocks a sale until released by a named user with a reason, and a withdrawal hold cannot be released; an expired reservation is released by the job; every write refuses the wrong role.

**Split (A-143):** this session built stock takes, cycle counts and holds and passed that part of the gate. Reservations, the expiry job, exceptions, availability and the stock unit list moved to B05 continued 3b below.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B05c-inventory-control.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the INV requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/inv.md, the INV card in docs/MODULE_BOUNDARIES.md, ADR-0002, ADR-0005, ADR-0017,
ADR-0018, ADR-0019, ADR-0027 (the stock exception part) and ADR-0047, A-131 to A-140 in
docs/ASSUMPTIONS.md, migrations 0044 and 0051, and src/modules/inv/application/stock-adjustments.ts as the
pattern for a document with approval. Use docs/prompts/module-build-prompt.md as the recipe, and run
hakorem-security-review on stock-take variance posting, hold release and exception resolution.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B05 continued 3 only, on branch b05d-inventory-counts-holds, branched from b05c-inventory-control:
stock takes (createStockTake through submitStockTake, listStockTakes, getStockTake, listStockTakeLines,
cancelStockTake) with expected figures frozen at start and hidden from the counter, recounts, a variance
report, STOCKTAKE_GAIN and STOCKTAKE_LOSS movements, and approval of a variance value at or above the
threshold (STOCK_WRITE_OFF, maker and checker differ); cycle counts that refuse overlapping scopes; the
hold service (listStockHolds, createStockHold for QUARANTINE and INVESTIGATION, releaseStockHold with a
named user and a reason, a WITHDRAWAL hold never released early) and the in-process Holds interface LIV
will call; the reservation service (listStockReservations, releaseStockReservation, the Reservations
interface with serializable reserve) and the scheduled reservation expiry job publishing
inv.ReservationExpired; the exception service (listStockExceptions, getStockException,
resolveStockException posting any correction through the adjustment path); listStockAvailability and
listStockUnits. Each write with a wrong-role refusal. Post every movement through Stock.postIn; never
write a projection. Keep the valuation gate at 100 percent. Stop at the gate and write
docs/sessions/B05d-inventory-counts-holds.md.
```

## B05 continued 3b — Reservations, exceptions, availability and the stock unit list

Branch `b05d2-inventory-reservations-exceptions`, from `main` (each phase is merged into `main` when green, ADR-0026 Amendments). Report `docs/sessions/B05d2-inventory-reservations-exceptions.md`. B05 continued 3 built stock takes and cycle counts (`StockTakes`, migration 0054, the `STOCK_WRITE_OFF` approval shared with adjustments through `StockWriteOffs`) and holds (`StockHolds` with `placeIn`, migration 0057), with permissions in 0055, 0056, 0058 and 0059 and contract 1.18.0 (A-141, A-142). Gate: one active reservation per animal and reserved never above available, proved under concurrency; an expired reservation is released by the scheduled job exactly as reserved and `inv.ReservationExpired` is published through the outbox; a stock exception is resolved once with a resolution kind and note, any correction posted through the adjustment path; availability is on hand less reserved less held; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B05d-inventory-counts-holds.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the INV requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/inv.md, the INV card in docs/MODULE_BOUNDARIES.md, ADR-0002, ADR-0005, ADR-0010,
ADR-0017, ADR-0019, ADR-0027 (the stock exception part), ADR-0047 and ADR-0048, A-131 to A-143 in
docs/ASSUMPTIONS.md, migrations 0044 and 0057, and src/modules/inv/application/stock-holds.ts and
stock-adjustments.ts as the patterns. Use docs/prompts/module-build-prompt.md as the recipe, and run
hakorem-security-review on reservation release and exception resolution.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B05 continued 3b only, on branch b05d2-inventory-reservations-exceptions, branched from
main: the reservation service (listStockReservations, releaseStockReservation,
the Reservations interface with serializable reserve and consume, one active reservation per animal,
reserved never above available, proved under concurrency) and the scheduled reservation expiry job
releasing exactly what it reserved and publishing inv.ReservationExpired through the outbox; the
exception service (listStockExceptions, getStockException, resolveStockException with a resolution kind
and note, posting any correction through the adjustment path and its approval); ADR-0048 (owner, 2026-11-15):
receiveStockTransfer stops posting a shortfall as a loss and holds it instead (never sellable, reservable or
transferable; the hand count still reconciles), and resolveStockException clears a TRANSFER_VARIANCE either
by writing it off under the adjustment threshold and step-up (202 ApprovalPending above it, maker never the
checker, threshold copied onto the document) or by recording the goods as found, each test-first; listStockAvailability
(on hand less reserved less held) and listStockUnits. Each write with a wrong-role refusal. Post every
movement through Stock.postIn; never write a projection. Keep the valuation gate and the stock-take and
hold domain gates at 100 percent. Stop at the gate and write
docs/sessions/B05d2-inventory-reservations-exceptions.md.
```

## B05 continued 4 — Cold chain, alerts, opening stock and the B5 gate

Branch `b05e-inventory-cold-chain-opening`, from `main` (each phase is merged into `main` when green, ADR-0026 Amendments). Report `docs/sessions/B05e-inventory-cold-chain-opening.md`. Gate: the B5 gate in full: on-hand derived from movements matches a hand count of the seeded farm, stock cannot go negative outside the allowed movement types, and a lot traces in both directions over the API, with every INV write refusing the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B05d2-inventory-reservations-exceptions.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the INV requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/inv.md, the INV card in docs/MODULE_BOUNDARIES.md, ADR-0002, ADR-0005, ADR-0017,
ADR-0018, ADR-0019, ADR-0046, ADR-0047, ADR-0048 and ADR-0049, A-128 and A-131 to the latest INV assumption in
docs/ASSUMPTIONS.md, and migrations 0044 and 0047. Use docs/prompts/module-build-prompt.md as the
recipe, and run hakorem-security-review on the opening stock import and temperature quarantine.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B05 continued 4 only, on branch b05e-inventory-cold-chain-opening, branched from
main: temperature readings (listTemperatureReadings, recordTemperatureReading)
with automatic quarantine of every lot in the location in the reading's transaction, a
TEMPERATURE_EXCURSION exception and an event (a location's range is MDM's: read it through MDM's
interface, and a database rule that needs it needs a new proposed ADR, since ADR-0047 is not widened
silently); reorder rules (listReorderRules, createReorderRule, updateReorderRule) and listStockAlerts with
one low-stock alert per crossing; expiry alerts by a daily job and the refusal to sell an expired lot
(A-134 (j)); the scheduling of the nightly recompute (BalanceReconciliation) and the expiry alerts as ScheduledJob entries in
src/worker-app.ts (ADR-0049, as reservation-expiry is); the OPENING_STOCK import
sheet (A-128): the sheet is INV's, registered with MdmImports through a port MDM defines and INV
implements (a new port needs an ADR), posting OPENING_BALANCE movements in the import's transaction;
then decide whether a goods receipt of kind OPENING stays refused (A-136). Each write with a wrong-role
refusal. Post every movement through Stock.postIn; never write a projection. Extend the seed through the
services where these need it. Keep the valuation gate at 100 percent. Run the B5 gate in full, with a
walk that every INV write operation refuses the wrong role, stop at it and write
docs/sessions/B05e-inventory-cold-chain-opening.md.
```

## B05x — Dashboard tiles, branch management and label data, pulled forward for the frontend

Branch `b05x-dashboard-branches-labels`, from `main` (each phase is merged into `main` when green, ADR-0026 Amendments). Report `docs/sessions/B05x-dashboard-branches-labels.md`. Inserted by the owner on 2026-11-15 between B5 and B6: the frontend's UI phase needs these endpoints earlier than B12 schedules them. Everything is additive. Gate: getOwnerDashboard answers in one request with its sourceless figures null and listed with their reasons and phases; every tile whose data exists answers from the real API, and in getOwnerDashboard, with exact values on the seeded farm (stock value at cost equal to `listStockOnHand`'s total, the animal count equal to a hand count of serialised live stock units, the low stock count equal to the products at or below their reorder point, the purchases series equal to posted goods receipts at cost per day); the tiles whose data does not exist yet are in the contract, live only on the mock, and named in the openers that will build them; a branch can be deactivated, with its refusals, and branches and locations list only within the caller's grants; label data for a lot and a product answers from the real API; every operation refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is reasonable, record in the report
what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and MDM (branches and locations) requirement blocks of docs/SRS.md and NFR-023
(nothing else from the SRS), the RPT, MDM and INV cards in docs/MODULE_BOUNDARIES.md, ADR-0011 (published
views), ADR-0023 (the reporting read model), ADR-0026 (Amendments), ADR-0042 and ADR-0047, and the planned
contract's getOwnerDashboard and printPackLabels. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B05x only, on branch b05x-dashboard-branches-labels, branched from main:
1. Dashboard in RPT, reading only published views (ADR-0011, ADR-0023), scoped to the branches the caller
   holds rpt permissions at, money as integer pesewas, with asOf. Build getOwnerDashboard now (owner,
   2026-11-15: NFR-023 from the start, one call for the frontend to wire, never rewired): it composes the
   figures below, and its response carries a required list naming each figure that has no source yet and
   why (figure, reason, and the phase that makes it live), each such figure null exactly while it is
   listed. B8, B9a and B9b empty that list field by field with no contract change. Making those planned
   OwnerDashboard fields nullable is a change to a published (never implemented) shape: a LOUD changelog
   entry and a line at the top of the cold-read summary. If the contract versioning check calls it breaking,
   do not weaken the check and do not bump the major version: leave getOwnerDashboard out, finish the rest,
   and report the conflict. B12 keeps the caching and the performance budget. Also one operation per tile,
   for tiles embedded on other screens: stock value at cost, animals on hand (serialised live stock units
   on hand, by species), low stock count (products at or below their reorder point, from B05 continued 4's
   published view), and a purchases time series over a period (posted goods receipts at cost, per day in
   Africa/Accra), all live now; today's sales, cash position, outstanding receivables and a sales time
   series in the contract only (mock), never answered from code before their source exists, since a 200
   with a zero is a placeholder. Add a line to the B8, B9a and B9b openers naming the dashboard figures and
   tiles each must make live.
2. Branch and location management where B04d continued 2 left gaps: deactivate (and reactivate) a branch
   with its refusals (not the last active branch, not one holding stock or open documents, not the
   farm's own), and listBranches and listLocations scoped to the caller's grants. Kasoa and KNUST are real
   selling points the owner will create through the API: do not seed them as SEED data.
3. Label data for printing lot and product barcodes, if the contract does not expose it: a read that
   returns what a label prints (code, name, lot, weight, dates, the barcode payload and its symbology),
   no image rendering. printPackLabels stays B6's.
Each operation with a wrong-role refusal, written test-first; update the cold-read summary at the top of
docs/CONTRACT_CHANGELOG.md with every contract change. Record the schedule change in ADR-0026
Amendments.
Stop at the gate, write docs/sessions/B05x-dashboard-branches-labels.md, and merge into main when every
run on the pull request is green.
```

## B6 — Livestock and processing

Branch `b06-livestock-processing`, from `main` (ADR-0026 Amendments). Report `docs/sessions/B06-livestock-processing.md`. Gate: a processing order consumes an animal and produces lots whose costs sum exactly to the input cost plus the direct processing cost.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B05x-dashboard-branches-labels.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the LIV and PRC requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/liv.md and docs/data-model/prc.md, the LIV and PRC cards in docs/MODULE_BOUNDARIES.md,
and ADR-0018 and ADR-0019. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B06 only, on branch b06-livestock-processing, branched from main: the animal register, batches, weights and
growth, health events with veterinary withdrawal holds that nobody can release early, breeding,
mortality and culls with photograph and second approver above the threshold, rations and feed with
head-days allocation, processing orders with yield against standard and variance flag, relative-sales-value
cost allocation by largest remainder, packs and labels (printPackLabels, whose barcodes follow B05x's
LabelBarcode: CODE_128, A-151; an animal's weights carry their source, which getStockUnitLabel then shows). Write the allocation test first: outputs'
allocated costs sum exactly to input cost plus direct cost, including an awkward split. Extend the seed.
Stop at the gate and write docs/sessions/B06-livestock-processing.md.
```

## B06m — The master data contract requests CR-009 to CR-011

Branch `b06m-master-data-requests`, from `main`. Report `docs/sessions/B06m-master-data-requests.md`. Inserted on 2026-11-15 (A-155): every master data phase had finished, so three frontend requests about master data were declined by each later phase as "not this phase" and had no owner. Small and additive. Gate: `previewPriceListVersion` answers cursor pages comparing a draft with the version in force, by the pricing engine's own entry identity (product, grade, band, quantity break), each line `ADDED`, `CHANGED`, `REMOVED` or `UNCHANGED` with `counts`, exact on a seeded list with one of each, refusing the wrong role; the price list examples agree with one another and show a change; CR-011 is answered in the contract and the report.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md), CR-009, CR-010
and CR-011 above all: implement what is reasonable, record in the report what you declined and why, never
edit that file and never open frontend source.
For this phase, read the MDM requirement block of docs/SRS.md (units of measure and price lists only;
nothing else from the SRS), docs/data-model/mdm.md (units, price lists and their entries), the MDM card in
docs/MODULE_BOUNDARIES.md, ADR-0004 and ADR-0036. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B06m only, on branch b06m-master-data-requests, branched from main:
1. CR-009: previewPriceListVersion (GET /price-list-versions/{id}/preview, mdm.price_list.read, at the
   version's branch), comparing the version with the one in force at its validFrom by the same identity the
   engine resolves on, in cursor pages of at most 100 with counts for the four kinds and the version
   compared against. Read-only; test-first, including a version with nothing in force (every line ADDED).
2. CR-010: make the price list examples agree (getPriceList.activeVersion the ACTIVE version 4, the draft
   version 5 with one changed price), so the mock shows a preview with a change.
3. CR-011: answer it. Say in the contract whether units are seeded only, and how a conversion is held
   today (a crate of 30 eggs, a pack's nominal kilograms), from what the data model actually has. If the
   brief's "units of measure with conversions" is not built, do not build a new subsystem here: record it
   honestly in docs/BACKLOG.md or as an assumption naming the phase that owns it, and say so in the report.
Every contract change goes in docs/CONTRACT_CHANGELOG.md and the cold-read summary at its top; examples in
farm terms. Stop at the gate, write docs/sessions/B06m-master-data-requests.md, and merge into main when
every run on the pull request is green.
```

## B06 continued — Livestock management, packs and labels

Branch `b06b-livestock-packs`, from `main` (ADR-0026 Amendments). Report `docs/sessions/B06b-livestock-packs.md`. Gate: every LIV write refuses the wrong role; a withdrawal hold blocks sale and processing and nobody releases it early; mortality at or above the threshold waits for a photograph and a different approver; feed and veterinary cost spread by head-days sum exactly to the value issued; pack weights equal the lot weight and a pack label encodes the lot and the weight.

**Built and split on 2026-11-15 (A-158):** this phase built the livestock core and passed the gate for it; animal edits, growth, batches and breeding are B06 continued 2's, and packs, labels and the reversing order B06 continued 3's (below).

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B06m-master-data-requests.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the LIV block and FR-PRC-009 to FR-PRC-011 of docs/SRS.md (nothing else from the SRS),
docs/data-model/liv.md and docs/data-model/prc.md, the LIV and PRC cards in docs/MODULE_BOUNDARIES.md,
and ADR-0018 and ADR-0019. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B06 continued only, on branch b06b-livestock-packs, branched from main: the animal register (an animal
record per serialised stock unit, opened from inv.StockUnitRegistered), batches, weights with their source and growth,
health events with veterinary withdrawal holds placed through INV's StockHolds.placeIn that nobody can release early,
breeding and births, mortality and culls with photograph and second approver at or above the threshold (maker never
the checker, threat model abuse case 2), rations and feed with head-days allocation through the kernel's allocate,
the animal's status kept in step with its stock unit (a goat consumed by a B6 processing order becomes SLAUGHTERED),
then PRC's packs and labels (createPacks, listPacks, printPackLabels, whose barcodes follow B05x's LabelBarcode:
CODE_128, A-151) and the reversing order of FR-PRC-011. Decide the Farm hand's PRC access (A-153). Write the money,
weight and permission tests first. Extend the seed. If this does not fit one context, split at the LIV and PRC
boundary as B6 did. Stop at the gate and write docs/sessions/B06b-livestock-packs.md.
```

## B06 continued 2 — Animal edits, growth, batches and breeding

Branch `b06c-livestock-growth-breeding`, from `main` (ADR-0026 Amendments). Report `docs/sessions/B06c-livestock-growth-breeding.md`. Inserted on 2026-11-15 when B06 continued split at a LIV sub-domain boundary (A-158). Gate: every remaining LIV write refuses the wrong role; a move starts only where the animal is and changes no cost; average daily gain and feed conversion match a hand calculation (FR-LIV-005, FR-LIV-016); a batch closes only when empty or with a documented reason; a birth registers each live offspring at nil cost linked to its dam, and refuses a dam that was not alive and female; the feed, medicine, store and ration seed is counted by hand in the B5 and B05x hand counts.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B06b-livestock-packs.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read FR-LIV-002, FR-LIV-003, FR-LIV-005, FR-LIV-006, FR-LIV-010, FR-LIV-011 and FR-LIV-016 of
docs/SRS.md (nothing else from the SRS), docs/data-model/liv.md, the LIV card in docs/MODULE_BOUNDARIES.md, and
ADR-0018. Use docs/prompts/module-build-prompt.md as the recipe. Do not read any other document unless this phase
needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B06 continued 2 only, on branch b06c-livestock-growth-breeding, branched from main, on top of the
livestock core B06 continued built (src/modules/liv): updateAnimal (purpose decides capitalised or expensed; fixed
attributes refused), moveAnimal (a TRANSFER_INTERNAL movement through INV's Stock.postIn from where the animal is),
listAnimalTimeline, listGrowth (average daily gain per animal, pen and batch over animals present for the whole
window, feed conversion from the feed issued, mortality percent), the batches (liv.batch, a flock's lot as its stock
unit, with an expand migration adding liv.animal.batch_id; a batch's purpose then decides a flock's cost treatment
instead of A-158's GROWING default), and breeding and births (liv.breeding_record, gestation days from data, recordBirth
registering offspring through INV at nil cost with a BIRTH movement and lineage to the dam, and the expand migration
adding liv.animal.breeding_record_id). Extend the seed with feed and medicine products, the Dodowa store, their stock
and rations, and count them by hand into the B5 and B05x hand counts. Write the money, weight and permission tests
first. Stop at the gate and write docs/sessions/B06c-livestock-growth-breeding.md.
```

## B06 continued 3 — Packs, labels and the reversing order

Branch `b06d-packs-labels`, from `main` (ADR-0026 Amendments). Report `docs/sessions/B06d-packs-labels.md`. Inserted on 2026-11-15 with B06 continued 2 (A-158). Gate: first, a Farm hand sees the animal register, rations and health events with their withdrawal holds and never a cost, on every LIV and PRC operation the role can reach (owner, 2026-11-15); then pack weights equal the lot weight and a pack label encodes the lot and the weight; a completed processing order is frozen and reverses only while its outputs are unsold, restoring the animal to its pen at its prior cost; every pack write refuses the wrong role; the Farm hand's PRC access is decided (A-153).

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B06c-livestock-growth-breeding.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read FR-PRC-009 to FR-PRC-011 of docs/SRS.md (nothing else from the SRS), docs/data-model/prc.md,
the PRC card in docs/MODULE_BOUNDARIES.md, and ADR-0018, and A-153, A-158 and A-159 in docs/ASSUMPTIONS.md. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
First, before packs (owner, 2026-11-15, replacing A-158's Farm hand line): the Farm hand reads what animal
work and food safety need, the animal register, feed rations and above all health events with their withdrawal
holds, so a treated animal is never sent to slaughter or sale; and never a cost. Use the codebase's pattern for
cost visibility if there is one; otherwise give that role cost-free read shapes (a separate response shape
without the cost fields), never nullable cost fields. Main today leaks cost to the role: B06 continued 2 granted
liv.animal.update, liv.animal.move, liv.batch.read, liv.batch.create and liv.batch.update (migration 0082), whose
answers carry cost, so close those first. Death records and anything only about money stay refused. Tests,
written first: a Farm hand reads a treated goat's withdrawal hold and its end; and one test that walks every
LIV and PRC route the role's grants reach and asserts no response schema, example or live response carries a
cost or pesewa field. Record the matrix in the assumption that holds it (A-158) as the owner's decision.
Then execute B06 continued 3 only, on branch b06d-packs-labels, branched from main: PRC's packs and labels (prc.pack;
createPacks, listPacks, printPackLabels, whose barcodes follow B05x's LabelBarcode: CODE_128, A-151; the payload
<lot>/<grams, six digits>), the reversing order of FR-PRC-011 (cancelProcessingOrder on a COMPLETED order, reversing
its movements through INV's StockMovements only while every output is unsold; the reversed animal is ALIVE again, which
LIV's register already follows), and the Farm hand's PRC access (A-153). Write the weight and permission tests first.
Extend the seed. Stop at the gate and write docs/sessions/B06d-packs-labels.md.
```

## B06u — Units of measure and their conversions

Branch `b06u-uom-conversions`, from `main`. Report `docs/sessions/B06u-uom-conversions.md`. Inserted by the owner on 2026-11-15 (A-157): FR-MDM-003's alternative units were never built, and they belong before anything sells by a unit other than a product's base unit, not inside B9a. Small and additive. Gate: a product's alternative units convert to its base unit by an exact numerator and denominator, FR-MDM-003's unit test passes, a conversion that is not exact is refused by the database, the conversions list answers in the contract, and every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md), CR-011 above all:
implement what is reasonable, record in the report what you declined and why, never edit that file and never
open frontend source.
For this phase, read FR-MDM-003 of docs/SRS.md (nothing else from the SRS), the units and product_uom_conversion
parts of docs/data-model/mdm.md, the MDM card in docs/MODULE_BOUNDARIES.md and A-157. Use
docs/prompts/module-build-prompt.md as the recipe. Load hakorem-money and hakorem-stock: a conversion changes a
quantity, and a quantity times a price is money.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B06u only, on branch b06u-uom-conversions, branched from main: mdm.product_uom_conversion with
numerator and denominator and the exact-factor rule in the database, FR-MDM-003's unit test, the operations to
list (CR-011's listUomConversions or conversions on Uom, whichever the contract can carry additively) and to
manage a product's conversions with wrong-role refusals, read by other modules through MasterDataRefs. A catch-
weight line is charged by the weighed kilograms, so a pack-to-kilogram factor is never a conversion (A-157).
Write the conversion and permission tests first; examples in farm terms; changelog and cold-read summary.
Stop at the gate, write docs/sessions/B06u-uom-conversions.md, and merge into main when every run on the pull
request is green.
```

## B7 — Procurement and suppliers, and the storefront cart

Branch `b07-procurement-suppliers`. Report `docs/sessions/B07-procurement-suppliers.md`. Gate: three-way match blocks payment where receipt and supplier invoice disagree, and checkout reserves stock and releases it on timeout.

**Built on 2026-11-15 as purchase to pay, and split (A-165, ADR-0026 Amendments):** the rest of procurement is **B07 continued** and the storefront is **B07 continued 2**, both below.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B06u-uom-conversions.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the PUR and SHP requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/pur.md, shp.md and del.md, the PUR, SHP and DEL cards in docs/MODULE_BOUNDARIES.md,
FR-DEL-001, and ADR-0011, ADR-0019, ADR-0020, ADR-0026 (the online-store assignment and the delivery
split) and A-034 and SA-13 in docs/ASSUMPTIONS.md.
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B07 only, on branch b07-procurement-suppliers: suppliers' terms and payout details with
the different-approver rule, requisitions, purchase orders with approval limits, supplier invoices with
the three-way match that blocks payment on disagreement, supplier payments, supplier scores, and, as
ADR-0026 proposes, the public catalogue, cart and checkout reservation with the 15-minute release
(order placement and online payment are B09a), and, as the ADR-0026 delivery split decides, the
del.delivery_slot table and slot generation, with checkout storing a chosen slot through its foreign key
but not enforcing capacity (capacity and cut-offs are B11). Use input levies from ADR-0020 and a reclaimable flag
on the supplier invoice lines. A purchase or cart line in a unit other than the product's base unit (feed
bought by the 50 kg bag) converts through MasterDataRefs.toBaseIn (B06u, A-163), never with a factor of its own.
Extend the seed.
Stop at the gate and write docs/sessions/B07-procurement-suppliers.md.
```

## B07 continued — The supplier register and the rest of procurement

Branch `b07b-supplier-register`, from `main`. Report `docs/sessions/B07b-supplier-register.md`. Inserted by the B7 split (A-165, ADR-0026 Amendments). Gate: a payout detail change returns 202 and the old details stay in force until a different person approves, with the stored column ciphertext; a document whose content is not what its name says is refused; a rejected requisition cannot be converted and a converted one links its order; a credit note cannot exceed the invoice's uncredited amount; the supplier score matches FR-PUR-014's hand calculation; every write refuses the wrong role.

**Built on 2026-11-15 as the supplier register and requisitions, and split (A-167, ADR-0026 Amendments):** credit notes, the approved variance, the remittance data and supplier scores are **B07 continued 1b**, below.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B07-procurement-suppliers.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the PUR requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/pur.md
(its "As built in B7" note first), the PUR card in docs/MODULE_BOUNDARIES.md, ADR-0020, ADR-0022 and ADR-0044, and
A-164 and A-165 in docs/ASSUMPTIONS.md. Use docs/prompts/module-build-prompt.md as the recipe. Load hakorem-money,
hakorem-security-review (payout details, documents, approvals) and hakorem-migration.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B07 continued only, on branch b07b-supplier-register, branched from main: supplier profiles with
payment terms (and invoice due dates from them), categories supplied and payout details encrypted (ADR-0022),
decrypted only with a permission and audited, changed only through a SUPPLIER_PAYOUT_CHANGE approval by a different
person (FR-PUR-001, FR-PUR-002); supplier documents through the file store (FR-PUR-003); requisitions and their
conversion to a purchase order (FR-PUR-004); supplier credit notes against an invoice's uncredited amount, with a
supplier-return movement through INV where goods go back (FR-PUR-011); the approved variance that lets a mismatched
invoice be paid (FR-PUR-010); the data of the remittance advice (FR-PUR-013; rendering waits for B8); supplier
scores (FR-PUR-014). Write the permission, money and approval tests first; extend the seed; changelog and cold-read
summary for every contract change. Stop at the gate, write docs/sessions/B07b-supplier-register.md, and merge into
main when every run on the pull request is green.
```

## B07 continued 1b — Credit notes, the approved variance, remittance data and supplier scores

Branch `b07b2-supplier-credit-scores`, from `main`. Report `docs/sessions/B07b2-supplier-credit-scores.md`. Inserted by the B07 continued split (A-167, ADR-0026 Amendments). Gate: a credit note cannot exceed the invoice's uncredited amount (a credit of 11,000 against a 110,000 invoice leaves 99,000 payable; a second credit of 100,000 is refused), in the handler and the database, with a supplier-return movement through INV where goods go back; an approved variance lets a mismatched invoice be paid, and never by its maker; a paid payment's remittance data lists its invoices, amounts and reference once; the supplier score matches FR-PUR-014's hand calculation (91.0); every write refuses the wrong role.

**Built on 2026-11-15** (A-172 to A-174): credit notes with the supplier-return movement, the approved variance, the remittance data and supplier scores, contract 1.30.0. B06r follows.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B07b-supplier-register.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read FR-PUR-010, FR-PUR-011, FR-PUR-013 and FR-PUR-014 in the PUR block of docs/SRS.md (nothing else
from the SRS), docs/data-model/pur.md (its "As built" notes first), the PUR and INV cards in docs/MODULE_BOUNDARIES.md,
ADR-0017, ADR-0020, ADR-0043 and A-164, A-166 to A-171 in docs/ASSUMPTIONS.md (A-168 to A-171 are the owner's
decisions of 2026-11-15: keep the cross-approval of payout changes and the bar on their maker approving the first
payment after them). Use docs/prompts/module-build-prompt.md as the recipe. Load hakorem-money, hakorem-stock (the supplier
return), hakorem-security-review (the variance approval) and hakorem-migration.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B07 continued 1b only, on branch b07b2-supplier-credit-scores, branched from main: supplier credit notes
(createSupplierInvoice with kind CREDIT_NOTE) against an invoice's uncredited amount, held by the database, reducing
what is payable, with a supplier-return movement through INV's published interface where goods go back and the
ledger event for B8 (FR-PUR-011); the approved variance that lets a mismatched invoice be paid, approved by a different
person (FR-PUR-010); the data of the remittance advice for a paid payment, answered once per payment (FR-PUR-013;
rendering waits for B8); supplier scores from receipts, rejections, lead times and invoice prices with the weights 30,
25, 25 and 20 held as settings (FR-PUR-014). Write the money, permission and approval tests first; extend the seed;
changelog and cold-read summary for every contract change. Stop at the gate, write
docs/sessions/B07b2-supplier-credit-scores.md, and merge into main when every run on the pull request is green.
```

## B06r — The processing reversal and the farm hand's death reports under approval (A-162, F6)

Branch `b06r-processing-reversal-approval`, from `main`. Report `docs/sessions/B06r-processing-reversal-approval.md`. Inserted by the owner on 2026-11-15, answering A-162 and the frontend's F6: reversing a completed processing order moves stock value back, so it follows the transfer write-off pattern of ADR-0048; and a farm hand's death report must be completable by the farm hand as maker, with a person above them confirming every write-off. Small. Gate: a farm hand finds an animal by its exact tag with no cost field; a farm hand reports a death, uploads its photograph (EVIDENCE) and submits it, and a manager approves it, whatever its value (below the direct write-off threshold a supervisor confirms; at or above it the existing second approver with step-up), the farm hand never writing stock off alone; uploads are EVIDENCE only for the role; approval waits for a CLEAN photograph and a rejected one returns the report to its maker; a reused photograph is flagged for the exception report; and a reversal at or above the adjustment threshold waits for a second approver with step-up and the maker is refused as checker; below it the maker's reason is required and the reversal reaches the exception report's sources; a reversal is refused outright, by the domain and the database, once any pack it produced has been sold or moved; the threshold is copied onto the reversal document; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read FR-PRC-011 of docs/SRS.md (nothing else from the SRS), docs/data-model/prc.md (the reversal),
ADR-0048 (the pattern to copy), A-139, A-153 and A-162 in docs/ASSUMPTIONS.md, and src/modules/inv/application/
stock-exceptions.ts and stock-adjustments.ts as the approval pattern. Load hakorem-stock, hakorem-money and
hakorem-security-review. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Also, before the reversal (owner, 2026-11-15, the frontend's F6 and CR-021):
- CR-021: a cost-free exact tag lookup for the Farm hand (ADR-0052), for example getCareAnimalByTag or an exact
  `tagNo` filter on listCareAnimals, documented as exact, refusing the wrong role.
- Death reports: the farm hand is the maker; they report, upload the photograph and submit, and a manager
  approves. Today the role holds no platform.file.upload, so a report at or above the threshold dead-ends. A farm
  hand may upload EVIDENCE files and nothing else: if the file store cannot restrict upload by purpose, build that
  check (in the application layer, deny by default, with a test that a farm hand's PRODUCT_IMAGE or any other
  purpose is refused) rather than falling back to a broader grant. Below the direct write-off threshold a farm hand must
  not write stock off alone: their submission waits for a supervisor's confirmation (a role that may post a
  write-off) instead of posting at once; other makers keep the direct write-off below the threshold. Maker is
  never the checker. Test-first, including the full farm hand path and a refusal for each wrong role.
- Scan state: a death report may be submitted while its photograph is still PENDING, so nobody waits at the pen;
  approval is refused until the file is CLEAN; if the scan rejects the file (infected or unscannable), the report
  goes back to its maker with a reason. Test all three.
- Reused photographs: every stored file already has its sha256 (migration 0033). If an EVIDENCE photograph with
  the same sha256 is attached to a second death report, it goes on the exception report: build the detection as
  an LIV published view (ADR-0011) or event the daily exception report (B12) reads, with a test, and a line in
  B12's opener. A byte hash catches the same file twice, not a re-saved or cropped copy: say so, and park
  perceptual matching in docs/BACKLOG.md. State it in the contract too: uploadFile's EVIDENCE description and the
  death report operations say that the client should open the camera directly for death evidence (the owner's
  frontend rule, 2026-11-15) as a deterrent, that the server cannot tell a camera photo from a gallery one, and
  that a reused photograph is matched by exact bytes only.
- Record the role matrix change in A-158 as the owner's decision.
Then execute B06r only, on branch b06r-processing-reversal-approval, branched from main: cancelling a COMPLETED
processing order (A-162 as built: Owner and Manager, its own reversal document, refused once an output is sold)
now follows ADR-0048. At or above the adjustment threshold (copied onto the document, never read live) it
answers 202 ApprovalPending and posts only on a different approver's approval with step-up; below it, a reason
is required and the reversal is recorded where the daily exception report (B12) will read it, through a
published view or event, with a line added to B12's opener. Refuse it outright, in the domain and in the
database, once any pack or output it produced has been sold or moved, because putting the carcass back would
hide the stock that left. Each rule test-first, including a mutation check that the database refusal stands
on its own. Stop at the gate, write docs/sessions/B06r-processing-reversal-approval.md, and merge into main when
every run on the pull request is green.
```

## B07 continued 2 — The storefront catalogue, cart and checkout reservation

Branch `b07c-storefront-checkout`, from `main`. Report `docs/sessions/B07c-storefront-checkout.md`. Inserted by the B7 split (A-165, ADR-0026 Amendments). Gate: the shared sort mechanism (CR-019) pages without skipping or repeating a row through ties and concurrent inserts; the second half of B7's: checkout reserves stock and releases it on timeout. Also: a live animal (`REQUEST_TO_BUY`) cannot be added to a cart; the catalogue carries no cost; `del.delivery_slot` exists with slot generation and checkout stores a chosen slot through its foreign key; every staff write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B06r-processing-reversal-approval.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the SHP requirement block of docs/SRS.md and FR-DEL-001 (nothing else from the SRS),
docs/data-model/shp.md and del.md, the SHP and DEL cards in docs/MODULE_BOUNDARIES.md, and ADR-0011, ADR-0019,
ADR-0020, ADR-0021, ADR-0026 (the online-store assignment and the delivery split) and SA-13 in docs/ASSUMPTIONS.md.
Use docs/prompts/module-build-prompt.md as the recipe. Load hakorem-money, hakorem-stock, hakorem-pricing and
hakorem-security-review (the public cart and checkout).
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B07 continued 2 only, on branch b07c-storefront-checkout, branched from main: the public catalogue
and product page with availability levels and no cost (FR-SHP-001, FR-SHP-002), the cart with server-computed totals
and prices re-resolved by MDM's PricingService, coupons through Promotions (FR-SHP-003, FR-SHP-004), and checkout
reservation through INV's Reservations only (serializable, all lines or none, the 15-minute release by the expiry
job releasing exactly what it reserved, FR-SHP-005, FR-SHP-006), the catch-weight estimate and maximum (FR-SHP-007),
the zone fee (FR-SHP-008), and, as the ADR-0026 delivery split decides, the del.delivery_slot table and slot
generation, with checkout storing a chosen slot through its foreign key but not enforcing capacity (capacity and
cut-offs are B11). A live animal cannot be added to a cart (422 REQUEST_TO_BUY_ONLY). A cart line in a unit other
than the product's base unit converts through MasterDataRefs.toBaseIn, never with a factor of its own. Order
placement and online payment are B09a. Write the reservation, money and permission tests first; extend the seed.
CR-019, server-side sort (owner, 2026-11-15): build the shared sort mechanism once, here, because the
storefront catalogue needs sorting by price and name anyway: an allow-list of sort fields per list (any other
field is 400), each backed by an index, and the cursor carrying the sort key and the id as a tie-breaker, so
pages never skip or repeat a row even when values tie or rows arrive between pages (prove it with a test that
pages through ties and concurrent inserts). Apply it to the storefront catalogue, then to the console lists of
products, stock on hand, lots and movements. If those four console lists make the phase too big, put them in a
small phase right after this one, still before B8, and say so.
Stop at the gate, write docs/sessions/B07c-storefront-checkout.md, and merge into main when every run on the pull
request is green.
```

## B07 continued 3 — Server-side sort on the console lists (CR-019)

Branch `b07c3-console-sort`, from `main`. Report `docs/sessions/B07c3-console-sort.md`. Inserted by the B07 continued 2 split (A-179, ADR-0026 Amendments). Gate: `listProducts`, `listStockOnHand`, `listStockUnits` and `listStockMovements` take CR-019's `sort` and `direction` through the shared keyset (ADR-0054), each allowed field backed by an index, any other field 400 `SORT_NOT_ALLOWED`; each list pages without skipping or repeating a row through ties and rows inserted between pages, proved per list; each operation's example shows its default order; every read still refuses the wrong role and the Farm hand still sees no cost.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B07c-storefront-checkout.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read CR-019 in that file, ADR-0054, docs/API.md section 5 and the as-built notes of
docs/data-model/mdm.md and inv.md for the four lists' tables (nothing else from the SRS). Use
docs/prompts/module-build-prompt.md as the recipe. Load hakorem-endpoint, hakorem-migration and hakorem-tests.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B07 continued 3 only, on branch b07c3-console-sort, branched from main: apply the shared sort of
src/platform/http/keyset-sort.ts (ADR-0054, built and proved in B07 continued 2) to the console lists of products,
stock on hand, lots and movements, with CR-019's fields (listProducts: name, sku, category, status, updatedAt;
listStockOnHand: product name, location name, onHandQty, valueAtCostPesewas; listStockUnits: product name,
identifier, expiresOn, valueAtCostPesewas; listStockMovements: occurredAt, product name, valuePesewas), `sort` and
`direction` query parameters, an index per allowed field in each module's own migration (a field whose value is
computed, such as a value at cost or another module's name, is sorted only if it can be indexed honestly in the
owning schema: otherwise decline that field in the report with the reason), and each list's default order unchanged
and shown in its example. A cost field stays readable only with its cost permission (ADR-0052): sorting by it is
refused to a role that cannot read it. Write a test per list that pages through ties and concurrent inserts.
Stop at the gate, write docs/sessions/B07c3-console-sort.md, and merge into main when every run on the pull
request is green.
```

## B8 — General ledger, billing and document generation

Branch `b08-ledger-billing`. Report `docs/sessions/B08-ledger-billing.md`. **Built and passed; the session split after its gate (A-187): the remainder is B08 continued and B08 continued 2 below.** Gate: the trial balance sums to zero on a seeded trading day, an unbalanced journal is rejected by the database itself, and numbering stays gap-free under concurrent load.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B07c3-console-sort.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the FIN, BIL and DOC requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/fin.md, bil.md and doc.md, the FIN, BIL and DOC cards in docs/MODULE_BOUNDARIES.md,
and ADR-0001, ADR-0003, ADR-0005, ADR-0015 and ADR-0020. Read the accountant's answers on A-020, A-024
to A-029, A-033 and A-034 in docs/ASSUMPTIONS.md: if they are still open, proceed on the stated
assumptions, record that in the report, and make each answerable as data. Use
docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B08 only, on branch b08-ledger-billing: the chart of accounts and posting rules as data,
journals with the deferred balance trigger and period lock, subscribers for every event marked as
posting to the ledger (with the boot assertion for a missing subscriber and the nightly reconciliation),
billing documents with levy lines, gap-free numbering, document rendering and archive with the reprint
marker, financial statements. Include the test that adds a fourth levy as data only, and the test that
every row of the ADR-0003 matrix posts exact debit and credit amounts. Regenerate the seed so every
seeded movement has its journal. End the report with B09a's opening message (ADR-0026 verification).
Coverage (NFR-015, docs/TEST_STRATEGY.md section 6): uncomment the 100 percent gate for
src/modules/fin/domain/ in vitest.config.mts before the gate passes. Fill every branch it exposes;
the gate does not pass on a lowered number.
Make the owner dashboard's B8 figures live (B05x, A-149): remove `cash`, `receivablesOutstandingPesewas` and
`receivablesOverduePesewas` from RPT's PENDING_FIGURES (src/modules/rpt/domain/dashboard.ts) and answer them from
the ledger (accounts 1000 to 1130, account 1200) and billing's due dates through published views, and build the
planned tiles getCashPositionTile and getReceivablesTile, each test-first with its wrong-role refusal.
Post PUR's waiting events (pur.SupplierInvoiceMatched, pur.ExpenseInvoiceApproved, pur.SupplierPaymentMade, A-164) and
add, by an expand migration, pur.supplier_payment.bank_account_id and remittance_document_id with their foreign keys
(docs/DATA_MODEL.md, Migrations), lifting PUR's BANK_ACCOUNT_NOT_AVAILABLE refusal.
Stop at the gate and write docs/sessions/B08-ledger-billing.md.
```

## B08 continued — The ledger's interface, periods, manual journals and the statements

Branch `b08c-ledger-interface`. Report `docs/sessions/B08c-ledger-interface.md`. **Built; the session split after its chart and periods (A-189): the remainder is B08 continued 1b and B08 continued 1c below.** Gate as built: an entry written inside a savepoint keeps its own lines and `SET CONSTRAINTS ALL IMMEDIATE` only makes the balance check earlier; every chart and period operation refuses the wrong role and the Owner approving their own period reopen; a period locks, closes and then refuses postings, proved through the API. (Planned gate, now spread over the three sessions: every FIN write refuses the wrong role (and a maker approving their own manual journal, posting rule change or period reopen); a period locks, closes and then refuses postings, proved through the API; the trial balance, profit and loss, balance sheet and cash flow tie to each other on the seeded trading day to the pesewa; a depreciation run spreads the depreciable amount exactly and posts once per period.)

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B08-ledger-billing.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the FIN requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/fin.md,
the FIN card in docs/MODULE_BOUNDARIES.md, ADR-0003, ADR-0005, ADR-0017, ADR-0022 and ADR-0056, and the accountant's
answers on A-024 to A-029 and A-182 to A-187 in docs/ASSUMPTIONS.md (if still open, proceed on them).
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B08 continued only, on branch b08c-ledger-interface, building on the ledger core B8 merged (do not
rewrite it): FIN's planned operations in contract/openapi.yaml, each test-first with its wrong-role refusal: the chart
of accounts (FR-FIN-001, FR-FIN-002), bank accounts with encrypted numbers and step-up (`fin.bank_account`), periods with
lock, close and reopen (FR-FIN-009, FR-FIN-010, `PERIOD_REOPEN`), journals read only, manual journals with a different
approver and step-up (FR-FIN-008, the opening balance journal), posting rule and determination changes through
`POSTING_RULE_CHANGE`, the trial balance, profit and loss, balance sheet and cash flow for any range (FR-FIN-011 to
FR-FIN-013), the period balance projection, fixed assets and depreciation (FR-FIN-014, FR-FIN-015), and FIN's ◆ events
(`fin.ManualJournalApproved`, `fin.DepreciationRun`, `fin.YearClosed`) with their matrix rows and exact-amount tests.
List PERIOD_NOT_OPEN, POSTING_RULE_MISSING and SUBLEDGER_REQUIRED in the x-error-codes of every operation that posts
(A-187). Add, by an expand migration, pur.supplier_payment.bank_account_id and remittance_document_id with their
foreign keys (docs/DATA_MODEL.md, Migrations), lift PUR's BANK_ACCOUNT_NOT_AVAILABLE refusal and carry the bank account
on pur.SupplierPaymentMade so FIN posts it to its own subledger party (A-185).
Make the owner dashboard's cash figure live (B05x, A-149): remove `cash` from RPT's PENDING_FIGURES
(src/modules/rpt/domain/dashboard.ts) and answer it from the ledger (accounts 1000 to 1130) through a published view,
and build the planned tile getCashPositionTile, test-first with its wrong-role refusal.
If the phase does not fit, split at a sub-domain boundary (for example fixed assets and depreciation) and follow
"If a session cannot finish".
Stop at the gate and write docs/sessions/B08c-ledger-interface.md.
```

## B08 continued 1b — Journals, manual journals, posting rule changes and bank accounts

Branch `b08c1b-journals-rules-banks`. Report `docs/sessions/B08c1b-journals-rules-banks.md`. **Built; the session split before its bank accounts (A-192): the remainder is B08 continued 1b2 below.** Gate as built: every journal, manual journal, posting rule and determination operation refuses the wrong role, and a maker approving their own manual journal or posting rule change is refused; a manual journal posts nothing until a different person approves it with step-up, then exactly one balanced entry with its exact amounts, and `fin.ManualJournalApproved` has its matrix row and exact-amount test. (Planned gate: every journal, manual journal, posting rule, determination and bank account operation refuses the wrong role, and a maker approving their own manual journal or posting rule change is refused; a manual journal posts nothing until a different person approves it with step-up, then exactly one balanced entry with its exact amounts, and `fin.ManualJournalApproved` has its matrix row and exact-amount test; a bank account's number is stored encrypted and shown only as its last four digits; a supplier payment naming a bank account posts to that account's own subledger party.)

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B08c-ledger-interface.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the FIN requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/fin.md,
the FIN card in docs/MODULE_BOUNDARIES.md, ADR-0003, ADR-0005, ADR-0017, ADR-0022 and ADR-0056, and the accountant's
answers on A-024 to A-029 and A-182 to A-189 in docs/ASSUMPTIONS.md (if still open, proceed on them).
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B08 continued 1b only, on branch b08c1b-journals-rules-banks from main, building on the ledger core and the
chart and periods already merged (do not rewrite them): FIN's planned operations in contract/openapi.yaml, each
test-first with its wrong-role refusal: journals read only (listJournalEntries, getJournalEntry, listAccountActivity);
manual journals with a different approver and step-up (FR-FIN-008, kind MANUAL_JOURNAL, the opening balance journal
against 3900, A-005, OPENING_ALREADY_POSTED), with `fin.ManualJournalApproved` added to fin.posting_event_type with its
matrix row and an exact-amount test; posting rule and determination changes through `POSTING_RULE_CHANGE` with step-up
(listPostingEventTypes, listPostingRules, createPostingRule, listAccountDeterminations, createAccountDetermination),
keeping the boot assertion whole; bank accounts with encrypted numbers and step-up (`fin.bank_account`, ADR-0022).
Add, by an expand migration, pur.supplier_payment.bank_account_id and remittance_document_id with their foreign keys
(docs/DATA_MODEL.md, Migrations), lift PUR's BANK_ACCOUNT_NOT_AVAILABLE refusal and carry the bank account on
pur.SupplierPaymentMade so FIN posts it to its own subledger party (A-185).
If the phase does not fit, split at a sub-domain boundary (for example bank accounts) and follow
"If a session cannot finish".
Stop at the gate and write docs/sessions/B08c1b-journals-rules-banks.md.
```

## B08 continued 1b2 — Bank accounts and the supplier payment's bank account

Branch `b08c1b2-bank-accounts`. Report `docs/sessions/B08c1b2-bank-accounts.md`. **Built (ADR-0057, A-193, A-194): the number is sealed with a data key of its own; both writes need step-up.** Gate: every bank account operation (listBankAccounts, createBankAccount, updateBankAccount) refuses the wrong role; a bank account's number is stored encrypted and shown only as its last four digits, and adding one needs step-up; a supplier payment naming a bank account posts to that account's own subledger party, and one naming none still posts as A-185 says.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B08c1b-journals-rules-banks.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the FIN requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/fin.md,
docs/data-model/pur.md (supplier_payment), the FIN and PUR cards in docs/MODULE_BOUNDARIES.md, ADR-0003, ADR-0017,
ADR-0022 and ADR-0056, and the accountant's answers on A-182 to A-192 in docs/ASSUMPTIONS.md (if still open, proceed on
them). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B08 continued 1b2 only, on branch b08c1b2-bank-accounts from main, building on what is merged (do not
rewrite it): FIN's bank account operations in contract/openapi.yaml (listBankAccounts, createBankAccount with step-up,
updateBankAccount), each test-first with its wrong-role refusal, on `fin.bank_account` with the number encrypted
(ADR-0022: decide first, by ADR or assumption, which key seals a number that belongs to no data subject) and shown only
as its last four digits; the account's GL account (1100 for a bank, 1110 for a wallet) and its own BANK_ACCOUNT subledger
party. Add, by an expand migration, pur.supplier_payment.bank_account_id with its foreign key (docs/DATA_MODEL.md,
Migrations; remittance_document_id waits for doc.archived_document in B08 continued 2, A-192), lift PUR's
BANK_ACCOUNT_NOT_AVAILABLE (a bank account of the payment's method, active; optional, so no client breaks) and carry the
bank account on pur.SupplierPaymentMade so FIN posts it to its own subledger party (A-185), with its exact-amount test.
If the phase does not fit, follow "If a session cannot finish".
Stop at the gate and write docs/sessions/B08c1b2-bank-accounts.md.
```

## B08 continued 1c — The statements, period balances, year close, fixed assets and depreciation

**Built and split on 2026-11-16 (A-198, ADR-0026 Amendments):** the statements, period balances, year close and cash figure were built; fixed assets and depreciation moved to B08 continued 1c2 below.

Branch `b08c1c-statements-assets`. Report `docs/sessions/B08c1c-statements-assets.md`. Gate: the trial balance, profit and loss, balance sheet and cash flow tie to each other on the seeded trading day to the pesewa, each read refusing the wrong role; year close leaves 3200 at zero and 3100 increased by the year's profit, with `fin.YearClosed`'s exact-amount test; a depreciation run spreads the depreciable amount exactly and posts once per period, with `fin.DepreciationRun`'s exact-amount test; every fixed asset write refuses the wrong role; the owner dashboard's cash figure answers from the ledger.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B08c1b2-bank-accounts.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the FIN requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/fin.md,
the FIN card in docs/MODULE_BOUNDARIES.md, ADR-0001, ADR-0003, ADR-0005 and ADR-0056, and the accountant's answers on
A-024 to A-029 and A-182 to A-194 in docs/ASSUMPTIONS.md (if still open, proceed on them).
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B08 continued 1c only, on branch b08c1c-statements-assets from main, building on what is merged (do not
rewrite it): FIN's planned operations in contract/openapi.yaml, each test-first with its wrong-role refusal: the trial
balance, profit and loss, balance sheet and cash flow for any range (FR-FIN-011 to FR-FIN-013), the period balance
projection (`fin.period_balance`, computed at lock and refreshed nightly), year close moving current year earnings to
retained earnings (FR-FIN-010, `fin.YearClosed`), fixed assets and depreciation runs (FR-FIN-014, FR-FIN-015,
`fin.DepreciationRun`, `allocate` so the schedule sums exactly), each ◆ event with its matrix row and exact-amount test.
Coverage: the 100 percent gate on src/modules/fin/domain/ holds for every new rule.
Make the owner dashboard's cash figure live (B05x, A-149): remove `cash` from RPT's PENDING_FIGURES
(src/modules/rpt/domain/dashboard.ts) and answer it from the ledger (accounts 1000 to 1130) through a published view,
and build the planned tile getCashPositionTile, test-first with its wrong-role refusal.
If the phase does not fit, split at a sub-domain boundary (for example fixed assets and depreciation) and follow
"If a session cannot finish".
Stop at the gate and write docs/sessions/B08c1c-statements-assets.md.
```

## B08 continued 1c2 — Fixed assets and depreciation

**Built on 2026-11-16 (ADR-0059, A-199):** the register, disposal with `fin.FixedAssetDisposed`, depreciation runs with `fin.DepreciationRun`, and the seeded assets; no split.

Branch `b08c1c2-fixed-assets`. Report `docs/sessions/B08c1c2-fixed-assets.md`. Gate: a depreciation run spreads the depreciable amount exactly with `allocate` (FR-FIN-015's 1,200,000 over 120 months at 10,000, and 1,000,001 over 3 months at 333,334, 333,334 and 333,333) and posts once per period, a second run for the same period refused by a database unique key and proved with concurrent runs, with `fin.DepreciationRun`'s exact-amount test; a run posts only once a different person approves it; every fixed asset write refuses the wrong role; disposal posts its exact gain or loss; the four statements still tie on the seeded trading day with the seeded assets.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B08c1c-statements-assets.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the FIN requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/fin.md,
the FIN card in docs/MODULE_BOUNDARIES.md, ADR-0001, ADR-0003, ADR-0005, ADR-0056 and ADR-0058, and the accountant's
answers on A-024 to A-029 and A-182 to A-198 in docs/ASSUMPTIONS.md (if still open, proceed on them).
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B08 continued 1c2 only, on branch b08c1c2-fixed-assets from main, building on what is merged (do not
rewrite it): FIN's planned fixed asset and depreciation operations in contract/openapi.yaml, each test-first with its
wrong-role refusal: the fixed asset register (FR-FIN-014: listFixedAssets, createFixedAsset, getFixedAsset,
updateFixedAsset, disposeFixedAsset, with disposal posting its gain or loss) and depreciation runs (FR-FIN-015:
listDepreciationRuns, createDepreciationRun, getDepreciationRun, postDepreciationRun, maker and checker never the same
user), the ◆ event `fin.DepreciationRun` (Dr 6500, Cr 1590) with its fin.posting_event_type row, rules and exact-amount
matrix test; `allocate` so each asset's schedule sums exactly to cost less residual, leftover pesewas in the final
months; one run per period held by a database unique key and proved with concurrent runs. Decide first, as an ADR or
an assumption, how an asset's cost reaches 1510 to 1540 (the asset register records; it does not itself post) and
whether disposal is its own ◆ event. Coverage: the 100 percent gate on src/modules/fin/domain/ holds for every new rule.
Extend the seed through the services with the farm's assets (a delivery vehicle, the cold room, pen housing,
equipment), and prove the four statements still tie on the seeded trading day.
If the phase does not fit, split at a sub-domain boundary (for example disposal) and follow "If a session cannot
finish".
Stop at the gate and write docs/sessions/B08c1c2-fixed-assets.md.
```

## B08 continued 2 — Billing documents, document rendering and the archive

Branch `b08c2-billing-documents`. Report `docs/sessions/B08c2-billing-documents.md`. **Built; the session split before rendering and the archive (A-201): the remainder is B08 continued 2b below.** Gate: an invoice, credit note and debit note post exact levy lines through the ledger and a fourth levy added as data only produces four levy lines and four subledger postings; billing numbers stay gap-free under concurrent issue; a reprint is byte-identical apart from its reprint marker and the archive's hash holds; the trial balance still sums to zero on the seeded trading day.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B08c1c2-fixed-assets.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the BIL and DOC requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/bil.md and doc.md, the BIL and DOC cards in docs/MODULE_BOUNDARIES.md, and ADR-0001, ADR-0015,
ADR-0020 and ADR-0056. Read the accountant's answers on A-020, A-033 and A-034 in docs/ASSUMPTIONS.md: if they are
still open, proceed on the stated assumptions, record that in the report, and make each answerable as data.
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B08 continued 2 only, on branch b08c2-billing-documents: billing documents (proforma, invoice, credit
note, debit note, receipt) with levy lines from MDM's tax calculator, numbered through platform.allocate_number in
the issuing transaction, and their ◆ events (bil.InvoiceIssued, bil.CreditNoteIssued, bil.DebitNoteIssued) added to
fin.posting_event_type with their rules and an exact-amount matrix test for each row; the test that adds a fourth levy
as data only; document templates, rendering (HTML to PDF and ESC/POS), the immutable archive with its content hash, and
reprint with the reprint marker; customer statements; DOC's rendering of the supplier remittance advice from
pur.SupplierRemittanceReady (FR-PUR-013). Extend the seed through the services so the seeded trading day carries billing
documents, and prove the trial balance still sums to zero on it.
Make the owner dashboard's receivables figures live (B05x, A-149): remove `receivablesOutstandingPesewas` and
`receivablesOverduePesewas` from RPT's PENDING_FIGURES and answer them from the ledger (account 1200) and billing's due
dates through published views, and build the planned tile getReceivablesTile, test-first with its wrong-role refusal.
If the phase does not fit, split at a sub-domain boundary (for example rendering and the archive) and follow
"If a session cannot finish".
Stop at the gate and write docs/sessions/B08c2-billing-documents.md. End the report with B09a's opening message
(ADR-0026 verification).
```

## B08 continued 2b — Document rendering, the archive, reprints and statements

Branch `b08c2b-documents-archive`. Report `docs/sessions/B08c2b-documents-archive.md`. **Built; the session split before statements (A-203): the remainder is B08 continued 2c below.** Gate: every issued document of the seeded trading day is rendered after commit and archived exactly once with the SHA-256 of its stored bytes, the archive refusing change by trigger; a reprint returns the archived bytes with its reprint marker, byte-identical apart from the marker, with copy numbers 1 and 2 and no new number; a template version keeps issued documents unchanged and a template with a script or remote include is refused at save; every DOC and reprint write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B08c2-billing-documents.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the BIL and DOC requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/bil.md and doc.md, the BIL and DOC cards in docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0012,
ADR-0015 and ADR-0060. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B08 continued 2b only, on branch b08c2b-documents-archive: document templates and their versions
(listDocumentTemplates, getDocumentTemplate, listTemplateVersions, createTemplateVersion, getTemplateVersion,
activateTemplateVersion, previewTemplateVersion; sandboxed, no script and no remote include), rendering after commit
through the outbox in the worker (HTML to PDF for A4, ESC/POS for thermal), the immutable archive doc.archived_document
with its SHA-256 and render job (listArchivedDocuments, getArchivedDocument, downloadArchivedDocument by signed URL),
bil.billing_document.archived_document_id (an expand migration) and content_hash set once by DOC, reprint with its
marker and bil.reprint_log (reprintBillingDocument, listBillingDocumentReprints, sendBillingDocument through the outbox),
the nightly numbering audit's hash and orphan check (FR-BIL-003), customer statements (listStatements, createStatement,
getStatement, sendStatement) and DOC's rendering of the supplier remittance advice from pur.SupplierRemittanceReady
(FR-PUR-013). Render and archive the seeded trading day's billing documents, and prove every one is archived once.
If the phase does not fit, split at a sub-domain boundary (for example statements) and follow "If a session cannot
finish".
Stop at the gate and write docs/sessions/B08c2b-documents-archive.md. End the report with B09a's opening message
(ADR-0026 verification).
```

## B08 continued 2c — Customer statements, the remittance advice, the template preview and sends

Branch `b08c2c-statements-remittance`. Report `docs/sessions/B08c2c-statements-remittance.md`. **Built; the session split before statements (A-206): the remainder is B08 continued 2d below. `sendBillingDocument` and `sendStatement` move to B11, where NTF delivers them (ADR-0062).** Gate as planned: a customer statement for a period lists the customer's issued documents and their settlement, ties to the ledger's 1200 for that customer and period, and is rendered after commit and archived once; a supplier remittance advice is rendered from `pur.SupplierRemittanceReady` and archived once, linked from the payment; a template preview renders without archiving or numbering anything; every statement and send write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B08c2b-documents-archive.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the BIL and DOC requirement blocks of docs/SRS.md and FR-PUR-013 (nothing else from the SRS),
docs/data-model/bil.md and doc.md, the BIL, DOC and PUR cards in docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0044,
ADR-0060 and ADR-0061. Read A-174, A-202 and A-203 in docs/ASSUMPTIONS.md. Use docs/prompts/module-build-prompt.md
as the recipe. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B08 continued 2c only, on branch b08c2c-statements-remittance: customer statements (listStatements,
createStatement, getStatement, sendStatement) rendered and archived through Documents.requestRenderIn as built in
2b; DOC's rendering of the supplier remittance advice from pur.SupplierRemittanceReady (FR-PUR-013) with PUR's
remittance_document_id; previewTemplateVersion (decide, with an ADR if it changes the planned shape, how a preview
reaches the administrator without serving an unscanned file, A-203); and sendBillingDocument through the outbox
(decide whether a queued send is honest before NTF exists in B11, or leave it to B11 with the reason).
If the phase does not fit, split at a sub-domain boundary and follow "If a session cannot finish".
Stop at the gate and write docs/sessions/B08c2c-statements-remittance.md. End the report with B09a's opening message
(ADR-0026 verification).
```

## B9a — Order core and payments, and online order placement

Branch `b09a-order-core-payments`. Report `docs/sessions/B09a-order-core-payments.md`. **Built; the session split after the sale posting gate (A-208, A-209): the remainder is B09a continued (payments) and B09a continued 2 (orders and online placement) below, both before B09x.** Gate as planned: every payment edge case in the shared brief passes, and an order on any channel posts stock, document, payment and ledger in one transaction.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9a row).
List docs/sessions/ and read only the most recent report (docs/sessions/B08c2c-statements-remittance.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (core) and PAY requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/ord.md and pay.md, the ORD and PAY cards in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL
section 7 (the order state machine), the sale posting sequences in docs/ARCHITECTURE.md, and ADR-0010,
ADR-0014, ADR-0021, ADR-0026 and the abuse cases 1, 4, 5 and 12 in docs/security/THREAT_MODEL.md.
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09a only, on branch b09a-order-core-payments: the sales order and its state machine for
every channel, the sale posting service (stock issue, billing document and payment in one serializable
transaction), returns against the original sale, voids with a supervisor who is not the cashier, price
variance and override limits, payments and allocations, mobile money and the Paystack adapter against
its sandbox, webhook verification (signature, timestamp window, replay cache, amount re-verification),
refunds, unmatched payments, deposits, store credit and settlement reconciliation, and, as ADR-0026
proposes, online order placement and payment. Write every payment edge case test-first. Point of sale,
shifts and offline sync are B09b: do not start them.
Make the owner dashboard's B9a figures live (B05x, A-149): remove `salesTodayPesewas`, `salesYesterdayPesewas`,
`salesMonthToDatePesewas`, `salesByChannel`, `salesSeries` and `topMovers` from RPT's PENDING_FIGURES and answer them
from completed orders through a published view, and build the planned tiles getSalesTodayTile and getSalesSeries,
each test-first with its wrong-role refusal.
Unit conversions are built in B06u (A-157, A-163): an order line in a unit other than the product's base unit
converts through MasterDataRefs.toBaseIn, never with a factor of its own.
Add PAY's ◆ events to fin.posting_event_type with their rules, each with an exact-amount matrix test (ADR-0056), and
declare the journal series lock on the sale command, where tills post at once (A-186).
Issue each sale's billing document through BIL's Billing.issueIn in the sale's own transaction, its locks from
Billing.seriesLocksFor (ADR-0060), and build issueProforma (POST /orders/{id}/proforma) on it (A-201); write PAY's
allocations into bil.document_settlement through BIL, never directly (A-200).
Stop at the gate and write docs/sessions/B09a-order-core-payments.md.
```

## B09a continued — Payments: the provider port, webhooks and every payment edge case

Branch `b09a2-payments-provider`, from `main`. Report `docs/sessions/B09a2-payments-provider.md`. Inserted by B9a's split (A-209, ADR-0026 Amendments). **Built; the session split after its webhook and edge-case gate (A-210, A-211): manual receipts, cheques, store credit, reversals and reconciliation are B09a continued 1b below, before B09a continued 2.** Gate: every payment edge case in the shared brief passes, test-first with exact amounts (provider times out after the customer was charged, webhook before the API response, webhook twice, webhook for an order that no longer exists, an amount mismatch on re-verification, a late webhook after expiry, overpayment, underpayment, a partial payment, a refund larger than paid refused, refund fails after the stock was released); a webhook is accepted only with a valid signature, inside the timestamp window, with an unseen event id and its amount re-verified with the provider; every PAY write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9a row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09a-order-core-payments.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the PAY requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/pay.md,
the PAY, BIL and FIN cards in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL section 5.9, the sale posting sequences in
docs/ARCHITECTURE.md section 7, ADR-0003, ADR-0010, ADR-0014, ADR-0021 and ADR-0056, the abuse cases 4, 5 and 12 in
docs/security/THREAT_MODEL.md, the webhook section of docs/security/SECURITY_ARCHITECTURE.md, and A-200, A-208 and
A-209 in docs/ASSUMPTIONS.md. Load hakorem-money, hakorem-ledger, hakorem-security-review, hakorem-endpoint,
hakorem-migration, hakorem-runbook and hakorem-tests. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09a continued only, on branch b09a2-payments-provider, branched from main: PAY's permissions and
grants; recordPayment (cash, bank transfer and cheque pending in 1130, never mobile money or card cleared by hand),
getPayment, listPayments, allocatePayment and unallocatePayment through Payments and Billing.settleIn; the provider
port with the Paystack adapter (no secret in the repository; if the sandbox host is unreachable, a local fake that
implements Paystack's documented API, and never a live endpoint), initiateMobileMoneyCharge outside any business
transaction with a timeout, bounded retry with jitter and a circuit breaker, checkPaymentStatus and the status
lookup worker; receivePaymentWebhook with signature, timestamp window, replay cache and amount re-verification,
never trusting the webhook's amount, and the rejection log; deposits held in 2200 and pay.DepositAllocated,
unmatched payments in 2290, refunds with approval above the automatic limit, markRefundPaid and retryRefund, store
credit, reversePayment, cheque clearing, and settlement and bank statement matching with the break queue, as far as
the gate needs; PAY's remaining ◆ events in fin.posting_event_type with their determinations (1110, 1120, 1100,
1130, 2210, 2290, 6910), each with an exact-amount matrix test (ADR-0056). Write every payment edge case test-first.
If it does not fit, split at a sub-domain boundary (settlement and bank reconciliation last) after the webhook and
edge-case gate is proven and merged.
Stop at the gate, write docs/sessions/B09a2-payments-provider.md, and merge into main when every run on the pull
request is green.
```

## B09a continued 1b — Manual receipts, cheques, store credit, reversals and reconciliation

Branch `b09a2b-payments-reconciliation`, from `main`. Report `docs/sessions/B09a2b-payments-reconciliation.md`. Inserted by B09a continued's split (A-211, ADR-0026 Amendments). **Built; split before settlement and bank reconciliation (A-213):** recordPayment, clearCheque, reversePayment, store credit and listOpenItems are built; the settlement, bank statement and break operations, the refund against a credit note, 1100 for a bank transfer, 2290 and 6910 are B09a continued 1c's. Gate as planned: a cheque of 100,000 is recorded PENDING debiting 1130 only and clears 1130 to 1100, or bounces and reopens the 100,000 item; reversing a 50,000 payment posts the mirror image of its journal on a different person's approval and reopens its allocations; store credit of 6,000 is never redeemed for 6,001 and redeeming 6,000 debits 2210; a settlement of three payments totalling 150,000 with a 1,500 fee posts Dr 1100 148,500, Dr 6910 1,500, Cr 1120 150,000 and an extra 2,000 line raises a break; a break resolves only through an approved posting (2290 for an unidentified receipt); the trial balance still sums to zero; every remaining PAY write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9a row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09a2-payments-provider.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the PAY requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/pay.md,
the PAY, BIL and FIN cards in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL section 5.9, ADR-0003, ADR-0014, ADR-0017,
ADR-0056 and ADR-0063, the abuse cases 4 and 12 in docs/security/THREAT_MODEL.md, docs/runbooks/reconciliation-break.md,
and A-200, A-208, A-210 and A-211 in docs/ASSUMPTIONS.md. Load hakorem-money, hakorem-ledger, hakorem-security-review,
hakorem-endpoint, hakorem-migration, hakorem-runbook and hakorem-tests. Use docs/prompts/module-build-prompt.md as the
recipe. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09a continued 1b only, on branch b09a2b-payments-reconciliation, branched from main: the remaining PAY
permissions and grants; recordPayment (cash into a named till or with a driver, bank transfer PENDING until a matched
statement line, cheque PENDING in 1130, store credit, never mobile money or card); clearCheque (clear or bounce);
reversePayment with PAYMENT_REVERSAL approval by a different person, posting the exact mirror (pay.PaymentReversed);
store credit as a ledger of entries in 2210 (getCustomerStoreCredit, getMyStoreCredit, refunds to store credit,
redemption as a tender never beyond the balance); a refund against a credit note (Dr 1200); listOpenItems;
importSettlementReport, matchSettlementReport (pay.ProviderSettled: 1100, 6910, 1120), importBankStatement,
matchBankStatement and matchBankStatementLine; listReconciliationBreaks, getReconciliationBreak and
resolveReconciliationBreak with its posting through approval (2290 and the deposit or refund paths). PAY's remaining
◆ events in fin.posting_event_type with their determinations (1100, 1130, 2210, 2290, 6910), each with an
exact-amount matrix test (ADR-0056). Write every money rule test-first.
If it does not fit, split at a sub-domain boundary after a proven, merged gate.
Stop at the gate, write docs/sessions/B09a2b-payments-reconciliation.md, and merge into main when every run on the pull
request is green.
```

## B09a continued 1c — Settlement reports, bank statements, the break queue and the refund against a credit note

**Run on 2026-11-16 and split (A-215):** the reconciliation part below was built and its gate proved; the refund against a credit note and the cheque's bank payout moved to B09a continued 1d. Branch `b09a2c-payments-settlement`, from `main`. Report `docs/sessions/B09a2c-payments-settlement.md`. Inserted by B09a continued 1b's split (A-213, ADR-0026 Amendments). Gate: a settlement of three payments totalling 150,000 with a 1,500 fee matches all three and posts Dr 1100 148,500, Dr 6910 1,500, Cr 1120 150,000, and an extra 2,000 line not in the system raises a break; a bank transfer recorded PENDING clears (Dr 1100) only from its matched statement line, and an unmatched line raises `BANK_LINE_UNMATCHED`; a break resolves only through an approved posting (2290 for an unidentified receipt), never by hand; a refund against a credit note on a paid document posts Dr 1200; the trial balance still sums to zero; every remaining PAY write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9a row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09a2b-payments-reconciliation.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the PAY requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/pay.md,
the PAY, BIL and FIN cards in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL section 5.9, ADR-0003, ADR-0014, ADR-0017,
ADR-0056, ADR-0063 and ADR-0064, the abuse cases 4, 12 and 32 in docs/security/THREAT_MODEL.md,
docs/runbooks/reconciliation-break.md, and A-200, A-208, A-210, A-212 and A-213 in docs/ASSUMPTIONS.md. Load
hakorem-money, hakorem-ledger, hakorem-security-review, hakorem-endpoint, hakorem-migration, hakorem-runbook and
hakorem-tests. Use docs/prompts/module-build-prompt.md as the recipe. Do not read any other document unless this phase
needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09a continued 1c only, on branch b09a2c-payments-settlement, branched from main: the remaining PAY
permissions and grants; importSettlementReport and matchSettlementReport (◆ pay.ProviderSettled: Dr 1100 net against
the bank account, Dr 6910 the fee, Cr 1120 against the provider; SETTLEMENT_AMOUNT_DIFFERS and SETTLEMENT_NOT_FOUND
breaks; nothing corrected automatically); importBankStatement, matchBankStatement and matchBankStatementLine (a bank
transfer recorded PENDING by recordPayment clears from its matched line with pay.PaymentCleared Dr 1100 against the
bank account, its tender determination seeded; an unmatched line raises BANK_LINE_UNMATCHED; a receipt from an
unknown payer is held in 2290); listReconciliationBreaks, getReconciliationBreak and resolveReconciliationBreak with
its posting through approval by a different person (2290 for an unidentified receipt, the deposit or refund paths),
every break kind on the published view pay.pub_reconciliation_break (B09a continued 1b) that the daily exception
report reads; a credit note on a paid document and the refund against it (Dr 1200, the refund drawing on the credit
note's uncredited amount, held by the database); a cheque refunded to its original method through a bank payout.
PAY's remaining ◆ events in fin.posting_event_type with their determinations (1100 for a bank transfer, 2290, 6910),
each with an exact-amount matrix test (ADR-0056). Write every money rule test-first. Keep the A-208 receipt-link
test green.
If it does not fit, split at a sub-domain boundary after a proven, merged gate.
Stop at the gate, write docs/sessions/B09a2c-payments-settlement.md, and merge into main when every run on the pull
request is green.
```

## B09a continued 1d — The refund against a credit note and the cheque's bank payout

Branch `b09a2d-payments-credit-refunds`, from `main`. Report `docs/sessions/B09a2d-payments-credit-refunds.md`. Inserted by B09a continued 1c's split (A-215, ADR-0026 Amendments). Gate: a credit note on a paid document is issued and a refund against it posts Dr 1200 against the customer and Cr the tender; the refund never exceeds the credit note's amount less what was already refunded against it, held by the database, and two refunds of the last amount at once leave exactly one; the refund is approved with step-up by someone other than its maker and other than the credit note's maker; a cheque is refunded to its original method through a bank payout; the trial balance still sums to zero; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9a row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09a2c-payments-settlement.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read FR-PAY-012, FR-PAY-013 and FR-BIL-007 to FR-BIL-009 of docs/SRS.md (nothing else from the SRS),
docs/data-model/pay.md, docs/data-model/bil.md (credit notes and the settlement summary), the PAY, BIL and FIN cards
in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL section 5.9, ADR-0003, ADR-0017, ADR-0056, ADR-0060, ADR-0063, ADR-0064
and ADR-0065, the abuse case 12 in docs/security/THREAT_MODEL.md, and A-200, A-210, A-212, A-214 and A-215 in
docs/ASSUMPTIONS.md. Load hakorem-money, hakorem-ledger, hakorem-security-review, hakorem-endpoint,
hakorem-migration and hakorem-tests. Use docs/prompts/module-build-prompt.md as the recipe. Do not read any other
document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09a continued 1d only, on branch b09a2d-payments-credit-refunds, branched from main: a credit note on
a paid document (BIL refuses it today because outstanding would go below zero: a credit beyond what is outstanding
leaves the credited money refundable instead), and requestRefund with creditNoteId: the refund draws on the credit
note's uncredited amount, never beyond the credit note's amount less what was already refunded against it, held by
the database (a trigger under the credit note's lock) and proved under concurrency (two refunds of the last amount
at once: exactly one succeeds); approved by someone other than the refund's maker and other than the credit note's
maker, with step-up (the owner, 2026-11-16: refunds are where till fraud lives); paid, ◆ pay.RefundPaid posts Dr
1200 against the customer and Cr the tender (its rule and an exact-amount matrix test, ADR-0056). A cheque refunded
to its original method through a bank payout (Cr 1100 against the bank account, paid by hand with its reference by
someone other than the maker). Write every money rule test-first. Keep the A-208 receipt-link test green.
If it does not fit, split at a sub-domain boundary after a proven, merged gate.
Stop at the gate, write docs/sessions/B09a2d-payments-credit-refunds.md, and merge into main when every run on the
pull request is green.
```

## B09a continued 2 — The order endpoints, returns and voids, online placement and the dashboard's sales figures

**Run on 2026-11-16 and split (A-218, A-219):** the real Paystack sandbox run and CR-029 were built and proved; everything from ORD's permissions onward moved to B09a continued 2b below, which runs after B09t2. Branch `b09a3-orders-online`, from `main`. Report `docs/sessions/B09a3-orders-online.md`. Inserted by B9a's split (A-209, ADR-0026 Amendments). Gate as planned: an order on any channel built so far posts stock, document, payment and ledger in one transaction through `SalePosting.postIn` (B9a's proof stands), now reached through the order endpoints and online placement; a void is approved by a supervisor who is not the cashier and leaves a credit note and reversing entries; a return never exceeds what was sold; the owner dashboard's B9a figures answer exactly from completed orders; every ORD write refuses the wrong role.

```text
Before anything else in this phase, the real Paystack sandbox run the owner moved into B9 (A-064, 2026-11-16).
The parent session obtains the owner's Paystack TEST key through the secure credential form before this phase
starts; the network proxy injects it for the Paystack host, so the key never appears in the repository, a log,
a test or a fixture (send a dummy bearer value; the proxy replaces it). Never use or ask for a live key (B13).
Write a sandbox suite, run on demand and never in CI (it needs the network and the owner's key): every edge case
B09a continued proved against the local fake, mobile money included (initialise, charge, verify, the transaction
list the sweep reads, refunds, a timeout retry reusing our reference), run against the real sandbox. Webhooks
cannot reach this machine; say so, and check the signature scheme against a captured sandbox payload if one can
be obtained. Report every place where Paystack's real behaviour differs from its documentation or from the fake,
and fix the fake (and the adapter, test-first) to match the real behaviour.
Also in the sandbox run (owner, 2026-11-16, ADR-0065): call Paystack's Settlements API (the settlements list and the
transactions inside a settlement) and report exactly what it returns, field by field, and whether it covers what the
settlement matching needs (our reference, the amount, the fee, the settlement date and id, the bank payout). The
settlement is to be read from that API, never from a dashboard CSV export. A sandbox account may hold no settlement:
say so plainly, and record what the empty answer looks like. Do not rewrite the matching here; that is B09r.
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9a row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09a2d-payments-credit-refunds.md, or the
last report of its own splits).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (core) requirement block of docs/SRS.md and FR-RPT-001 (nothing else from the SRS),
docs/data-model/ord.md, the ORD, PAY, BIL and RPT cards in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL section 7,
ADR-0010, ADR-0021 and ADR-0026, the abuse cases 1, 3 and 12 in docs/security/THREAT_MODEL.md, and A-149, A-200,
A-201, A-208, A-209, A-210, A-211, A-212, A-213 and A-216 in docs/ASSUMPTIONS.md, ADR-0063, ADR-0064 and ADR-0066 (a void's refund is a reversal or a refund to store credit; returns use the refund against a credit note, built in B09a continued 1d). Load hakorem-pricing, hakorem-money, hakorem-stock, hakorem-ledger,
hakorem-documents, hakorem-security-review, hakorem-endpoint, hakorem-migration and hakorem-tests. Use
docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09a continued 2 only, on branch b09a3-orders-online, branched from main: ORD's permissions and
grants; createOrder, getOrder, listOrders, listOrderHistory, confirmOrder (reserving every line or staying PLACED
with the shortfall), cancelOrder (releasing reservations and requesting the refund in one transaction) and voidOrder
(a supervisor who is not the cashier, a credit note and reversing entries, every void on the exception report),
each test-first with its wrong-role refusal; returns against the original sale (createReturn, getReturn,
submitReturn, never more than sold less returned, by database trigger); price variance and override limits per
role with approval by a different user (PRICE_OVERRIDE_NEEDS_APPROVAL becomes an approval request); issueProforma
(POST /orders/{id}/proforma) on Billing.issueIn (A-201); online order placement and payment (placeOrder, trackOrder,
listMyOrders, getMyOrder) on B09a continued's provider port (cancelOrder
releases the order's pending charges through ProviderPayments.releaseChargeIn, an order confirms on pay.PaymentCleared
only when it is not heldAsUnmatched, and the webhook for a cancelled order is proved again through cancelOrder, A-210); and the owner dashboard's B9a figures (A-149): remove
`salesTodayPesewas`, `salesYesterdayPesewas`, `salesMonthToDatePesewas`, `salesByChannel`, `salesSeries` and
`topMovers` from RPT's PENDING_FIGURES and answer them from completed orders through a published view, and build
the planned tiles getSalesTodayTile and getSalesSeries, each test-first with its wrong-role refusal. Extend the seed
with a trading day of sales posted through SalePosting, keeping the B5 hand count and the trial balance tests true.
CR-029 (owner, 2026-11-16): `Cart.checkoutId` (uuid or null), the open checkout while the cart's status is CHECKOUT
and null otherwise, additive, so a second device or tab with the same cart cookie can open the checkout it is in;
test that it is null again once the checkout completes, expires or is abandoned, and never names another cart's.
If it does not fit, split at a sub-domain boundary after a proven, merged gate.
Stop at the gate, write docs/sessions/B09a3-orders-online.md, and merge into main when every run on the pull
request is green.
```

## B09t2 — Seed and test dates from the clock, before they expire

Branch `b09t2-dates-from-clock`, from `main`. Report `docs/sessions/B09t2-dates-from-clock.md`. Inserted by the parent session on 2026-11-16 from B09t's findings (ADR-0026 Amendments), urgent: **it must merge before 2026-12-01**, when real CI starts failing. Gate: no seed row and no test depends on a fixed calendar date that real time will pass (every date is built from the seed's or the test's clock, or the test pins its own clock to a fixed instant and passes it everywhere); the full integration suite passes with every test file's clock forced to 2026-12-31T10:00:00Z and to 2027-03-01T10:00:00Z, except failures caused only by a container's own clock, each named; the refund payout check compares against an application-written instant; nothing skipped or loosened.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report, then docs/sessions/B09t-clock-sweep.md (its findings and
"still failing" list), ADR-0067 and A-217. Load hakorem-seed, hakorem-tests and hakorem-migration.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09t2 only, on branch b09t2-dates-from-clock, branched from main:
1. The seeded egg lot EGG-BIG-2026-1110 expires on 2026-12-01 (src/seed/farm-inv.ts:78), so sale-posting,
   storefront-checkout and order-payment-rules fail from 2026-12-02. Make every seeded expiry, best-before, due and
   valid-from/to date relative to the seed's clock, keeping each test's exact amounts; search the whole seed and test
   support for other fixed dates and fix them the same way.
2. fin/financial-statements "reads a locked period with lines from its balances" pins November 2026: build its period
   from the test clock so it holds in any month.
3. src/modules/pay/application/refunds.ts:222 compares a payout date with the refund's database-defaulted created_at:
   write the refund's created_at from the application clock (or compare against an application-written instant),
   test-first with a ManualClock across midnight.
4. file-store's signed links fail under a forced clock because the object store container checks them against its own
   clock: record it in the report as a container artifact, not a defect.
Prove each fix with the forced-clock sweep (the scratch method of B09t: shift each test file's clock; never commit it)
failing before and passing after.
Stop at the gate, write docs/sessions/B09t2-dates-from-clock.md, and merge into main when every run on the pull
request is green.
```

## B09a continued 2b — The order endpoints, returns and voids, online placement and the dashboard's sales figures

**Run on 2026-11-17 and split (A-224, A-225):** ORD's first permissions and grants, getOrder, listOrders, listOrderHistory, createOrder and confirmOrder with the `OrderConfirmationPolicy` port were built and proved (contract 1.47.0); everything else moved to B09a continued 2c below, which runs next, before B09x. Branch `b09a3b-orders-online`, from `main`. Report `docs/sessions/B09a3b-orders-online.md`. Inserted by B09a continued 2's split (A-219, ADR-0026 Amendments); runs after B09t2 and before B09x. Gate: an order on any channel built so far posts stock, document, payment and ledger in one transaction through `SalePosting.postIn` (B9a's proof stands), now reached through the order endpoints and online placement; a void is approved by a supervisor who is not the cashier and leaves a credit note and reversing entries; a return never exceeds what was sold; the owner dashboard's B9a figures answer exactly from completed orders; every ORD write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9a row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09t2-dates-from-clock.md), and also
docs/sessions/B09a3-orders-online.md, the handoff of the orders work this phase continues.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (core) requirement block of docs/SRS.md and FR-RPT-001 (nothing else from the SRS),
docs/data-model/ord.md, the ORD, PAY, BIL and RPT cards in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL section 7,
ADR-0010, ADR-0021 and ADR-0026, the abuse cases 1, 3 and 12 in docs/security/THREAT_MODEL.md, and A-149, A-200,
A-201, A-208, A-209, A-210, A-211, A-212, A-213, A-216 and A-218 in docs/ASSUMPTIONS.md, ADR-0063, ADR-0064 and
ADR-0066 (a void's refund is a reversal or a refund to store credit; returns use the refund against a credit note,
built in B09a continued 1d), and ADR-0067 with A-217 (a rule's "now" is the application clock's). Load hakorem-pricing, hakorem-money, hakorem-stock, hakorem-ledger,
hakorem-documents, hakorem-security-review, hakorem-endpoint, hakorem-migration and hakorem-tests. Use
docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09a continued 2b only, on branch b09a3b-orders-online, branched from main: ORD's permissions and
grants; createOrder, getOrder, listOrders, listOrderHistory, confirmOrder (reserving every line or staying PLACED
with the shortfall), cancelOrder (releasing reservations and requesting the refund in one transaction) and voidOrder
(a supervisor who is not the cashier, a credit note and reversing entries, every void on the exception report),
each test-first with its wrong-role refusal; returns against the original sale (createReturn, getReturn,
submitReturn, never more than sold less returned, by database trigger); price variance and override limits per
role with approval by a different user (PRICE_OVERRIDE_NEEDS_APPROVAL becomes an approval request); issueProforma
(POST /orders/{id}/proforma) on Billing.issueIn (A-201); online order placement and payment (placeOrder, trackOrder,
listMyOrders, getMyOrder) on B09a continued's provider port (cancelOrder
releases the order's pending charges through ProviderPayments.releaseChargeIn, an order confirms on pay.PaymentCleared
only when it is not heldAsUnmatched, and the webhook for a cancelled order is proved again through cancelOrder, A-210); and the owner dashboard's B9a figures (A-149): remove
`salesTodayPesewas`, `salesYesterdayPesewas`, `salesMonthToDatePesewas`, `salesByChannel`, `salesSeries` and
`topMovers` from RPT's PENDING_FIGURES and answer them from completed orders through a published view, and build
the planned tiles getSalesTodayTile and getSalesSeries, each test-first with its wrong-role refusal. Extend the seed
with a trading day of sales posted through SalePosting, keeping the B5 hand count and the trial balance tests true.
CR-029 was built in B09a continued 2 (`Cart.checkoutId`, contract 1.46.0): when placeOrder completes a checkout,
prove through placeOrder itself that the cart's checkoutId is null again (B09a continued 2 proved it for an expiry,
and for a completion only by setting the rows directly). The integration tests run against the local Paystack fake,
which now answers as Paystack's test mode did (A-218): its MTN test number pays at once, a payer email on `.example`
is refused, and a refund's idempotency key is honoured only through the adapter's note lookup.
Two rules from B09t (ADR-0067): no new now() or current_date in business SQL (due dates, expiries, holds, business
days and as-of times take the application clock, as a parameter or platform.app_now()); and no new fixed calendar
date in the seed or a test (build dates from the seed's or the test's clock); B09t2 made the seed's dates relative
to its clock (src/seed/seed-calendar.ts, A-220, A-222), so the seeded trading day this phase adds takes its dates from
the same seed calendar.
If it does not fit, split at a sub-domain boundary after a proven, merged gate.
Stop at the gate, write docs/sessions/B09a3b-orders-online.md, and merge into main when every run on the pull
request is green.
```

## B09a continued 2c — Cancellations, voids and returns, price override approvals, the proforma, online placement and the dashboard's sales figures

**Run on 2026-11-17 and split (A-226, A-227):** ORD's reversal permissions, grants and the `SALE_VOID` policy, cancelOrder and voidOrder were built and proved (contract 1.48.0); everything else moved to B09a continued 2d below, which runs next, before B09x. Branch `b09a3c-orders-reversals`, from `main`. Report `docs/sessions/B09a3c-orders-reversals.md`. Inserted by B09a continued 2b's split (A-225, ADR-0026 Amendments); runs after it and before B09x. Gate: an order on any channel built so far posts stock, document, payment and ledger in one transaction through `SalePosting.postIn` (B9a's proof stands), now reached through the order endpoints and online placement; a cancellation releases the order's reservations and pending charges and requests the refund in one transaction; a void is approved by a supervisor who is not the cashier and leaves a credit note and reversing entries; a return never exceeds what was sold less what was returned, held by a database trigger and proved under concurrency; a price below list is approved by a different user; the owner dashboard's B9a figures answer exactly from completed orders; every ORD write refuses the wrong role. If it does not fit, split again at a sub-domain boundary (reversals; pricing approvals and the proforma; online placement; the dashboard and the seed).

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9a row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09a3b-orders-online.md), and also
docs/sessions/B09a3-orders-online.md, the handoff of the orders work this phase continues.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (core) requirement block of docs/SRS.md and FR-RPT-001 (nothing else from the SRS),
docs/data-model/ord.md, the ORD, PAY, BIL and RPT cards in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL section 7,
ADR-0010, ADR-0021 and ADR-0026, the abuse cases 1, 3 and 12 in docs/security/THREAT_MODEL.md, and A-149, A-200,
A-201, A-208, A-209, A-210, A-211, A-212, A-213, A-216, A-218, A-224 and A-225 in docs/ASSUMPTIONS.md, ADR-0063,
ADR-0064 and ADR-0066 (a void's refund is a reversal or a refund to store credit; returns use the refund against a
credit note, built in B09a continued 1d), and ADR-0067 with A-217 (a rule's "now" is the application clock's). Load
hakorem-pricing, hakorem-money, hakorem-stock, hakorem-ledger, hakorem-documents, hakorem-security-review,
hakorem-endpoint, hakorem-migration and hakorem-tests. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09a continued 2c only, on branch b09a3c-orders-reversals, branched from main. B09a continued 2b built
ORD's read, create and confirm permissions (0188, 0189) and getOrder, listOrders, listOrderHistory, createOrder and
confirmOrder in `Orders` (src/modules/ord/application/orders.ts), with the `OrderConfirmationPolicy` port; build on
them: the permissions and grants of what follows; cancelOrder (releasing the order's reservations, held by the order
as `holder_document_id`, and requesting the refund of anything paid, in one transaction) and voidOrder (a supervisor
who is not the cashier, a credit note and reversing entries, every void on the exception report), each test-first
with its wrong-role refusal; returns against the original sale (createReturn, getReturn, submitReturn, never more
than sold less returned, by database trigger, proved under concurrency); price variance and override limits per role
with approval by a different user (PRICE_OVERRIDE_NEEDS_APPROVAL becomes an approval request, on createOrder and on
the sale posting alike; the database already requires the approval once an order is past PLACED); issueProforma
(POST /orders/{id}/proforma) on Billing.issueIn (A-201); online order placement and payment (placeOrder, trackOrder,
listMyOrders, getMyOrder) on B09a continued's provider port (cancelOrder releases the order's pending charges through
ProviderPayments.releaseChargeIn, an order confirms on pay.PaymentCleared only when it is not heldAsUnmatched, and
the webhook for a cancelled order is proved again through cancelOrder, A-210); and the owner dashboard's B9a figures
(A-149): remove `salesTodayPesewas`, `salesYesterdayPesewas`, `salesMonthToDatePesewas`, `salesByChannel`,
`salesSeries` and `topMovers` from RPT's PENDING_FIGURES and answer them from completed orders through a published
view, and build the planned tiles getSalesTodayTile and getSalesSeries, each test-first with its wrong-role refusal.
Extend the seed with a trading day of sales posted through SalePosting, keeping the B5 hand count and the trial
balance tests true. CR-029 was built in B09a continued 2 (`Cart.checkoutId`, contract 1.46.0): when placeOrder
completes a checkout, prove through placeOrder itself that the cart's checkoutId is null again. The integration tests
run against the local Paystack fake, which answers as Paystack's test mode did (A-218): its MTN test number pays at
once, a payer email on `.example` is refused, and a refund's idempotency key is honoured only through the adapter's
note lookup.
Two rules from B09t (ADR-0067): no new now() or current_date in business SQL (due dates, expiries, holds, business
days and as-of times take the application clock, as a parameter or platform.app_now()); and no new fixed calendar
date in the seed or a test (build dates from the seed's or the test's clock); the seeded trading day this phase adds
takes its dates from the seed calendar (src/seed/seed-calendar.ts, A-220, A-222).
If it does not fit, split at a sub-domain boundary after a proven, merged gate.
Stop at the gate, write docs/sessions/B09a3c-orders-reversals.md, and merge into main when every run on the pull
request is green.
```

## B09a continued 2d — Returns, price override approvals, the proforma, online placement and the dashboard's sales figures

**Run on 2026-11-17 and split (A-228, A-229):** the void's test-first gap was closed and returns were built and proved (contract 1.49.0); everything else moved to B09a continued 2e below, which runs next, before B09x. Branch `b09a3d-orders-returns`, from `main`. Report `docs/sessions/B09a3d-orders-returns.md`. Inserted by B09a continued 2c's split (A-227, ADR-0026 Amendments); runs after it and before B09x. Gate: a return never exceeds what was sold less what was returned, held by a database trigger and proved under concurrency, and is refunded against its own credit note by a different approver; a price below list is approved by a different user; an order on any channel built so far posts stock, document, payment and ledger in one transaction through `SalePosting.postIn` (B9a's proof stands), now reached through the order endpoints and online placement; the owner dashboard's B9a figures answer exactly from completed orders; every ORD write refuses the wrong role. If it does not fit, split again at a sub-domain boundary (returns; pricing approvals and the proforma; online placement; the dashboard and the seed).

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9a row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09a3c-orders-reversals.md), and also
docs/sessions/B09a3-orders-online.md, the handoff of the orders work this phase continues.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (core) requirement block of docs/SRS.md and FR-RPT-001 (nothing else from the SRS),
docs/data-model/ord.md, the ORD, PAY, BIL and RPT cards in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL section 7,
ADR-0010, ADR-0021 and ADR-0026, the abuse cases 3 and 12 in docs/security/THREAT_MODEL.md, and A-149, A-200,
A-201, A-208, A-210, A-216, A-218, A-224, A-226 and A-227 in docs/ASSUMPTIONS.md, ADR-0063 and ADR-0066 (returns use
the refund against a credit note, built in B09a continued 1d), and ADR-0067 with A-217 (a rule's "now" is the
application clock's). Load hakorem-pricing, hakorem-money, hakorem-stock, hakorem-ledger, hakorem-documents,
hakorem-security-review, hakorem-endpoint, hakorem-migration and hakorem-tests. Use docs/prompts/module-build-prompt.md
as the recipe. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09a continued 2d only, on branch b09a3d-orders-returns, branched from main. B09a continued 2b and 2c
built ORD's order record and its reversals in `Orders` and `OrderReversals` (src/modules/ord/application/), with
the in-transaction ports they call: BIL's `Billing.creditIn` (a credit note issued at once under the caller's own
approval), PAY's `Refunds.requestIn` and `Receipts.reverseApprovedIn`, and INV's `Reservations.releaseHeldByIn`.
Build on them, each test-first with its wrong-role refusal: the permissions and grants of what follows; returns
against the original sale (createReturn, getReturn, submitReturn, `ord.order_return` and `ord.order_return_line`,
never more than sold less returned, by database trigger, proved under concurrency; submitReturn issues the credit note
through `Billing.creditIn`, posts the stock back through INV by its disposition and asks for the refund against that
credit note through `Refunds.requestIn`, approved by someone who is neither the return's maker nor the credit note's,
ADR-0066); price variance and override limits per role with approval by a different user (PRICE_OVERRIDE_NEEDS_APPROVAL
becomes an approval request, on createOrder and on the sale posting alike; the database already requires the approval
once an order is past PLACED); issueProforma (POST /orders/{id}/proforma) on Billing.issueIn (A-201); online order
placement and payment (placeOrder, trackOrder, listMyOrders, getMyOrder) on B09a continued's provider port (an order
confirms on pay.PaymentCleared only when it is not heldAsUnmatched; cancelOrder already releases the order's pending
charges and the late webhook clears as unmatched, proved in B09a continued 2c); and the owner dashboard's B9a figures
(A-149): remove `salesTodayPesewas`, `salesYesterdayPesewas`, `salesMonthToDatePesewas`, `salesByChannel`,
`salesSeries` and `topMovers` from RPT's PENDING_FIGURES and answer them from completed orders through a published
view (a VOIDED order is not a sale), and build the planned tiles getSalesTodayTile and getSalesSeries.
Extend the seed with a trading day of sales posted through SalePosting, keeping the B5 hand count and the trial
balance tests true. CR-029 was built in B09a continued 2 (`Cart.checkoutId`, contract 1.46.0): when placeOrder
completes a checkout, prove through placeOrder itself that the cart's checkoutId is null again. The integration tests
run against the local Paystack fake, which answers as Paystack's test mode did (A-218): its MTN test number pays at
once, a payer email on `.example` is refused, and a refund's idempotency key is honoured only through the adapter's
note lookup.
Two rules from B09t (ADR-0067): no new now() or current_date in business SQL (due dates, expiries, holds, business
days and as-of times take the application clock, as a parameter or platform.app_now()); and no new fixed calendar
date in the seed or a test (build dates from the seed's or the test's clock); the seeded trading day this phase adds
takes its dates from the seed calendar (src/seed/seed-calendar.ts, A-220, A-222).
If it does not fit, split at a sub-domain boundary after a proven, merged gate.
Stop at the gate, write docs/sessions/B09a3d-orders-returns.md, and merge into main when every run on the pull
request is green.
```

## B09a continued 2e — Price override approvals, the proforma, online placement and the dashboard's sales figures

**Run on 2026-11-17 and split (A-230, A-231):** price override approvals (createOrder and the sale posting, held by the database) and `issueProforma` were built and proved (contract 1.50.0); online placement, the dashboard's sales figures and the seeded trading day moved to B09a continued 2f below, which runs next, before B09x. Branch `b09a3e-orders-online`, from `main`. Report `docs/sessions/B09a3e-orders-online.md`. Inserted by B09a continued 2d's split (A-229, ADR-0026 Amendments); runs after it and before B09x. Gate: a price below list is approved by a different user, on createOrder and on the sale posting alike; an order on any channel built so far posts stock, document, payment and ledger in one transaction through `SalePosting.postIn` (B9a's proof stands), now reached through the order endpoints and online placement; the owner dashboard's B9a figures answer exactly from completed orders (a VOIDED order is not a sale, and a completed return is taken off the day it was approved); the seeded trading day keeps the B5 hand count and the trial balance true; every ORD write refuses the wrong role. If it does not fit, split again at a sub-domain boundary (pricing approvals and the proforma; online placement; the dashboard and the seed).

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9a row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09a3d-orders-returns.md), and also
docs/sessions/B09a3-orders-online.md, the handoff of the orders work this phase continues.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (core) requirement block of docs/SRS.md and FR-RPT-001 (nothing else from the SRS),
docs/data-model/ord.md, the ORD, PAY, BIL and RPT cards in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL section 7,
ADR-0010, ADR-0021, ADR-0026 and ADR-0068, the abuse case 3 in docs/security/THREAT_MODEL.md, and A-149, A-200,
A-201, A-208, A-210, A-218, A-224, A-226, A-228 and A-229 in docs/ASSUMPTIONS.md, and ADR-0067 with A-217 (a rule's
"now" is the application clock's). Load hakorem-pricing, hakorem-money, hakorem-ledger, hakorem-documents,
hakorem-security-review, hakorem-endpoint, hakorem-migration, hakorem-seed and hakorem-tests. Use
docs/prompts/module-build-prompt.md as the recipe. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09a continued 2e only, on branch b09a3e-orders-online, branched from main. B09a continued 2b to 2d
built ORD's order record, its reversals and returns in `Orders`, `OrderReversals` and `Returns`
(src/modules/ord/application/). Build on them, each test-first with its wrong-role refusal: the permissions and
grants of what follows; price variance and override limits per role with approval by a different user
(PRICE_OVERRIDE_NEEDS_APPROVAL becomes an approval request, on createOrder and on the sale posting alike; the
database already requires the approval once an order is past PLACED); issueProforma (POST /orders/{id}/proforma) on
Billing.issueIn (A-201); online order placement and payment (placeOrder, trackOrder, listMyOrders, getMyOrder) on
B09a continued's provider port (an order confirms on pay.PaymentCleared only when it is not heldAsUnmatched;
cancelOrder already releases the order's pending charges and the late webhook clears as unmatched, proved in B09a
continued 2c); and the owner dashboard's B9a figures (A-149, CR-013): remove `salesTodayPesewas`,
`salesYesterdayPesewas`, `salesMonthToDatePesewas`, `salesByChannel`, `salesSeries` and `topMovers` from RPT's
PENDING_FIGURES and answer them from completed orders through a published view (a VOIDED order is not a sale; decide
and record how a completed return's credit note counts), and build the planned tiles getSalesTodayTile and
getSalesSeries. Extend the seed with a trading day of sales posted through SalePosting, keeping the B5 hand count and
the trial balance tests true. CR-029 was built in B09a continued 2 (`Cart.checkoutId`, contract 1.46.0): when
placeOrder completes a checkout, prove through placeOrder itself that the cart's checkoutId is null again. The
integration tests run against the local Paystack fake, which answers as Paystack's test mode did (A-218): its MTN
test number pays at once, a payer email on `.example` is refused, and a refund's idempotency key is honoured only
through the adapter's note lookup.
Two rules from B09t (ADR-0067): no new now() or current_date in business SQL (due dates, expiries, holds, business
days and as-of times take the application clock, as a parameter or platform.app_now()); and no new fixed calendar
date in the seed or a test (build dates from the seed's or the test's clock); the seeded trading day this phase adds
takes its dates from the seed calendar (src/seed/seed-calendar.ts, A-220, A-222).
If it does not fit, split at a sub-domain boundary after a proven, merged gate.
Stop at the gate, write docs/sessions/B09a3e-orders-online.md, and merge into main when every run on the pull
request is green.
```

## B09a continued 2f — Online placement, the dashboard's sales figures and the seeded trading day

**Run on 2026-11-17 and split (A-232, A-233):** online placement and payment (`placeOrder`, `trackOrder`, `listMyOrders`, `getMyOrder`, CR-029 through `placeOrder`) were built and proved (contract 1.51.0, ADR-0070); the dashboard's sales figures and the seeded trading day moved to B09a continued 2g below, which runs next, before B09x. Branch `b09a3f-orders-online`, from `main`. Report `docs/sessions/B09a3f-orders-online.md`. Inserted by B09a continued 2e's split (A-231, ADR-0026 Amendments); runs after it and before B09x. Gate: an online order posts stock, document, payment and ledger in one transaction through `SalePosting.postIn` (B9a's proof stands), placed from a checkout and confirmed on `pay.PaymentCleared` only when the payment is not held as unmatched; the customer reads only their own orders; the owner dashboard's B9a figures answer exactly from completed orders (a VOIDED order is not a sale, and a completed return is taken off the day it was approved); the seeded trading day keeps the B5 hand count and the trial balance true; every ORD write refuses the wrong role. If it does not fit, split again at a sub-domain boundary (online placement; the dashboard and the seed).

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9a row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09a3e-orders-online.md), and also
docs/sessions/B09a3-orders-online.md, the handoff of the orders work this phase continues.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (core) requirement block of docs/SRS.md and FR-RPT-001 (nothing else from the SRS),
docs/data-model/ord.md, the ORD, PAY, SHP and RPT cards in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL section 7,
ADR-0010, ADR-0021, ADR-0026 and ADR-0069, and A-149, A-208, A-210, A-218, A-224, A-226, A-228, A-230 and A-231 in
docs/ASSUMPTIONS.md, and ADR-0067 with A-217 (a rule's "now" is the application clock's). Load hakorem-money,
hakorem-ledger, hakorem-security-review, hakorem-endpoint, hakorem-migration, hakorem-offline (only if a POS path is
touched), hakorem-seed and hakorem-tests. Use docs/prompts/module-build-prompt.md as the recipe. Do not read any other
document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09a continued 2f only, on branch b09a3f-orders-online, branched from main. B09a continued 2b to 2e
built ORD's order record, reversals, returns and price override approvals in `Orders`, `OrderReversals`, `Returns`
and `PriceOverrides` (src/modules/ord/application/). Build on them, each test-first with its wrong-role refusal: the
permissions and grants of what follows; online order placement and payment (placeOrder, trackOrder, listMyOrders,
getMyOrder) on B09a continued's provider port (an order confirms on pay.PaymentCleared only when it is not
heldAsUnmatched; cancelOrder already releases the order's pending charges and the late webhook clears as unmatched,
proved in B09a continued 2c; an online price is the engine's, so no override arises; the customer reads only their own
orders); and the owner dashboard's B9a figures (A-149, CR-013): remove `salesTodayPesewas`, `salesYesterdayPesewas`,
`salesMonthToDatePesewas`, `salesByChannel`, `salesSeries` and `topMovers` from RPT's PENDING_FIGURES and answer them
from completed orders through a published view (a VOIDED order is not a sale; decide and record how a completed
return's credit note counts), and build the planned tiles getSalesTodayTile and getSalesSeries. Extend the seed with a
trading day of sales posted through SalePosting, keeping the B5 hand count and the trial balance tests true. CR-029 was
built in B09a continued 2 (`Cart.checkoutId`, contract 1.46.0): when placeOrder completes a checkout, prove through
placeOrder itself that the cart's checkoutId is null again. The integration tests run against the local Paystack fake,
which answers as Paystack's test mode did (A-218): its MTN test number pays at once, a payer email on `.example` is
refused, and a refund's idempotency key is honoured only through the adapter's note lookup.
Two rules from B09t (ADR-0067): no new now() or current_date in business SQL (due dates, expiries, holds, business
days and as-of times take the application clock, as a parameter or platform.app_now()); and no new fixed calendar
date in the seed or a test (build dates from the seed's or the test's clock); the seeded trading day this phase adds
takes its dates from the seed calendar (src/seed/seed-calendar.ts, A-220, A-222).
If it does not fit, split at a sub-domain boundary after a proven, merged gate.
Stop at the gate, write docs/sessions/B09a3f-orders-online.md, and merge into main when every run on the pull
request is green.
```

## B09a continued 2g — The dashboard's sales figures and the seeded trading day

**Run on 2026-11-17 to its gate (A-234, A-235):** contract 1.52.0, migration 0206. Branch `b09a3g-dashboard-seed`, from `main`. Report `docs/sessions/B09a3g-dashboard-seed.md`. Inserted by B09a continued 2f's split (A-233, ADR-0026 Amendments); runs after it and before B09x. Gate: the owner dashboard's B9a figures answer exactly, to the pesewa, from completed orders through a published view (a VOIDED order is not a sale, and a completed return is taken off the day it was approved, or as the session decides and records), with every wrong role refused; the planned tiles getSalesTodayTile and getSalesSeries answer the same figures; the seeded trading day, posted through `SalePosting`, keeps the B5 hand count, the trial balance at 0 and every existing exact amount true. If it does not fit, split again at a sub-domain boundary (the dashboard; the seed).

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9a row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09a3f-orders-online.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md), in particular CR-013:
implement what is reasonable, record in the report what you declined and why, never edit that file and never open
frontend source.
For this phase, read FR-RPT-001 of docs/SRS.md (nothing else from the SRS), docs/data-model/ord.md, the ORD and RPT
cards in docs/MODULE_BOUNDARIES.md, ADR-0011, ADR-0023, ADR-0026 and ADR-0067, and A-149, A-208, A-217, A-220,
A-222, A-226, A-228 and A-233 in docs/ASSUMPTIONS.md. Load hakorem-money, hakorem-ledger, hakorem-endpoint,
hakorem-migration, hakorem-seed and hakorem-tests. Use docs/prompts/module-build-prompt.md as the recipe. Do not read
any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09a continued 2g only, on branch b09a3g-dashboard-seed, branched from main. Each test-first with its
wrong-role refusal: the owner dashboard's B9a figures (A-149, CR-013): remove `salesTodayPesewas`,
`salesYesterdayPesewas`, `salesMonthToDatePesewas`, `salesByChannel`, `salesSeries` and `topMovers` from RPT's
PENDING_FIGURES (src/modules/rpt/) and answer them from completed orders through a published ORD view (ADR-0011,
ADR-0023; RPT never reads ORD's tables): a VOIDED order is not a sale; decide and record how a completed return's
credit note counts; days are Africa/Accra business dates from the application clock. Build the planned tiles
getSalesTodayTile and getSalesSeries on the same figures. Assert exact pesewa figures on the seeded trading day,
with every wrong role refused (`rpt.dashboard.owner`, `rpt.tile.read`). Extend the seed with a trading day of sales
posted through SalePosting (hakorem-seed), its dates from the seed calendar (src/seed/seed-calendar.ts, A-220,
A-222), keeping the B5 hand count, the trial balance at 0 and every existing exact amount in the tests true.
Two rules from B09t (ADR-0067): no new now() or current_date in business SQL, and no new fixed calendar date in the
seed or a test.
If it does not fit, split at a sub-domain boundary after a proven, merged gate.
Stop at the gate, write docs/sessions/B09a3g-dashboard-seed.md, and merge into main when every run on the pull
request is green.
```

## B09x — Contract requests: empty list examples, the seeded role matrix and the owner's catch-ups

Branch `b09x-contract-requests`, from `main`. Report `docs/sessions/B09x-contract-requests.md`. Inserted by the owner on 2026-11-16 after B9a (ADR-0026 Amendments): CR-005 was declined only for its size, and CR-023 was named for scheduling by B08 continued 2b. Gate: every list operation in the contract, from code and planned, has a named empty example beside its populated one, checked by a contract test that fails when a list operation lacks it; the seeded role matrix (every seeded role with its full permissions) is published in the contract as an `x-seeded-roles` extension or a complete `listRoles` example, generated from the IAM seed by `pnpm contract:generate` and failing CI on drift; nothing removed, renamed or retyped; and a supplier payment is numbered from its `SPY` series when it is marked paid, gap-free, and its remittance advice prints that number (A-205); a Farm hand death report without its photograph is refused whatever its value while other makers keep the threshold; a processing reversal's approval links to its order (CR-027); getShopProfile answers anonymously with the contact fields only (CR-028).

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B09a3g-dashboard-seed.md, or the last
report of its own splits).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md), in particular CR-005 and
CR-023: implement them, answer every other request in the report, never edit that file and never open frontend source.
For this phase, read docs/API.md (examples and lists), scripts/contract/, the IAM seed migrations and
ADR-0038. Load hakorem-endpoint, hakorem-seed and hakorem-tests.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09x only, on branch b09x-contract-requests, branched from main: a named empty example (`empty`) on
every list operation, generated by one scripted pass over the fragments and the planned file and kept by a contract
test; the seeded role matrix published in the contract from the IAM seed, generated and checked in CI; CR-023's
confirmation of the Farm hand's grants answered from the seed in the report. The published matrix must show the
credit-note grants as the owner set them on 2026-11-16 (migration 0174): `bil.credit_note.create` for the Owner, the
Accountant and the Manager, never the Cashier, and `bil.credit_note.approve` for the Owner and the Manager.
Also (A-205): allocate `pur.supplier_payment.payment_no` from its `SPY` series through `platform.allocate_number` in the
transaction that marks the payment paid, test-first with a concurrent gap-free test, and print it on the remittance
advice in place of the payment id (load hakorem-documents and hakorem-migration). Examples and an extension only: a
contract minor version, a changelog entry, and the cold-read summary updated.
Also, from the owner (2026-11-16), each test-first with its wrong-role refusal:
(1) The Farm hand's death report always needs a photograph, whatever its value: the role cannot see the value, so it
cannot know when the threshold applies (the frontend already requires it). Enforce it on the server in the care
operations (reportCareMortality and submitCareMortalityRecord refuse a Farm hand report without its EVIDENCE photograph,
MORTALITY_PHOTO_REQUIRED), with a test below the 50,000 threshold; every other maker keeps the threshold rule unchanged,
also tested.
(2) CR-027: an approval request for a processing reversal links to its order, additively: an optional
`ApprovalRequest.relatedDocument` (`DocumentRef`) naming the order, or `reversalId` on listProcessingOrders, whichever
is cheaper. Never change the existing `subject`, which stays the reversal.
(3) CR-028: getShopProfile (GET /shop/profile), anonymous and cacheable: the trading name, a phone and a WhatsApp number
in E.164, the farm's address and directions, and opening hours, read from the business profile; it exposes nothing
else from it (no TIN, bank or staff detail), proved by a test of the response's keys; the seed uses invented,
clearly fictional numbers (hakorem-seed).
Stop at the gate, write docs/sessions/B09x-contract-requests.md, and merge into main when every run on the pull
request is green.
```

## B09x continued — The shop's contact details on the business profile (CR-028)

Branch `b09x2-shop-profile`, from `main`. Report `docs/sessions/B09x2-shop-profile.md`. Inserted by B09x on 2026-11-17 (ADR-0026 Amendments, A-241): B09x built CR-005, CR-023, A-205, the Farm hand's photograph and CR-027, and split before CR-028, because nothing stores the business profile yet (FR-AUD-008). Gate: the business profile is stored in `platform.setting` as the data model says, and written only through AUD's audited administration (permission `aud.setting.manage`, step-up, the value before and after in the audit event); `getShopProfile` (GET /shop/profile) answers anonymously and cacheably with the trading name, a phone and a WhatsApp number in E.164, the farm's address and directions, and opening hours, and nothing else from the profile (no TIN, VAT number, bank, email or staff detail), proved by a test that lists the response's keys exactly; it answers 404 while no profile is set, never an invented one; the seed writes the profile through AUD's service as the seeded Owner, with invented, clearly fictional numbers from the seed's own block; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B09x-contract-requests.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md), in particular CR-028:
implement it, answer every other request in the report, never edit that file and never open frontend source.
For this phase, read FR-AUD-008 and FR-SHP-001 in docs/SRS.md (nothing else from the SRS), docs/data-model/platform.md
(`platform.setting`), docs/data-model/aud.md, the AUD and SHP cards in docs/MODULE_BOUNDARIES.md, and grep
contract/openapi.yaml for getBusinessProfile, updateBusinessProfile and BusinessProfile. Load hakorem-endpoint,
hakorem-seed, hakorem-tests and hakorem-security-review.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09x continued only, on branch b09x2-shop-profile, branched from main:
(1) The business profile (FR-AUD-008), stored in platform.setting as the data model says, read and written only through
AUD: the fields of the planned BusinessProfile, plus a WhatsApp number, directions and opening hours, each phone in
E.164; written by an audited AUD service (aud.setting.manage, step-up, before and after in the audit event), with
updateBusinessProfile and getBusinessProfile moved into code if they fit, each test-first with its wrong-role refusal.
(2) CR-028: getShopProfile (GET /shop/profile, tag shp), anonymous and cacheable (Cache-Control, the public catalogue
rate limit): the trading name, a phone and a WhatsApp number in E.164, the farm's address and directions, and opening
hours, read through AUD's published interface; it exposes nothing else from the profile (no TIN, VAT number, bank,
email or staff detail), proved by a test that lists the response's keys exactly; 404 while no profile is set.
(3) The seed writes the profile through AUD's service as the seeded Owner, with invented, clearly fictional numbers
from the seed's own +2332000001.. block (hakorem-seed), and a second run changes nothing.
Additive only: a contract minor version, a changelog entry, and the cold-read summary updated. No new now() in business
SQL and no fixed calendar dates in the seed or tests (ADR-0067, A-220).
Stop at the gate, write docs/sessions/B09x2-shop-profile.md, and merge into main when every run on the pull request
is green.
```

## B09q — QR codes, barcodes, SKUs and public IDs (contract 2.0.0)

Branch `b09q-ids-barcodes`, from `main`. Report `docs/sessions/B09q-ids-barcodes.md`. Inserted by the owner on 2026-11-17 after B09x continued and before B9b (ADR-0026 Amendments). The owner approved the breaking bump to **2.0.0**. Gate: no QR code anywhere but TOTP enrolment; no product barcode field, barcode lookup or till scanning, and no barcode on product or lot/animal labels, while the meat pack labels are byte-for-byte as built; a product's SKU is generated by the server, unique, never reused and never accepted as input; customers and suppliers carry an unguessable public ID, shown in responses and accepted in search, in place of their sequential numbers; knowing a public ID, a SKU or a UUID reads nothing without authorisation, and every link sent to a customer carries its own long random token, each proved by a test; contract 2.0.0 with a loud changelog listing everything removed and added, and every example updated.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B09x2-shop-profile.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, read the owner's decisions below, docs/API.md (versioning), docs/CONTRACT_CHANGELOG.md's cold-read
summary, ADR-0038, docs/security/SECURE_CODING_STANDARDS.md on identifiers and links, and the MDM, INV and PRC cards in
docs/MODULE_BOUNDARIES.md. Load hakorem-endpoint, hakorem-migration, hakorem-security-review, hakorem-seed, hakorem-adr
and hakorem-tests. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09q only, on branch b09q-ids-barcodes, branched from main. The owner's decisions (2026-11-17):
1. QR codes: keep the TOTP enrolment QR only; remove any other QR (none is built today besides TOTP: prove it by a
   search in the report, and keep it that way with a test or lint rule if cheap).
2. Barcodes: remove the product barcode field (mdm.product.barcode by an expand-then-contract migration, its unique
   index, the import sheet column), any barcode lookup and till scanning, and the barcode from getProductLabel and
   getStockUnitLabel (owner's answer: remove both, keep the printed text: SKU, lot code, tag, dates, weight). Leave the
   meat pack labels (PRC, migration 0085, printPackLabels) exactly as built, barcode included: meat is future work and
   is not to be touched; a test proves their output is unchanged.
3. SKU: generated by the server at creation, a short prefix from the product's category and a zero-padded number
   (EGG-0001): unique, never reused (its own sequence per prefix, never reset), never edited, never accepted as input on
   create, update or import (a request carrying it is 422, not silently ignored). The category gains its short prefix if
   it has none. Changing a product's category never changes its SKU. Backfill the seed through the services, keeping
   every test's exact amounts.
4. Public IDs: UUIDs stay as primary keys and in API paths and are never shown to people. Customers and suppliers get a
   public ID: a type prefix (cus_, sup_) and at least 16 characters of Crockford base32 from a cryptographically secure
   generator (no 0/O or 1/I confusion), for example cus_8F3K2M9Q7X4T1V6B; unique by a database constraint with a retry
   on collision, never reused, never edited; shown in responses and accepted in search. Owner's answer: it replaces the
   sequential customer number (C-00001) and the supplier's sequential number in the API from 2.0.0; their columns stay
   internally (master data is never hard-deleted). Backfill existing rows by migration. Readable codes stay as they are:
   document numbers (sequential and gap-free for tax), lot codes, animal tags, branch codes.
5. No ID is ever a key: every read is authorised, whatever identifier it is given. Any link sent to a customer (order
   tracking, the receipt, a document link) carries its own long random token. Test that knowing someone's public ID,
   SKU or UUID gets you nothing, per operation that takes one, as an anonymous caller and as another customer.
6. Contract 2.0.0: a loud changelog entry listing everything removed and added, the cold-read summary rewritten for
   2.0.0, and every example updated (the frontend's mock is served from these examples). Record the decisions as ADRs
   (accepted by the owner), superseding any earlier ADR that set the SKU as user input or the product barcode.
Write the failing test first for every rule. Mutation-check the generators' uniqueness and the "no ID is a key" refusals.
Stop at the gate, write docs/sessions/B09q-ids-barcodes.md, and merge into main when every run on the pull request is
green.
```

## B09q continued — No identifier is a key, and every customer link has its own random token

Branch `b09q2-no-id-is-a-key`, from `main`. Report `docs/sessions/B09q2-no-id-is-a-key.md`. Inserted by B09q's split (A-254, ADR-0026 Amendments) after B09q and before B09e: B09q built every shape change of contract 2.0.0 (the QR guard, no product barcode, server-generated SKUs, public IDs, ADR-0072, ADR-0073); this phase builds the owner's decision 5 of 2026-11-17 unchanged. Gate: knowing someone's public ID, a SKU or a UUID gets you nothing: every operation that takes one (in its path, query or body) refuses an anonymous caller and another customer, and a staff role without the permission or outside its branch, proved by a test per operation, with the refusals mutation-checked; every link sent to a customer (the order tracking link, the receipt link B9b builds, a document link) carries its own long random token, stored only as a hash, never derived from an id, proved by a test that a guessed, altered or another order's token reads nothing; no shape of contract 2.0.0 changes (a description or a minor addition at most), with its changelog entry.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B09q-ids-barcodes.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, read the owner's decision 5 below, ADR-0073, ADR-0070 (the tracking token it replaces),
docs/security/SECURE_CODING_STANDARDS.md SC-02, the abuse cases on enumeration and on customer links in
docs/security/THREAT_MODEL.md, and test/integration/iam/authorisation.integration.spec.ts (the handler walk). Load
hakorem-security-review, hakorem-endpoint, hakorem-migration and hakorem-tests. Do not read any other document unless
this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09q continued only, on branch b09q2-no-id-is-a-key, branched from main. The owner's decision 5
(2026-11-17), as B09q's opener gave it:
5. No ID is ever a key: every read is authorised, whatever identifier it is given. Any link sent to a customer (order
   tracking, the receipt, a document link) carries its own long random token. Test that knowing someone's public ID,
   SKU or UUID gets you nothing, per operation that takes one, as an anonymous caller and as another customer.
In practice: list from the contract every implemented operation that takes a UUID, a public ID (`q` on listCustomers
and listSuppliers) or a SKU (`q` on listProducts, the import sheets) and write one generated test per operation that
calls it as an anonymous caller, as another customer and as a staff role without its permission, expecting 401, 404 or
403 as SC-02 says and nothing in the answer; a customer's own reads (getMyOrder and the like) answer 404 for another
customer's record. Replace trackOrder's HMAC-signed id token (ADR-0070) with a random token of at least 128 bits made
when the order is placed, stored only as its hash in ORD, looked up in constant time, never derived from the order id;
record the change as an ADR superseding that part of ADR-0070, and keep trackOrder's shape. Name, in the report, the
link B9b's receipt and B11's SMS must follow. Mutation-check the refusals (remove an authorisation and see the tests go
red). The contract stays 2.0.x: descriptions, examples and at most additive changes.
Stop at the gate, write docs/sessions/B09q2-no-id-is-a-key.md, and merge into main when every run on the pull request
is green.
```

## B09e — Eggs: prices per selling unit, cost without drift, crates and singles, cracked on arrival

Branch `b09e-eggs`, from `main`. Report `docs/sessions/B09e-eggs.md`. Inserted by the owner on 2026-11-17 after B09q (and, since B09q's split, B09q continued) and before B9b (ADR-0026 Amendments): the business starts with eggs bought from a supplier and resold, and the egg coverage check found gaps the till would meet on day one. Gate: a crate and a single egg each carry their own price on the price list, so GHS 55.00 a crate is possible, while stock stays in eggs; a delivery's total cost is spread across its eggs by largest-remainder allocation, never rounded egg by egg, and a crate bought at GHS 47.50 and sold whole posts cost of exactly 4,750 pesewas; receipts, orders and transfers take lines in crates or eggs, converted by the server; every bought lot has a received date and sells oldest first by expiry, then by received date; a rejected quantity carries its reason and a claim drafts the supplier credit note from the receipt; quantity breaks and reorder points are counted in the selling unit and stored in eggs; a purchase order line defaults to the last price paid to that supplier for that product; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B09q2-no-id-is-a-key.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, read the owner's decisions below, ADR-0018 (valuation and cost accumulation), ADR-0048, A-157 and
B06u's report on unit conversions, docs/data-model/mdm.md, inv.md and pur.md, and the MDM, INV and PUR cards in
docs/MODULE_BOUNDARIES.md. Load hakorem-money, hakorem-pricing, hakorem-stock, hakorem-ledger, hakorem-migration,
hakorem-endpoint and hakorem-tests. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09e only, on branch b09e-eggs, branched from main. The owner's decisions (2026-11-17), each test-first
with exact pesewa assertions:
1. Price per selling unit: a crate and a single egg each carry their own price on the price list; never derive a
   crate's price from a per-egg price. Stock stays held in eggs. The engine resolves the price of the unit sold.
2. Cost without drift: keep each delivery's total cost and spread it across its eggs with largest-remainder allocation
   (the kernel's allocate, as the distributions do); never round cost egg by egg. A crate bought at GHS 47.50 and sold
   whole posts cost of exactly 4,750 pesewas; a crate broken into singles posts costs summing exactly to 4,750. Read
   ADR-0018 first: if lot-level exact cost contradicts its valuation method, STOP and report the options to the owner
   rather than building.
3. Lines in crates: goods receipts, orders and transfers accept a line in crates or in eggs, converted by the server
   through MasterDataRefs.toBaseIn (B06u), never with a factor of their own.
4. A received date on every bought lot; sell oldest first by expiry, then by received date, wherever the server picks a
   lot (promisable stock, reservations, checkout, and the sale when no lot is named).
5. Cracked on arrival: a reason on every rejected quantity (CRACKED, BROKEN, DIRTY, SHORT, as reason codes), and a
   claim raised from the receipt that drafts the supplier credit note from the rejected lines and their cost, instead
   of keying it by hand; the credit note keeps its existing approval (maker and checker apart).
6. Quantity breaks and reorder points counted in the selling unit (10 crates), stored in eggs.
7. A purchase order line defaults to the last price paid to that supplier for that product; no full supplier price
   list yet.
The frontend's CR-035 (breakage and rejection reasons) and CR-036 (a claim raised from a receipt's rejected lines) are
answered by points 5 and the breakage reasons above (owner, 2026-11-17): build them to the requests' shapes as committed
on the frontend's main, and answer both in the report.
Not in this phase: returnable trays and crates (BL-074, until the owner confirms); registered checkout and order
promotions (BL-072, BL-073). Kasoa and KNUST are real selling points the owner creates through the API: never seed them.
Additive contract changes only, unless one is unavoidable and recorded loudly.
Stop at the gate, write docs/sessions/B09e-eggs.md, and merge into main when every run on the pull request is green.
```

## B09e continued — Eggs: lines in crates, received dates and oldest first

Branch `b09e2-eggs-lines-lots`, from `main`. Report `docs/sessions/B09e2-eggs-lines-lots.md`. Inserted by B09e's split (A-262, ADR-0026 Amendments) after B09e and before B09e continued 2: B09e built prices per selling unit, the cost by place in the delivery (ADR-0075), breaks in the selling unit, the counter and online sale in crates and the seeded eggs counted per egg. Gate: goods receipts and stock transfers take a line in crates or eggs, converted by the server through MasterDataRefs.toBaseIn, never with a factor of their own (orders already do: B09e built createOrder, the sale posting and online placement in the unit sold); every bought lot has a received date and sells oldest first by expiry, then by received date, wherever the server picks a lot (promisable stock, reservations, checkout, and the sale when no lot is named); reorder points are counted in the selling unit and stored in eggs; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B09e-eggs.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, read the owner's decisions 3, 4 and 6 below, ADR-0018 and ADR-0075, A-157, A-163 and A-259 to A-262,
docs/data-model/inv.md, mdm.md and ord.md, and the MDM, INV and ORD cards in docs/MODULE_BOUNDARIES.md. Load
hakorem-stock, hakorem-money, hakorem-migration, hakorem-endpoint and hakorem-tests. Do not read any other document
unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09e continued only, on branch b09e2-eggs-lines-lots, branched from main. The owner's decisions
(2026-11-17), each test-first with exact quantity and pesewa assertions:
3. Lines in crates: goods receipts (createGoodsReceipt and its lines) and stock transfers accept a line in crates or in
   eggs, converted by the server through MasterDataRefs.toBaseIn (B06u), never with a factor of their own; the line
   keeps the unit it was entered in, and stock moves in eggs. Orders already do (B09e: createOrder, its confirmation's
   reservations, the sale posting, online placement and returns). A purchase order line already converts (B7): a
   receipt against it in crates matches it.
4. A received date on every bought lot (the receipt's received_at, kept on the stock unit); sell oldest first by
   expiry, then by received date, wherever the server picks a lot: promisable stock, reservations, checkout, and the
   sale when no lot is named.
6. (The rest of it.) Reorder points, minimum and maximum levels counted in the selling unit (a reorder point of 30
   crates), stored in eggs; the alert and the suggested reorder answer in both.
The cost of each issue stays the database's (ADR-0075): a crate bought at GHS 47.50 still posts exactly 4,750.
Additive contract changes only, unless one is unavoidable and recorded loudly.
Stop at the gate, write docs/sessions/B09e2-eggs-lines-lots.md, and merge into main when every run on the pull
request is green.
```

## B09e continued 2 — Eggs: cracked on arrival, the claim, the last price paid

Branch `b09e3-eggs-claims`, from `main`. Report `docs/sessions/B09e3-eggs-claims.md`. Inserted by B09e's split (A-262, ADR-0026 Amendments) after B09e continued and before B9b. Gate: a rejected quantity carries its reason from the `GOODS_RECEIPT_REJECTION` domain (CRACKED, BROKEN, DIRTY, SHORT, WRONG_ITEM, QUALITY_REJECTED, A-260), refused without one and refused on nothing rejected; a claim raised from a posted receipt drafts the supplier credit note from the rejected lines and their cost, never keyed by hand, linked both ways, moving no stock, and keeps the credit note's approval with maker and checker apart; breakage reasons exist for stock adjustments; a purchase order line defaults to the last price paid to that supplier for that product; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B09e2-eggs-lines-lots.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, read the owner's decisions 5 and 7 below, CR-035 and CR-036 as committed on the frontend's main,
ADR-0075, A-260, docs/data-model/inv.md, pur.md and mdm.md (the reason codes), and the INV and PUR cards in
docs/MODULE_BOUNDARIES.md. Load hakorem-money, hakorem-stock, hakorem-ledger, hakorem-migration, hakorem-endpoint,
hakorem-security-review and hakorem-tests. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09e continued 2 only, on branch b09e3-eggs-claims, branched from main. The owner's decisions
(2026-11-17), each test-first with exact pesewa assertions:
5. Cracked on arrival: a reason on every rejected quantity, from a new reason code domain GOODS_RECEIPT_REJECTION
   seeded with CRACKED, BROKEN, DIRTY, SHORT, WRONG_ITEM and QUALITY_REJECTED (A-260), each with requiresNote; the
   receipt line answers its reason and note (CR-035 points 2 and 3, with the codes A-260 names); STOCK_ADJUSTMENT
   breakage reasons (BREAKAGE and any the seed already names, CR-035 point 1); supplier scoring's rejection rate reads
   the same field (CR-035 point 4). A claim raised from the posted receipt drafts the supplier credit note from the
   rejected lines and their cost (from the purchase order line's price, split exactly with the kernel's allocate
   between accepted and rejected), never keyed by hand, linked both ways (the receipt answers its claims; the claim
   names its receipt, purchase order and the credit note or invoice that settles it), moving no stock, on the
   supplier's account until settled; the credit note keeps its existing approval, maker and checker apart,
   mutation-checked with test data where the maker, the receiver and the approver are different people (CR-036).
   Since B09e continued (A-263), a receipt line may be entered in crates: `qtyRejected` is counted in the line's `uom`
   and stored in the base unit (`qty_rejected`, `qtyRejectedBase`), so the claim's quantities and cost come from the
   base quantities, never from a factor of the claim's own.
7. A purchase order line defaults to the last price paid to that supplier for that product; no full supplier price
   list yet.
Answer CR-035 and CR-036 in the report. Every new read is authorised and joins the contract-generated identifier walk
(B09q continued). Additive contract changes only, unless one is unavoidable and recorded loudly.
Stop at the gate, write docs/sessions/B09e3-eggs-claims.md, and merge into main when every run on the pull request is
green.
```

## B09e continued 3 — Eggs: the claim from a receipt's rejected lines

Branch `b09e4-eggs-claim`, from `main`. Report `docs/sessions/B09e4-eggs-claim.md`. Inserted by B09e continued 2's split (A-271, ADR-0026 Amendments) after B09e continued 2 and before B9b: B09e continued 2 built the rejection reasons (a `GOODS_RECEIPT_REJECTION` reason on every rejected quantity, CR-035), the breakage adjustment reasons and the last price paid. Gate: a claim raised from a posted receipt with rejected lines drafts the supplier credit note from the rejected lines and their cost, the cost from the purchase order line's price split exactly with the kernel's allocate between accepted and rejected, never keyed by hand (a request that supplies an amount is refused); linked both ways (the receipt answers its claims; the claim names its receipt, purchase order and the credit note or invoice that settles it); moving no stock and posting nothing until the credit note is approved; on the supplier's account until settled; the credit note keeps its approval with maker and checker apart, mutation-checked; inflated rejections reach the exception report's source; every write refuses the wrong role and every new read is authorised and in the identifier walk.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B09e3-eggs-claims.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, read the owner's decision 5 below, CR-036 as committed on the frontend's main, ADR-0075, A-260,
A-269 and A-271, docs/data-model/inv.md and pur.md (the credit notes, FR-PUR-011, and the three-way match), and the
INV, PUR and FIN cards in docs/MODULE_BOUNDARIES.md. Load hakorem-money, hakorem-ledger, hakorem-migration,
hakorem-endpoint, hakorem-security-review and hakorem-tests. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09e continued 3 only, on branch b09e4-eggs-claim, branched from main. The owner's decision
(2026-11-17), test-first with exact pesewa assertions:
5. (The claim.) A claim raised from the posted receipt drafts the supplier credit note from the rejected lines and
   their cost (from the purchase order line's price, split exactly with the kernel's allocate between accepted and
   rejected, so accepted plus rejected equals the line exactly: test it at a price that does not divide evenly, a
   crate at 4,751 with 7 of 30 eggs rejected, and with a rejection entered in crates), never keyed by hand, linked both
   ways (the receipt answers its claims; the claim names its receipt, purchase order and the credit note or invoice
   that settles it), moving no stock, posting nothing until the credit note is approved, on the supplier's account
   until settled; the credit note keeps its existing approval, maker and checker apart, mutation-checked with test
   data where the maker, the receiver and the approver are three different people, plus the claim's maker refused
   as approver (CR-036). The claim's quantities and cost come from the base quantities (`qty_rejected`,
   `qtyRejectedBase`, A-263) and the line's `rejectionReasonCode` (A-269), never from a factor of the claim's own.
   Decide first, and record as an ADR if it changes the three-way match or a posting (A-271): an invoice is matched
   only up to the accepted quantity, and a credit note reduces an approved invoice, so say which invoice may carry the
   rejected quantity, or how else the claim is settled, without crediting the same eggs twice. If the claim's cost
   would need arithmetic other than ADR-0075's half-up or floor, stop and report. The trial balance still sums to 0
   on the seeded day.
Answer CR-036 in the report. Every new read is authorised and joins the contract-generated identifier walk
(B09q continued). Additive contract changes only, unless one is unavoidable and recorded loudly.
Stop at the gate, write docs/sessions/B09e4-eggs-claim.md, and merge into main when every run on the pull request is
green.
```

## B9b — Point of sale, shifts and offline sync

Branch `b09b-pos-shifts-offline`. Report `docs/sessions/B09b-pos-shifts-offline.md`. Gate: shift close reconciles, and 500 queued offline transactions sync exactly once.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9b row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09e4-eggs-claim.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the POS requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/pos.md, the POS card in docs/MODULE_BOUNDARIES.md, docs/OFFLINE_SYNC.md, and
ADR-0015, ADR-0027, ADR-0074 (the receipt link's token) and the abuse cases 4, 10, 11 and 17 in docs/security/THREAT_MODEL.md.
Read the hakorem-offline skill. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09b only, on branch b09b-pos-shifts-offline: registers and device enrolment, shifts with
the opening float, cash movements and cash drops, X and Z reports, blind close with supervisor sign-off
and over/short posting, held sales, the offline pack, and offline sync: exactly-once by client UUIDv7,
the gap-free device counter, provisional references, occurred-at and recorded-at, cash-only tenders
offline, the stock exception instead of a refusal, price override bounds re-checked at sync. Write
the five conflict tests ADR-0027 names (animal sold elsewhere, animal on hold, countable stock gone
negative, sale in a locked period, missing device counter) and the 500-transaction test with the network
disabled. Run scenario 6 of docs/UAT.md as a dry run and record any difference.
Check that counter sales reach the owner dashboard's sales figures and the getSalesTodayTile and getSalesSeries
tiles B9a made live (B05x, A-149): a seeded counter sale appears in today's sales by channel POS, test-first.
The owner's two additions to A-200 (2026-11-16), each test-first:
(1) An offline sale synced later is issued at its occurred_at, the time it happened at the till, not the sync time:
that is the real transaction time, not a backdate. Extend Billing.issueIn additively to take that time for a synced
sale only, mark the document as synced from offline (a field the receipt and the document read show), and bound how
old an offline sale may be (a setting, conservative default, recorded in ASSUMPTIONS.md): a sale outside the bound is
still recorded, never refused (a synced sale is always recorded), and reaches the exception report; a sale whose
period has since locked posts on the first open date, flagged, keeping its occurred_at (ADR-0027 point 6).
(2) A business buyer at the counter may have their name and TIN printed on the VAT invoice without opening a customer
account, so they can reclaim the input tax: optional buyer name and TIN on the counter sale and the billing document,
validated in format, printed on the invoice, and never creating a customer; the walk-in party stays.
The owner, 2026-11-16 (A-212 (a)): cash enters only through a till shift. Build a customer paying an invoice at the till
inside the shift, counted at close, and refuse any cash payment outside an open shift, test-first.
The frontend's CR-031 and CR-032 (planned in contract 1.45.0 by B09a continued 1d): fill OfflineProduct.taxInclusive
from each product's price list, SyncResultItem.grossPesewas (null when nothing was recorded) and its currency, and the
pack's CASH_MOVEMENT reason codes; decide CR-032 point 2, the offline PIN verifier (an operation that sets a till
PIN and the salted verifier the device stores, or a statement in OFFLINE_SYNC.md that the device derives it from the
PIN typed at an online sign-in), record it as an ADR and answer it in the report.
The owner's rules for the till PIN (CR-032, 2026-11-17), which the frontend already enforces on the device and the server
must match, each test-first: a PIN verifier is PBKDF2-SHA256 with at least 600,000 iterations and a random salt of at
least 16 bytes per person, never weaker (refuse a weaker verifier, and test the parameters); at most five wrong tries,
enforced on the server too (counted at sync for offline attempts and at any online check, then locked); signing out a
locked cashier requires a supervisor's PIN, is audited, and reaches the daily exception report's source (B12). The PIN
never authenticates to the server and is never the only control (CR-032 point 5).
CR-033 points 1 and 2 (owner's rule, 2026-11-16: every sale produces a digital receipt, by SMS or a link, and a printer
is optional): a public receipt read with no session, by an unguessable token, answering the official number, the sale
reference, the lines, the tenders, the change and the business's details (read through AUD's `BusinessProfiles`, B09x continued), and "being recorded" until the sale has
synced. No QR code (owner, 2026-11-17: the TOTP enrolment QR is the only QR in the system): the link reaches the
customer by SMS. The token is its own long random value (owner, 2026-11-17: no ID is ever a key), generated by the till
from a cryptographically secure source when the sale is made, so the link exists offline, and sent with the sale at
sync; never the sale's client id. Record the choice as an ADR with hakorem-security-review. Rate-limit the read, expose
no other customer's data, and test that a guessed token, another sale's token or the sale's own id answers 404. The SMS on sync (point 3) is B11's.
The receipt token (owner, 2026-11-17, ADR-0074 Amendments): at least 128 random bits from a secure generator (the `rcp_`
token's 32 bytes meet it), base64url, made by the till offline and sent with the sale at sync; the server stores only
its hash, unique, valid for 12 months, and revocable. The public receipt read takes the token and nothing else. Test
that a sale UUID, a document number or a SKU opens no receipt, and that a token reused for a second sale is refused at
sync (the second sale is still recorded; only its link is refused, and the refusal reaches the exception source).
A reused token (owner, 2026-11-17): a 128-bit token cannot repeat by chance, so every reuse goes to the exception
report's source as a possible till fault or tampering, naming the device, the shift, the cashier and both sales,
whatever the reason; and the second sale is marked as needing a fresh server-made link, which B11's receipt SMS sends
(ADR-0074: a link sent by message gets its own token from the worker, never stored in clear). Test that the reuse
reaches the exception source exactly once per refused sale, and that a replayed sync adds no second entry. If the
sale carried no customer phone, say how the customer still gets a working receipt, the most conservative choice
recorded as an assumption.
CR-038 (owner, 2026-11-17, F10f): the till sells a product in more than one unit, each at its own price (a crate and a
single egg): OfflineProduct.sellingUnits, one entry per unit sold at the register, saleUom first, each priced by its own
entry and never derived from another unit's price; CounterSaleLine.uom (absent means saleUom), converted to the base unit
for stock through MasterDataRefs.toBaseIn and re-priced by that unit's entry at sync; a unit the product is not sold by is
VALIDATION_FAILED on /lines/{i}/uom; a return refunds in the unit sold. Test-first with exact pesewas, at a crate and a
single egg of the seeded eggs, online and offline.
Stop at the gate and write docs/sessions/B09b-pos-shifts-offline.md.
```

## B09b continued — Devices, the counter sale, the force close and held sales

Branch `b09b2-pos-devices-counter`. Report `docs/sessions/B09b2-pos-devices-counter.md`. Gate: a device is enrolled and revoked; a counter sale is taken on the cashier's own open shift, change from cash only; a cash refund only out of an open shift. **Split (A-274, ADR-0026 Amendments):** the force close, held sales, a cleared provider payment as a counter tender and the audit anchor at each sign-off moved to B09b continued 1b.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9b row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09b-pos-shifts-offline.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the POS requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/pos.md, the POS card in docs/MODULE_BOUNDARIES.md, docs/OFFLINE_SYNC.md, and
ADR-0016 (the device credential), ADR-0027, A-273 in docs/ASSUMPTIONS.md, and the abuse cases 1, 3, 4 and 17 in docs/security/THREAT_MODEL.md.
Read the hakorem-offline skill. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09b continued only, on branch b09b2-pos-devices-counter, branched from main: device enrolment
(enrolDevice, listRegisterDevices, revokeDevice: a credential shown once and stored hashed, revocable, Register.deviceCount
true); completeCounterSale (POST /pos/sales, x-owner-module ord) through ORD's SalePosting.postIn on the seller's own
OPEN shift locked for the sale, with the device credential the contract names, change from cash only (the domain's
changeDue), the per-shift price override limit (FR-POS-004), a mobile money or card tender only as a payment already
initiated and cleared by the provider (FR-POS-006), and the refusal of any cash outside an open shift, test-first;
forceCloseShift (a manager, a reason, the shift closed at its expected cash, audited, seeding pos.shift.force_close,
the variance posted when the drawer is counted later); held sales (holdSale, listHeldSales, recallHeldSale, re-priced on
recall, lapsing at close); a cash refund paid only out of an open shift of the till that took the payment (A-273 (i));
the audit chain anchored at each sign-off through the worker. Every write gets its wrong-role refusal test; every new
read joins the identifier walk. Maker and checker never the same user, mutation-checked.
A cash drop's witness (owner, 2026-11-17, A-273 (d)): a supervisor when one is signed in at that branch; when none is,
the drop is allowed unwitnessed, marked as unwitnessed (a field the drop and the X and Z reports show), and put on the
daily exception report's source. A one-person shop is never forced to keep cash in the drawer; the safe and bank
deposit counts are the check. Test both, and that a drop with a supervisor signed in still needs the witness.
Stop at the gate and write docs/sessions/B09b2-pos-devices-counter.md.
```

## B09b continued 1b — The force close, held sales, the counter's provider tender and the audit anchor

Branch `b09b2b-pos-force-close-held`. Report `docs/sessions/B09b2b-pos-force-close-held.md`. Gate: a force close by a manager who is not the cashier, closed at its expected cash and its variance posted when the drawer is counted, mutation-checked; held sales re-priced on recall with exact pesewas, lapsing at close; a mobile money or card tender at the counter only as a payment the provider cleared, never allocated twice nor another customer's. **Split (A-275, ADR-0026 Amendments):** held sales and the counter's provider tender moved to B09b continued 1c; this part built the force close, its later count, ADR-0077's force-closed column with the real operation and the audit anchor at each sign-off.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9b row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09b2-pos-devices-counter.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the POS requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/pos.md, the POS card in docs/MODULE_BOUNDARIES.md, docs/OFFLINE_SYNC.md (sections 2, 6.5, 9.4.2 and 11),
ADR-0016, ADR-0027, ADR-0077, A-273 and A-274 in docs/ASSUMPTIONS.md, and the abuse cases 1, 3, 4 and 17 in
docs/security/THREAT_MODEL.md. Read the hakorem-offline skill. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it. Lane A (docs/prompts/session-openers.md, "Two lanes").

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09b continued 1b only, on branch b09b2b-pos-force-close-held, branched from main: forceCloseShift
(pos.shift.force_close, seeded by B09b continued with step-up; a manager who is not the cashier, a reason, the shift
closed at its expected cash and flagged force-closed, audited; the variance posted when the drawer is counted later;
held at the database that the checker is never the cashier; mutation-checked), and prove that cash naming a
force-closed shift is refused on every cash path of ADR-0077 with the real operation (test/integration/pos/
till-cash-paths.integration.spec.ts simulates it today); held sales (holdSale, listHeldSales, recallHeldSale on the
till's open shift, pos.held_sale, re-priced on recall with exact pesewas after a price change between hold and recall,
recalled once, lapsing at the shift's close); a mobile money or card tender at the counter as a payment the provider
already cleared (TenderInput.paymentId, FR-POS-006): the payment must be linked to its sale so ORD's reads and a void
see it (A-274 (f): the cleared payment is frozen, so decide the link with an ADR and ask the parent session before
changing an existing PAY or ORD shape), allocated once, never another customer's or another shift's, test-first with
exact pesewas; the audit chain anchored at each sign-off through the worker (approveShiftClose's description promises
it). Every write gets its wrong-role refusal test; every new read joins the identifier walk.
ADR-0077 (accepted by the owner, 2026-11-18, on condition): re-prove every row of its Verification table's force-closed
column against a shift force-closed through forceCloseShift itself, test-first, and name each test in the table. If
any path accepts cash on a force-closed shift, stop and report: the ADR returns to Proposed.
Stop at the gate and write docs/sessions/B09b2b-pos-force-close-held.md.
```

## B09b continued 1c — Held sales and the counter's provider tender

Branch `b09b2c-pos-held-provider-tender`. Report `docs/sessions/B09b2c-pos-held-provider-tender.md`. Gate: held sales re-priced on recall with exact pesewas after a price change between hold and recall, recalled once, lapsing at the shift's close (a force close included); a mobile money or card tender at the counter only as a payment the provider cleared, allocated once, never another customer's or another shift's.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9b row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09b2b-pos-force-close-held.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the POS requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/pos.md, the POS card in docs/MODULE_BOUNDARIES.md, docs/OFFLINE_SYNC.md (sections 2 and 11),
ADR-0027, ADR-0077, ADR-0078, A-274 and A-275 in docs/ASSUMPTIONS.md, and the abuse cases 3 and 4 in
docs/security/THREAT_MODEL.md. Read the hakorem-offline skill. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it. Lane A (docs/prompts/session-openers.md, "Two lanes").

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09b continued 1c only, on branch b09b2c-pos-held-provider-tender, branched from main: held sales
(holdSale, listHeldSales, recallHeldSale on the till's open shift, pos.held_sale, re-priced on recall with exact pesewas
after a price change between hold and recall, recalled once (404 the second time), lapsing at the shift's close and at
its force close); a mobile money or card tender at the counter as a payment the provider already cleared
(TenderInput.paymentId, FR-POS-006): the payment must be linked to its sale so ORD's reads and a void see it (A-274 (f):
the cleared payment is frozen, so decide the link with an ADR and ask the parent session before changing an existing PAY
or ORD shape; the additive ORD change is in src/modules/ord/application/sale-posting.ts only), allocated once by
paymentId through SalePosting.postIn, never another customer's or another shift's nor one not yet cleared, test-first
with exact pesewas. Every write gets its wrong-role refusal test; every new read joins the identifier walk.
Stop at the gate and write docs/sessions/B09b2c-pos-held-provider-tender.md.
```

## B09b continued 2 — The offline pack and offline sync

Branch `b09b3-pos-offline-sync`. Report `docs/sessions/B09b3-pos-offline-sync.md`. Gate: 500 queued offline transactions sync exactly once, and ADR-0027's five conflict tests pass. **Split by the session (A-277 (a), ADR-0026 Amendments, 2026-11-18):** it built the offline pack, the 5.2 settings and CR-038 at the counter (gate: each unit priced by its own entry in the pack and at the counter, every read and write refusing the wrong role); offline sync and the gate above move to **B09b continued 2b** below.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9b row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09b2c-pos-held-provider-tender.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the POS requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/pos.md, the POS card in docs/MODULE_BOUNDARIES.md, docs/OFFLINE_SYNC.md, and
ADR-0013, ADR-0015, ADR-0027, A-273 in docs/ASSUMPTIONS.md, and the abuse cases 4, 10 and 11 in docs/security/THREAT_MODEL.md.
Read the hakorem-offline skill. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09b continued 2 only, on branch b09b3-pos-offline-sync, branched from main: the settings of
OFFLINE_SYNC 5.2 seeded; the offline pack (getOfflinePack) with CR-031 (OfflineProduct.taxInclusive from each product's
price list) and CR-032 point 6 (the pack's CASH_MOVEMENT reason codes); offline sync (syncOfflineSales): exactly-once by
client UUIDv7, the gap-free device counter, provisional references, occurred-at and recorded-at, cash-only tenders
offline, the stock exception instead of a refusal, price override bounds re-checked at sync, shift open and cash
movements from the queue, SyncResultItem.grossPesewas (null when nothing was recorded) and its currency (CR-031). Write
the five conflict tests ADR-0027 names (animal sold elsewhere, animal on hold, countable stock gone negative, sale in a
locked period, missing device counter) and the 500-transaction test with the network disabled, each figure derived
independently by SQL over the journal lines and stock movements. Run scenario 6 of docs/UAT.md as a dry run and record
any difference.
The owner's addition (1) to A-200 (2026-11-16), test-first: an offline sale synced later is issued at its occurred_at,
the time it happened at the till, not the sync time. Extend Billing.issueIn additively to take that time for a synced
sale only, mark the document as synced from offline (a field the receipt and the document read show), and bound how old
an offline sale may be (a setting, conservative default, recorded in ASSUMPTIONS.md): a sale outside the bound is still
recorded, never refused (a synced sale is always recorded), and reaches the exception report; a sale whose period has
since locked posts on the first open date, flagged, keeping its occurred_at (ADR-0027 point 6).
Nothing in sync refuses a sale: a stock conflict, an old sale, a locked period each records the sale and raises an
exception. Test each.
CR-038 (owner, 2026-11-17, placed here by the B9b split, A-273 (a)): the till sells a product in more than one unit, each
at its own price, a crate or a single egg. `OfflineProduct.sellingUnits`: one entry per unit sold at the register,
`saleUom` first, each priced by its own price list entry, never derived from another unit's price. `CounterSaleLine.uom`
(on the counter sale B09b continued built and on the offline sale): absent means `saleUom`; convert to the base unit for
stock through `MasterDataRefs.toBaseIn`, and re-price by that unit's entry at sync. A unit the product is not sold by is
`VALIDATION_FAILED` on `/lines/{i}/uom`. A return refunds in the unit sold (say so in `createReturn`'s description).
Test-first with exact pesewas, at a crate and a single egg of the seeded eggs as they now stand, online and offline.
Unit names and CR-040 are already built: lane B's B09u gave every unit a singular and a plural name, counted the seeded
eggs in the egg unit `EGG` (A-303) with the crate of 30 converting to it, and built CR-040 (ADR-0026 Amendments,
2026-11-17), so a crate and a single egg are tested against those seeded units and their own price list entries.
The clock tolerance (owner, 2026-11-17, A-273 (g)): 300 seconds. A synced sale whose till time is outside it is recorded
and flagged (the sale and the exception report's source show it), never refused. Test it at 301 seconds either way.
Stop at the gate and write docs/sessions/B09b3-pos-offline-sync.md.
```

## B09b continued 2b — Offline sync

Branch `b09b3b-pos-offline-sync`, from `main`. Report `docs/sessions/B09b3b-pos-offline-sync.md`. Inserted by B09b continued 2's split (A-277 (a), ADR-0026 Amendments), before B09b continued 3. Lane A. Gate: 500 queued offline transactions sync exactly once, ADR-0027's five conflict tests pass, and nothing in sync refuses a sale that passes authentication and integrity. **Split by the session after its gate (A-278 (a), ADR-0026 Amendments, 2026-11-18):** a shift opened offline, the batch's cash movements and the unverified mobile money tender move to **B09b continued 2c** below.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9b row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09b3-pos-offline-sync.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the POS requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/pos.md, the POS card in docs/MODULE_BOUNDARIES.md, docs/OFFLINE_SYNC.md, and
ADR-0013, ADR-0015, ADR-0027, ADR-0077, A-273 and A-277 in docs/ASSUMPTIONS.md, and the abuse cases 4, 10 and 11 in
docs/security/THREAT_MODEL.md. Read the hakorem-offline skill. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it. Lane A (docs/prompts/session-openers.md, "Two lanes").

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09b continued 2b only, on branch b09b3b-pos-offline-sync, branched from main: offline sync
(syncOfflineSales, pos.sale_sync): exactly-once by client UUIDv7, the gap-free device counter and its gaps, provisional
references, occurred-at and recorded-at, cash-only tenders offline (the pack's offlineTenderMethodIds, A-277 (h)), the
stock exception instead of a refusal, price override bounds re-checked at sync, shift open and cash movements from the
queue, SyncResultItem.grossPesewas (null when nothing was recorded) and its currency (CR-031). Write the five conflict
tests ADR-0027 names (animal sold elsewhere, animal on hold, countable stock gone negative, sale in a locked period,
missing device counter) and the 500-transaction test with the network disabled, each figure derived independently by
SQL over the journal lines and stock movements, never from the function under test. Run scenario 6 of docs/UAT.md as a
dry run and record any difference.
The owner's addition (1) to A-200 (2026-11-16), test-first: an offline sale synced later is issued at its occurred_at,
the time it happened at the till, not the sync time. Extend Billing.issueIn additively to take that time for a synced
sale only, mark the document as synced from offline (a field the receipt and the document read show), and bound how old
an offline sale may be (a setting, conservative default, recorded in ASSUMPTIONS.md): a sale outside the bound is still
recorded, never refused (a synced sale is always recorded), and reaches the exception report; a sale whose period has
since locked posts on the first open date, flagged, keeping its occurred_at (ADR-0027 point 6).
Nothing in sync refuses a sale: a stock conflict, an old sale, a locked period, a till clock outside the tolerance and
(if that path exists yet) a reused receipt token each records the sale and raises an exception. Test each; a mutation
that turns a conflict into a refusal must turn a test red.
ADR-0077 holds offline too: cash from the queue goes only onto the shift it belongs to, on its own till; a queued sale
for a closed or force-closed shift is recorded and flagged per the existing rules (OFFLINE_SYNC 9.4, FR-POS-014,
FR-POS-020), never silently moved to another shift. Where the existing rules do not settle a case, take the
conservative option and record it.
CR-038 at sync (owner, 2026-11-17): an offline sale's line names its unit (`CounterSaleLine.uom`, built in B09b
continued 2: absent means the first unit the product is sold by, A-277 (e)); convert to the base unit for stock
through MasterDataRefs.toBaseIn and re-price by that unit's own entry at sync, test-first with exact pesewas at a crate
and a single egg of the seeded eggs (EGG-0003, base unit EGG, 30 to the crate, A-303). A unit the product is not sold by
is recorded and flagged at sync, never refused (a synced sale is always recorded).
The clock tolerance (owner, 2026-11-17, A-273 (g)): `sync.clock_tolerance_seconds` (seeded at 300 in B09b continued 2,
A-277 (k)). A synced sale whose till time is outside it is recorded and flagged (the sale and the exception report's
source show it), never refused. Test it at 301 seconds either way.
The owner asked for extra care on the till: prove every cash figure, every stock figure and the 500-transaction totals
with exact integers derived independently by SQL over journal lines and stock movements.
Stop at the gate and write docs/sessions/B09b3b-pos-offline-sync.md.
```

## B09b continued 2c — The queue's shift opens and cash movements, and the unverified tender

Branch `b09b3c-pos-offline-queue`, from `main`. Report `docs/sessions/B09b3c-pos-offline-queue.md`. Inserted by B09b continued 2b's split after its gate (A-278 (a), ADR-0026 Amendments), before B09b continued 3. Lane A. Gate: a shift opened offline is applied once at sync with its till time; a sync batch's cash movements are applied exactly once on their own open shift and answered per movement; an unverified mobile money tender is recorded `UNVERIFIED` with its `UNVERIFIED_PAYMENT` break only while the branch allows it; each test-first, every figure by SQL.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9b row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09b3b-pos-offline-sync.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the POS requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/pos.md, docs/data-model/pay.md, the POS and PAY cards in docs/MODULE_BOUNDARIES.md, docs/OFFLINE_SYNC.md
(sections 5.3, 6, 9.9 and 10), ADR-0027, ADR-0077, A-274, A-277 and A-278 in docs/ASSUMPTIONS.md, and the abuse cases 4,
10 and 17 in docs/security/THREAT_MODEL.md. Read the hakorem-offline skill. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it. Lane A (docs/prompts/session-openers.md, "Two lanes").

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09b continued 2c only, on branch b09b3c-pos-offline-queue, branched from main, each test-first:
1. A shift opened offline (OFFLINE_SYNC 10, BL-078): `openShift` from the queue with the client shift id and the
   till's `openedAt` hours old, from an enrolled device of the till; applied once by its id, its shift sequence
   confirmed by the server; a till time outside the tolerance recorded and flagged, never refused (the owner on A-273
   (g)); two devices opening on one till offline: the second refused at sync as OFFLINE_SYNC 10 says.
2. The cash movements of a sync batch (`cashMovementResults`, OFFLINE_SYNC 10): each applied exactly once by its client
   id onto its own shift while open (ADR-0077: never onto another shift; a closed or force-closed shift's movement
   recorded nowhere and raised, as A-278 (e) does for a sale's cash), at the till's `occurredAt` though it is hours old,
   answered APPLIED, DUPLICATE or REJECTED with its reason; replace B09b continued 2b's interim answer
   `CASH_MOVEMENT_NOT_TAKEN_AT_SYNC`. A drop's witness offline is B09b continued 3's (the PIN).
3. The unverified mobile money tender (OFFLINE_SYNC 5.3 and 9.9, abuse case 4): only while
   `pos.offline.allow_unverified_mobile_money` is on for the branch, a tender with `unverifiedMobileMoney` is recorded as
   an `UNVERIFIED` payment through PAY (shared, additively) on its own open shift, allocated to the receipt, with an
   `UNVERIFIED_PAYMENT` reconciliation break (REVIEW; URGENT if the method was not permitted offline) and
   `pay.unverified_window_days`; with the setting off it stays as B09b continued 2b built it (not recorded,
   `UNMATCHED_PAYMENT`). The supervisor's PIN approval is B09b continued 3's; record who the till says approved it.
Load hakorem-security-review and write its finding into the pull request body.
Stop at the gate and write docs/sessions/B09b3c-pos-offline-queue.md.
```

## B09b continued 3 — The till PIN

Branch `b09b4-pos-till-pin`. Report `docs/sessions/B09b4-pos-till-pin.md`. Gate: the till PIN's verifier, attempt limit and supervisor sign-out as the owner set them (CR-032), and a cash drop witnessed only by a supervisor's PIN on the till with a read of the supervisors signed in at the branch (owner, 2026-11-18), each test-first.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9b row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09b3c-pos-offline-queue.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the POS requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/pos.md, the POS card in docs/MODULE_BOUNDARIES.md, docs/OFFLINE_SYNC.md, and
ADR-0016, ADR-0027, and the abuse cases 4, 10 and 17 in docs/security/THREAT_MODEL.md.
Read the hakorem-offline skill. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09b continued 3 only, on branch b09b4-pos-till-pin, branched from main: decide CR-032 point 2, the
offline PIN verifier (an operation that sets a till PIN and the salted verifier the device stores, or a statement in
OFFLINE_SYNC.md that the device derives it from the PIN typed at an online sign-in), record it as an ADR and answer it in
the report. The owner's rules for the till PIN (CR-032, 2026-11-17), which the frontend already enforces on the device
and the server must match, each test-first: a PIN verifier is PBKDF2-SHA256 with at least 600,000 iterations and a
random salt of at least 16 bytes per person, never weaker (refuse a weaker verifier, and test the parameters); at most
five wrong tries, enforced on the server too (counted at sync for offline attempts and at any online check, then
locked); signing out a locked cashier requires a supervisor's PIN, is audited, and reaches the daily exception report's
source (B12). The PIN never authenticates to the server and is never the only control (CR-032 point 5). An approval made
offline records which PIN approved it (CR-032 point 4) and is verified at sync: the unverified
mobile money tender's approver, kept on its UNVERIFIED_PAYMENT break as the till's word (A-279 (g)), and a queued cash
drop's witness, which sync records as named or unwitnessed (A-279 (e)), are checked against the PIN here. Load hakorem-security-review and write
its finding into the pull request body.
The drop witness (owner, 2026-11-18, from the frontend's till shift session; placed here, ADR-0026 Amendments), each
test-first:
1. A drop's witness is a supervisor who confirms by entering their PIN on the till, checked with the same rules as the
   till PIN (PBKDF2-SHA256 with at least 600,000 iterations and a 16-byte salt, five tries). Record the witness as
   PIN-verified. A named supervisor without a PIN is not a witness.
2. A read of which supervisors are signed in at the till's branch, so the till can offer them as witnesses. The server
   already accepts an unwitnessed drop when none is signed in (contract 2.6.0, A-273 (d)); keep that, and make the
   drop's witness rule use the same "signed in at the branch" source the new read answers from.
3. This is the frontend's request "Who can witness a cash drop now, and a drop with no witness when nobody can". The
   frontend renumbered it: it was CR-045 at the frontend's main `37e5c98`, and is **CR-050** at `81525f1` (its PR #30,
   the till's F10j session), where CR-045 is now the quote line's unit and CR-045 to CR-049 are lane B's quote and
   wholesale requests. Answer it as committed on the frontend's main when you read it, going by what the request
   says there, not by a number from an earlier message.
Stop at the gate and write docs/sessions/B09b4-pos-till-pin.md.
```

## B09b continued 3b — Late cash on a closed shift, negative stock offline and the mobile money clearing account

Branch `b09b4b-pos-late-cash-negative-stock`, from `main`. Report `docs/sessions/B09b4b-pos-late-cash-negative-stock.md`. Inserted by the owner's decisions of 2026-11-18 (ADR-0026 Amendments), placed by B09b continued 3, before B09b continued 4. Lane A. Gate: cash from a sale or a cash movement whose shift has closed or been force-closed is recorded on the shift it happened in as a late entry, that shift's expected cash and over or short reposted as a post-close adjustment, never another shift's; an offline sale may take a location below zero, valued at the last known cost and trued up when stock arrives, with a count task; the unverified mobile money tender held in its own clearing account until verified, then moved to 1110; each test-first with exact pesewas and quantities by SQL over the journal lines and the movements. **Split by the session (A-281 (a), ADR-0026 Amendments, 2026-11-19):** it built decisions 0 and 1 (gate as built: cash from a sale or a cash movement whose shift has closed or been force-closed is recorded on the shift it happened in as a late entry, its over or short moved by a post-close adjustment, never another shift's, exact pesewas by SQL over the journal lines); decisions 2 and 3 move whole to **B09b continued 3c** below.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9b row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09b4-pos-till-pin.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the POS requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/pos.md,
inv.md and pay.md, the POS, INV, PAY and FIN cards in docs/MODULE_BOUNDARIES.md, docs/OFFLINE_SYNC.md (sections 8 to
10), ADR-0002, ADR-0003, ADR-0027, ADR-0077 and ADR-0078, A-278 (e) and (f) and A-279 in docs/ASSUMPTIONS.md, and the
abuse cases 4, 7 and 17 in docs/security/THREAT_MODEL.md. Load hakorem-offline, hakorem-stock, hakorem-ledger,
hakorem-money, hakorem-migration and hakorem-tests. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it. Lane A (docs/prompts/session-openers.md, "Two lanes").

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09b continued 3b only, on branch b09b4b-pos-late-cash-negative-stock, branched from main. The owner's
decisions (2026-11-18), each test-first:
0. In the phase's first docs commit: A-279 (a) to (k) are approved by the owner, with item 1 below replacing "recorded
   nowhere" in A-279 (f) and A-278 (e); set their status. Fix docs/OFFLINE_SYNC.md section 10: a second shift opened
   offline on one till is refused with 422, as the contract says (A-279 (d)), not 409.
1. Closed-shift cash (replaces A-278 (e) and A-279 (f); never "recorded nowhere"). Cash from a sale or a cash
   movement whose shift has closed or been force-closed is recorded against the shift it happened in, by till time,
   as a late entry: it raises that shift's expected cash; the over or short is recomputed and posted as a post-close
   adjustment; it goes on the exception report's source and a supervisor reviews it; the shift is not reopened; if the
   cashier did not hand the cash in, the shift shows short by exactly that amount. Change it in the one deciding
   function, `tillTakesCash`. It must still respect ADR-0077's intent: cash never goes onto another cashier's shift or
   another shift. Record it as an ADR-0077 amendment by the owner. Test a late sale and a late drop, each with exact
   pesewas by SQL over the journal lines (the late entry, the adjustment to 6900 and the till's 1000).
2. Negative stock offline (replaces A-278 (f)). An offline sale may take a location's stock below zero, since the goods
   were physically sold; value it at the last known cost and true it up when stock arrives; flag it on the exception
   report's source and raise a count task for that product at that location. Online sales keep today's rules. INV is
   shared: changes are additive only. Exact quantities and values by SQL over the movements, the cost and the journal.
3. Unverified mobile money (replaces A-279 (h)'s Dr 1110). It is booked to a clearing account until verified with the
   provider, never straight into the wallet account 1110, the way a cheque waits in 1130, and moves to 1110 only when
   verified. 1120 is "Payment provider clearing", which holds provider-cleared receipts awaiting settlement, not an
   unverified payment, so the parent session's reading is a new clearing account; confirm it with hakorem-ledger and
   record it as an ADR-0003 amendment. Test the posting and the move to 1110 on verification, with exact pesewas.
Load hakorem-security-review and write its finding into the pull request body (abuse cases 4, 7 and 17).
Stop at the gate and write docs/sessions/B09b4b-pos-late-cash-negative-stock.md.
```

## B09b continued 3c — Negative stock offline and the mobile money clearing account

Branch `b09b4c-pos-negative-stock-clearing`, from `main`. Report `docs/sessions/B09b4c-pos-negative-stock-clearing.md`. Inserted by B09b continued 3b's split (A-281 (a), ADR-0026 Amendments), before B09b continued 4. Lane A. Gate: an offline sale may take a location below zero, valued at the last known cost and trued up when stock arrives, with a count task, while online sales keep today's rules; the unverified mobile money tender held in its own clearing account until verified, then moved to 1110 exactly once, and one never verified stays in clearing past `pay.unverified_window_days` and is raised; each test-first with exact pesewas and quantities by SQL over the journal lines, the movements and the cost.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9b row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09b4b-pos-late-cash-negative-stock.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the POS requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/pos.md,
inv.md and pay.md, the POS, INV, PAY and FIN cards in docs/MODULE_BOUNDARIES.md, docs/OFFLINE_SYNC.md (sections 8,
9.3 and 9.9), ADR-0002, ADR-0003, ADR-0018, ADR-0027, A-278 (f), A-279 (h) and (i), A-281 in docs/ASSUMPTIONS.md, and
the abuse cases 4, 7 and 11 in docs/security/THREAT_MODEL.md. Load hakorem-offline, hakorem-stock, hakorem-ledger,
hakorem-money, hakorem-migration and hakorem-tests. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it. Lane A (docs/prompts/session-openers.md, "Two lanes").

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09b continued 3c only, on branch b09b4c-pos-negative-stock-clearing, branched from main. The owner's
decisions 2 and 3 of 2026-11-18, moved here whole by B09b continued 3b's split, each test-first:
2. Negative stock offline (replaces A-278 (f)). An offline sale may take a location's stock below zero, since the goods
   were physically sold; value it at the last known cost and true it up when stock arrives; flag it on the exception
   report's source and raise a count task for that product at that location. Online sales keep today's rules, tested.
   INV is shared: changes are additive only; if INV's negative-stock rule needs a change to an existing function, ask
   the parent session first. The true-up on arrival is exact and insert-only (a reversing or adjusting movement, never
   an update). Exact quantities and values by SQL over the movements, the cost and the journal.
3. Unverified mobile money (replaces A-279 (h)'s Dr 1110). It is booked to a clearing account until verified with the
   provider, never straight into the wallet account 1110, the way a cheque waits in 1130, and moves to 1110 only when
   verified, posting exactly once. 1120 is "Payment provider clearing", which holds provider-cleared receipts awaiting
   settlement, not an unverified payment, so the parent session's reading is a new clearing account; confirm it with
   hakorem-ledger and record it as an ADR-0003 amendment. Test the posting, the move to 1110 on verification, and a
   verification that never comes (it stays in clearing past `pay.unverified_window_days` and is raised), with exact
   pesewas.
Load hakorem-security-review and write its finding into the pull request body (abuse cases 4, 7 and 11).
Stop at the gate and write docs/sessions/B09b4c-pos-negative-stock-clearing.md.
```

## B09b continued 4 — The receipt link, the business buyer's TIN and an invoice paid at the till

Branch `b09b5-pos-receipts`. Report `docs/sessions/B09b5-pos-receipts.md`. **Split by its session (A-284 (a), ADR-0026 Amendments): it built the receipt link; the rest moved to B09b continued 4b, below.** Gate as built: the public receipt read by its token alone; a reused token recorded and refused once per sale. Original gate: the public receipt read by its token alone; a reused token recorded and refused once per sale; the buyer's TIN on the VAT invoice; an invoice paid at the till inside the shift.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9b row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09b4c-pos-negative-stock-clearing.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the POS requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/pos.md, the POS card in docs/MODULE_BOUNDARIES.md, docs/OFFLINE_SYNC.md, and
ADR-0074 (the receipt link's token) and its Amendments, and the abuse cases 4, 10, 11 and 17 in docs/security/THREAT_MODEL.md.
Read the hakorem-offline skill. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09b continued 4 only, on branch b09b5-pos-receipts, branched from main.
CR-052 (the owner, 2026-11-18, from the frontend's F10l; low priority, BL-080 scheduled here, A-277 (f)): the offline
pack gives each sellable animal priced by grade or weight its price, so the till can sell it: the price is resolved
by the pricing engine from that animal's own latest weight and grade, never derived; it carries the weight's date and
source; the server re-prices at sync, as every synced sale is; an animal with no weight or no grade stays priceless and
is answered as such; exact pesewas tests. The owner's clarification on prices (2026-11-18) with it: an animal whose
weight changed between the pack and the sale posts the price charged, the server's price from the latest weight is
worked out only to compare, and the difference is flagged (REVIEW within the cashier's limit, URGENT beyond it), with
exact pesewas by SQL over the order line and the journal lines.
The owner's addition (2) to A-200 (2026-11-16), test-first: a business buyer at the counter may have their name and TIN
printed on the VAT invoice without opening a customer account, so they can reclaim the input tax: optional buyer name
and TIN on the counter sale and the billing document, validated in format, printed on the invoice, and never creating a
customer; the walk-in party stays.
The owner, 2026-11-16 (A-212 (a)): cash enters only through a till shift. Build a customer paying an invoice at the till
inside the shift, counted at close, and refuse any cash payment outside an open shift, test-first.
CR-033 points 1 and 2 (owner's rule, 2026-11-16: every sale produces a digital receipt, by SMS or a link, and a printer
is optional): a public receipt read with no session, by an unguessable token, answering the official number, the sale
reference, the lines, the tenders, the change and the business's details (read through AUD's `BusinessProfiles`, B09x continued), and "being recorded" until the sale has
synced. No QR code (owner, 2026-11-17: the TOTP enrolment QR is the only QR in the system): the link reaches the
customer by SMS. The token is its own long random value (owner, 2026-11-17: no ID is ever a key), generated by the till
from a cryptographically secure source when the sale is made, so the link exists offline, and sent with the sale at
sync; never the sale's client id. Record the choice as an ADR with hakorem-security-review. Rate-limit the read, expose
no other customer's data, and test that a guessed token, another sale's token or the sale's own id answers 404. The SMS on sync (point 3) is B11's.
The receipt token (owner, 2026-11-17, ADR-0074 Amendments): at least 128 random bits from a secure generator (the `rcp_`
token's 32 bytes meet it), base64url, made by the till offline and sent with the sale at sync; the server stores only
its hash, unique, valid for 12 months, and revocable. The public receipt read takes the token and nothing else. Test
that a sale UUID, a document number or a SKU opens no receipt, and that a token reused for a second sale is refused at
sync (the second sale is still recorded; only its link is refused, and the refusal reaches the exception source).
A reused token (owner, 2026-11-17): a 128-bit token cannot repeat by chance, so every reuse goes to the exception
report's source as a possible till fault or tampering, naming the device, the shift, the cashier and both sales,
whatever the reason; and the second sale is marked as needing a fresh server-made link, which B11's receipt SMS sends
(ADR-0074: a link sent by message gets its own token from the worker, never stored in clear). Test that the reuse
reaches the exception source exactly once per refused sale, and that a replayed sync adds no second entry. If the
sale carried no customer phone, say how the customer still gets a working receipt, the most conservative choice
recorded as an assumption. The thermal receipt (FR-POS-021) is the counter sale's escPosBase64.
Stop at the gate and write docs/sessions/B09b5-pos-receipts.md.
```

## B09b continued 4b — The business buyer's TIN, an invoice paid at the till and the animal's price in the pack

Branch `b09b5b-pos-tin-invoice-animal-price`, from `main`. Report `docs/sessions/B09b5b-pos-tin-invoice-animal-price.md`. Inserted by B09b continued 4's split (A-284 (a), ADR-0026 Amendments), before B09c. Lane A. **Split by its session (A-285 (a), ADR-0026 Amendments): it built the revoke, the buyer's name and TIN and the invoice paid at the till; CR-052 moved to B09b continued 4c, below.** Gate as built: the buyer's name and TIN on the VAT invoice, never creating a customer; an invoice paid in cash at the till inside the shift and counted at close, and cash outside an open shift refused; the receipt link revoked by a supervisor and then reading nothing. Original gate: the buyer's name and TIN on the VAT invoice, never creating a customer; an invoice paid in cash at the till inside the shift and counted at close, and cash outside an open shift refused; each sellable animal priced in the pack from its own latest weight and grade, with a weight changed since the pack posting the price charged and flagged; the receipt link revoked by a supervisor and then reading nothing.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9b row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09b5-pos-receipts.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the POS requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/pos.md, the POS card in docs/MODULE_BOUNDARIES.md, docs/OFFLINE_SYNC.md, ADR-0077 and its
Amendments, ADR-0083 and A-284, and the abuse cases 3, 4 and 17 in docs/security/THREAT_MODEL.md.
Read the hakorem-offline skill. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09b continued 4b only, on branch b09b5b-pos-tin-invoice-animal-price, branched from main.
The owner's addition (2) to A-200 (2026-11-16), test-first: a business buyer at the counter may have their name and TIN
printed on the VAT invoice without opening a customer account, so they can reclaim the input tax: optional buyer name
and TIN on the counter sale and the billing document, validated in format, printed on the invoice, and never creating a
customer; the walk-in party stays. BIL is shared: additive columns only (bil.document_settlement_keep,
bil.apply_settlement and bil.credit_note_refund are never edited); check docs/security/DATA_CLASSIFICATION.md for the TIN.
The owner, 2026-11-16 (A-212 (a)): cash enters only through a till shift. Build a customer paying an invoice at the till
inside the shift, counted at close, and refuse any cash payment outside an open shift, test-first: the cash goes onto
the cashier's own open shift through the existing deciding function (tillTakesCash, ADR-0077 and the owner's late-entry
amendment); no second path.
CR-052 (the owner, 2026-11-18, from the frontend's F10l; low priority, BL-080 scheduled here, A-277 (f)): the offline
pack gives each sellable animal priced by grade or weight its price, so the till can sell it: the price is resolved
by the pricing engine from that animal's own latest weight and grade, never derived; it carries the weight's date and
source; the server re-prices at sync, as every synced sale is; an animal with no weight or no grade stays priceless and
is answered as such; exact pesewas tests. The owner's clarification on prices (2026-11-18) with it: an animal whose
weight changed between the pack and the sale posts the price charged, the server's price from the latest weight is
worked out only to compare, and the difference is flagged (REVIEW within the cashier's limit, URGENT beyond it), with
exact pesewas by SQL over the order line and the journal lines.
The receipt link's revoke (ADR-0074 Amendments, A-284 (f)): a holder of pos.shift.close.approve at the sale's branch
revokes a sale's link with a reason, audited, test-first with the wrong-role refusal and the identifier walk; a
revoked link then reads nothing (pos.receipt_link_revocation is built), and its reissue is B11's server-made SMS link.
Stop at the gate and write docs/sessions/B09b5b-pos-tin-invoice-animal-price.md.
```

## B09b continued 4c — The animal's price in the pack

Branch `b09b5c-pos-animal-price`, from `main`. Report `docs/sessions/B09b5c-pos-animal-price.md`. Inserted by B09b continued 4b's split (A-285 (a), ADR-0026 Amendments), before B09c. Lane A. Gate: each sellable animal priced in the offline pack from its own latest weight and grade by the pricing engine, with the weight's date and source; an animal with no weight or no grade priceless and answered as such; a weight changed since the pack posting the price charged, the server's price from the latest weight worked out only to compare, and the difference flagged REVIEW within the cashier's limit and URGENT beyond it, in exact pesewas by SQL over the order line and the journal lines.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md (the B9b row).
List docs/sessions/ and read only the most recent report (docs/sessions/B09b5b-pos-tin-invoice-animal-price.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the POS requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/pos.md, the POS card in docs/MODULE_BOUNDARIES.md, docs/OFFLINE_SYNC.md, ADR-0004 (the pricing walk),
A-277, A-278 (h) and A-285, and the abuse cases 3 and 11 in docs/security/THREAT_MODEL.md.
Read the hakorem-offline and hakorem-pricing skills. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09b continued 4c only, on branch b09b5c-pos-animal-price, branched from main.
CR-052 (the owner, 2026-11-18, from the frontend's F10l; low priority, BL-080 scheduled here, A-277 (f)): the offline
pack gives each sellable animal priced by grade or weight its price, so the till can sell it: the price is resolved
by the pricing engine from that animal's own latest weight and grade, never derived; it carries the weight's date and
source; the server re-prices at sync, as every synced sale is; an animal with no weight or no grade stays priceless and
is answered as such; exact pesewas tests. The owner's clarification on prices (2026-11-18) with it: an animal whose
weight changed between the pack and the sale posts the price charged, the server's price from the latest weight is
worked out only to compare, and the difference is flagged (REVIEW within the cashier's limit, URGENT beyond it), with
exact pesewas by SQL over the order line and the journal lines. Say in syncOfflineSales how an animal re-weighed at
the sale is priced if its weight moved it to another band (CR-052's question).
Stop at the gate and write docs/sessions/B09b5c-pos-animal-price.md.
```

## B09c — Card payment

Branch `b09c-card-payment`, from `main`. Report `docs/sessions/B09c-card-payment.md`. Inserted by the owner on 2026-11-17 right after B9b and before B10 (ADR-0026 Amendments). Gate: an online order can be paid by card through the Paystack provider port with every edge case B09a continued proved for mobile money (timeout after charge, webhook before response, duplicate webhook, unknown reference, amount mismatch on re-verification, late webhook, refund, and the refund idempotency the sandbox exposed, A-218), a card payment's card details never touch our servers or logs, and the on-demand sandbox suite (`pnpm test:sandbox`) runs the card cases against the real Paystack sandbox with the owner's test key, reporting any difference from the documentation.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B09b5c-pos-animal-price.md, the last of B9b's
splits, A-273 (a), A-285 (a)).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, read the PAY requirement block of docs/SRS.md, docs/data-model/pay.md, ADR-0063, A-210 and A-218, and
the reports of B09a continued and B09a continued 2 (the sandbox run). Load hakorem-money, hakorem-ledger,
hakorem-security-review, hakorem-endpoint and hakorem-tests. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09c only, on branch b09c-card-payment, branched from main: card as an online payment method through the
existing provider port (Paystack's hosted or inline card flow, so no card number reaches the server), every edge case
test-first against the fake, then the card cases in the sandbox suite (never in CI) with the key the proxy injects;
fix the fake to match what the sandbox really returns. No secret in the repository.
Unit names and CR-040 moved to B09u, lane B (owner, 2026-11-17, F10g and F10h).
Stop at the gate, write docs/sessions/B09c-card-payment.md, and merge into main when every run on the pull request is
green.
```

## B08 continued 2d — Customer statements

Branch `b08c2d-customer-statements`, from `main`. Report `docs/sessions/B08c2d-customer-statements.md`. Inserted by B08 continued 2c's split (A-206, ADR-0026 Amendments), and placed after B9b by the parent session (A-207): a statement nets payments, which PAY builds in B9a, and its home module WHL is B10's. Gate: a customer statement for a period lists the customer's issued documents and their settlement, ties to the ledger's 1200 for that customer's subledger party and period (opening plus invoices and debit notes less credit notes and payments equals closing, to the pesewa, asserted against SQL sums taken straight from `bil.billing_document` and `fin.journal_line`), is numbered from its own gap-free series, rendered after commit and archived exactly once; every statement write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report on main (lane B's first phase starts beside lane A, owner
2026-11-17; see "Two lanes" below), and docs/sessions/B09b-pos-shifts-offline.md for the till's cash rules.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read FR-WHL-009 and the DOC requirement block of docs/SRS.md (nothing else from the SRS),
docs/data-model/whl.md (`whl.statement`), doc.md and bil.md, the WHL, BIL, DOC and FIN cards in
docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0011, ADR-0015, ADR-0056, ADR-0060, ADR-0061 and ADR-0062. Read A-200,
A-204 and A-206 in docs/ASSUMPTIONS.md. Load hakorem-module, hakorem-migration, hakorem-ledger, hakorem-money,
hakorem-documents, hakorem-endpoint and hakorem-tests. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B08 continued 2d only, on branch b08c2d-customer-statements, branched from main: the WHL module with
customer statements only (`whl.statement`, the `STATEMENT` document type and its series, the permissions
`whl.statement.read` and `whl.statement.create` and their grants, listStatements, createStatement and getStatement,
the A4 statement template with sample data, rendered and archived through Documents.requestRenderIn and linked by a
consumer of doc.DocumentArchived). Decide with an ADR where the figures come from: WHL's card imports no FIN today,
and an opening balance entered by manual journal against a customer is on 1200 but on no billing document, so the
recommended reading is the customer's 1200 activity by subledger party through FIN's door, each line named by its
source document, which also brings in B9a's payments without a change. Write the statement arithmetic test first,
including FR-WHL-009's case (opening 100,000, invoices 250,000, credit note 20,000, payment 150,000, closing 180,000)
and a customer in credit. sendStatement stays planned for B11 (ADR-0062). Extend the seed with one statement.
Stop at the gate, write docs/sessions/B08c2d-customer-statements.md, and merge into main when every run on the pull
request is green. End the report with B09u's opening message (lane B, owner 2026-11-17).
```

## B09u — Unit names, the egg base unit and the supplier account

Branch `b09u-units-supplier-account`, from `main`. Report `docs/sessions/B09u-units-supplier-account.md`. Lane B, after B08 continued 2d and before B10 (owner, 2026-11-17, F10g and F10h: the unit names and CR-040 move here from B09c, "the next phase of either lane"). Gate: every unit answers a singular and a plural name and the seeded eggs are counted in a unit named "egg" with every stored figure unchanged; a receipt line against an order line is valued by the server unless a value is typed; a supplier credit note raised by the Owner and drafted by the Accountant can be approved by a Manager, and never by either of them; a supplier's balance answers from the server; approving a supplier invoice refuses its maker; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md, and "Two lanes" below.
List docs/sessions/ and read only the most recent report of lane B (docs/sessions/B08c2d-customer-statements.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md), CR-040 and CR-042 to CR-044.
For this phase, read docs/data-model/mdm.md (units and conversions), pur.md and inv.md, the MDM, PUR, INV and IAM
cards in docs/MODULE_BOUNDARIES.md, ADR-0001, ADR-0035, ADR-0075 and ADR-0076, A-260 to A-272, and the role matrix.
Load hakorem-money, hakorem-migration, hakorem-endpoint, hakorem-seed, hakorem-security-review and hakorem-tests.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09u only, on branch b09u-units-supplier-account, branched from main. The owner's decisions
(2026-11-17), each test-first, additive contract changes only unless one says otherwise:
Also in this phase (owner, 2026-11-17, F10f), each test-first, additive contract changes only:
1. Unit names. Every unit answers a singular and a plural name in the contract (for example "egg" and "eggs",
   "crate" and "crates"), so screens can say "540 eggs" and "from 10 crates". The seeded eggs' base unit is named
   "egg": the egg products are counted in an egg unit, not the generic unit, with every stored quantity and price
   unchanged (900 eggs are still 900, a crate still 30 of them). Update the seed and every example, the mock's
   included. If renaming the base unit would change a stored figure or an existing shape, stop and report.
2. CR-040. A goods receipt line that names purchaseOrderLineId may leave out valuePesewas: the server values it from
   the order line for the accepted quantity, rounded half-up once (ADR-0001, ADR-0075's arithmetic untouched), and the
   receipt's answer shows it; a typed value always wins. A line with no order line still requires it. The contract
   no longer both requires the field and says it defaults. Test at a price that does not divide evenly.
3. Supplier credit notes (F10g): an Owner or a Manager approves a supplier credit note, as with customer credit
   notes, never the person who raised the claim or drafted the credit note. Today the seeded roles leave nobody able
   to approve one the Owner raised and the Accountant drafted: fix the role matrix (grant the Manager the approval,
   one additive grant; IAM is lane A's module, and this grant is the parent session's leave) and test that exact case
   (the Owner raises the claim, the Accountant drafts the credit note, a Manager approves it; the Owner and the
   Accountant are each refused), mutation-checked.
4. CR-042: getSupplierBalance (GET /suppliers/{id}/balance, pur.supplier_invoice.read) answering SupplierBalance as
   the request names it: owed, awaiting approval, claimed, in payment and paid, integer pesewas, never negative,
   within the branches the caller holds the permission at; each figure asserted against SQL sums taken straight from
   PUR's tables, never from the function under test. The read is authorised and joins the identifier walk.
5. CR-043: approveSupplierInvoice refuses the invoice's maker with 422 INVOICE_MAKER_CANNOT_APPROVE, in the domain and
   the database, as a credit note's approval does; the code joins the operation's x-error-codes. Approved by the owner
   (2026-11-17) as a breaking-behaviour change: mark it LOUD in docs/CONTRACT_CHANGELOG.md, and fix every seed and test that approves its own invoice.
6. CR-044: descriptions only. Say which unit SupplierInvoiceLine.qtyVariance is in and its sign, and that
   priceVariancePesewas is the line's whole difference from the order price, with priceVarianceDirection over or
   under. Check the listSupplierInvoices example against the arithmetic.
7. BL-077 (a defect, not parked work): approving the void of a sale whose payment already has a reversal waiting
   answers 500, because Receipts.reverseApprovedIn writes a second open reversal for the payment. Refuse the approval
   with a stated 422 code while a reversal is pending (and a reversal while a void is pending), in the domain and the
   database, test-first with the exact case B09b continued found (test/integration/pos/till-cash-paths), mutation-checked.
   ORD's void is lane B's; PAY's reversal is shared, so the change there is additive or recorded loudly.
8. The sheet import creates customers and suppliers without the advisory lock createCustomer and createSupplier now
   take (PR #102); take the same lock there, and test a concurrent import beside a create.
Stop at the gate, write docs/sessions/B09u-units-supplier-account.md, and merge into main through the merge slot when
every run on the pull request is green. End the report with B10's opening message.
```

## B10 — Quotations, wholesale and credit control

Branch `b10-quotations-wholesale`. Report `docs/sessions/B10-quotations-wholesale.md`. **Built and split (A-311, ADR-0026 Amendments): QUO, CR-041, the quote line's unit, the quote link and item 4; the rest is B10 continued below.** Gate as built: quote revisions are versioned and an issued version never changes; below the margin floor a different person approves; the quote link opens only its live version and accepts once; an accepted quote converts to exactly one order that keeps every link, through to its proforma. (Planned gate: quote revisions are versioned, conversion to invoice preserves every link, and a credit limit blocks with an audited override.) **On the frontend's `main` at `81525f1` the numbers here hold (CR-045 a quote line's unit, CR-046 the over-limit order, CR-047 the quote link), and two more were added: CR-048 (who quotes, holds, releases and approves, with a second person on a release and a limit change) and CR-049 (the request-for-quote form's quantity and unit); CR-050 is lane A's till drop witness (A-312).**

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B09u-units-supplier-account.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the QUO and WHL requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/quo.md and whl.md, the QUO and WHL cards in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL
section 5.12, and ADR-0004, ADR-0017, ADR-0019 (quote reservations) and ADR-0085 (statements), and the abuse case 14 in
docs/security/THREAT_MODEL.md. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B10 only, on branch b10-quotations-wholesale: requests for quote, quotes made of immutable
versions with the margin floor and its approval, reservations for the validity period, acceptance once
through the signed expiring link, conversion to exactly one order with every link kept, business
accounts with credit limit, terms and exposure, the credit override with a different approver, ageing
computed from invoice due dates, dunning, standing orders, overdue hold. Customer statements are built (B08 continued
2d, ADR-0085, A-300): add FR-WHL-009's ageing summary to them additively, and decide whether money held on deposit for
the customer (2200) belongs on them (A-300 (i)); sendStatement stays B11's. Run scenario 2
of docs/UAT.md as a dry run and record any difference, including the two rules that scenario flags
for the owner (credit check and delivery fee on a partial dispatch).
The owner, 2026-11-16 (A-212 (d)): a bounced cheque (a reversal with CHEQUE_DISHONOURED) counts against the customer's
credit standing.
CR-041 (owner, 2026-11-17, F10f): who holds a buyer's price list. getCustomerPriceList (GET
/customers/{id}/price-list, mdm.customer.read): the buyer's assignments, current and future; listPriceListAssignments
(GET /price-lists/{id}/assignments): the buyers who hold a list, with their windows; and PriceListEntry.baseUom, the
unit minQtyBase is in. Both reads are authorised and join the contract-generated identifier walk (B09q continued).
The owner, 2026-11-17, from the frontend's F10i (answer CR-045 to CR-047 in the report as committed on the frontend's
main; if one is not there yet, build from these words and say so), each test-first:
1. CR-045: a quote line names its unit (a crate or a single egg), priced by that unit's own entry, never derived from
   another unit's price; converted to the base unit through MasterDataRefs.toBaseIn for the reservation.
2. CR-046: an order over the customer's credit limit or past their terms does not go through. An approval request in
   place of a plain refusal is kept, but the response carries the amount over the limit and the reason (over limit,
   past terms, or both), the order stays blocked until approved, the override needs a written reason, and the
   approver is never the person who asked (mutation-checked). Exact pesewas at the limit, one pesewa over, and past
   terms by one day.
3. CR-047: the quote link carries its own long random token (ADR-0074: at least 128 bits, stored only as its hash,
   with an expiry), never the quote's id or number, with clear states the public read answers: expired, replaced (a
   newer version), accepted and declined. Accepted once only, by the token of the live version; test that a replaced
   version's token, an expired one, a guessed one and the quote id each open nothing.
4. The public request-for-quote form takes a quantity and its unit (crate or single egg), validated against the
   units the product is sold by.
5. Roles, in the role matrix and the seed: Sales builds, sends and converts quotes; the Accountant may put an account
   on hold; releasing a hold, approving a credit override and changing a credit limit are Owner or Manager only, and
   never by the person who asked. A wrong-role refusal test for each, and a maker-is-checker refusal for each of the
   three, mutation-checked.
Stop at the gate and write docs/sessions/B10-quotations-wholesale.md.
```

## B10 continued — Credit control, accounts, dunning, standing orders and the quote pipeline

Branch `b10c-credit-control`. Report `docs/sessions/B10c-credit-control.md`. **Built and split (A-315, ADR-0026 Amendments, ADR-0088): business accounts, exposure, credit control with CR-046's override, the hold and the overdue hold, CR-048's roles with the seed's second Manager, and A-212 (d); the rest is B10 continued 2 below.** Gate as built: a credit limit blocks with an audited override by a different person, exact to the pesewa at the limit, one pesewa over and past terms by one day; exposure ties to SQL sums from the owning tables; an account past the overdue threshold is held and released only by an Owner or Manager who did not ask; every write refuses the wrong role. Planned gate: a credit limit blocks with an audited override by a different person, exact to the pesewa at the limit, one pesewa over and past terms by one day; ageing from invoice due dates ties to SQL sums from the owning tables; an account past the overdue threshold is held and released only by an Owner or Manager who did not ask; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md, and "Two lanes" below.
List docs/sessions/ and read only the most recent report (docs/sessions/B10-quotations-wholesale.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
On the frontend's main at 81525f1 (A-312): CR-046 (an order past the limit or the terms), CR-047's remaining point 2
(PublicQuote.acceptedName and decidedAt), CR-048 (the role matrix and seed for quotes and wholesale, a second person on
a release and a limit change) and CR-045's unit left out meaning the sale unit (B10 answered: the base unit) are this
phase's to implement or decline; check the numbers again on main, the owner's rule.
For this phase, read the WHL requirement block of docs/SRS.md and FR-QUO-007 and FR-QUO-013 of the QUO block (nothing
else from the SRS), docs/data-model/whl.md and quo.md, the WHL and QUO cards in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL
section 5.12, ADR-0017, ADR-0085, ADR-0087, the abuse case 14 in docs/security/THREAT_MODEL.md, and A-300 and A-309 to
A-312 in docs/ASSUMPTIONS.md. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B10 continued only, on branch b10c-credit-control from main, building on QUO as B10 merged it (do not
rewrite it): business accounts with credit limit, terms, the assigned price list and account manager, and exposure
(SRS SA-21: outstanding invoiced balance plus confirmed uninvoiced orders); WHL's implementation of ORD's
OrderConfirmationPolicy port; the credit override with a different approver (CREDIT_OVERRIDE, abuse case 14); ageing
by 30, 60 and 90 days computed from invoice due dates and allocations, as at a date; FR-WHL-009's ageing summary added
to customer statements additively, and decide A-300 (i), money held on deposit for the customer (2200), the most
conservative way, recorded and flagged for the owner; dunning levels and notices (sendStatement and the sends stay
B11's); standing orders and their runs; the automatic hold past the overdue threshold. The owner, 2026-11-16 (A-212 (d)):
a bounced cheque (a reversal with CHEQUE_DISHONOURED) counts against the customer's credit standing.
The over-limit order (CR-046, the owner's words for B10): an order over the customer's credit limit or
past their terms does not go through. An approval request in place of a plain refusal is kept, but the response carries
the amount over the limit and the reason (over limit, past terms, or both), the order stays blocked until approved, the
override needs a written reason, and the approver is never the person who asked (mutation-checked). Exact pesewas at
the limit, one pesewa over, and past terms by one day; exposure and ageing asserted against SQL sums straight from the
owning tables, never from the function under test.
Roles (the owner's item 5, the rest of it, and CR-048): the Accountant may put an account on hold;
releasing a hold, approving a credit override and changing a credit limit are Owner or Manager only, never by the person
who asked; a wrong-role refusal test and a maker-is-checker refusal test for each of the three, mutation-checked and held
by the database the way the supplier invoice approval of CR-043 is. The seed has a second Owner or Manager at the branch,
so a hold's release and a credit-limit change always have someone other than the requester to approve them: test that
with the seeded people (invented names only, hakorem-seed). IAM is lane A's: additive role-matrix and seed grant rows
only, with the parent session's leave.
QUO's remainder (FR-QUO-007, FR-QUO-013): the quote rendered and archived as a document when a version is issued
(DOC's template, `documentId` and `PublicQuote.documentUrl`), getQuotePipeline (win rate by salesperson and product
line, reconciling to listQuotes) and listMyQuotes (a customer's own quotes only).
Run scenario 2 of docs/UAT.md as a dry run and record every difference, including the two rules that scenario flags for
the owner (credit check and delivery fee on a partial dispatch), decided conservatively and put to the owner.
Stop at the gate and write docs/sessions/B10c-credit-control.md.
```

## B10 continued 2 — Ageing, dunning, standing orders and the quote pipeline

Branch `b10c2-ageing-dunning-standing-orders`. Report `docs/sessions/B10c2-ageing-dunning-standing-orders.md`. **Built and split (A-319, ADR-0026 Amendments, ADR-0089): ageing as at a date tied to SQL and to 1200, the statement's ageing summary with A-300 (i), and dunning; the rest is B10 continued 3 below.** Gate as built: ageing by Current, 1 to 30, 31 to 60, 61 to 90 and over 90 days from invoice due dates and allocations as at a date ties to SQL sums from the owning tables and to the 1200 account; the customer statement carries its ageing summary; each dunning level reaches an invoice at most once however often the job runs; every write refuses the wrong role. Planned gate: ageing by 30, 60 and 90 days computed from invoice due dates and allocations as at a date ties to SQL sums from the owning tables and to the 1200 account; the customer statement carries its ageing summary; each dunning level reaches an invoice at most once however often the job runs; a standing order makes one order per date and records a skipped run; an issued quote version is rendered and archived once and the pipeline reconciles to listQuotes; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md, and "Two lanes" below.
List docs/sessions/ and read only the most recent report (docs/sessions/B10c-credit-control.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
On the frontend's main at 81525f1 (A-312): CR-047's remaining point 2 (PublicQuote.acceptedName and decidedAt)
and CR-048's `whl.ageing.read` are this phase's to implement or decline; check the numbers again on main.
For this phase, read the WHL requirement block of docs/SRS.md and FR-QUO-007 and FR-QUO-013 of the QUO block (nothing
else from the SRS), docs/data-model/whl.md and quo.md, the WHL and QUO cards in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL
section 5.12, ADR-0085, ADR-0087, ADR-0088, and A-300 and A-309 to A-315 in docs/ASSUMPTIONS.md. Use
docs/prompts/module-build-prompt.md as the recipe. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B10 continued 2 only, on branch b10c2-ageing-dunning-standing-orders from main, building on WHL and QUO as
B10 and B10 continued merged them (do not rewrite them): ageing by Current, 1 to 30, 31 to 60, 61 to 90 and over 90
days computed from invoice due dates and allocations, as at a date taken as input (ADR-0067: no now() in business SQL,
no fixed dates in tests), by customer with a total over the filter (getAgeingReport, listOpenItems as it stands),
asserted against SQL sums from BIL's and PAY's own tables and tied to 1200; FR-WHL-009's ageing summary added to
customer statements additively, and decide A-300 (i), money held on deposit for the customer (2200), the most
conservative way, recorded and flagged for the owner; dunning levels and notices (FR-WHL-011: each level once per
invoice, an opted-out channel skipped; sendStatement and the sends stay B11's, so a notice is queued through the outbox
for NTF); standing orders and their runs (FR-WHL-004, one order per standing order and date, a held account's run
recorded as skipped); bad-debt write-off (FR-WHL-012) if it fits, else to the backlog with its reason. A bounced cheque
counts against the customer's standing as B10 continued built it (A-212 (d), A-313 (g)).
QUO's remainder (FR-QUO-007, FR-QUO-013): the quote rendered and archived as a document when a version is issued
(DOC's template, `documentId` and `PublicQuote.documentUrl`), getQuotePipeline (win rate by salesperson and product
line, reconciling to listQuotes) and listMyQuotes (a customer's own quotes only; another customer's quote id opens
nothing).
The owner's decisions of 2026-11-18 for QUO (A-309 as amended), each test-first:
1. Built in B10 continued (A-316): a quote line with no unit is in the sale unit. Nothing to do.
2. Several live links per quote version are approved provided all three hold, each tested and mutation-checked: (a)
   each link can be revoked on its own and the others keep working (build a per-link revoke if none exists: authorised,
   wrong-role tested, joined to the identifier walk); (b) the quote is accepted only once across all its links, a second
   accept through another link refused; (c) every link of a version stops working when that version is replaced,
   accepted or expires.
3. Do not refuse to issue a quote for stock not on hand: issue it marked subject to stock (a field on the version and on
   the public quote), show the quantity available, and reserve only what is on hand, never more; test fully, partly and
   not on hand with exact quantities; LOUD on 2.12.0 (a refusal removed), a dated amendment to A-309. Read ADR-0019
   first; if this would contradict it, stop this item and report the options to the parent session.
Run scenario 2 of docs/UAT.md as a dry run and record every difference, including the two rules that scenario flags for
the owner (credit check and delivery fee on a partial dispatch), decided conservatively and put to the owner.
Stop at the gate and write docs/sessions/B10c2-ageing-dunning-standing-orders.md.
```

## B10 continued 3 — Standing orders, the bad-debt write-off and the quote pipeline

Branch `b10c3-standing-orders-quote-pipeline`. Report `docs/sessions/B10c3-standing-orders-quote-pipeline.md`. **Built and split (A-322, ADR-0026 Amendments, ADR-0090): standing orders and their runs, and the bad-debt write-off with BIL's settlement change under the parent session's leave; QUO's remainder, the owner's QUO decisions and UAT scenario 2's dry run are B10 continued 4 below.** Gate as built: a standing order makes one order per date however often its run fires, records a held account's run as skipped and survives a crash mid-run; a bad-debt write-off posts Dr 6940 Cr 1200 exactly on approval by someone other than its maker, held by the database, and closes the open item the ageing shows; every write refuses the wrong role. Planned gate: a standing order makes one order per date however often its run fires, records a held account's run as skipped and survives a crash mid-run; a bad-debt write-off posts Dr 6940 Cr 1200 exactly on approval by someone other than its maker, held by the database, and closes the open item the ageing shows; an issued quote version is rendered and archived once and the pipeline reconciles to listQuotes; listMyQuotes answers only the caller's own quotes; the owner's QUO decisions of 2026-11-18 hold, each mutation-checked; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md, and "Two lanes" below.
List docs/sessions/ and read only the most recent report (docs/sessions/B10c2-ageing-dunning-standing-orders.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
CR-047's remaining point 2 (PublicQuote.acceptedName and decidedAt) is this phase's to implement or decline; check the
numbers again on main (CR-051 and CR-052 are lane A's POS).
For this phase, read FR-WHL-004 and FR-WHL-012 of the WHL block of docs/SRS.md and FR-QUO-007, FR-QUO-008 and
FR-QUO-013 of the QUO block (nothing else from the SRS), docs/data-model/whl.md and quo.md, the WHL and QUO cards in
docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL section 5.12, ADR-0017, ADR-0019, ADR-0087, ADR-0088, ADR-0089, and A-309 to
A-319 in docs/ASSUMPTIONS.md. Use docs/prompts/module-build-prompt.md as the recipe. Do not read any other document
unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B10 continued 3 only, on branch b10c3-standing-orders-quote-pipeline from main, building on WHL and QUO as
B10 to B10 continued 2 merged them (do not rewrite them):
standing orders and their runs (FR-WHL-004: weekly on named days or every n days, a start and an end, one order per
standing order and date however often the scheduler runs, each run recorded with the order or the reason none was, a
paused order generating nothing, a held account's run recorded as skipped; a double run and a crash mid-run tested);
the bad-debt write-off (FR-WHL-012: maker the Accountant, checker the Owner, never the same person, held by the
database the way CR-043 is, with wrong-role and maker-is-checker tests, mutation-checked; Dr 6940 Cr 1200 with the
customer as subledger, the invoice never edited, the open item closed with a link to the journal; load hakorem-ledger
first; the ageing of B10 continued 2 then shows it closed).
QUO's remainder (FR-QUO-007, FR-QUO-013): the quote rendered and archived as a document when a version is issued
(DOC's template, `documentId` and `PublicQuote.documentUrl`), getQuotePipeline (win rate by salesperson and product
line, reconciling to listQuotes) and listMyQuotes (a customer's own quotes only; another customer's quote id opens
nothing).
The owner's decisions of 2026-11-18 for QUO (A-309 as amended), each test-first:
1. Built in B10 continued (A-316): a quote line with no unit is in the sale unit. Nothing to do.
2. Several live links per quote version are approved provided all three hold, each tested and mutation-checked: (a)
   each link can be revoked on its own and the others keep working (build a per-link revoke if none exists: authorised,
   wrong-role tested, joined to the identifier walk); (b) the quote is accepted only once across all its links, a second
   accept through another link refused; (c) every link of a version stops working when that version is replaced,
   accepted or expires.
3. Do not refuse to issue a quote for stock not on hand: issue it marked subject to stock (a field on the version and on
   the public quote), show the quantity available, and reserve only what is on hand, never more; test fully, partly and
   not on hand with exact quantities; LOUD on 2.12.0 (a refusal removed), a dated amendment to A-309. Read ADR-0019
   first; if this would contradict it, stop this item and report the options to the parent session.
4. The owner, 2026-11-18, from the frontend's F10l (no CR number on the frontend's main at aad2c91): the console shows a
   quote link once, right after sending, so staff can send it by WhatsApp. Load hakorem-security-review. (a) Record the
   device and session behind every acceptance and decline through the link: the user agent, the IP (as the platform
   records it for public calls, per the data classification) and whether a staff session cookie was present and whose.
   (b) Flag, on the exception report's source, any acceptance or decline made from a browser with a signed-in staff
   session, as a new source kind naming the staff member (B12 builds the report); the flag never blocks, it is raised
   for review. Add the abuse path to docs/security/THREAT_MODEL.md as abuse case 40 (lane B's block). (c) The link
   token is shown once: returned only in the send's response, never readable again since only its hash is stored
   (ADR-0074, ADR-0087); test that no read returns it. Tests: an acceptance with no staff session is not flagged; one
   with a staff session is flagged with that staff member; a decline with a staff session is flagged too; a mutation
   that skips the flag turns a test red.
Run scenario 2 of docs/UAT.md as a dry run and record every difference, including the two rules that scenario flags for
the owner (credit check and delivery fee on a partial dispatch), decided conservatively and put to the owner.
Stop at the gate and write docs/sessions/B10c3-standing-orders-quote-pipeline.md.
```

## B10 continued 4 — The quote pipeline and the owner's QUO decisions

Branch `b10c4-quote-pipeline`. Report `docs/sessions/B10c4-quote-pipeline.md`. **Built and split (A-327, ADR-0026 Amendments): the quote link and the buyer (items 2 and 4 with abuse case 40, listMyQuotes, CR-047 point 2) and BL-093; the quote's document, getQuotePipeline, item 3 (subject to stock) and UAT scenario 2's dry run are B10 continued 5 below.** Gate as built: several live links per version, each revoked on its own, the quote decided once across them and every link closed when its version is replaced, accepted or expires; every decision through a link records its device and staff session and one from a staff browser is flagged, never blocked; the token is shown once; listMyQuotes answers only the caller's own quotes; each mutation-checked; every write refuses the wrong role. Planned gate: an issued quote version is rendered and archived once and the pipeline reconciles to listQuotes; listMyQuotes answers only the caller's own quotes; the owner's QUO decisions of 2026-11-18 hold, each mutation-checked; UAT scenario 2's dry run is recorded with every difference; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md, and "Two lanes" below.
List docs/sessions/ and read only the most recent report (docs/sessions/B10c3-standing-orders-quote-pipeline.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
CR-047's remaining point 2 (PublicQuote.acceptedName and decidedAt) is this phase's to implement or decline; check the
numbers again on main (CR-051 and CR-052 are lane A's POS).
For this phase, read FR-QUO-007, FR-QUO-008 and FR-QUO-013 of the QUO block of docs/SRS.md (nothing else from the
SRS), docs/data-model/quo.md, the QUO card in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL section 5.12, ADR-0017, ADR-0019,
ADR-0074, ADR-0087, ADR-0090, scenario 2 of docs/UAT.md, and A-309 to A-322 in docs/ASSUMPTIONS.md. Use
docs/prompts/module-build-prompt.md as the recipe. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B10 continued 4 only, on branch b10c4-quote-pipeline from main, building on QUO as B10 to B10 continued 3
merged it (do not rewrite it):
QUO's remainder (FR-QUO-007, FR-QUO-013): the quote rendered and archived as a document when a version is issued
(DOC's template, `documentId` and `PublicQuote.documentUrl`), getQuotePipeline (win rate by salesperson and product
line, reconciling to listQuotes) and listMyQuotes (a customer's own quotes only; another customer's quote id opens
nothing).
The owner's decisions of 2026-11-18 for QUO (A-309 as amended), each test-first:
1. Built in B10 continued (A-316): a quote line with no unit is in the sale unit. Nothing to do.
2. Several live links per quote version are approved provided all three hold, each tested and mutation-checked: (a)
   each link can be revoked on its own and the others keep working (build a per-link revoke if none exists: authorised,
   wrong-role tested, joined to the identifier walk); (b) the quote is accepted only once across all its links, a second
   accept through another link refused; (c) every link of a version stops working when that version is replaced,
   accepted or expires.
3. Do not refuse to issue a quote for stock not on hand: issue it marked subject to stock (a field on the version and on
   the public quote), show the quantity available, and reserve only what is on hand, never more; test fully, partly and
   not on hand with exact quantities; LOUD on 2.12.0 (a refusal removed), a dated amendment to A-309. Read ADR-0019
   first; if this would contradict it, stop this item and report the options to the parent session.
4. The owner, 2026-11-18, from the frontend's F10l (no CR number on the frontend's main at aad2c91): the console shows a
   quote link once, right after sending, so staff can send it by WhatsApp. Load hakorem-security-review. (a) Record the
   device and session behind every acceptance and decline through the link: the user agent, the IP (as the platform
   records it for public calls, per the data classification) and whether a staff session cookie was present and whose.
   (b) Flag, on the exception report's source, any acceptance or decline made from a browser with a signed-in staff
   session, as a new source kind naming the staff member (B12 builds the report); the flag never blocks, it is raised
   for review. Add the abuse path to docs/security/THREAT_MODEL.md as abuse case 40 (lane B's block; 41 is the bad-debt
   write-off's). (c) The link token is shown once: returned only in the send's response, never readable again since
   only its hash is stored (ADR-0074, ADR-0087); test that no read returns it. Tests: an acceptance with no staff
   session is not flagged; one with a staff session is flagged with that staff member; a decline with a staff session
   is flagged too; a mutation that skips the flag turns a test red.
5. Built in B10 continued 3b (A-323, contract 2.19.0): a below-floor approval only approves (`APPROVED`); the
   salesperson issues it and sees the link once. Nothing to do but keep it: the several-links work of item 2 starts
   from an APPROVED version issued by its salesperson, never from an approval.
Run scenario 2 of docs/UAT.md as a dry run and record every difference, including the two rules that scenario flags for
the owner (credit check and delivery fee on a partial dispatch), decided conservatively and put to the owner. The
standing orders and the bad-debt write-off of B10 continued 3 are in it where the scenario touches them.
Stop at the gate and write docs/sessions/B10c4-quote-pipeline.md.
```

## B10 continued 5 — The quote's document, the pipeline, subject to stock and UAT scenario 2

Branch `b10c5-quote-document-pipeline`. Report `docs/sessions/B10c5-quote-document-pipeline.md`. **Built (A-328 to A-331, contract 2.23.0): the quote's document, getQuotePipeline, subject to stock and UAT scenario 2's dry run to step 2.11 (2.12 onwards needs B11's dispatch).** Gate: an issued quote version is rendered and archived once and `PublicQuote.documentUrl` opens it; the pipeline reconciles to listQuotes; a quote for stock not on hand is issued subject to stock with exact quantities and reserves only what is on hand; UAT scenario 2's dry run is recorded with every difference; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md, and "Two lanes" below.
List docs/sessions/ and read only the most recent report (docs/sessions/B10c4-quote-pipeline.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read FR-QUO-007 and FR-QUO-013 of the QUO block of docs/SRS.md (nothing else from the SRS),
docs/data-model/quo.md, the QUO card in docs/MODULE_BOUNDARIES.md, DOMAIN_MODEL section 5.12, ADR-0019, ADR-0074,
ADR-0087, scenario 2 of docs/UAT.md, and A-309 to A-327 in docs/ASSUMPTIONS.md. Use docs/prompts/module-build-prompt.md
as the recipe, and hakorem-documents for the quote's document. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B10 continued 5 only, on branch b10c5-quote-document-pipeline from main, building on QUO as B10 to B10
continued 4 merged it (do not rewrite it):
1. FR-QUO-007: the quote rendered and archived as a document when a version is issued (DOC's template, the version's
   `documentId`, `PublicQuote.documentUrl` by a signed expiring URL for the link's holder and in listMyQuotes);
   archived once per version, never again on a replay or a further link.
2. FR-QUO-013: getQuotePipeline (issued, accepted, declined, expired, their value by period, and the win rate by
   salesperson and by product line), reconciling to listQuotes for the same filter (the SRS's 4, 3 and 3 give 40.0
   percent). Mind the route: `GET /quotes/pipeline` must not be read as `GET /quotes/{id}`.
3. The owner's item 3 of 2026-11-18, test-first: do not refuse to issue a quote for stock not on hand: issue it marked
   subject to stock (a field on the version and on the public quote), show the quantity available, and reserve only
   what is on hand, never more; test fully, partly and not on hand with exact quantities; LOUD on 2.12.0 (a refusal
   removed), a dated amendment to A-309. Read ADR-0019 first; if this would contradict it, stop this item and report
   the options to the parent session. Keep A-323 and A-324: approval never makes a link.
Run scenario 2 of docs/UAT.md as a dry run and record every difference, including the two rules that scenario flags for
the owner (credit check and delivery fee on a partial dispatch), decided conservatively and put to the owner. The
standing orders and the bad-debt write-off of B10 continued 3 are in it where the scenario touches them.
Stop at the gate and write docs/sessions/B10c5-quote-document-pipeline.md.
```

## B11 — Order fulfilment, delivery and notifications

Branch `b11-fulfilment-delivery`. Report `docs/sessions/B11-fulfilment-delivery.md`. **Built, then split at its first sub-domain boundary (A-332 to A-336, ADR-0091, contract 2.25.0): pick lists, picks with weights, the catch-weight re-pricing and the customer's consent beyond tolerance, packing, substitutions, the short pick (CR-054 points 2 and 3), CR-053, cancellation while picking and CR-056's Storekeeper and Manager grants. The rest is B11 continued, below.** Gate: a catch-weight order re-prices at pick, cash on delivery lands against the driver, and the outbox guarantees the customer notification (the first part proved here; the rest by B11 continued).

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B10c5-quote-document-pipeline.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (fulfilment), DEL and NTF requirement blocks of docs/SRS.md (nothing else
from the SRS), docs/data-model/ord.md, del.md and ntf.md, the ORD, DEL and NTF cards in
docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0021, ADR-0026 (the abandoned-cart assignment), ADR-0074 (a link
sent by message gets its own token from the sending worker, never one stored in the outbox) and the abuse case 6 in
docs/security/THREAT_MODEL.md. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 only, on branch b11-fulfilment-delivery: pick lists and picking with weight capture,
catch-weight re-pricing and customer consent beyond tolerance, packing, dispatch with the invoice on the
weighed quantity, partial fulfilment and backorders, substitutions, cancellation after confirmation,
delivery slot capacity and booking, zone cut-offs and rescheduling (the slot table and generation
exist from B7, per ADR-0026), routes, drivers, proof of delivery, cash on delivery with the amount due fixed at
dispatch and the driver reconciliation by someone else, the driver's offline sync, notifications through
the outbox (SMS, WhatsApp, email, in-app) with opt-out and templates, and, as ADR-0026 proposes,
abandoned-cart messaging. Run steps 1.11 to 1.16 of docs/UAT.md and the driver case in scenario 5 as a
dry run and record any difference.
Notify the maker of a death report sent back by the malware scan (B06r, A-175): liv.MortalityReturned names
the reporter and the reason; the Farm hand reads no death record, so this message is how they learn of it.
Build the document sends on NTF (ADR-0062, A-204): sendBillingDocument and sendStatement (202 through the outbox,
a bil.reprint_log row with the channel for a billing document, the archived bytes or a lasting link, never a new
document), the remittance advice to the supplier from pur.SupplierRemittanceReady (FR-PUR-013, once per payment), and
a test that a send reaches only the document's own customer or supplier and that a failed send is retried without
a second archive row.
The owner, 2026-11-16 (A-212 (a)): a driver's delivery cash is handed in at a till shift and counted at that shift's close,
never typed in outside one.
CR-033 point 3: the receipt SMS is sent once, through the outbox and NTF, when a counter sale that carried customerPhone
syncs, with the receipt link B9b built, the official number and the sale reference; the sync result or the order says
whether it was sent, and a replayed sync never sends it twice. A sale whose till token was refused as reused (B9b,
owner 2026-11-17) gets its SMS with a fresh server-made token, issued by the worker just before the provider call
(ADR-0074), so the customer still gets a working receipt; test that the refused till token still opens nothing.
The launch path for online orders (owner, 2026-11-17): guest checkout with a phone number and an SMS tracking link. Send
the tracking link by SMS through the outbox and NTF when a guest order is placed, carrying its own long random token
(B09q: no ID is ever a key), and test that a guessed token or the order's id answers 404.
CR-039 (owner, 2026-11-17, F10f), when the shop opens: the shop sells a product in more than one unit, each at its own
price (the crate and the single egg). ProductDetail.sellingUnits and CatalogueItem.sellingUnits, saleUom first, each
priced by its own entry and never derived; CartLineAdd.uom (absent means saleUom), kept on the cart line, priced by it
at checkout and placement, with stock reserved in the base unit; a crate and a single egg of one product are two cart
lines. Test-first with exact pesewas.
Returns of eggs (owner, 2026-11-18, ORD, test-first with exact pesewas): a return is refunded at the price actually
paid on that sale line, never the current price list. Part of a crate returned as single eggs (five cracked eggs) is
refunded pro rata at the crate's price per egg, never at the single-egg price, with the running-total rounding of the egg
cost rule (ADR-0075, half-up, never half-to-even): each return's refund is round(paid x cumulative returned / per crate)
less round(paid x previously returned / per crate), so the pieces always add up. Tests: a GH₵55.00 crate (5,500 pesewas)
with five eggs returned refunds exactly 917 (5,500 x 5 / 30 = 916.67, half-up); a crate returned one egg at a time, all 30,
refunds exactly 5,500 in total, never more; a mutation using the single-egg price, or rounding each egg on its own, turns a
test red. Lane A's B09b continued 2 adds to createReturn's description that a line is returned in its sold unit; B11
extends it to a part of a crate returned as single eggs.
The owner, 2026-11-19 (from the frontend's F11; the numbers checked on the frontend's main at 5242161):
- CR-056: grant B11's permissions in the seed. A Driver sees and records only their own runs and may upload
  proof-of-delivery photographs only; a Storekeeper picks and packs; a Manager plans runs and dispatches. Each grant
  gets a wrong-role refusal test and an other-driver's-run refusal test.
- CR-057: the driver hands delivery cash in at a till shift. Add the operation: the till records each collection
  handed in, against the driver's run, and the driver variance report shows anything short. It is never typed in as
  loose cash. The cash goes only onto the receiving cashier's own open shift, through PAY's TillShiftCheck (ADR-0077),
  and each collection is handed in exactly once. Test it with exact pesewas, including a short hand-in. POS is lane
  A's: the parent session gives B11 leave for this one additive POS operation and its tests, keeping lane A's till-cash
  rules unchanged.
- CR-053 (placed here by the parent session, 2026-11-23): `listFulfilments` takes `orderId`, `SalesOrder.fulfilments`
  names the order's pick lists, and `SalesOrder.pendingConsent` says what the order waits for (the kind, the line, the
  proposal and the weighed total) or is null.
- CR-054: a proper short-pick shape with the customer's consent, instead of a same-product substitution.
- CR-055: recording a part delivery.
- The part-crate return rule above stands.
UAT scenario 2's rule for a partial dispatch (B10 continued 5, A-331 (b), open with the owner): a delivery fee is charged
once, on the first dispatch of an order, never again on a later one; test it with exact pesewas (steps 2.12 and 2.13),
and finish scenario 2's dry run from step 2.12, recording every difference.
Stop at the gate and write docs/sessions/B11-fulfilment-delivery.md.
```

## B11 continued — Dispatch, delivery, the driver's cash, returns of part of a crate and notifications

Branch `b11b-dispatch-delivery`. Report `docs/sessions/B11b-dispatch-delivery.md`. Inserted by B11 (A-336, ADR-0026 Amendments). **Built, then split at its first sub-domain boundary (A-337 to A-341, ADR-0092, contract 2.27.0): dispatch of a whole delivery order with the document on the weighed quantity, the deposit, the refund of a lighter total and the cash due; the delivery, the driver's own reads and the proof of delivery with the cash collected against the driver (1020); CR-055 point 1 and CR-056's delivery grants. The rest is B11 continued 2, below.** Gate: cash on delivery lands against the driver, with the amount due fixed at dispatch from the invoice on the weighed quantity, and the outbox guarantees the customer notification. Split again at a sub-domain boundary (dispatch and delivery, then returns, then notifications) if the context will not reach the gate.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B11-fulfilment-delivery.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (fulfilment), DEL and NTF requirement blocks of docs/SRS.md (nothing else
from the SRS), docs/data-model/ord.md, del.md and ntf.md, the ORD, DEL and NTF cards in
docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0021, ADR-0026 (the abandoned-cart assignment), ADR-0074 (a link
sent by message gets its own token from the sending worker, never one stored in the outbox) and the abuse case 6 in
docs/security/THREAT_MODEL.md, and ADR-0091 (a pick names its stock and moves none; dispatch moves it). Use
docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 continued only, on branch b11b-dispatch-delivery. B11 built pick lists, picks with weights, the
catch-weight re-pricing at pick and the customer's consent beyond tolerance, packing, substitutions, the short
pick (CR-054 points 2 and 3), CR-053 and cancellation while picking (contract 2.25.0, A-332 to A-336): build on
them, never again. The rest: dispatch with the invoice on the weighed quantity (dispatchFulfilment and
collectFulfilment: consume the order's reservations and issue the picked stock from the pick location in the
same transaction, never taking a location below zero online, ADR-0091; allocate the deposit; refund an
overpayment or fix the amount due on delivery; ord.fulfilment.dispatch to the Manager and the Owner), partial
fulfilment and backorders (FR-ORD-012), cracked eggs written off on the pick (CR-054 point 1, through INV's
adjustment path and its approval), delivery slot capacity and booking, zone cut-offs and rescheduling (the slot table and generation
exist from B7, per ADR-0026), routes, drivers, proof of delivery, cash on delivery with the amount due fixed at
dispatch and the driver reconciliation by someone else, the driver's offline sync, notifications through
the outbox (SMS, WhatsApp, email, in-app) with opt-out and templates, and, as ADR-0026 proposes,
abandoned-cart messaging. Run steps 1.11 to 1.16 of docs/UAT.md and the driver case in scenario 5 as a
dry run and record any difference.
Notify the maker of a death report sent back by the malware scan (B06r, A-175): liv.MortalityReturned names
the reporter and the reason; the Farm hand reads no death record, so this message is how they learn of it.
Build the document sends on NTF (ADR-0062, A-204): sendBillingDocument and sendStatement (202 through the outbox,
a bil.reprint_log row with the channel for a billing document, the archived bytes or a lasting link, never a new
document), the remittance advice to the supplier from pur.SupplierRemittanceReady (FR-PUR-013, once per payment), and
a test that a send reaches only the document's own customer or supplier and that a failed send is retried without
a second archive row.
The owner, 2026-11-16 (A-212 (a)): a driver's delivery cash is handed in at a till shift and counted at that shift's close,
never typed in outside one.
CR-033 point 3: the receipt SMS is sent once, through the outbox and NTF, when a counter sale that carried customerPhone
syncs, with the receipt link B9b built, the official number and the sale reference; the sync result or the order says
whether it was sent, and a replayed sync never sends it twice. A sale whose till token was refused as reused (B9b,
owner 2026-11-17) gets its SMS with a fresh server-made token, issued by the worker just before the provider call
(ADR-0074), so the customer still gets a working receipt; test that the refused till token still opens nothing.
The launch path for online orders (owner, 2026-11-17): guest checkout with a phone number and an SMS tracking link. Send
the tracking link by SMS through the outbox and NTF when a guest order is placed, carrying its own long random token
(B09q: no ID is ever a key), and test that a guessed token or the order's id answers 404.
CR-039 (owner, 2026-11-17, F10f), when the shop opens: the shop sells a product in more than one unit, each at its own
price (the crate and the single egg). ProductDetail.sellingUnits and CatalogueItem.sellingUnits, saleUom first, each
priced by its own entry and never derived; CartLineAdd.uom (absent means saleUom), kept on the cart line, priced by it
at checkout and placement, with stock reserved in the base unit; a crate and a single egg of one product are two cart
lines. Test-first with exact pesewas.
Returns of eggs (owner, 2026-11-18, ORD, test-first with exact pesewas): a return is refunded at the price actually
paid on that sale line, never the current price list. Part of a crate returned as single eggs (five cracked eggs) is
refunded pro rata at the crate's price per egg, never at the single-egg price, with the running-total rounding of the egg
cost rule (ADR-0075, half-up, never half-to-even): each return's refund is round(paid x cumulative returned / per crate)
less round(paid x previously returned / per crate), so the pieces always add up. Tests: a GH₵55.00 crate (5,500 pesewas)
with five eggs returned refunds exactly 917 (5,500 x 5 / 30 = 916.67, half-up); a crate returned one egg at a time, all 30,
refunds exactly 5,500 in total, never more; a mutation using the single-egg price, or rounding each egg on its own, turns a
test red. Lane A's B09b continued 2 adds to createReturn's description that a line is returned in its sold unit; B11
extends it to a part of a crate returned as single eggs.
The owner, 2026-11-19 (from the frontend's F11; the numbers checked on the frontend's main at 5242161):
- CR-056: grant B11's permissions in the seed (the Storekeeper's and the Manager's picking grants are B11's, A-335). A Driver sees and records only their own runs and may upload
  proof-of-delivery photographs only; a Storekeeper picks and packs; a Manager plans runs and dispatches. Each grant
  gets a wrong-role refusal test and an other-driver's-run refusal test.
- CR-057: the driver hands delivery cash in at a till shift. Add the operation: the till records each collection
  handed in, against the driver's run, and the driver variance report shows anything short. It is never typed in as
  loose cash. The cash goes only onto the receiving cashier's own open shift, through PAY's TillShiftCheck (ADR-0077),
  and each collection is handed in exactly once. Test it with exact pesewas, including a short hand-in. POS is lane
  A's: the parent session gives B11 leave for this one additive POS operation and its tests, keeping lane A's till-cash
  rules unchanged.
- CR-053: built in B11.
- CR-054: built in B11 (points 2 and 3: proposeShortPick and SubstitutionCreate.uom); point 1, cracked eggs on the
  pick, is this phase's.
- CR-055: recording a part delivery.
- The part-crate return rule above stands.
UAT scenario 2's rule for a partial dispatch (B10 continued 5, A-331 (b), open with the owner): a delivery fee is charged
once, on the first dispatch of an order, never again on a later one; test it with exact pesewas (steps 2.12 and 2.13),
and finish scenario 2's dry run from step 2.12, recording every difference.
Stop at the gate and write docs/sessions/B11b-dispatch-delivery.md.
```

## B10 continued 6 — Margin over the selling price, a possible staff acceptance by address and browser, and the Storekeeper's order read

Branch `b10c6-margin-staff-acceptance-storekeeper`. Report `docs/sessions/B10c6-margin-staff-acceptance-storekeeper.md`. Inserted by the owner's decisions of 2026-11-23 (ADR-0026 Amendments), lane B, after B11 continued and before B11 continued 2. **Built (A-342 to A-344, migrations 0307 to 0310, contract 2.29.0); BL-107 left in the backlog (the counter sale's reason check is in lane A's `sale-posting.ts`).** Gate: every margin the system shows or stores is (price less cost) over price, and anything worked over cost is named markup, with UAT scenario 2's 30.75 and 30.77 percent coming out exactly and a quote that passed the old floor but fails the new one needing approval; a quote decided through its link from the address of a staff session active in the last 24 hours, by the application clock, is flagged as a possible staff acceptance naming the staff, never blocked, and nothing in QUO reads a staff cookie; the Storekeeper reads the orders of their own branch (lines, quantities and delivery details, never a payment, credit or price total) through their own narrower read, another branch's order answering 404, and still cannot call the full order read; every write refuses the wrong role.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md, and "Two lanes" below.
List docs/sessions/ and read only the most recent report (docs/sessions/B11b-dispatch-delivery.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read FR-QUO-003 and FR-QUO-005 of the QUO block of docs/SRS.md (nothing else from the SRS),
docs/data-model/quo.md and ord.md, the QUO, ORD and IAM cards in docs/MODULE_BOUNDARIES.md, ADR-0017, ADR-0035,
ADR-0067 and ADR-0087, abuse case 40 in docs/security/THREAT_MODEL.md, scenario 2 of docs/UAT.md, and A-309, A-325 and
A-335 in docs/ASSUMPTIONS.md. Load hakorem-money and hakorem-pricing for the margin, hakorem-security-review for the
staff acceptance and the Storekeeper's read. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B10 continued 6 only, on branch b10c6-margin-staff-acceptance-storekeeper from main, test-first:
1. Margin over the selling price (the owner, 2026-11-23, UAT scenario 2): margin is (price less cost) divided by price;
   anything worked over cost is markup and must be named markup. Sweep the code, the contract, the data model docs and
   the UAT script for every margin figure, floor, field, column and label; compute margin correctly or keep the figure
   and name it markup. The margin floor is a margin over price: say what each stored or seeded floor means and what was
   done, conservatively (a quote that passed the old check but fails the new one needs approval), never converting a
   stored value silently. Half-up once, exact integers, basis points where the code already uses them; scenario 2's
   30.75 and 30.77 percent come out exactly. A renamed field keeps its old name, deprecated with a description saying
   it is markup, LOUD; never change what an existing field means silently.
2. A possible staff acceptance (the owner, 2026-11-23, A-325): never widen the staff session cookie's scope; staff
   cookies stay host-only on the console, and nothing in QUO reads one (remove A-325 (c)'s route through IAM's
   AuthenticationService). A decision through a link keeps its address and user agent; QUO asks IAM, through one new
   additive read on IAM's public interface (lane A's module: leave for exactly that, and any additive column IAM needs
   to record a session's address and browser), which staff sessions were active from the same address in the last 24
   hours by the application clock (ADR-0067), comparing their browser with the decision's; a match is flagged as a
   possible staff acceptance naming the staff, and it flags, never blocks. Tests: the same address and browser within
   24 hours flagged; the same address outside 24 hours, or another address, not flagged; the same address with
   another browser as the rule records; no staff cookie read anywhere. Update abuse case 40 and A-325; any contract
   change LOUD.
3. The Storekeeper's order read (the owner, 2026-11-23, A-335): the Storekeeper reads orders at their own branch only:
   lines, quantities and delivery details, never payment, credit, price totals or the credit check. Its own narrower
   operation under its own permission, authorised in the application layer (ADR-0035), never `ord.order.read` with
   fields dropped in a controller. Tests: another branch's order 404; no payment or credit field present; the
   Storekeeper still refused the full order read. Mark A-335 decided.
4. If it fits, BL-107: ORD refuses the server-only reason `OFFLINE_PACK_PRICE` on an online sale or override, with a
   wrong-path test; otherwise leave it in BL-107 and say so.
Records only, not built here: A-337 approved with the owner's addition, A-338 approved (a guest's order gets a receipt)
with dispatch on credit terms no longer deferred, A-339 to A-341 and ADR-0092 approved; B11 continued 2's opener carries
the work.
Stop at the gate and write docs/sessions/B10c6-margin-staff-acceptance-storekeeper.md.
```

## B11 continued 2 — The driver's run and cash, failures, partial dispatch, returns of part of a crate and notifications

Branch `b11c-driver-run-returns-notifications`. Report `docs/sessions/B11c-driver-run-returns-notifications.md`. Inserted by B11 continued (A-341, ADR-0026 Amendments); the owner's decisions of 2026-11-23 added below. **Built, then split after its first sub-domain (A-345, A-346, contract 2.31.0): the driver's cash handed in at a till shift (CR-057: `handInDriverCash` on the receiving cashier's own open shift, every collection once, the count onto the shift and counted at its close, a short count short on the driver variance report, ◆ `del.DriverCashRemitted`), the driver's own cash summary and the driver variance report. The rest is B11 continued 3, below.** Gate: the driver's cash is handed in once at a till shift through the receiving cashier's own open shift and a short hand-in shows on the driver variance report; a run closes only when every item on the van is delivered, returned to stock or written off with a reason, anything unaccounted for on the driver variance report; an order on credit terms is credit-checked at dispatch and invoiced on the quantities actually dispatched; part of a crate returned as single eggs is refunded pro rata with the pieces adding up; the outbox's customer messages (dispatch, on the way, delivered, the receipt SMS and the tracking SMS) are sent, each once. Split again at a sub-domain boundary (the driver's run and cash, then returns, then notifications) if the context will not reach the gate; splitting early is better than late.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B10c6-margin-staff-acceptance-storekeeper.md),
and the "Deferred" section of docs/sessions/B11b-dispatch-delivery.md (B11 continued, which this phase continues).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (fulfilment), DEL and NTF requirement blocks of docs/SRS.md (nothing else
from the SRS), docs/data-model/ord.md, del.md and ntf.md, the ORD, DEL, NTF and PAY cards in
docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0021, ADR-0026 (the abandoned-cart assignment), ADR-0074 (a link
sent by message gets its own token from the sending worker, never one stored in the outbox), ADR-0075 (the egg cost
rule's running-total rounding), ADR-0077 (cash through a till only through its open shift), ADR-0091 and ADR-0092 (dispatch
loads the vehicle; the driver's cash is a payment held by the driver), and the abuse cases 6, 43 and 44 in
docs/security/THREAT_MODEL.md. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 continued 2 only, on branch b11c-driver-run-returns-notifications. B11 built picking and packing (2.25.0,
A-332 to A-336); B11 continued built dispatch of a whole delivery order (the document on the weighed quantity, the
deposits allocated, a lighter total refunded, the cash due fixed, the goods onto the vehicle), the delivery, the driver's
own reads and the proof with the cash collected held by the driver on 1020 (2.27.0, A-337 to A-341, ADR-0092): build on
them, never again. The rest, in this order:
1. The driver's run and cash. Routes (createRoute, getRoute, listRoutes, reorderRouteStops, startRoute, getMyRoute; CR-057
   point 2, what a driver with no run gets), the drivers' list for dispatch (CR-056 item 4) and `del.route.*` for the
   Manager and the Owner; assignDelivery and reassignment, audited (FR-DEL-004); markOnTheWay; recordFailedDelivery,
   returnDeliveryToStock (from the vehicle to the returns hold, with the credit note and refund as applicable),
   rescheduleDelivery and cancelDelivery; delivery slot booking against capacity under a row lock, zone cut-offs and
   rescheduling (FR-DEL-001 to FR-DEL-003; the slot table and generation exist from B7, ADR-0026); CR-055, a part
   delivery (`ProofOfDeliveryCreate.lines` and `returnedReasonCode`: the rest back to stock or kept for a reattempt,
   the document credited for what came back, the cash due fixed again); the driver's offline sync (syncDriverEvents,
   idempotent by client id, CR-057 point 3: a DUPLICATE answers the first outcome); the driver's cash summary and the
   driver cash reconciliation by someone else (FR-DEL-010, 6900 for a variance, `DRIVER_VARIANCE` for B12); CR-057, the
   hand-in at a till shift: the parent session gives leave for one additive POS operation and its tests, which takes
   the cash only through the existing deciding function (tillTakesCash, ADR-0077 with the owner's late-entry amendment)
   onto the receiving cashier's own open shift, never a second cash path, each collection (a `pay.payment` held by the
   driver) handed in exactly once, its cash counted at that shift's close (A-212 (a)); test it with exact pesewas,
   including a short hand-in. Lane A's payInvoiceAtTill (#124, A-285 (g)) is the nearest pattern: reuse its shift check,
   never copy it. PAY's `Payment.driver` (BL-096). Partial fulfilment and backorders (FR-ORD-012) with the delivery fee
   once, on the first dispatch, never again (UAT scenario 2's rule, A-331 (b), steps 2.12 and 2.13, test with exact
   pesewas); an order on account dispatched with its due date from the customer's terms (WHL, through a port: ORD sits
   below WHL; A-338 (a)); collectFulfilment (a collection order handed over and paid at the till); the checkout's
   store-credit choice for a lighter total (ADR-0021, A-338 (c)); a delivered order completed once later settled
   (BL-097); cracked eggs written off on the pick (CR-054 point 1, through INV's adjustment path and its approval).
2. Returns of eggs (owner, 2026-11-18, ORD, test-first with exact pesewas): a return is refunded at the price actually
   paid on that sale line, never the current price list. Part of a crate returned as single eggs (five cracked eggs) is
   refunded pro rata at the crate's price per egg, never at the single-egg price, with the running-total rounding of the
   egg cost rule (ADR-0075, half-up, never half-to-even): each return's refund is round(paid x cumulative returned / per
   crate) less round(paid x previously returned / per crate), so the pieces always add up. Tests by SQL: a GH₵55.00 crate
   (5,500 pesewas) with five eggs returned refunds exactly 917 (5,500 x 5 / 30 = 916.67, half-up); a crate returned one
   egg at a time, all 30, refunds exactly 5,500 in total, never more; a mutation using the single-egg price, or rounding
   each egg on its own, turns a test red. Lane A's B09b continued 2 adds to createReturn's description that a line is
   returned in its sold unit; extend it to a part of a crate returned as single eggs.
3. Notifications (NTF): through the outbox (SMS, WhatsApp, email, in-app) with templates, triggers, preferences, opt-out,
   quiet hours, the message log and retry: the customer's messages from `ord.OrderDispatched` (one, with the weights and
   the final total, FR-ORD-011), the on-the-way and delivered messages (FR-DEL-012, once per event and recipient),
   abandoned-cart messaging (ADR-0026), the death report sent back by the malware scan (B06r, A-175: liv.MortalityReturned
   names the reporter and the reason), the document sends (ADR-0062, A-204: sendBillingDocument and sendStatement, 202
   through the outbox, a bil.reprint_log row with the channel, the archived bytes or a lasting link, never a new
   document; the remittance advice from pur.SupplierRemittanceReady, once per payment; a send reaches only the document's
   own customer or supplier and a failed send is retried without a second archive row), CR-033 point 3 (the receipt SMS
   once when a counter sale with customerPhone syncs, with a fresh server-made token for a sale whose till token was
   refused, ADR-0074; the refused till token still opens nothing), and the guest's SMS tracking link with its own long
   random token (a guessed token or the order's id answers 404). CR-039 at the shop (the crate and the single egg, each
   at its own price; CartLineAdd.uom; test-first with exact pesewas).
Run steps 1.11 to 1.16 of docs/UAT.md, the driver case in scenario 5 and scenario 2 from step 2.12 as a dry run and
record every difference. CR-056's Storekeeper order read was built in B10 continued 6 (A-335 decided, the owner
2026-11-23): its own narrower read, never `ord.order.read`.
The owner, 2026-11-23 (decisions 1 and 2, on A-337 and A-338):
- A-337 is approved, plus: a run cannot be closed while goods remain on the van. Every item is delivered, returned to
  stock or written off with a reason, and anything unaccounted for goes on the driver variance report. Test the refusal
  to close a run with goods still on the van, each of the three ways out, and the variance line.
- A-338: a guest's order gets a receipt: approved. Dispatch on credit terms is NOT deferred past launch: wholesale
  credit buyers are the main delivery customers. Build it here: the credit check runs at dispatch (WHL's credit control
  through a port, ORD sitting below WHL), and the invoice is issued from the quantities actually dispatched, with its
  due date from the customer's terms; remove `CREDIT_DISPATCH_NOT_AVAILABLE` LOUD.
The owner, 2026-11-23 (from the frontend's F12 and F10n, with notifications): list the message templates so a reminder
level picks one instead of typing a code, and record each reminder's delivery per channel (sent, delivered, failed), so
a failed reminder shows as failed.
For B12's reused photographs (the owner, 2026-11-23): `platform.stored_file` already keeps each upload's SHA-256; record
on the proof of delivery whether its photograph or signature matches an earlier upload (as liv.MortalityPhotoReused
does for a death photograph) and publish it for the exception report. If this phase does not, B12 must; say which in the
report.
Stop at the gate and write docs/sessions/B11c-driver-run-returns-notifications.md.
```

## B11 continued 3 — The driver's run, failures, partial dispatch, returns of part of a crate and notifications

Branch `b11c3-driver-run-failures-returns-notifications`. Report `docs/sessions/B11c3-driver-run-failures-returns-notifications.md`. Inserted by B11 continued 2 (A-346, ADR-0026 Amendments). **Built, then split after its first sub-domain (A-347, A-348, contract 2.32.0): the driver's run (createRoute, getRoute, listRoutes, reorderRouteStops, startRoute, completeRoute, getMyRoute with 404 for no run, listDrivers; markOnTheWay; recordFailedDelivery) and its close rule (nothing on the van, nothing held, the hand-ins recorded against the run). The rest is B11 continued 4, below.**, which built the driver's cash (the hand-in at a till shift and the driver variance report, A-345, contract 2.31.0). Gate: a run closes only when every item on the van is delivered, returned to stock or written off with a reason, anything unaccounted for on the driver variance report, and the run's hand-in is recorded against it; an order on credit terms is credit-checked at dispatch and invoiced on the quantities actually dispatched; part of a crate returned as single eggs is refunded pro rata with the pieces adding up; the outbox's customer messages (dispatch, on the way, delivered, the receipt SMS and the tracking SMS) are sent, each once. Split again at a sub-domain boundary (the run and failures with partial and credit dispatch, then returns, then notifications) if the context will not reach the gate; splitting early is better than late.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B11c-driver-run-returns-notifications.md, B11 continued 2,
which this phase continues), and the "Deferred" section of docs/sessions/B11b-dispatch-delivery.md (B11 continued).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (fulfilment), DEL and NTF requirement blocks of docs/SRS.md (nothing else
from the SRS), docs/data-model/ord.md, del.md and ntf.md, the ORD, DEL, NTF and PAY cards in
docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0021, ADR-0026 (the abandoned-cart assignment), ADR-0074 (a link
sent by message gets its own token from the sending worker, never one stored in the outbox), ADR-0075 (the egg cost
rule's running-total rounding), ADR-0077 (cash through a till only through its open shift), ADR-0091 and ADR-0092 (dispatch
loads the vehicle; the driver's cash is a payment held by the driver), and the abuse cases 6, 43 and 44 in
docs/security/THREAT_MODEL.md. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 continued 3 only, on branch b11c3-driver-run-failures-returns-notifications. B11 built picking and packing (2.25.0,
A-332 to A-336); B11 continued built dispatch of a whole delivery order (the document on the weighed quantity, the
deposits allocated, a lighter total refunded, the cash due fixed, the goods onto the vehicle), the delivery, the driver's
own reads and the proof with the cash collected held by the driver on 1020 (2.27.0, A-337 to A-341, ADR-0092); B11
continued 2 built the driver's cash: `handInDriverCash` (POS, the receiving cashier's own open shift through `OwnOpenShift`
and `tillTakesCash`, every collection the driver holds at the branch handed in once, ◆ `del.DriverCashRemitted`: Dr 1000,
Cr 1020, the difference to 6900), `getMyCashSummary` and the driver variance report (`listDriverCashReconciliations`,
`getDriverCashReconciliation`), 2.31.0, A-345: build on them, never again. The rest, in this order:
1. The driver's run and cash. Routes (createRoute, getRoute, listRoutes, reorderRouteStops, startRoute, getMyRoute; CR-057
   point 2, what a driver with no run gets), the drivers' list for dispatch (CR-056 item 4) and `del.route.*` for the
   Manager and the Owner; assignDelivery and reassignment, audited (FR-DEL-004); markOnTheWay; recordFailedDelivery,
   returnDeliveryToStock (from the vehicle to the returns hold, with the credit note and refund as applicable),
   rescheduleDelivery and cancelDelivery; delivery slot booking against capacity under a row lock, zone cut-offs and
   rescheduling (FR-DEL-001 to FR-DEL-003; the slot table and generation exist from B7, ADR-0026); CR-055, a part
   delivery (`ProofOfDeliveryCreate.lines` and `returnedReasonCode`: the rest back to stock or kept for a reattempt,
   the document credited for what came back, the cash due fixed again); the driver's offline sync (syncDriverEvents,
   idempotent by client id, CR-057 point 3: a DUPLICATE answers the first outcome); the run's hand-in recorded against
   the run (`del.driver_cash_reconciliation` names its route, additive; A-345 (g)). PAY's `Payment.driver` (BL-096). Partial fulfilment and backorders (FR-ORD-012) with the delivery fee
   once, on the first dispatch, never again (UAT scenario 2's rule, A-331 (b), steps 2.12 and 2.13, test with exact
   pesewas); an order on account dispatched with its due date from the customer's terms (WHL, through a port: ORD sits
   below WHL; A-338 (a)); collectFulfilment (a collection order handed over and paid at the till); the checkout's
   store-credit choice for a lighter total (ADR-0021, A-338 (c)); a delivered order completed once later settled
   (BL-097); cracked eggs written off on the pick (CR-054 point 1, through INV's adjustment path and its approval).
2. Returns of eggs (owner, 2026-11-18, ORD, test-first with exact pesewas): a return is refunded at the price actually
   paid on that sale line, never the current price list. Part of a crate returned as single eggs (five cracked eggs) is
   refunded pro rata at the crate's price per egg, never at the single-egg price, with the running-total rounding of the
   egg cost rule (ADR-0075, half-up, never half-to-even): each return's refund is round(paid x cumulative returned / per
   crate) less round(paid x previously returned / per crate), so the pieces always add up. Tests by SQL: a GH₵55.00 crate
   (5,500 pesewas) with five eggs returned refunds exactly 917 (5,500 x 5 / 30 = 916.67, half-up); a crate returned one
   egg at a time, all 30, refunds exactly 5,500 in total, never more; a mutation using the single-egg price, or rounding
   each egg on its own, turns a test red. Lane A's B09b continued 2 adds to createReturn's description that a line is
   returned in its sold unit; extend it to a part of a crate returned as single eggs.
3. Notifications (NTF): through the outbox (SMS, WhatsApp, email, in-app) with templates, triggers, preferences, opt-out,
   quiet hours, the message log and retry: the customer's messages from `ord.OrderDispatched` (one, with the weights and
   the final total, FR-ORD-011), the on-the-way and delivered messages (FR-DEL-012, once per event and recipient),
   abandoned-cart messaging (ADR-0026), the death report sent back by the malware scan (B06r, A-175: liv.MortalityReturned
   names the reporter and the reason), the document sends (ADR-0062, A-204: sendBillingDocument and sendStatement, 202
   through the outbox, a bil.reprint_log row with the channel, the archived bytes or a lasting link, never a new
   document; the remittance advice from pur.SupplierRemittanceReady, once per payment; a send reaches only the document's
   own customer or supplier and a failed send is retried without a second archive row), CR-033 point 3 (the receipt SMS
   once when a counter sale with customerPhone syncs, with a fresh server-made token for a sale whose till token was
   refused, ADR-0074; the refused till token still opens nothing), and the guest's SMS tracking link with its own long
   random token (a guessed token or the order's id answers 404). CR-039 at the shop (the crate and the single egg, each
   at its own price; CartLineAdd.uom; test-first with exact pesewas).
Run steps 1.11 to 1.16 of docs/UAT.md, the driver case in scenario 5 and scenario 2 from step 2.12 as a dry run and
record every difference. CR-056's Storekeeper order read was built in B10 continued 6 (A-335 decided, the owner
2026-11-23): its own narrower read, never `ord.order.read`.
The owner, 2026-11-23 (decisions 1 and 2, on A-337 and A-338):
- A-337 is approved, plus: a run cannot be closed while goods remain on the van. Every item is delivered, returned to
  stock or written off with a reason, and anything unaccounted for goes on the driver variance report. Test the refusal
  to close a run with goods still on the van, each of the three ways out, and the variance line.
- A-338: a guest's order gets a receipt: approved. Dispatch on credit terms is NOT deferred past launch: wholesale
  credit buyers are the main delivery customers. Build it here: the credit check runs at dispatch (WHL's credit control
  through a port, ORD sitting below WHL), and the invoice is issued from the quantities actually dispatched, with its
  due date from the customer's terms; remove `CREDIT_DISPATCH_NOT_AVAILABLE` LOUD.
The owner, 2026-11-23 (from the frontend's F12 and F10n, with notifications): list the message templates so a reminder
level picks one instead of typing a code, and record each reminder's delivery per channel (sent, delivered, failed), so
a failed reminder shows as failed.
For B12's reused photographs (the owner, 2026-11-23): `platform.stored_file` already keeps each upload's SHA-256; record
on the proof of delivery whether its photograph or signature matches an earlier upload (as liv.MortalityPhotoReused
does for a death photograph) and publish it for the exception report. If this phase does not, B12 must; say which in the
report.
Stop at the gate and write docs/sessions/B11c3-driver-run-failures-returns-notifications.md.
```

## B11 continued 4 — Returns to stock and write-offs from the van, the rest of dispatch, returns of part of a crate and notifications

Branch `b11c4-returns-dispatch-notifications`. Report `docs/sessions/B11c4-returns-dispatch-notifications.md`. Inserted by B11 continued 3 (A-348, ADR-0026 Amendments). **Built, then split after the van's two other ways out (A-360, A-361, contract 2.33.0): `returnDeliveryToStock`, `writeOffDelivery` (`WRITTEN_OFF`) and the driver variance report's goods line (`listDriverGoodsVariances`); a run closes only with every item delivered, returned to stock or written off. The rest is B11 continued 5, below.**, which built the driver's run and its close rule (contract 2.32.0, A-347). Gate: every item on the van leaves it delivered, returned to stock or written off with a reason, the unaccounted on the driver variance report, and a run with goods aboard is still refused its close; an order on credit terms is credit-checked at dispatch and invoiced on the quantities actually dispatched; part of a crate returned as single eggs is refunded pro rata with the pieces adding up; the outbox's customer messages (dispatch, on the way, delivered, the receipt SMS and the tracking SMS) are sent, each once. Split again at a sub-domain boundary (the van's ways out with the rest of delivery and dispatch, then returns, then notifications) if the context will not reach the gate; splitting early is better than late.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B11c3-driver-run-failures-returns-notifications.md,
B11 continued 3, which this phase continues), and the "Deferred" section of docs/sessions/B11b-dispatch-delivery.md (B11 continued).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (fulfilment), DEL and NTF requirement blocks of docs/SRS.md (nothing else
from the SRS), docs/data-model/ord.md, del.md and ntf.md, the ORD, DEL, NTF and PAY cards in
docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0021, ADR-0026 (the abandoned-cart assignment), ADR-0074 (a link
sent by message gets its own token from the sending worker, never one stored in the outbox), ADR-0075 (the egg cost
rule's running-total rounding), ADR-0077 (cash through a till only through its open shift), ADR-0091 and ADR-0092 (dispatch
loads the vehicle; the driver's cash is a payment held by the driver), and the abuse cases 6, 43, 44 and 48 in
docs/security/THREAT_MODEL.md. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 continued 4 only, on branch b11c4-returns-dispatch-notifications. B11 built picking and packing (2.25.0);
B11 continued built dispatch of a whole delivery order and the proof with the cash held by the driver (2.27.0, ADR-0092);
B11 continued 2 built the driver's cash handed in at a till shift (`handInDriverCash`, the variance report, 2.31.0,
A-345); B11 continued 3 built the driver's run (`createRoute` to `completeRoute`, `getMyRoute` 404 with no run,
`listDrivers`, `markOnTheWay`, `recordFailedDelivery`; a run closed only when every stop is DELIVERED or RETURNED and
no collection on it is held, the hand-ins recorded against it by the database; 2.32.0, A-347): build on them, never
again. The rest, in this order:
1. The van's two other ways out and the rest of delivery and dispatch. `returnDeliveryToStock` (the Manager, a FAILED
   delivery: from the vehicle to the returns hold, not sellable until inspected; the order RETURNED; the document
   credited for what came back and what was paid refunded or kept as store credit, as applicable, through BIL's and
   PAY's existing paths and their approvals); a write-off from the van with a reason (goods spoiled, damaged or
   unaccounted for, through INV's adjustment path and its approval; the delivery leaves the van; `leftTheVan` and
   `ck_route_closed` take it), anything unaccounted for on the driver variance report as its own line (the owner,
   2026-11-23: test the refusal to close with goods aboard, each of the three ways out, and the variance line; a write-off
   never takes the van below zero); assignDelivery and reassignment, audited (FR-DEL-004; a delivery on a live run keeps
   its driver and van, `ck_delivery_route`); rescheduleDelivery (a reattempt: FAILED back to ASSIGNED, the order
   DISPATCHED again) and cancelDelivery; delivery slot booking against capacity under a row lock, zone cut-offs and
   rescheduling (FR-DEL-001 to FR-DEL-003; `RouteStopDelivery`'s slot times then filled); CR-055, a part delivery
   (`ProofOfDeliveryCreate.lines` and `returnedReasonCode`: the rest back to stock or kept for a reattempt, the document
   credited for what came back, the cash due fixed again); the driver's offline sync (syncDriverEvents, idempotent by
   client id, CR-057 point 3: a DUPLICATE answers the first outcome). PAY's `Payment.driver` (BL-096). Partial
   fulfilment and backorders (FR-ORD-012) with the delivery fee once, on the first dispatch, never again (UAT scenario
   2's rule, A-331 (b), approved by the owner 2026-11-23, steps 2.12 and 2.13, test with exact pesewas): a later dispatch
   the farm makes to complete a short or part order carries no fee. The owner, 2026-11-23: a delivery the customer asks
   for as an extra is a separate, explicit fee line, added by staff who hold its permission (a new permission, granted
   by migration, its wrong-role test), never inferred from a second dispatch; test-first with exact pesewas, on the
   dispatch's document and its total; an order on account dispatched with its due date
   from the customer's terms (the owner, 2026-11-23: the credit check runs at dispatch, WHL's credit control through a
   port, ORD sitting below WHL, and the invoice is issued from the quantities actually dispatched; remove
   `CREDIT_DISPATCH_NOT_AVAILABLE` LOUD); collectFulfilment (a collection order handed over and paid at the till); the
   checkout's store-credit choice for a lighter total (ADR-0021, A-338 (c)); a delivered order completed once later
   settled (BL-097); cracked eggs written off on the pick (CR-054 point 1, through INV's adjustment path and its approval).
2. Returns of eggs (owner, 2026-11-18, ORD, test-first with exact pesewas): a return is refunded at the price actually
   paid on that sale line, never the current price list. Part of a crate returned as single eggs (five cracked eggs) is
   refunded pro rata at the crate's price per egg, never at the single-egg price, with the running-total rounding of the
   egg cost rule (ADR-0075, half-up, never half-to-even): each return's refund is round(paid x cumulative returned / per
   crate) less round(paid x previously returned / per crate), so the pieces always add up. Tests by SQL: a GH₵55.00 crate
   (5,500 pesewas) with five eggs returned refunds exactly 917 (5,500 x 5 / 30 = 916.67, half-up); a crate returned one
   egg at a time, all 30, refunds exactly 5,500 in total, never more; a mutation using the single-egg price, or rounding
   each egg on its own, turns a test red. Extend createReturn's description to a part of a crate returned as single eggs.
3. Notifications (NTF): through the outbox (SMS, WhatsApp, email, in-app) with templates, triggers, preferences, opt-out,
   quiet hours, the message log and retry: the customer's messages from `ord.OrderDispatched` (one, with the weights and
   the final total, FR-ORD-011), the on-the-way (`del.DeliveryOnTheWay`, already in the outbox from 2.32.0) and delivered
   messages (FR-DEL-012, once per event and recipient), abandoned-cart messaging (ADR-0026), the death report sent back
   by the malware scan (B06r, A-175: liv.MortalityReturned names the reporter and the reason), the document sends
   (ADR-0062, A-204: sendBillingDocument and sendStatement, 202 through the outbox, a bil.reprint_log row with the
   channel, the archived bytes or a lasting link, never a new document; the remittance advice from
   pur.SupplierRemittanceReady, once per payment; a send reaches only the document's own customer or supplier and a
   failed send is retried without a second archive row), CR-033 point 3 (the receipt SMS once when a counter sale with
   customerPhone syncs, with a fresh server-made token for a sale whose till token was refused, ADR-0074; the refused
   till token still opens nothing), and the guest's SMS tracking link with its own long random token (a guessed token or
   the order's id answers 404). The owner, 2026-11-23 (from the frontend's F12 and F10n): list the message templates so a
   reminder level picks one instead of typing a code, and record each reminder's delivery per channel (sent, delivered,
   failed), so a failed reminder shows as failed. CR-039 at the shop (the crate and the single egg, each at its own
   price; CartLineAdd.uom; test-first with exact pesewas).
Run steps 1.11 to 1.16 of docs/UAT.md, the driver case in scenario 5 and scenario 2 from step 2.12 as a dry run and
record every difference.
For B12's reused photographs (the owner, 2026-11-23): `platform.stored_file` already keeps each upload's SHA-256; record
on the proof of delivery whether its photograph or signature matches an earlier upload (as liv.MortalityPhotoReused
does for a death photograph) and publish it for the exception report. If this phase does not, B12 must; say which in the
report.
Stop at the gate and write docs/sessions/B11c4-returns-dispatch-notifications.md.
```

## B11 continued 5 — The rest of delivery and dispatch, returns of part of a crate and notifications

Branch `b11c5-dispatch-returns-notifications`. Report `docs/sessions/B11c5-dispatch-returns-notifications.md`. Inserted by B11 continued 4 (A-361, ADR-0026 Amendments). **Built, then split after reassignment and slot booking (A-362, A-363, contract 2.34.0): `assignDelivery` (the goods following van to van), `rescheduleDelivery` (a slot booked under its row lock against capacity and the zone's cut-off) and the reattempt of a failed delivery. The rest is B11 continued 6, below.** It was inserted by B11 continued 4, which built the van's two other ways out (return to stock and write-off with a reason, the unaccounted on the driver variance report; contract 2.33.0, A-360). Gate: a failed delivery is reattempted, reassigned or cancelled and a part delivery credits what came back; partial dispatch charges the fee once and an extra delivery is its own fee line; an order on credit terms is credit-checked at dispatch and invoiced on the quantities actually dispatched; part of a crate returned as single eggs is refunded pro rata with the pieces adding up; the outbox's customer messages (dispatch, on the way, delivered, the receipt SMS and the tracking SMS) are sent, each once. Split again at a sub-domain boundary (the rest of delivery and dispatch, then returns, then notifications) if the context will not reach the gate; splitting early is better than late.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B11c4-returns-dispatch-notifications.md,
B11 continued 4, which this phase continues), and the "Deferred" section of docs/sessions/B11b-dispatch-delivery.md (B11 continued).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (fulfilment), DEL and NTF requirement blocks of docs/SRS.md (nothing else
from the SRS), docs/data-model/ord.md, del.md and ntf.md, the ORD, DEL, NTF and PAY cards in
docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0021, ADR-0026 (the abandoned-cart assignment), ADR-0074 (a link
sent by message gets its own token from the sending worker, never one stored in the outbox), ADR-0075 (the egg cost
rule's running-total rounding), ADR-0077 (cash through a till only through its open shift), ADR-0091 and ADR-0092 (dispatch
loads the vehicle; the driver's cash is a payment held by the driver), and the abuse cases 6, 43, 44 and 48 in
docs/security/THREAT_MODEL.md. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 continued 5 only, on branch b11c5-dispatch-returns-notifications. B11 built picking and packing (2.25.0);
B11 continued built dispatch of a whole delivery order and the proof with the cash held by the driver (2.27.0, ADR-0092);
B11 continued 2 built the driver's cash handed in at a till shift (`handInDriverCash`, the variance report, 2.31.0,
A-345); B11 continued 3 built the driver's run (`createRoute` to `completeRoute`, `getMyRoute` 404 with no run,
`listDrivers`, `markOnTheWay`, `recordFailedDelivery`; a run closed only when every stop is DELIVERED or RETURNED and
no collection on it is held, the hand-ins recorded against it by the database; 2.32.0, A-347); B11 continued 4 built
the van's two other ways out (`returnDeliveryToStock` and `writeOffDelivery`, a FAILED delivery only, through INV's
adjustment and its approval, the whole document credited through `CREDIT_NOTE` and the refund through `REFUND` once it
is issued, `WRITTEN_OFF`, `listDriverGoodsVariances`; 2.33.0, A-360): build on them, never again. The rest, in this order:
1. The rest of delivery and dispatch: assignDelivery and reassignment, audited (FR-DEL-004; a delivery on a live run keeps
   its driver and van, `ck_delivery_route`); rescheduleDelivery (a reattempt: FAILED back to ASSIGNED, the order
   DISPATCHED again) and cancelDelivery; delivery slot booking against capacity under a row lock, zone cut-offs and
   rescheduling (FR-DEL-001 to FR-DEL-003; `RouteStopDelivery`'s slot times then filled); CR-055, a part delivery
   (`ProofOfDeliveryCreate.lines` and `returnedReasonCode`: the rest back to stock or kept for a reattempt, the document
   credited for what came back, the cash due fixed again); the driver's offline sync (syncDriverEvents, idempotent by
   client id, CR-057 point 3: a DUPLICATE answers the first outcome). PAY's `Payment.driver` (BL-096). Partial
   fulfilment and backorders (FR-ORD-012) with the delivery fee once, on the first dispatch, never again (UAT scenario
   2's rule, A-331 (b), approved by the owner 2026-11-23, steps 2.12 and 2.13, test with exact pesewas): a later dispatch
   the farm makes to complete a short or part order carries no fee. The owner, 2026-11-23: a delivery the customer asks
   for as an extra is a separate, explicit fee line, added by staff who hold its permission (a new permission, granted
   by migration, its wrong-role test), never inferred from a second dispatch; test-first with exact pesewas, on the
   dispatch's document and its total; an order on account dispatched with its due date
   from the customer's terms (the owner, 2026-11-23: the credit check runs at dispatch, WHL's credit control through a
   port, ORD sitting below WHL, and the invoice is issued from the quantities actually dispatched; remove
   `CREDIT_DISPATCH_NOT_AVAILABLE` LOUD); collectFulfilment (a collection order handed over and paid at the till); the
   checkout's store-credit choice for a lighter total (ADR-0021, A-338 (c)); a delivered order completed once later
   settled (BL-097); cracked eggs written off on the pick (CR-054 point 1, through INV's adjustment path and its approval).
2. Returns of eggs (owner, 2026-11-18, ORD, test-first with exact pesewas): a return is refunded at the price actually
   paid on that sale line, never the current price list. Part of a crate returned as single eggs (five cracked eggs) is
   refunded pro rata at the crate's price per egg, never at the single-egg price, with the running-total rounding of the
   egg cost rule (ADR-0075, half-up, never half-to-even): each return's refund is round(paid x cumulative returned / per
   crate) less round(paid x previously returned / per crate), so the pieces always add up. Tests by SQL: a GH₵55.00 crate
   (5,500 pesewas) with five eggs returned refunds exactly 917 (5,500 x 5 / 30 = 916.67, half-up); a crate returned one
   egg at a time, all 30, refunds exactly 5,500 in total, never more; a mutation using the single-egg price, or rounding
   each egg on its own, turns a test red. Extend createReturn's description to a part of a crate returned as single eggs.
3. Notifications (NTF): through the outbox (SMS, WhatsApp, email, in-app) with templates, triggers, preferences, opt-out,
   quiet hours, the message log and retry: the customer's messages from `ord.OrderDispatched` (one, with the weights and
   the final total, FR-ORD-011), the on-the-way (`del.DeliveryOnTheWay`, already in the outbox from 2.32.0) and delivered
   messages (FR-DEL-012, once per event and recipient), abandoned-cart messaging (ADR-0026), the death report sent back
   by the malware scan (B06r, A-175: liv.MortalityReturned names the reporter and the reason), the document sends
   (ADR-0062, A-204: sendBillingDocument and sendStatement, 202 through the outbox, a bil.reprint_log row with the
   channel, the archived bytes or a lasting link, never a new document; the remittance advice from
   pur.SupplierRemittanceReady, once per payment; a send reaches only the document's own customer or supplier and a
   failed send is retried without a second archive row), CR-033 point 3 (the receipt SMS once when a counter sale with
   customerPhone syncs, with a fresh server-made token for a sale whose till token was refused, ADR-0074; the refused
   till token still opens nothing), and the guest's SMS tracking link with its own long random token (a guessed token or
   the order's id answers 404). The owner, 2026-11-23 (from the frontend's F12 and F10n): list the message templates so a
   reminder level picks one instead of typing a code, and record each reminder's delivery per channel (sent, delivered,
   failed), so a failed reminder shows as failed. CR-039 at the shop (the crate and the single egg, each at its own
   price; CartLineAdd.uom; test-first with exact pesewas).
Run steps 1.11 to 1.16 of docs/UAT.md, the driver case in scenario 5 and scenario 2 from step 2.12 as a dry run and
record every difference.
For B12's reused photographs (the owner, 2026-11-23): `platform.stored_file` already keeps each upload's SHA-256; record
on the proof of delivery whether its photograph or signature matches an earlier upload (as liv.MortalityPhotoReused
does for a death photograph) and publish it for the exception report. If this phase does not, B12 must; say which in the
report.
Stop at the gate and write docs/sessions/B11c5-dispatch-returns-notifications.md.
```

## B11 continued 6 — The rest of dispatch, returns of part of a crate and notifications

Branch `b11c6-dispatch-returns-notifications`. Report `docs/sessions/B11c6-dispatch-returns-notifications.md`. Inserted by B11 continued 5 (A-363, ADR-0026 Amendments). **Built, then split after the van's last ways and the driver's queue (A-364, A-365, ADR-0093, contract 2.35.0): `cancelDelivery` (a dispatched delivery cancelled before it leaves, through the delivery return), CR-055 (a part delivery credited at the door, the cash due standing), `syncDriverEvents` (CR-057 point 3) and CR-063 (`listShiftDriverCashHolders`). The rest is B11 continued 7, below.** It was inserted by B11 continued 5, which built reassignment, slot booking and the reattempt (contract 2.34.0, A-362). Gate: a dispatched delivery is cancelled and a part delivery credits what came back; partial dispatch charges the fee once and an extra delivery is its own fee line; an order on credit terms is credit-checked at dispatch and invoiced on the quantities actually dispatched; part of a crate returned as single eggs is refunded pro rata with the pieces adding up; the outbox's customer messages (dispatch, on the way, delivered, rescheduled, the receipt SMS and the tracking SMS) are sent, each once. Split again at a sub-domain boundary (the rest of dispatch, then returns, then notifications) if the context will not reach the gate; splitting early is better than late.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B11c5-dispatch-returns-notifications.md,
B11 continued 5, which this phase continues), and the "Deferred" section of docs/sessions/B11b-dispatch-delivery.md (B11 continued).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (fulfilment), DEL and NTF requirement blocks of docs/SRS.md (nothing else
from the SRS), docs/data-model/ord.md, del.md and ntf.md, the ORD, DEL, NTF and PAY cards in
docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0021, ADR-0026 (the abandoned-cart assignment), ADR-0074 (a link
sent by message gets its own token from the sending worker, never one stored in the outbox), ADR-0075 (the egg cost
rule's running-total rounding), ADR-0077 (cash through a till only through its open shift), ADR-0091 and ADR-0092 (dispatch
loads the vehicle; the driver's cash is a payment held by the driver), and the abuse cases 6, 43, 44 and 48 in
docs/security/THREAT_MODEL.md. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 continued 6 only, on branch b11c6-dispatch-returns-notifications. B11 built picking and packing (2.25.0);
B11 continued built dispatch of a whole delivery order and the proof with the cash held by the driver (2.27.0, ADR-0092);
B11 continued 2 built the driver's cash handed in at a till shift (`handInDriverCash`, the variance report, 2.31.0,
A-345); B11 continued 3 built the driver's run (`createRoute` to `completeRoute`, `getMyRoute` 404 with no run,
`listDrivers`, `markOnTheWay`, `recordFailedDelivery`; a run closed only when every stop is DELIVERED or RETURNED and
no collection on it is held, the hand-ins recorded against it by the database; 2.32.0, A-347); B11 continued 4 built
the van's two other ways out (`returnDeliveryToStock` and `writeOffDelivery`, a FAILED delivery only, through INV's
adjustment and its approval, the whole document credited through `CREDIT_NOTE` and the refund through `REFUND` once it
is issued, `WRITTEN_OFF`, `listDriverGoodsVariances`; 2.33.0, A-360); B11 continued 5 built reassignment and slot
booking (`assignDelivery` with the goods following van to van, never on a live run; `rescheduleDelivery` under the slot's
row lock against capacity and the zone's cut-off, the counts the database's; a FAILED delivery rescheduled is the
reattempt, the order DISPATCHED again; 2.34.0, A-362): build on them, never again. The rest, in this order:
1. The rest of delivery and dispatch: cancelDelivery (A-362 and the order machine of docs/DOMAIN_MODEL.md section 7 have
   no DISPATCHED to CANCELLED: decide the cancellation of a dispatched delivery against it, conservatively, or stop and
   ask); the checkout's chosen slot carried onto the delivery at dispatch and booked (A-362 (e)); CR-055, a part delivery
   (`ProofOfDeliveryCreate.lines` and `returnedReasonCode`: the rest back to stock or kept for a reattempt, the document
   credited for what came back, the cash due fixed again); the driver's offline sync (syncDriverEvents, idempotent by
   client id, CR-057 point 3: a DUPLICATE answers the first outcome). PAY's `Payment.driver` (BL-096). Partial
   fulfilment and backorders (FR-ORD-012) with the delivery fee once, on the first dispatch, never again (UAT scenario
   2's rule, A-331 (b), approved by the owner 2026-11-23, steps 2.12 and 2.13, test with exact pesewas): a later dispatch
   the farm makes to complete a short or part order carries no fee. The owner, 2026-11-23: a delivery the customer asks
   for as an extra is a separate, explicit fee line, added by staff who hold its permission (a new permission, granted
   by migration, its wrong-role test), never inferred from a second dispatch; test-first with exact pesewas, on the
   dispatch's document and its total; an order on account dispatched with its due date
   from the customer's terms (the owner, 2026-11-23: the credit check runs at dispatch, WHL's credit control through a
   port, ORD sitting below WHL, and the invoice is issued from the quantities actually dispatched; remove
   `CREDIT_DISPATCH_NOT_AVAILABLE` LOUD); collectFulfilment (a collection order handed over and paid at the till); the
   checkout's store-credit choice for a lighter total (ADR-0021, A-338 (c)); a delivered order completed once later
   settled (BL-097); cracked eggs written off on the pick (CR-054 point 1, through INV's adjustment path and its approval).
2. Returns of eggs (owner, 2026-11-18, ORD, test-first with exact pesewas): a return is refunded at the price actually
   paid on that sale line, never the current price list. Part of a crate returned as single eggs (five cracked eggs) is
   refunded pro rata at the crate's price per egg, never at the single-egg price, with the running-total rounding of the
   egg cost rule (ADR-0075, half-up, never half-to-even): each return's refund is round(paid x cumulative returned / per
   crate) less round(paid x previously returned / per crate), so the pieces always add up. Tests by SQL: a GH₵55.00 crate
   (5,500 pesewas) with five eggs returned refunds exactly 917 (5,500 x 5 / 30 = 916.67, half-up); a crate returned one
   egg at a time, all 30, refunds exactly 5,500 in total, never more; a mutation using the single-egg price, or rounding
   each egg on its own, turns a test red. Extend createReturn's description to a part of a crate returned as single eggs.
3. Notifications (NTF): through the outbox (SMS, WhatsApp, email, in-app) with templates, triggers, preferences, opt-out,
   quiet hours, the message log and retry: the customer's messages from `ord.OrderDispatched` (one, with the weights and
   the final total, FR-ORD-011), the on-the-way (`del.DeliveryOnTheWay`, already in the outbox from 2.32.0), the rescheduled
   (`del.DeliveryRescheduled`, from 2.34.0, FR-DEL-003) and delivered
   messages (FR-DEL-012, once per event and recipient), abandoned-cart messaging (ADR-0026), the death report sent back
   by the malware scan (B06r, A-175: liv.MortalityReturned names the reporter and the reason), the document sends
   (ADR-0062, A-204: sendBillingDocument and sendStatement, 202 through the outbox, a bil.reprint_log row with the
   channel, the archived bytes or a lasting link, never a new document; the remittance advice from
   pur.SupplierRemittanceReady, once per payment; a send reaches only the document's own customer or supplier and a
   failed send is retried without a second archive row), CR-033 point 3 (the receipt SMS once when a counter sale with
   customerPhone syncs, with a fresh server-made token for a sale whose till token was refused, ADR-0074; the refused
   till token still opens nothing), and the guest's SMS tracking link with its own long random token (a guessed token or
   the order's id answers 404). The owner, 2026-11-23 (from the frontend's F12 and F10n): list the message templates so a
   reminder level picks one instead of typing a code, and record each reminder's delivery per channel (sent, delivered,
   failed), so a failed reminder shows as failed. CR-039 at the shop (the crate and the single egg, each at its own
   price; CartLineAdd.uom; test-first with exact pesewas).
Run steps 1.11 to 1.16 of docs/UAT.md, the driver case in scenario 5 and scenario 2 from step 2.12 as a dry run and
record every difference.
For B12's reused photographs (the owner, 2026-11-23): `platform.stored_file` already keeps each upload's SHA-256; record
on the proof of delivery whether its photograph or signature matches an earlier upload (as liv.MortalityPhotoReused
does for a death photograph) and publish it for the exception report. If this phase does not, B12 must; say which in the
report.
Stop at the gate and write docs/sessions/B11c6-dispatch-returns-notifications.md.
```

## B11 continued 7 — The rest of dispatch, returns of part of a crate and notifications

Branch `b11c7-dispatch-returns-notifications`. Report `docs/sessions/B11c7-dispatch-returns-notifications.md`. **Built, then split inside its first sub-domain (A-366, A-367, ADR-0094, contract 2.36.0): partial dispatch with backorders and the delivery fee once, the extra delivery's fee line (`addExtraDeliveryFee`, `ord.delivery_fee.add`), `collectFulfilment` with what is left paid at the till (a guest's receipt included) and BL-097. The rest is B11 continued 8, below.** Inserted by B11 continued 6 (A-365, ADR-0026 Amendments), which built the cancellation of a dispatched delivery, the part delivery and the driver's offline queue (contract 2.35.0, A-364, ADR-0093). Gate: partial dispatch charges the fee once and an extra delivery is its own fee line; an order on credit terms is credit-checked at dispatch and invoiced on the quantities actually dispatched; a collection order is handed over and paid at the till; part of a crate returned as single eggs is refunded pro rata with the pieces adding up; the outbox's customer messages (dispatch, on the way, delivered, rescheduled, cancelled, part delivered, the receipt SMS and the tracking SMS) are sent, each once. Split again at a sub-domain boundary (the rest of dispatch, then returns, then notifications) if the context will not reach the gate; splitting early is better than late.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B11c6-dispatch-returns-notifications.md,
B11 continued 6, which this phase continues), and the "Deferred" section of docs/sessions/B11b-dispatch-delivery.md (B11 continued).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (fulfilment), DEL and NTF requirement blocks of docs/SRS.md (nothing else
from the SRS), docs/data-model/ord.md, del.md and ntf.md, the ORD, DEL, NTF, WHL and PAY cards in
docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0021, ADR-0026 (the abandoned-cart assignment), ADR-0074 (a link
sent by message gets its own token from the sending worker, never one stored in the outbox), ADR-0075 (the egg cost
rule's running-total rounding), ADR-0077 (cash through a till only through its open shift), ADR-0088 (credit control
reads exposure live), ADR-0091, ADR-0092 and ADR-0093 (dispatch loads the vehicle; the driver's cash is a payment held by
the driver; a part delivery is credited at the door), and the abuse cases 6, 43, 44, 48, 51 and 52 in
docs/security/THREAT_MODEL.md. Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 continued 7 only, on branch b11c7-dispatch-returns-notifications. B11 built picking and packing (2.25.0);
B11 continued built dispatch of a whole delivery order and the proof with the cash held by the driver (2.27.0, ADR-0092);
B11 continued 2 built the driver's cash handed in at a till shift (2.31.0, A-345); B11 continued 3 built the driver's run
(2.32.0, A-347); B11 continued 4 built the van's two other ways out (`returnDeliveryToStock`, `writeOffDelivery`,
2.33.0, A-360); B11 continued 5 built reassignment, slot booking and the reattempt (2.34.0, A-362); B11 continued 6
built `cancelDelivery` (a delivery still on the van on no live run, its goods into the returns hold, the order through
DELIVERY_FAILED to RETURNED, the document credited), the part delivery (CR-055: `ProofOfDeliveryCreate.lines`,
`returnedReasonCode`, `returnedNote`; what was kept issued, the rest into the returns hold, the credit priced at the
door by BIL and the cash due standing, ADR-0093), `syncDriverEvents` (each record once by its client id, a resend
DUPLICATE with `firstOutcome`, CR-057 point 3) and CR-063 (`listShiftDriverCashHolders`); 2.35.0, A-364: build on them,
never again. The rest, in this order:
1. The rest of dispatch: the checkout's chosen slot carried onto the delivery at dispatch and booked (A-362 (e)); PAY's
   `Payment.driver` (BL-096). Partial fulfilment and backorders (FR-ORD-012; a short line back-ordered, a second dispatch
   of the same order, so an order may have more than one delivery over time, one live at a time) with the delivery fee
   once, on the first dispatch, never again (UAT scenario 2's rule, A-331 (b), approved by the owner 2026-11-23, steps
   2.12 and 2.13, test with exact pesewas): a later dispatch the farm makes to complete a short or part order carries no
   fee. The owner, 2026-11-23: a delivery the customer asks for as an extra is a separate, explicit fee line, added by
   staff who hold its permission (a new permission, granted by migration, its wrong-role test), never inferred from a
   second dispatch; test-first with exact pesewas, on the dispatch's document and its total; an order on account
   dispatched with its due date from the customer's terms (the owner, 2026-11-23: the credit check runs at dispatch,
   WHL's credit control through a port, ORD sitting below WHL, and the invoice is issued from the quantities actually
   dispatched; remove `CREDIT_DISPATCH_NOT_AVAILABLE` LOUD); collectFulfilment (a collection order handed over and paid
   at the till); the checkout's store-credit choice for a lighter total (ADR-0021, A-338 (c)); a delivered order
   completed once later settled (BL-097, including a part delivery whose credit note is issued later); cracked eggs
   written off on the pick (CR-054 point 1, through INV's adjustment path and its approval).
2. Returns of eggs (owner, 2026-11-18, ORD, test-first with exact pesewas): a return is refunded at the price actually
   paid on that sale line, never the current price list. Part of a crate returned as single eggs (five cracked eggs) is
   refunded pro rata at the crate's price per egg, never at the single-egg price, with the running-total rounding of the
   egg cost rule (ADR-0075, half-up, never half-to-even): each return's refund is round(paid x cumulative returned / per
   crate) less round(paid x previously returned / per crate), so the pieces always add up. Tests by SQL: a GH₵55.00 crate
   (5,500 pesewas) with five eggs returned refunds exactly 917 (5,500 x 5 / 30 = 916.67, half-up); a crate returned one
   egg at a time, all 30, refunds exactly 5,500 in total, never more; a mutation using the single-egg price, or rounding
   each egg on its own, turns a test red. Extend createReturn's description to a part of a crate returned as single eggs.
3. Notifications (NTF): through the outbox (SMS, WhatsApp, email, in-app) with templates, triggers, preferences, opt-out,
   quiet hours, the message log and retry: the customer's messages from `ord.OrderDispatched` (one, with the weights and
   the final total, FR-ORD-011), the on-the-way (`del.DeliveryOnTheWay`, from 2.32.0), the rescheduled
   (`del.DeliveryRescheduled`, from 2.34.0, FR-DEL-003), the cancelled (`del.DeliveryCancelled`, from 2.35.0) and
   delivered messages (FR-DEL-012, once per event and recipient; `del.DeliveryCompleted` names a part delivery's returned
   lines from 2.35.0), abandoned-cart messaging (ADR-0026), the death report sent back
   by the malware scan (B06r, A-175: liv.MortalityReturned names the reporter and the reason), the document sends
   (ADR-0062, A-204: sendBillingDocument and sendStatement, 202 through the outbox, a bil.reprint_log row with the
   channel, the archived bytes or a lasting link, never a new document; the remittance advice from
   pur.SupplierRemittanceReady, once per payment; a send reaches only the document's own customer or supplier and a
   failed send is retried without a second archive row), CR-033 point 3 (the receipt SMS once when a counter sale with
   customerPhone syncs, with a fresh server-made token for a sale whose till token was refused, ADR-0074; the refused
   till token still opens nothing), and the guest's SMS tracking link with its own long random token (a guessed token or
   the order's id answers 404). The owner, 2026-11-23 (from the frontend's F12 and F10n): list the message templates so a
   reminder level picks one instead of typing a code, and record each reminder's delivery per channel (sent, delivered,
   failed), so a failed reminder shows as failed. CR-039 at the shop (the crate and the single egg, each at its own
   price; CartLineAdd.uom; test-first with exact pesewas).
Run steps 1.11 to 1.16 of docs/UAT.md, the driver case in scenario 5 and scenario 2 from step 2.12 as a dry run and
record every difference.
For B12's reused photographs (the owner, 2026-11-23): `platform.stored_file` already keeps each upload's SHA-256; record
on the proof of delivery whether its photograph or signature matches an earlier upload (as liv.MortalityPhotoReused
does for a death photograph) and publish it for the exception report. If this phase does not, B12 must; say which in the
report.
Stop at the gate and write docs/sessions/B11c7-dispatch-returns-notifications.md.
```

## B11 continued 8 — An order on account, the rest of dispatch, returns of part of a crate and notifications

Branch `b11c8-dispatch-returns-notifications`. Report `docs/sessions/B11c8-dispatch-returns-notifications.md`. **Built, then split at the boundary of its first sub-domain (A-368 to A-371, ADR-0095, contract 2.37.0): an order on account at dispatch and collection (staff delivery orders, the credit check through the port, the invoice's due date, nothing due to the driver), the checkout's slot booked at dispatch, BL-096 and CR-054 point 1; the store-credit choice parked (BL-116). The rest is B11 continued 9, below.** Inserted by B11 continued 7 (A-367, ADR-0026 Amendments), which built partial dispatch with backorders and the fee once, the extra delivery's fee line, collection paid at the till and BL-097 (contract 2.36.0, A-366, ADR-0094). Gate: an order on credit terms is credit-checked at dispatch and at collection through WHL's credit control and invoiced on the quantities actually sent, with its due date from the customer's terms and nothing due to the driver; part of a crate returned as single eggs is refunded pro rata with the pieces adding up; the outbox's customer messages (dispatch, on the way, delivered, rescheduled, cancelled, part delivered, collected, the receipt SMS and the tracking SMS) are sent, each once. Split again at a sub-domain boundary (the rest of dispatch, then returns, then notifications) if the context will not reach the gate; splitting early is better than late.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B11c7-dispatch-returns-notifications.md,
B11 continued 7, which this phase continues), and the "Deferred" section of docs/sessions/B11b-dispatch-delivery.md (B11 continued).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (fulfilment), DEL and NTF requirement blocks of docs/SRS.md (nothing else
from the SRS), docs/data-model/ord.md, del.md and ntf.md, the ORD, DEL, NTF, WHL and PAY cards in
docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0021, ADR-0026 (the abandoned-cart assignment), ADR-0074 (a link
sent by message gets its own token from the sending worker, never one stored in the outbox), ADR-0075 (the egg cost
rule's running-total rounding), ADR-0077 (cash through a till only through its open shift), ADR-0088 (credit control
reads exposure live), ADR-0091, ADR-0092, ADR-0093 and ADR-0094 (dispatch loads the vehicle; the driver's cash is a
payment held by the driver; a part delivery is credited at the door; a short order's rest is a linked backorder), and
the abuse cases 6, 43, 44, 48, 51, 52 and 53 in docs/security/THREAT_MODEL.md. Use docs/prompts/module-build-prompt.md
as the recipe. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 continued 8 only, on branch b11c8-dispatch-returns-notifications. B11 continued 7 built partial dispatch
with backorders (ADR-0094: a short line's rest back-ordered at packing becomes a backorder order naming the first, with
no delivery fee; the deposits beyond a document held for it), the extra delivery's fee line (`addExtraDeliveryFee`,
`ord.delivery_fee.add`), `collectFulfilment` (what is left paid at the till with `payInvoiceAtTill`, a guest's receipt
included) and BL-097 (a delivered or collected order completed when a later payment or credit note settles it); 2.36.0,
A-366: build on them, never again. The rest, in this order:
1. The rest of dispatch: an order on account (the owner, 2026-11-23: the credit check runs at dispatch, WHL's credit
   control through a port, ORD sitting below WHL, and the invoice is issued from the quantities actually dispatched):
   staff delivery orders (`createOrder` with `fulfilmentMode` `DELIVERY`, refused today `FULFILMENT_NOT_AVAILABLE`: the
   customer's own address, its zone and fee), the credit check at dispatch and at collection (a new port method that
   judges the dispatched gross without counting the order's own estimate twice; an approved override covers it as at
   confirmation), the invoice's due date from the customer's terms, nothing due to the driver on an order on account,
   a backorder of a credit order judged again at its own dispatch; remove `CREDIT_DISPATCH_NOT_AVAILABLE` LOUD (from
   dispatch and collection). Then the checkout's chosen slot carried onto the delivery at dispatch and booked (A-362
   (e)); PAY's `Payment.driver` (BL-096); the checkout's store-credit choice for a lighter total (ADR-0021, A-338 (c));
   cracked eggs written off on the pick (CR-054 point 1, through INV's adjustment path and its approval).
2. Returns of eggs (owner, 2026-11-18, ORD, test-first with exact pesewas): a return is refunded at the price actually
   paid on that sale line, never the current price list. Part of a crate returned as single eggs (five cracked eggs) is
   refunded pro rata at the crate's price per egg, never at the single-egg price, with the running-total rounding of the
   egg cost rule (ADR-0075, half-up, never half-to-even): each return's refund is round(paid x cumulative returned / per
   crate) less round(paid x previously returned / per crate), so the pieces always add up. Tests by SQL: a GH₵55.00 crate
   (5,500 pesewas) with five eggs returned refunds exactly 917 (5,500 x 5 / 30 = 916.67, half-up); a crate returned one
   egg at a time, all 30, refunds exactly 5,500 in total, never more; a mutation using the single-egg price, or rounding
   each egg on its own, turns a test red. Extend createReturn's description to a part of a crate returned as single eggs.
3. Notifications (NTF): through the outbox (SMS, WhatsApp, email, in-app) with templates, triggers, preferences, opt-out,
   quiet hours, the message log and retry: the customer's messages from `ord.OrderDispatched` (one, with the weights and
   the final total, FR-ORD-011; it names a backorder from 2.36.0), `ord.OrderCollected` (from 2.36.0), the on-the-way
   (`del.DeliveryOnTheWay`, from 2.32.0), the rescheduled (`del.DeliveryRescheduled`, from 2.34.0, FR-DEL-003), the
   cancelled (`del.DeliveryCancelled`, from 2.35.0) and delivered messages (FR-DEL-012, once per event and recipient;
   `del.DeliveryCompleted` names a part delivery's returned lines from 2.35.0), abandoned-cart messaging (ADR-0026), the
   death report sent back by the malware scan (B06r, A-175: liv.MortalityReturned names the reporter and the reason),
   the document sends (ADR-0062, A-204: sendBillingDocument and sendStatement, 202 through the outbox, a bil.reprint_log
   row with the channel, the archived bytes or a lasting link, never a new document; the remittance advice from
   pur.SupplierRemittanceReady, once per payment; a send reaches only the document's own customer or supplier and a
   failed send is retried without a second archive row), CR-033 point 3 (the receipt SMS once when a counter sale with
   customerPhone syncs, with a fresh server-made token for a sale whose till token was refused, ADR-0074; the refused
   till token still opens nothing), and the guest's SMS tracking link with its own long random token (a guessed token or
   the order's id answers 404). The owner, 2026-11-23 (from the frontend's F12 and F10n): list the message templates so a
   reminder level picks one instead of typing a code, and record each reminder's delivery per channel (sent, delivered,
   failed), so a failed reminder shows as failed. CR-039 at the shop (the crate and the single egg, each at its own
   price; CartLineAdd.uom; test-first with exact pesewas).
Run steps 1.11 to 1.16 of docs/UAT.md, the driver case in scenario 5 and scenario 2 from step 2.12 as a dry run and
record every difference.
For B12's reused photographs (the owner, 2026-11-23): `platform.stored_file` already keeps each upload's SHA-256; record
on the proof of delivery whether its photograph or signature matches an earlier upload (as liv.MortalityPhotoReused
does for a death photograph) and publish it for the exception report. If this phase does not, B12 must; say which in the
report.
Stop at the gate and write docs/sessions/B11c8-dispatch-returns-notifications.md.
```

## B11 continued 9 — Returns of part of a crate and notifications

Branch `b11c9-returns-notifications`. Report `docs/sessions/B11c9-returns-notifications.md`. **Built, then split at the boundary of its first sub-domain (A-372, A-373, contract 2.38.0): part of a crate returned as single eggs, refunded pro rata at the price paid by ADR-0075's running total (migration 0334). The rest is B11 continued 10, below.** Inserted by B11 continued 8 (A-371, ADR-0026 Amendments), which built an order on account at dispatch and collection (ADR-0095: the credit check through WHL's credit control by the port on the gross of what is sent; the invoice due on the customer's terms; nothing due to the driver), staff delivery orders with the customer's own address, the checkout's slot booked at dispatch (A-369), BL-096 and CR-054 point 1 (eggs broken on the pick, A-370) (contract 2.37.0, A-368). Gate: part of a crate returned as single eggs is refunded pro rata with the pieces adding up; the outbox's customer messages (dispatch, on the way, delivered, rescheduled, cancelled, part delivered, collected, the receipt SMS and the tracking SMS) are sent, each once. Split again at the sub-domain boundary (returns, then notifications) if the context will not reach the gate; splitting early is better than late.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B11c8-dispatch-returns-notifications.md,
B11 continued 8, which this phase continues), and the "Deferred" section of docs/sessions/B11b-dispatch-delivery.md (B11 continued).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the ORD (returns), DEL and NTF requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/ord.md and ntf.md, the ORD, DEL, NTF, BIL and PAY cards in docs/MODULE_BOUNDARIES.md, and ADR-0010,
ADR-0026 (the abandoned-cart assignment), ADR-0062 (document sends), ADR-0074 (a link sent by message gets its own token
from the sending worker, never one stored in the outbox), ADR-0075 (the egg cost rule's running-total rounding),
ADR-0093, ADR-0094 and ADR-0095, and the abuse cases 6, 43, 44, 48, 51 to 55 in docs/security/THREAT_MODEL.md. Use
docs/prompts/module-build-prompt.md as the recipe. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 continued 9 only, on branch b11c9-returns-notifications. B11 continued 8 built an order on account
(staff delivery orders with the customer's own address and its zone's fee; the credit check at dispatchFulfilment and
collectFulfilment through ORD's `OrderConfirmationPolicy` port, `creditAtDispatchFor` and `dueDateFor`, on the gross of
the document on what is sent, the order's estimate and document never counted twice, an override covering no more than
it was approved for, 202 with `creditOverrideReason`; the invoice due on the terms, nothing due to the driver), the
checkout's slot booked at dispatch (`ord.sales_order.delivery_slot_id`, `ord.OrderDispatched.chosenSlotId` and
`bookedSlotId`), BL-096 (`Payment.driver`) and CR-054 point 1 (`PickInput.damaged`, `ord.pick_breakage`); 2.37.0,
A-368 to A-370: build on them, never again. The checkout's store-credit choice is parked (BL-116: store credit needs a
customer account, and every online order is a guest's). The rest, in this order:
1. Returns of eggs (owner, 2026-11-18, ORD, test-first with exact pesewas): a return is refunded at the price actually
   paid on that sale line, never the current price list. Part of a crate returned as single eggs (five cracked eggs) is
   refunded pro rata at the crate's price per egg, never at the single-egg price, with the running-total rounding of the
   egg cost rule (ADR-0075, half-up, never half-to-even): each return's refund is round(paid x cumulative returned / per
   crate) less round(paid x previously returned / per crate), so the pieces always add up. Tests by SQL: a GH₵55.00 crate
   (5,500 pesewas) with five eggs returned refunds exactly 917 (5,500 x 5 / 30 = 916.67, half-up); a crate returned one
   egg at a time, all 30, refunds exactly 5,500 in total, never more; a mutation using the single-egg price, or rounding
   each egg on its own, turns a test red. Extend createReturn's description to a part of a crate returned as single eggs.
2. Notifications (NTF): through the outbox (SMS, WhatsApp, email, in-app) with templates, triggers, preferences, opt-out,
   quiet hours, the message log and retry: the customer's messages from `ord.OrderDispatched` (one, with the weights and
   the final total, FR-ORD-011; it names a backorder from 2.36.0, and from 2.37.0 an order on account's `dueDate` and the
   slot booked or not), `ord.OrderCollected` (from 2.36.0, `dueDate` from 2.37.0), the on-the-way
   (`del.DeliveryOnTheWay`, from 2.32.0), the rescheduled (`del.DeliveryRescheduled`, from 2.34.0, FR-DEL-003), the
   cancelled (`del.DeliveryCancelled`, from 2.35.0) and delivered messages (FR-DEL-012, once per event and recipient;
   `del.DeliveryCompleted` names a part delivery's returned lines from 2.35.0), abandoned-cart messaging (ADR-0026), the
   death report sent back by the malware scan (B06r, A-175: liv.MortalityReturned names the reporter and the reason),
   the document sends (ADR-0062, A-204: sendBillingDocument and sendStatement, 202 through the outbox, a bil.reprint_log
   row with the channel, the archived bytes or a lasting link, never a new document; the remittance advice from
   pur.SupplierRemittanceReady, once per payment; a send reaches only the document's own customer or supplier and a
   failed send is retried without a second archive row), CR-033 point 3 (the receipt SMS once when a counter sale with
   customerPhone syncs, with a fresh server-made token for a sale whose till token was refused, ADR-0074; the refused
   till token still opens nothing), and the guest's SMS tracking link with its own long random token (a guessed token or
   the order's id answers 404). The owner, 2026-11-23 (from the frontend's F12 and F10n): list the message templates so a
   reminder level picks one instead of typing a code, and record each reminder's delivery per channel (sent, delivered,
   failed), so a failed reminder shows as failed. CR-039 at the shop (the crate and the single egg, each at its own
   price; CartLineAdd.uom; test-first with exact pesewas).
Run steps 1.11 to 1.16 of docs/UAT.md, the driver case in scenario 5 and scenario 2 from step 2.12 as a dry run and
record every difference (an order on account can now be dispatched).
For B12's reused photographs (the owner, 2026-11-23): `platform.stored_file` already keeps each upload's SHA-256; record
on the proof of delivery whether its photograph or signature matches an earlier upload (as liv.MortalityPhotoReused
does for a death photograph) and publish it for the exception report. If this phase does not, B12 must; say which in the
report.
Stop at the gate and write docs/sessions/B11c9-returns-notifications.md.
```

## B11 continued 10 — Notifications

**Built and split (A-375, ADR-0026 Amendments):** the NTF module with templates, the message log, the provider's delivery reports, the sender and the customer's messages (ADR-0096, A-374, migrations 0335 to 0337, contract 2.39.0). The rest is B11 continued 11, below.

Branch `b11c10-notifications`. Report `docs/sessions/B11c10-notifications.md`. Inserted by B11 continued 9 (A-373, ADR-0026 Amendments), which built part of a crate returned as single eggs (A-372, migration 0334, contract 2.38.0: `ReturnLineInput.uom`, `ReturnLine.uom`; the refund the running total of the price paid on the line, ADR-0075; single eggs to the returns hold; a return in pieces never open beside another of its line). Gate: the outbox's customer messages (dispatch, on the way, delivered, rescheduled, cancelled, part delivered, collected, the receipt SMS and the tracking SMS) are sent, each once, only to the order's own contact; a failed reminder shows as failed. The NTF module does not exist yet (no `src/modules/ntf`, no `ntf` migration; its sixteen operations are planned in the contract): split at a sub-domain boundary if the context will not reach the gate (the module with templates, the message log, preferences and the customer messages first; then the document sends, the receipt and tracking SMS and the reminders; then CR-039, the reused-photograph match and the UAT dry runs); splitting early is better than late.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B11c9-returns-notifications.md,
B11 continued 9, which this phase continues), and the "Deferred" section of docs/sessions/B11b-dispatch-delivery.md (B11 continued).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the DEL and NTF requirement blocks of docs/SRS.md (nothing else from the SRS), docs/data-model/ntf.md,
the ORD, DEL, NTF, SHP, BIL and PAY cards in docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0026 (the abandoned-cart
assignment), ADR-0062 (document sends), ADR-0074 (a link sent by message gets its own token from the sending worker, never
one stored in the outbox), ADR-0093, ADR-0094 and ADR-0095, and the abuse cases 6, 43, 44, 48, 51 to 56 in
docs/security/THREAT_MODEL.md. Use docs/prompts/module-build-prompt.md as the recipe (NTF is a new module: load
hakorem-module first). Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 continued 10 only, on branch b11c10-notifications. B11 continued 9 built part of a crate returned as
single eggs (`ReturnLineInput.uom` and `ReturnLine.uom`, 2.38.0; `ord.order_return_line.uom` and `pieces_per_unit`,
migration 0334; the refund round(paid x cumulative / pieces sold) less round(paid x previous / pieces sold) on the line's
anchor; single eggs to the returns hold; `RETURN_OPEN_ON_LINE`; A-372): build on it, never again. The rest, in this order:
1. Notifications (NTF, a new module): through the outbox (SMS, WhatsApp, email, in-app) with templates, triggers,
   preferences, opt-out, quiet hours, the message log and retry, test doubles only (no real provider key) and no outside
   call inside a business transaction; a message only ever goes to the order's own contact (test a wrong recipient is
   impossible): the customer's messages from `ord.OrderDispatched` (one, with the weights and the final total,
   FR-ORD-011; it names a backorder from 2.36.0, and from 2.37.0 an order on account's `dueDate` and the slot booked or
   not), `ord.OrderCollected` (from 2.36.0, `dueDate` from 2.37.0), the on-the-way (`del.DeliveryOnTheWay`, from 2.32.0),
   the rescheduled (`del.DeliveryRescheduled`, from 2.34.0, FR-DEL-003), the cancelled (`del.DeliveryCancelled`, from
   2.35.0) and delivered messages (FR-DEL-012, once per event and recipient; `del.DeliveryCompleted` names a part
   delivery's returned lines from 2.35.0), abandoned-cart messaging (ADR-0026), the death report sent back by the malware
   scan (B06r, A-175: liv.MortalityReturned names the reporter and the reason), the document sends (ADR-0062, A-204:
   sendBillingDocument and sendStatement, 202 through the outbox, a bil.reprint_log row with the channel, the archived
   bytes or a lasting link, never a new document; the remittance advice from pur.SupplierRemittanceReady, once per
   payment; a send reaches only the document's own customer or supplier and a failed send is retried without a second
   archive row), CR-033 point 3 (the receipt SMS once when a counter sale with customerPhone syncs, with a fresh
   server-made token for a sale whose till token was refused, ADR-0074; the refused till token still opens nothing), and
   the guest's SMS tracking link with its own long random token (a guessed token or the order's id answers 404). The
   owner, 2026-11-23 (from the frontend's F12 and F10n): list the message templates so a reminder level picks one instead
   of typing a code, and record each reminder's delivery per channel (sent, delivered, failed), so a failed reminder
   shows as failed. CR-039 at the shop (the crate and the single egg, each at its own price; CartLineAdd.uom; test-first
   with exact pesewas).
Run steps 1.11 to 1.16 of docs/UAT.md, the driver case in scenario 5 and scenario 2 from step 2.12 as a dry run and
record every difference (an order on account can now be dispatched; a crate's eggs can now be returned singly).
For B12's reused photographs (the owner, 2026-11-23): `platform.stored_file` already keeps each upload's SHA-256; record
on the proof of delivery whether its photograph or signature matches an earlier upload (as liv.MortalityPhotoReused
does for a death photograph) and publish it for the exception report. If this phase does not, B12 must; say which in the
report.
Stop at the gate and write docs/sessions/B11c10-notifications.md.
```

## B11 continued 11 — Notifications: preferences, the document sends, the receipt and tracking SMS, the reminders, CR-039 and the UAT dry runs

**Built and split (A-377, ADR-0026 Amendments):** triggers, preferences, opt-outs (a STOP reply recorded at once), quiet hours and in-app notifications, with the payment reminders and the returned death report as the first messages they act on (ADR-0097, A-376, migration 0338, contract 2.40.0). The rest is B11 continued 12, below.

Branch `b11c11-notifications`. Report `docs/sessions/B11c11-notifications.md`. Inserted by B11 continued 10 (A-375, ADR-0026 Amendments), which created the NTF module: message templates by version (two people to each change, no link of a template's own), the message log with each attempt, the provider's signed delivery reports, the worker's `message-send` job and the customer's messages from `ord.OrderDispatched`, `ord.OrderCollected`, `del.DeliveryOnTheWay`, `del.DeliveryRescheduled`, `del.DeliveryCancelled` and `del.DeliveryCompleted`, each sent once to the order's own contact (ADR-0096, A-374, migrations 0335 to 0337, contract 2.39.0). Gate: the receipt SMS and the tracking SMS are sent once, only to the record's own contact, each with a fresh token from the sending worker (a guessed token or the order's id answers 404); a document send reaches only the document's own customer or supplier and a failed send is retried without a second archive row; a failed reminder shows as failed on its channel; CR-039's crate and single egg price exactly. Split at a sub-domain boundary if the context will not reach the gate (preferences, opt-outs, quiet hours, triggers and in-app notifications first; then the document sends, the remittance advice, the receipt and tracking SMS, abandoned carts and the returned death report; then the reminders, CR-039, the reused-photograph match and the UAT dry runs); splitting early is better than late.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B11c10-notifications.md,
B11 continued 10, which this phase continues).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the NTF requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/ntf.md,
the NTF, ORD, POS, SHP, BIL, PUR, WHL and LIV cards in docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0026 (the
abandoned-cart assignment), ADR-0062 (document sends), ADR-0074 (a link sent by message gets its own token from the
sending worker, never one stored in the outbox), ADR-0083 and ADR-0096, and the abuse cases 37, 57 and 58 in
docs/security/THREAT_MODEL.md. Use docs/prompts/module-build-prompt.md as the recipe. Do not read any other document
unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 continued 11 only, on branch b11c11-notifications. B11 continued 10 built the NTF module (templates,
the message log, delivery reports, the `message-send` job, the customer's messages; ADR-0096, A-374): build on it,
never again. Every new message follows ADR-0096's two steps (queued once by an outbox consumer, keyed by its event,
template, channel and record; sent by the claiming worker outside any transaction) and goes only to the record's own
contact read through its module. The rest, in this order:
1. Preferences, opt-outs and quiet hours (FR-NTF-004 to FR-NTF-006): `getMyNotificationPreferences`,
   `replaceMyNotificationPreferences`, `listOptOuts`, a STOP reply to `receiveMessagingWebhook` recorded as an opt-out at
   once (it is logged IGNORED today), reminders and marketing suppressed on an opted-out channel while transactional
   messages are not, a reminder due in quiet hours sent at 07:00 Africa/Accra; triggers (`listNotificationTriggers`,
   `updateNotificationTrigger`) and in-app notifications (`listMyNotifications`, `markNotificationRead`).
2. The document sends (ADR-0062, A-204: sendBillingDocument and sendStatement, 202 through the outbox, a bil.reprint_log
   row with the channel, the archived bytes or a lasting link, never a new document; the remittance advice from
   pur.SupplierRemittanceReady, once per payment; a send reaches only the document's own customer or supplier and a
   failed send is retried without a second archive row), CR-033 point 3 (the receipt SMS once when a counter sale with
   customerPhone syncs, with a fresh server-made token for a sale whose till token was refused, ADR-0074; the refused
   till token still opens nothing), the guest's SMS tracking link with its own long random token (a guessed token or
   the order's id answers 404; `OnlineOrders.reissueTrackingIn`), abandoned-cart messaging (ADR-0026) and the death
   report sent back by the malware scan (B06r, A-175: liv.MortalityReturned names the reporter and the reason).
3. The owner, 2026-11-23 (from the frontend's F12 and F10n): the reminder templates (`PAYMENT_REMINDER_*`), listed by
   `listNotificationTemplates` so a reminder level picks one instead of typing a code, WHL's dunning sending through
   them, and each reminder's delivery recorded per channel (sent, delivered, failed), so a failed reminder shows as
   failed. CR-039 at the shop (the crate and the single egg, each at its own price; CartLineAdd.uom; test-first with
   exact pesewas).
Run steps 1.11 to 1.16 of docs/UAT.md, the driver case in scenario 5 and scenario 2 from step 2.12 as a dry run and
record every difference (an order on account can now be dispatched; a crate's eggs can now be returned singly; the
customer's messages are now sent).
For B12's reused photographs (the owner, 2026-11-23): `platform.stored_file` already keeps each upload's SHA-256; record
on the proof of delivery whether its photograph or signature matches an earlier upload (as liv.MortalityPhotoReused
does for a death photograph) and publish it for the exception report. If this phase does not, B12 must; say which in the
report.
Stop at the gate and write docs/sessions/B11c11-notifications.md.
```

## B11 continued 12 — Notifications: the document sends, the receipt and tracking SMS, the reminders' delivery, CR-039 and the UAT dry runs

**Built and split (A-379, ADR-0026 Amendments):** the tracking SMS, the receipt SMS (CR-033 point 3, with the parent session's leave in POS) and abandoned-cart recovery, each link made at send by the record's own module (ADR-0084, A-349, A-378, migrations 0339 to 0341, contract 2.41.0). The rest is B11 continued 13, below.

Branch `b11c12-notifications`. Report `docs/sessions/B11c12-notifications.md`. Inserted by B11 continued 11 (A-377, ADR-0026 Amendments), which built triggers (`ntf.trigger_rule`, one for every message NTF sends), preferences, opt-outs on the number (a signed STOP reply at once, START undoing it), quiet hours (reminders and marketing wait until 07:00 Africa/Accra or the recipient's own end; checked again at send), in-app notifications (a message on `IN_APP` the sender writes), the payment reminders from `whl.DunningNoticeDue` and the returned death report, every message through one queue, `MessageQueue` (ADR-0097, A-376, migration 0338, contract 2.40.0). Gate: the receipt SMS and the tracking SMS are sent once, only to the record's own contact, each with a fresh token from the sending worker (a guessed token or the order's id answers 404); a document send reaches only the document's own customer or supplier and a failed send is retried without a second archive row; a failed reminder shows as failed on its channel; CR-039's crate and single egg price exactly. Split at a sub-domain boundary if the context will not reach the gate (the document sends, the remittance advice, the receipt and tracking SMS and abandoned carts first; then the reminders' templates and delivery and CR-039; then the reused-photograph match and the UAT dry runs); splitting early is better than late.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B11c11-notifications.md,
B11 continued 11, which this phase continues).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the NTF requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/ntf.md,
the NTF, ORD, POS, SHP, BIL, PUR, WHL and LIV cards in docs/MODULE_BOUNDARIES.md, and ADR-0010, ADR-0026 (the
abandoned-cart assignment), ADR-0062 (document sends), ADR-0074 (a link sent by message gets its own token from the
sending worker, never one stored in the outbox), ADR-0083, ADR-0096 and ADR-0097, and the abuse cases 37, 57, 58 and 59
in docs/security/THREAT_MODEL.md. Use docs/prompts/module-build-prompt.md as the recipe. Do not read any other document
unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 continued 12 only, on branch b11c12-notifications. B11 continued 10 and 11 built the NTF module
(ADR-0096, ADR-0097, A-374, A-376): build on it, never again. Every new message goes through `MessageQueue.queueIn`
(its trigger seeded by migration and live, its recipient read through the record's own module, its channel routed by the
preferences and the number's opt-outs, quiet hours for reminders and marketing) and is sent by the claiming worker
outside any transaction. A transactional message is never suppressed by an opt-out; a marketing message always is, and
an abandoned-cart message needs the customer's own marketing consent (`mdm.customer.marketing_consent`). The rest, in
this order:
1. The document sends (ADR-0062, A-204: sendBillingDocument and sendStatement, 202 through the outbox, a bil.reprint_log
   row with the channel, the archived bytes or a lasting link, never a new document; the remittance advice from
   pur.SupplierRemittanceReady, once per payment; a send reaches only the document's own customer or supplier and a
   failed send is retried without a second archive row; email is an adapter shape with a fake, the provider and key
   are B13's), CR-033 point 3 (the receipt SMS once when a counter sale with customerPhone syncs, with a fresh
   server-made token for a sale whose till token was refused, ADR-0074; the refused till token still opens nothing;
   POS's receipt links are lane A's former files: ask "main" before changing any existing POS function), the guest's
   SMS tracking link with its own long random token (a guessed token or the order's id answers 404;
   `OnlineOrders.reissueTrackingIn`) and abandoned-cart messaging (ADR-0026).
2. The owner, 2026-11-23 (from the frontend's F12 and F10n): a dunning level picks one of the reminder templates
   `listNotificationTemplates` lists (`PAYMENT_REMINDER_1` to `3`, seeded in 0338) instead of a typed code, and each
   reminder's delivery is recorded per channel (sent, delivered, failed) where WHL's dunning notice shows it, so a failed
   reminder shows as failed (NTF already sends them and logs each attempt). CR-039 at the shop (the crate and the single
   egg, each at its own price; CartLineAdd.uom; test-first with exact pesewas).
Run steps 1.11 to 1.16 of docs/UAT.md, the driver case in scenario 5 and scenario 2 from step 2.12 as a dry run and
record every difference (an order on account can now be dispatched; a crate's eggs can now be returned singly; the
customer's messages and reminders are now sent, a STOP is honoured and reminders wait out quiet hours).
For B12's reused photographs (the owner, 2026-11-23): `platform.stored_file` already keeps each upload's SHA-256; record
on the proof of delivery whether its photograph or signature matches an earlier upload (as liv.MortalityPhotoReused
does for a death photograph) and publish it for the exception report. If this phase does not, B12 must; say which in the
report.
Stop at the gate and write docs/sessions/B11c12-notifications.md.
```

## B11 continued 13 — Notifications: the document sends, the remittance advice, the reminders' delivery, CR-039 and the UAT dry runs

Branch `b11c13-notifications`. Report `docs/sessions/B11c13-notifications.md`. Inserted by B11 continued 12 (A-379, ADR-0026 Amendments), which built the messages that carry a link: the stored text keeps `{{link}}` and the sending worker asks the record's own module for a fresh token at each attempt (`MessageLinks`, `ntf.message.link_kind` and `link_record_id`, migration 0339; ADR-0084), the guest's tracking SMS (`ord.OrderPlaced`), the receipt SMS (`ord.OrderCompleted` for a synced till sale, its own link in `pos.receipt_message_link`, migration 0340) and abandoned-cart recovery (`shp.abandoned_cart_notice`, migration 0341, the `abandoned-carts` job, marketing with the customer's consent), contract 2.41.0. Gate: a document send reaches only the document's own customer or supplier and a failed send is retried without a second archive row; the remittance advice goes once per payment to its own supplier; a failed reminder shows as failed on its channel; CR-039's crate and single egg price exactly. This closes the B11 chain: split only if the context truly cannot reach the gate, at a sub-domain boundary (the document sends and the remittance advice first; then the reminders' templates and delivery and CR-039; then the reused-photograph match and the UAT dry runs).


**Built (A-288 to A-291, ADR-0099, migrations 0342 to 0347, contract 2.42.0):** the document sends and their document link (`getSharedDocument`), the remittance advice, a dunning level's listed template and each reminder's delivery on its notice, CR-039 at the shop, and the UAT dry runs at the desk. The reused-photograph match was not built: B12 records it, as its opener says (A-291). This closes the B11 chain; the parent session inserts the UAT scenario 2 corrections phase before B12.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B11c12-notifications.md,
B11 continued 12, which this phase continues).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the NTF requirement block of docs/SRS.md (nothing else from the SRS), docs/data-model/ntf.md,
doc.md and pur.md, the NTF, BIL, WHL, PUR, DOC and DEL cards in docs/MODULE_BOUNDARIES.md, and ADR-0062 (document
sends), ADR-0074, ADR-0084, ADR-0096 and ADR-0097, and the abuse cases 57 to 61 in docs/security/THREAT_MODEL.md. Use
docs/prompts/module-build-prompt.md as the recipe. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11 continued 13 only, on branch b11c13-notifications. B11 continued 10 to 12 built the NTF module
(ADR-0096, ADR-0097, ADR-0084): build on it, never again. Every new message goes through `MessageQueue.queueIn` (its
trigger seeded by migration and live, its recipient read through the record's own module) and is sent by the claiming
worker outside any transaction; a link it carries is made at send through `MessageLinks` by the record's own module,
never stored. The rest, in this order:
1. The document sends (ADR-0062, A-204): sendBillingDocument (BIL) and sendStatement (WHL), 202 through the outbox,
   a bil.reprint_log row with the channel for a billing document, never a new document; the link a document send
   carries is a document link of its own (DOC: the archived document, a fresh token at each attempt stored only as
   its hash, read by a new public operation by the token alone; a guessed token or the document's id answers 404), or
   for email the archived bytes through an adapter shape with a fake (the provider and key are B13's; with no email
   adapter a message fails visibly). `DocumentSendRequest.recipient` may name only the document's own party's number
   or address (else 422). The remittance advice from pur.SupplierRemittanceReady, once per payment, to the supplier's
   own contact through PUR or MDM; its archive is made after the paying transaction, so a send before it exists waits
   and retries, never fails for good. A failed send is retried without a second archive row.
2. The owner, 2026-11-23 (from the frontend's F12 and F10n): a dunning level picks one of the reminder templates
   `listNotificationTemplates` lists (`PAYMENT_REMINDER_1` to `3`, seeded in 0338) instead of a typed code, and each
   reminder's delivery is recorded per channel (sent, delivered, failed) where WHL's dunning notice shows it, so a failed
   reminder shows as failed (NTF already sends them and logs each attempt). CR-039 at the shop (the crate and the single
   egg, each at its own price; CartLineAdd.uom; test-first with exact pesewas).
Run steps 1.11 to 1.16 of docs/UAT.md, the driver case in scenario 5 and scenario 2 from step 2.12 as a dry run and
record every difference (an order on account can now be dispatched; a crate's eggs can now be returned singly; the
customer's messages and reminders are now sent, a STOP is honoured and reminders wait out quiet hours; the tracking and
receipt SMS go once each).
For B12's reused photographs (the owner, 2026-11-23): `platform.stored_file` already keeps each upload's SHA-256; record
on the proof of delivery whether its photograph or signature matches an earlier upload (as liv.MortalityPhotoReused
does for a death photograph) and publish it for the exception report. If this phase does not, B12 must; say which in the
report.
Stop at the gate and write docs/sessions/B11c13-notifications.md.
```

## B11u — UAT scenario 2 corrections

Branch `b11u-uat-scenario-2-corrections`. Report `docs/sessions/B11u-uat-scenario-2-corrections.md`. Inserted by the parent session on the owner's decision of 2026-11-23 (ADR-0026 Amendments): the four UAT scenario 2 differences and the owner's answers to A-328 (c) and A-329 (b), built as one small lane B phase after B11 continued 13 and before B12. Gate: a quoted line posts its list price, recorded on the quote line at issue, to sales (4000) and the difference to price variance (4210) above or below list and nothing to 4210 at list, every journal balanced, while the customer's document, totals and tax stay as they were to the pesewa and every other line posts exactly as before; an issued quote holds its requested count, capped at what is available and never below zero, released in the same transaction when the quote expires, is replaced or is withdrawn, and handed to the order at conversion with no gap another buyer could take (proved under concurrency); the quote's estimate taxes its delivery fee by the invoice's rule, so a quote and the invoice for the same lines and fee agree to the pesewa, including a case where rounding would differ the other way; a quote for tagged stock converts with no tags and the tags are named at picking; the buyer sees min(their requested quantity, available now) per line, never the total on hand; a withdrawn quote is its own outcome with its reason, outside the win and loss rate and listed as withdrawn; every margin in the code, the contract and the documents is over the selling price and markup is named markup; every new read is authorised and every write refuses the wrong role; scenario 2 of docs/UAT.md rerun at the desk with every remaining difference listed.

**Built (A-350 to A-355, ADR-0098, migrations 0348 and 0349, contract 2.43.0); BL-122 to BL-124 parked.** The four differences and the two answers are gone; the four that remain (a quote converted to delivery, a backorder's hold, a quote's cost by band and the credit check's fee tax) are A-355, for the owner. The owner scheduled them on 2026-11-24: B11u continued builds them and closes lane B.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md, and "Two lanes" below.
List docs/sessions/ and read only the most recent report (docs/sessions/B11c13-notifications.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read section 6 of docs/UAT.md (scenario 2), the scenario 2 dry-run sections of
docs/sessions/B10c5-quote-document-pipeline.md and docs/sessions/B10c6-margin-staff-acceptance-storekeeper.md, the
QUO and ORD requirement blocks of docs/SRS.md (nothing else from the SRS), docs/data-model/quo.md and ord.md, the
QUO, ORD, INV and FIN cards in docs/MODULE_BOUNDARIES.md, ADR-0003 (the posting matrix), ADR-0019, ADR-0021, ADR-0075,
ADR-0081 and ADR-0091, and A-309, A-310, A-328, A-329 and A-331 in docs/ASSUMPTIONS.md. Load hakorem-ledger,
hakorem-money and hakorem-pricing for item 1, hakorem-stock for items 2 and 4, hakorem-security-review before the
pull request. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11u only, on branch b11u-uat-scenario-2-corrections from main, test-first with exact pesewas. The
owner's decisions of 2026-11-23, verbatim: "Decisions on the UAT scenario 2 differences: all four approved as
recommended, built as one small Lane B phase ... before B12."
1. "Price variance: post list price to sales (4000) and the difference to price variance (4210), above or below list.
   This reverses A-310 (a) in the booking only; the customer still pays the quoted price." The list price is the one
   the quote line recorded at issue, so a price list changed after issue never moves the booking; a line the engine
   did not price posts its quoted price as list, with no variance, as today. Test a quoted line above, below and at
   list (no 4210 line at list), each journal balanced; the customer's document, totals and tax unchanged to the pesewa.
   The parent session's leave (2026-11-24): `sale-posting.ts` and FIN's posting rules may change only for QUOTE-sourced
   lines; every other line posts byte-for-byte as today, proved by the existing tests passing untouched. Amend ADR-0003
   if it describes this booking.
2. "Reserve by count at issue, capped at what is available, released when the quote expires, is replaced or withdrawn,
   and passed to the order on conversion. Holds end with the quote, so stock never stays locked by a quote nobody
   answers." Never below zero (ADR-0081 does not apply online); released in the same transaction; passed to the order
   with no gap (test it under concurrency); expiry by the application clock (ADR-0067). A-310 (b) stays: an accepted
   quote's hold lasts until the order takes it or the quote is withdrawn (whether it should also end at a set time is
   the owner's open question: do not change it).
3. "Tax the delivery fee in the estimate by the invoice's rule, so the quote and the invoice agree to the pesewa." The
   `DELIVERY_SERVICE` tax category, the invoice's rounding; test the same lines and fee on a quote and an invoice,
   including a case where rounding would differ if done the other way.
4. "Convert without tags; tags are named at picking." (ADR-0091.) Test a conversion of a quote for tagged stock with no
   tags, then picking that names them.
And the owner's answers: "A-328 (c): a buyer of a 'subject to stock' quote sees how much of their own requested
quantity is available now, never the total stock" (min(requested, available now) per line; staff views unchanged; a
buyer cannot learn total stock by a huge quantity: cap at what they asked, keep the request-size limits). "A-329 (b): a
withdrawn quote is left out of the win and loss rate, but recorded as its own outcome with a reason and shown in the
pipeline as withdrawn" (test the rate with and without withdrawn quotes). The owner's margin rule (2026-11-23):
"margin is over the selling price, (price - cost) / price. Anything worked over cost is markup and must be named
markup": check every margin in code, the contract and the documents, and fix anything that does not follow it, LOUD if
a field is renamed (the new name added, the old deprecated, never removed silently).
Record each item in docs/ASSUMPTIONS.md (A-328 (c) and A-329 (b) as the owner's answers of 2026-11-23; A-310's entry
saying (a) is reversed in the booking only). Security: holds used to lock out other buyers, the buyer's view leaking
stock levels, a withdrawn quote hiding a loss; new abuse paths get rows 64 and 65 of the threat model and reach the
exception report's sources. Rerun scenario 2 of docs/UAT.md at the desk against the built code and list every
remaining difference.
Stop at the gate and write docs/sessions/B11u-uat-scenario-2-corrections.md.
```

## B11u continued — The rest of UAT scenario 2: delivery from a quote, the backorder's hold, the quote's cost, the credit estimate's tax and the accepted quote's hold

Branch `b11u2-uat-scenario-2-rest`. Report `docs/sessions/B11u2-uat-scenario-2-rest.md`. Inserted by the parent session on the owner's decision of 2026-11-24 (ADR-0026 Amendments): BL-123, BL-124 and the accepted quote's hold, as one small lane B phase after B11u and before B12. Gate: UAT scenario 2 of docs/UAT.md runs exactly as written at the desk, including a delivery: an accepted quote converts to a delivery order with its address and zone, its delivery fee charged once on the first dispatch and the order on account credit-checked at dispatch; the 8 goats not sent stay reserved on the backorder, handed over in the dispatching transaction with no gap another buyer could take (proved under concurrency) and never below zero; the quote's estimated cost is the cost of the animals it holds or would hold, so step 2.2 reads 13,200.00 and 30.75 percent exactly with other goats in the pens; the order's estimate for the credit check includes the delivery fee's tax by the invoice's rule, so step 2.9 reads 17,172.00; an order line carries its quote line's band and confirmation reserves only animals of it; an accepted quote's hold ends 7 days after acceptance by the application clock, released in one transaction with an audited reason, after which the quote cannot be converted and the pipeline shows it lapsed after acceptance (7 days less a minute converts, at 7 days it is released, and a conversion racing the job is either converted with its hold or released, never both); every figure of every step matches to the pesewa; every new read is authorised and every write refuses the wrong role; any remaining difference listed (expected: none).

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md, and "Two lanes" below.
List docs/sessions/ and read only the most recent report (docs/sessions/B11u-uat-scenario-2-corrections.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read section 6 of docs/UAT.md (scenario 2), the QUO and ORD requirement blocks of docs/SRS.md (nothing
else from the SRS), docs/data-model/quo.md and ord.md, the QUO, ORD, WHL, INV and DEL cards in
docs/MODULE_BOUNDARIES.md, ADR-0019, ADR-0021, ADR-0075, ADR-0091, ADR-0094, ADR-0095 and ADR-0098, BL-123 and BL-124
in docs/BACKLOG.md, and A-309, A-310, A-351, A-352, A-355 and A-366 in docs/ASSUMPTIONS.md. Load hakorem-stock,
hakorem-money, hakorem-pricing and hakorem-ledger before any of it, hakorem-security-review before the pull request.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B11u continued only, on branch b11u2-uat-scenario-2-rest from main, test-first with exact pesewas. The
owner's decisions of 2026-11-24, verbatim: "BL-123 and BL-124: fix them in one small phase before B12, so UAT scenario 2
runs exactly as written." and "An accepted quote's hold ends 7 days after acceptance." (A-310 (b) amended: the hold
lasts until the order takes it, the quote is withdrawn, or 7 days pass since acceptance, whichever comes first.)
1. BL-123, delivery from a quote: convertQuote takes a delivery order (address, zone and slot, as createOrder takes them
   since B11 continued 8, A-368), its delivery fee charged once on the first dispatch (A-331 (b)) and the credit check
   at dispatch (ADR-0095). Remove A-310 (e)'s refusal, LOUD. Test UAT steps 2.13 and 2.15 as a delivery.
2. BL-123, the backorder keeps its hold: a backorder made from a short first order keeps the stock its first order held
   (A-366 (a) amended), passed in the same transaction without a gap another buyer could take; nothing below zero
   online. Test it under concurrency.
3. BL-124, the quote's cost: a quote line's estimated cost is the cost of the animals it holds (or its band's, when only
   a count is held), not the product's average pool cost (A-309 (c) amended). Margin stays over the selling price,
   (price - cost) / price.
4. BL-124, the credit estimate's tax: the order's estimate for the credit check includes the delivery fee's tax, by the
   invoice's rule (A-352 (d) amended), so step 2.9 reads 17,172.00. Test-first with exact pesewas.
5. BL-124, the band on the order line: an order line carries its quote line's band, so confirmation reserves only
   animals of that band (A-351 (g) amended).
6. The accepted quote's hold ends after 7 days: by the application clock (ADR-0067), measured from the acceptance
   instant; released in one transaction with an audited reason, never by deleting rows; the quote then cannot be
   converted (a clear error), and the pipeline shows it as lapsed after acceptance. Decide conservatively whether it
   counts as lost in the win and loss rate, and record it. Test the boundary: 7 days less a minute converts; at 7 days
   it is released. A quote converted in the same instant the job runs is either converted with its hold or released,
   never both (test it).
Record each item in docs/ASSUMPTIONS.md (A-310 (b) amended by the owner; BL-123 and BL-124 scheduled to this phase).
Security: a quote converted after its hold lapsed, a backorder used to lock stock, a delivery added at conversion to
dodge the credit check, a band switched at confirmation; new abuse paths get rows 66 and 67 of the threat model and
reach the exception report's sources. Rerun scenario 2 of docs/UAT.md at the desk, including a delivery, with section
3's other goats in the pens, and list any remaining difference (expected: none).
Stop at the gate and write docs/sessions/B11u2-uat-scenario-2-rest.md.
```

**Built (A-356 to A-359, A-294 to A-296, migrations 0350 and 0351, contract 2.44.0).** UAT scenario 2 runs as written; no difference remains (A-355 resolved). This closes lane B; B12 reads this phase's report.

## B12 — Capital, costing, reporting and the public API, and the daily exception report

Branch `b12-capital-costing-reporting`. Report `docs/sessions/B12-capital-costing-reporting.md`. Gate: a distribution matches a hand calculation on unit-days and ties exactly to the ledger.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read the last report of each lane (lane B: docs/sessions/B11u2-uat-scenario-2-rest.md,
the rest of UAT scenario 2, which closes lane B; lane A: docs/sessions/B09c-card-payment.md); B12 opens only when
both lanes have merged (owner, 2026-11-17).
Read ../frontend/docs/CONTRACT_REQUESTS.md if it exists: implement what is reasonable, record in the
report what you declined and why, never edit that file and never open frontend source.
For this phase, read the CAP, CST, RPT and API requirement blocks of docs/SRS.md (nothing else from
the SRS), docs/data-model/cap.md, cst.md, rpt.md and api.md, the CAP, CST, RPT and API cards in
docs/MODULE_BOUNDARIES.md, and ADR-0018, ADR-0023, ADR-0028 and ADR-0026 (the daily
exception report), and section 4 of docs/security/THREAT_MODEL.md (the eighteen abuse cases and the
exception kind each names). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 only, on branch b12-capital-costing-reporting: investors, capital contributions and
withdrawals with approval, unit holdings with effective dates, distribution runs by unit-days with
largest-remainder allocation, the lifecycle draft to paid with step-up approval, loans and grants,
overhead allocation, cost object summaries, margin and loss facts, the reporting read model with its
projections and checkpoints, report definitions and schedules, the investor portal's read model, the
public API with keys and webhooks, and, as ADR-0026 proposes, the daily exception report:
GET /exceptions/daily-report, with an item kind for every one of the eighteen abuse cases, each item
carrying its abuse case numbers, actor, amount and subject document, so that B13 can assert it.
The exception report must include order splitting (abuse case 27, owner 2026-11-15, A-168): read
PUR's PurchaseOrders.splitSuspectsIn for the report's day and report each run with its maker, supplier,
orders and total; and the payout changes of case 13 from pur.SupplierPayoutChangeRequested and
pur.SupplierPayoutChanged, with SA-17's payment within 24 hours after a change.
It must include case 28 (B07 continued 1b, A-172): each invoice paid on an approved variance
(pur.SupplierInvoiceMatched or ExpenseInvoiceApproved with varianceApprovalRequestId) and each approved supplier
credit note (pur.SupplierCreditNoteApproved with its returned movements), with maker, approver and amount.
It must include PAY's breaks and reversals (the owner, 2026-11-16, B09a continued 1b): every reconciliation break of
every kind (from the provider sweep, from webhooks, from settlement and bank statement matching, and REFUND_FAILED)
read through the published view pay.pub_reconciliation_break, each with its kind, payment or reference, amount, age
and state; every payment mismatch found against Paystack among them; and each pay.PaymentReversalRequested (abuse
case 32) with its maker, amount and reason, beside pay.RefundRequested (case 12) and pay.WebhookRejected (case 5).
It must include case 2's reused death photographs (B06r, A-175): each liv.MortalityPhotoReused with the record,
the reporter and the earlier records whose photograph had the same bytes; and case 29 (A-176): every processing
reversal from prc.ProcessingOrderReversed with its value, the threshold copied onto it, the maker, the approver
when one was needed, and the reason. Residual risk R18 (B07 continued 2): count the storefront checkouts
started and expired per address a day from shp.CheckoutStarted and shp.CheckoutExpired, as an item when one
address holds stock repeatedly without placing an order.
It must include case 34, inflated rejections at the door (B09e continued 3, A-272, ADR-0076): a RECEIPT_CLAIM item for
each pur.SupplierClaimRaised, with the receipt, the receiver, the claim's maker, the supplier, the rejected quantity,
its reason and its value. And every exception source B9b, B09c, B11 and B11u add (their reports name each one; B11u: `quo.QuoteIssued.holds` for case 64 and `quo.QuoteWithdrawn` for case 65; B11u continued: `quo.AcceptedQuoteLapsed` for case 66 and `backorderHeldQty` on `ord.OrderDispatched` and `ord.OrderCollected` for case 67), at least
each reused till receipt token (a possible till fault or tampering, owner 2026-11-17) and each supervisor's PIN
sign-out of a locked cashier (CR-032).
Write the five tests of ADR-0028 under the names the ADR gives them, and run scenario 4 of
docs/UAT.md as a dry run: the net profit for July to September 2026 in the seed is GHS 41,666.70 and
the hand calculation must match the run to the pesewa.
Coverage (NFR-015, docs/TEST_STRATEGY.md section 6): put the distribution rules under
src/modules/cap/domain/distribution/ and uncomment its 100 percent gate in vitest.config.mts before
the gate passes. Fill every branch it exposes; the gate does not pass on a lowered number.
The owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
NFR-023 performance budget, move its reads onto the hk_report connection, and remove `alerts` and
`exceptionsToday` from RPT's PENDING_FIGURES once the daily exception report answers them. runReport must implement
every report code listReportDefinitions lists, SALES_SUMMARY and PURCHASES included (CR-018), each matching its
contract example's columns.
The owner, 2026-11-16 (A-212 (a)): investor capital arrives through the investor module to the bank, never as cash.
The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-059 to CR-062. Every margin is over the selling price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23), CR-060's margin per crate included. Grant the report and exception
report permissions to the Owner and the Manager (and the Accountant for the financial reports). Give each of these
controls its own exception type: cash drops (witnessed or not), reused photographs, quotes accepted in a staff session,
late cash after a shift closed, and negative stock after an offline sale. Add marking an exception reviewed with a note,
the egg report codes, the VAT return, and the statement and exception report exports. Notes:
- "quotes accepted in a staff session" is the possible staff acceptance of B10 continued 6 (the decision's address and
  browser matched against staff sessions active from the same address in the last 24 hours, never a cookie);
- "reused photographs" means a proof-of-delivery photograph or signature whose content hash matches an earlier upload
  (beside case 2's death photographs); none of B11 continued 6 to 13 recorded that match (B11 continued 13, A-291), so this phase must: record on the proof of delivery whether its photograph or signature matches an earlier upload's SHA-256 in `platform.stored_file` (as liv.MortalityPhotoReused does) and publish it;
- each existing exception kind keeps working, and any rename is LOUD.
Stop at the gate and write docs/sessions/B12-capital-costing-reporting.md.
```

## B12 continued — The rest of CAP, costing, reporting, the daily exception report and the public API

Branch `b12c-cap-cst-rpt-api`, from `main`. Report `docs/sessions/B12c-cap-cst-rpt-api.md`. **Split by B12 continued after CAP (A-386, ADR-0026 Amendments): it built item 1 (the rest of CAP and the investor portal) to its gate; items 2 to 4 and every exception source below moved, unchanged, to B12 continued 2.** Inserted by B12 (A-383, ADR-0026 Amendments): B12 built CAP to its gate (investors, capital and units, distribution runs from draft to paid, UAT scenario 4 at the desk to the pesewa but its portal steps). Gate: UAT scenario 4's steps 4.10 and 4.11 pass through the investor portal (an investor sees only their own units, distribution and statement, and the statement ties to their 3000 and 2300 subledgers); a loan's interest and repayments match FR-CAP-015's figures; and `GET /exceptions/daily-report` answers an item kind for every one of the eighteen abuse cases and every later source named below, each item carrying its abuse case numbers, actor, amount and subject document. If the phase cannot reach that gate it splits again at the first boundary its context will not reach (the rest of CAP, then CST, then RPT and the exception report, then API), after a merged green gate.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12-capital-costing-reporting.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the CAP, CST, RPT and API requirement blocks of docs/SRS.md (nothing else from
the SRS), docs/data-model/cap.md (its "As built in B12" notes first), cst.md, rpt.md and api.md, the CAP, CST, RPT and
API cards in docs/MODULE_BOUNDARIES.md, and ADR-0018, ADR-0023, ADR-0028, ADR-0100 and ADR-0026 (the daily
exception report), and section 4 of docs/security/THREAT_MODEL.md (the eighteen abuse cases and the
exception kind each names, and cases 68 and 69). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued only, on branch b12c-cap-cst-rpt-api, in this order:
1. The rest of CAP (A-380 (f), ADR-0100; build on B12's Capital and Distributions, never change their answers):
   payout details and the identity number sealed (FR-CAP-002: column-encrypted, masked in every response, a payout
   change approved by a different person, each decryption audited), investor documents and the agreement, lifting
   `FIELD_NOT_YET_SUPPORTED` additively; the per-investor statement (FR-CAP-013, tied to the 3000 and 2300
   subledgers); return metrics (FR-CAP-014: ROI, payback and IRR without a float, as exact as the SRS asks);
   loans and grants (FR-CAP-015, ADR-0003's cap.LoanDrawn, cap.InterestAccrued, cap.LoanRepaid and
   cap.GrantReceived, the interest accrued monthly half-up, a repayment to interest first; a lender who is not an
   investor still gets an INVESTOR subledger party for 2400, decided in an ADR); and the investor portal's read model
   (the six `investor` operations, the INVESTOR realm, an investor reading only their own record), with UAT scenario
   4's steps 4.10 and 4.11.
2. CST: overhead allocation, cost object summaries, margin and loss facts.
3. RPT: the reporting read model with its projections and checkpoints, report definitions and schedules, and, as
   ADR-0026 proposes, the daily exception report: GET /exceptions/daily-report, with an item kind for every one of the
   eighteen abuse cases, each item carrying its abuse case numbers, actor, amount and subject document, so that B13
   can assert it.
The exception report must include order splitting (abuse case 27, owner 2026-11-15, A-168): read
PUR's PurchaseOrders.splitSuspectsIn for the report's day and report each run with its maker, supplier,
orders and total; and the payout changes of case 13 from pur.SupplierPayoutChangeRequested and
pur.SupplierPayoutChanged, with SA-17's payment within 24 hours after a change.
It must include case 28 (B07 continued 1b, A-172): each invoice paid on an approved variance
(pur.SupplierInvoiceMatched or ExpenseInvoiceApproved with varianceApprovalRequestId) and each approved supplier
credit note (pur.SupplierCreditNoteApproved with its returned movements), with maker, approver and amount.
It must include PAY's breaks and reversals (the owner, 2026-11-16, B09a continued 1b): every reconciliation break of
every kind (from the provider sweep, from webhooks, from settlement and bank statement matching, and REFUND_FAILED)
read through the published view pay.pub_reconciliation_break, each with its kind, payment or reference, amount, age
and state; every payment mismatch found against Paystack among them; and each pay.PaymentReversalRequested (abuse
case 32) with its maker, amount and reason, beside pay.RefundRequested (case 12) and pay.WebhookRejected (case 5).
It must include case 2's reused death photographs (B06r, A-175): each liv.MortalityPhotoReused with the record,
the reporter and the earlier records whose photograph had the same bytes; and case 29 (A-176): every processing
reversal from prc.ProcessingOrderReversed with its value, the threshold copied onto it, the maker, the approver
when one was needed, and the reason. Residual risk R18 (B07 continued 2): count the storefront checkouts
started and expired per address a day from shp.CheckoutStarted and shp.CheckoutExpired, as an item when one
address holds stock repeatedly without placing an order.
It must include case 34, inflated rejections at the door (B09e continued 3, A-272, ADR-0076): a RECEIPT_CLAIM item for
each pur.SupplierClaimRaised, with the receipt, the receiver, the claim's maker, the supplier, the rejected quantity,
its reason and its value. And every exception source B9b, B09c, B11 and B11u add (their reports name each one; B11u: `quo.QuoteIssued.holds` for case 64 and `quo.QuoteWithdrawn` for case 65; B11u continued: `quo.AcceptedQuoteLapsed` for case 66 and `backorderHeldQty` on `ord.OrderDispatched` and `ord.OrderCollected` for case 67), at least
each reused till receipt token (a possible till fault or tampering, owner 2026-11-17) and each supervisor's PIN
sign-out of a locked cashier (CR-032).
   And CAP's own (B12, abuse cases 68 and 69): each `cap.CapitalWithdrawn` with who asked and who approved, each
   `cap.DistributionDeclared` and `cap.DistributionPaid` with the maker, the checker and the amounts, each
   `cap.CapitalContributed` whose value date is before the day it was recorded, and each run whose retention rate is
   not the owner's 40 percent. And BL-108: a mobile money success the provider reports after the payment had failed
   is raised as a break (`PROVIDER_PAID_AFTER_FAILURE`), as a card's is, and reaches the exception report; PAY is
   shared: build it additively.
The owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
NFR-023 performance budget, move its reads onto the hk_report connection, and remove `alerts` and
`exceptionsToday` from RPT's PENDING_FIGURES once the daily exception report answers them. runReport must implement
every report code listReportDefinitions lists, SALES_SUMMARY and PURCHASES included (CR-018), each matching its
contract example's columns.
The owner, 2026-11-16 (A-212 (a)): investor capital arrives through the investor module to the bank, never as cash.
The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-059 to CR-062. Every margin is over the selling price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23), CR-060's margin per crate included. Grant the report and exception
report permissions to the Owner and the Manager (and the Accountant for the financial reports). Give each of these
controls its own exception type: cash drops (witnessed or not), reused photographs, quotes accepted in a staff session,
late cash after a shift closed, and negative stock after an offline sale. Add marking an exception reviewed with a note,
the egg report codes, the VAT return, and the statement and exception report exports. Notes:
- "quotes accepted in a staff session" is the possible staff acceptance of B10 continued 6 (the decision's address and
  browser matched against staff sessions active from the same address in the last 24 hours, never a cookie);
- "reused photographs" means a proof-of-delivery photograph or signature whose content hash matches an earlier upload
  (beside case 2's death photographs); none of B11 continued 6 to 13 recorded that match (B11 continued 13, A-291), so this phase must: record on the proof of delivery whether its photograph or signature matches an earlier upload's SHA-256 in `platform.stored_file` (as liv.MortalityPhotoReused does) and publish it;
- each existing exception kind keeps working, and any rename is LOUD.
4. API: the public API with keys and webhooks.
Stop at the gate and write docs/sessions/B12c-cap-cst-rpt-api.md.
```

## B12 continued 2 — Costing, reporting, the daily exception report and the public API

Branch `b12c2-cst-rpt-api`, from `main`. Report `docs/sessions/B12c2-cst-rpt-api.md`. **Split by B12 continued 2 after CST (A-389, ADR-0026 Amendments): it built item 1 (CST) to its gate; items 2 and 3 and every exception source move unchanged to B12 continued 3, with abuse case 72.** Inserted by B12 continued (A-386, ADR-0026 Amendments): B12 continued built the rest of CAP to its gate (payout details and the identity number sealed, documents, the statement, return metrics, loans and grants, the investor portal with UAT scenario 4's steps 4.10 and 4.11; ADR-0101). Gate: `GET /exceptions/daily-report` answers an item kind for every one of the eighteen abuse cases and every later source named below, each item carrying its abuse case numbers, actor, amount and subject document. If the phase cannot reach that gate it splits again at the first boundary its context will not reach (CST, then RPT and the exception report, then API), after a merged green gate.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c-cap-cst-rpt-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the CST, RPT and API requirement blocks of docs/SRS.md (nothing else from
the SRS), docs/data-model/cst.md, rpt.md and api.md, the CAP, CST, RPT and API cards in docs/MODULE_BOUNDARIES.md
(CAP's for the events it publishes), and ADR-0018, ADR-0023, ADR-0100, ADR-0101 and ADR-0026 (the daily
exception report), and section 4 of docs/security/THREAT_MODEL.md (the eighteen abuse cases and the
exception kind each names, and cases 68 to 71). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 2 only, on branch b12c2-cst-rpt-api, in this order (CAP was finished in B12 continued,
ADR-0101: never change its answers):
1. CST: overhead allocation, cost object summaries, margin and loss facts.
2. RPT: the reporting read model with its projections and checkpoints, report definitions and schedules, and, as
   ADR-0026 proposes, the daily exception report: GET /exceptions/daily-report, with an item kind for every one of the
   eighteen abuse cases, each item carrying its abuse case numbers, actor, amount and subject document, so that B13
   can assert it.
The exception report must include order splitting (abuse case 27, owner 2026-11-15, A-168): read
PUR's PurchaseOrders.splitSuspectsIn for the report's day and report each run with its maker, supplier,
orders and total; and the payout changes of case 13 from pur.SupplierPayoutChangeRequested and
pur.SupplierPayoutChanged, with SA-17's payment within 24 hours after a change.
It must include case 28 (B07 continued 1b, A-172): each invoice paid on an approved variance
(pur.SupplierInvoiceMatched or ExpenseInvoiceApproved with varianceApprovalRequestId) and each approved supplier
credit note (pur.SupplierCreditNoteApproved with its returned movements), with maker, approver and amount.
It must include PAY's breaks and reversals (the owner, 2026-11-16, B09a continued 1b): every reconciliation break of
every kind (from the provider sweep, from webhooks, from settlement and bank statement matching, and REFUND_FAILED)
read through the published view pay.pub_reconciliation_break, each with its kind, payment or reference, amount, age
and state; every payment mismatch found against Paystack among them; and each pay.PaymentReversalRequested (abuse
case 32) with its maker, amount and reason, beside pay.RefundRequested (case 12) and pay.WebhookRejected (case 5).
It must include case 2's reused death photographs (B06r, A-175): each liv.MortalityPhotoReused with the record,
the reporter and the earlier records whose photograph had the same bytes; and case 29 (A-176): every processing
reversal from prc.ProcessingOrderReversed with its value, the threshold copied onto it, the maker, the approver
when one was needed, and the reason. Residual risk R18 (B07 continued 2): count the storefront checkouts
started and expired per address a day from shp.CheckoutStarted and shp.CheckoutExpired, as an item when one
address holds stock repeatedly without placing an order.
It must include case 34, inflated rejections at the door (B09e continued 3, A-272, ADR-0076): a RECEIPT_CLAIM item for
each pur.SupplierClaimRaised, with the receipt, the receiver, the claim's maker, the supplier, the rejected quantity,
its reason and its value. And every exception source B9b, B09c, B11 and B11u add (their reports name each one; B11u: `quo.QuoteIssued.holds` for case 64 and `quo.QuoteWithdrawn` for case 65; B11u continued: `quo.AcceptedQuoteLapsed` for case 66 and `backorderHeldQty` on `ord.OrderDispatched` and `ord.OrderCollected` for case 67), at least
each reused till receipt token (a possible till fault or tampering, owner 2026-11-17) and each supervisor's PIN
sign-out of a locked cashier (CR-032).
   And CAP's own (B12, abuse cases 68 and 69): each `cap.CapitalWithdrawn` with who asked and who approved, each
   `cap.DistributionDeclared` and `cap.DistributionPaid` with the maker, the checker and the amounts, each
   `cap.CapitalContributed` whose value date is before the day it was recorded, and each run whose retention rate is
   not the owner's 40 percent. And B12 continued's (abuse cases 70 and 71, ADR-0101): each
   `cap.InvestorPayoutChangeRequested` and `cap.InvestorPayoutChanged` with the maker, the checker and the masked details
   before and after, with a distribution payment within 24 hours after a change; each loan or grant drawn
   (`cap.LoanDrawn`, `cap.GrantReceived`) with its maker and approver, and each `cap.LoanRepaid` with who recorded it;
   and each month of a loan or grant the daily accrual job could not accrue (`financing-accrual`'s `blocked`). And BL-108: a mobile money success the provider reports after the payment had failed
   is raised as a break (`PROVIDER_PAID_AFTER_FAILURE`), as a card's is, and reaches the exception report; PAY is
   shared: build it additively.
The owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
NFR-023 performance budget, move its reads onto the hk_report connection, and remove `alerts` and
`exceptionsToday` from RPT's PENDING_FIGURES once the daily exception report answers them. runReport must implement
every report code listReportDefinitions lists, SALES_SUMMARY and PURCHASES included (CR-018), each matching its
contract example's columns.
The owner, 2026-11-16 (A-212 (a)): investor capital arrives through the investor module to the bank, never as cash.
The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-059 to CR-062. Every margin is over the selling price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23), CR-060's margin per crate included. Grant the report and exception
report permissions to the Owner and the Manager (and the Accountant for the financial reports). Give each of these
controls its own exception type: cash drops (witnessed or not), reused photographs, quotes accepted in a staff session,
late cash after a shift closed, and negative stock after an offline sale. Add marking an exception reviewed with a note,
the egg report codes, the VAT return, and the statement and exception report exports. Notes:
- "quotes accepted in a staff session" is the possible staff acceptance of B10 continued 6 (the decision's address and
  browser matched against staff sessions active from the same address in the last 24 hours, never a cookie);
- "reused photographs" means a proof-of-delivery photograph or signature whose content hash matches an earlier upload
  (beside case 2's death photographs); none of B11 continued 6 to 13 recorded that match (B11 continued 13, A-291), so this phase must: record on the proof of delivery whether its photograph or signature matches an earlier upload's SHA-256 in `platform.stored_file` (as liv.MortalityPhotoReused does) and publish it;
- each existing exception kind keeps working, and any rename is LOUD.
3. API: the public API with keys and webhooks.
Stop at the gate and write docs/sessions/B12c2-cst-rpt-api.md.
```

## B12 continued 3 — Reporting, the daily exception report and the public API

Branch `b12c3-rpt-api`, from `main`. Report `docs/sessions/B12c3-rpt-api.md`. Inserted by B12 continued 2 (A-389, ADR-0026 Amendments): B12 continued 2 built CST to its gate (labour and overhead allocation through inventory, cost objects by element, margins over the selling price tying to the ledger, break-even, losses, the projections' rebuild; ADR-0102). Gate: `GET /exceptions/daily-report` answers an item kind for every one of the eighteen abuse cases and every later source named below, each item carrying its abuse case numbers, actor, amount and subject document. If the phase cannot reach that gate it splits again at the first boundary its context will not reach (RPT's read model and the exception report, then the reports, exports and dashboard, then API), after a merged green gate.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c2-cst-rpt-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from
the SRS), docs/data-model/rpt.md and api.md, the CAP, CST, RPT and API cards in docs/MODULE_BOUNDARIES.md
(CAP's and CST's for the events they publish), and ADR-0023, ADR-0100, ADR-0101, ADR-0102 and ADR-0026 (the daily
exception report), and section 4 of docs/security/THREAT_MODEL.md (the eighteen abuse cases and the
exception kind each names, and cases 68 to 72). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 3 only, on branch b12c3-rpt-api, in this order (CAP was finished in B12 continued,
ADR-0101, and CST in B12 continued 2, ADR-0102: never change their answers):
1. RPT: the reporting read model with its projections and checkpoints, report definitions and schedules, and, as
   ADR-0026 proposes, the daily exception report: GET /exceptions/daily-report, with an item kind for every one of the
   eighteen abuse cases, each item carrying its abuse case numbers, actor, amount and subject document, so that B13
   can assert it.
The exception report must include order splitting (abuse case 27, owner 2026-11-15, A-168): read
PUR's PurchaseOrders.splitSuspectsIn for the report's day and report each run with its maker, supplier,
orders and total; and the payout changes of case 13 from pur.SupplierPayoutChangeRequested and
pur.SupplierPayoutChanged, with SA-17's payment within 24 hours after a change.
It must include case 28 (B07 continued 1b, A-172): each invoice paid on an approved variance
(pur.SupplierInvoiceMatched or ExpenseInvoiceApproved with varianceApprovalRequestId) and each approved supplier
credit note (pur.SupplierCreditNoteApproved with its returned movements), with maker, approver and amount.
It must include PAY's breaks and reversals (the owner, 2026-11-16, B09a continued 1b): every reconciliation break of
every kind (from the provider sweep, from webhooks, from settlement and bank statement matching, and REFUND_FAILED)
read through the published view pay.pub_reconciliation_break, each with its kind, payment or reference, amount, age
and state; every payment mismatch found against Paystack among them; and each pay.PaymentReversalRequested (abuse
case 32) with its maker, amount and reason, beside pay.RefundRequested (case 12) and pay.WebhookRejected (case 5).
It must include case 2's reused death photographs (B06r, A-175): each liv.MortalityPhotoReused with the record,
the reporter and the earlier records whose photograph had the same bytes; and case 29 (A-176): every processing
reversal from prc.ProcessingOrderReversed with its value, the threshold copied onto it, the maker, the approver
when one was needed, and the reason. Residual risk R18 (B07 continued 2): count the storefront checkouts
started and expired per address a day from shp.CheckoutStarted and shp.CheckoutExpired, as an item when one
address holds stock repeatedly without placing an order.
It must include case 34, inflated rejections at the door (B09e continued 3, A-272, ADR-0076): a RECEIPT_CLAIM item for
each pur.SupplierClaimRaised, with the receipt, the receiver, the claim's maker, the supplier, the rejected quantity,
its reason and its value. And every exception source B9b, B09c, B11 and B11u add (their reports name each one; B11u: `quo.QuoteIssued.holds` for case 64 and `quo.QuoteWithdrawn` for case 65; B11u continued: `quo.AcceptedQuoteLapsed` for case 66 and `backorderHeldQty` on `ord.OrderDispatched` and `ord.OrderCollected` for case 67), at least
each reused till receipt token (a possible till fault or tampering, owner 2026-11-17) and each supervisor's PIN
sign-out of a locked cashier (CR-032).
   And CAP's own (B12, abuse cases 68 and 69): each `cap.CapitalWithdrawn` with who asked and who approved, each
   `cap.DistributionDeclared` and `cap.DistributionPaid` with the maker, the checker and the amounts, each
   `cap.CapitalContributed` whose value date is before the day it was recorded, and each run whose retention rate is
   not the owner's 40 percent. And B12 continued's (abuse cases 70 and 71, ADR-0101): each
   `cap.InvestorPayoutChangeRequested` and `cap.InvestorPayoutChanged` with the maker, the checker and the masked details
   before and after, with a distribution payment within 24 hours after a change; each loan or grant drawn
   (`cap.LoanDrawn`, `cap.GrantReceived`) with its maker and approver, and each `cap.LoanRepaid` with who recorded it;
   and each month of a loan or grant the daily accrual job could not accrue (`financing-accrual`'s `blocked`). And CST's own
   (B12 continued 2, abuse case 72, ADR-0102): each `cst.OverheadAllocated` with its maker, its checker, the period and the
   amounts capitalised and expensed, and each `cst.ProjectionDriftDetected` with both figures. And BL-108: a mobile money success the provider reports after the payment had failed
   is raised as a break (`PROVIDER_PAID_AFTER_FAILURE`), as a card's is, and reaches the exception report; PAY is
   shared: build it additively.
The owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
NFR-023 performance budget, move its reads onto the hk_report connection, and remove `alerts` and
`exceptionsToday` from RPT's PENDING_FIGURES once the daily exception report answers them. runReport must implement
every report code listReportDefinitions lists, SALES_SUMMARY and PURCHASES included (CR-018), each matching its
contract example's columns.
The owner, 2026-11-16 (A-212 (a)): investor capital arrives through the investor module to the bank, never as cash.
The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-059 to CR-062. Every margin is over the selling price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23), CR-060's margin per crate included. Grant the report and exception
report permissions to the Owner and the Manager (and the Accountant for the financial reports). Give each of these
controls its own exception type: cash drops (witnessed or not), reused photographs, quotes accepted in a staff session,
late cash after a shift closed, and negative stock after an offline sale. Add marking an exception reviewed with a note,
the egg report codes, the VAT return, and the statement and exception report exports. Notes:
- "quotes accepted in a staff session" is the possible staff acceptance of B10 continued 6 (the decision's address and
  browser matched against staff sessions active from the same address in the last 24 hours, never a cookie);
- "reused photographs" means a proof-of-delivery photograph or signature whose content hash matches an earlier upload
  (beside case 2's death photographs); none of B11 continued 6 to 13 recorded that match (B11 continued 13, A-291), so this phase must: record on the proof of delivery whether its photograph or signature matches an earlier upload's SHA-256 in `platform.stored_file` (as liv.MortalityPhotoReused does) and publish it;
- each existing exception kind keeps working, and any rename is LOUD.
2. API: the public API with keys and webhooks.
Stop at the gate and write docs/sessions/B12c3-rpt-api.md.
```

## B12 continued 4 — Reports, exports, the dashboard and the public API

**Split by B12 continued 4 itself (A-395):** it built the seed, the coverage check, the owner's exception rules setting and CR-062's report grants, and moved the rest, unchanged, to B12 continued 5 below. The opener is kept as it ran.

Branch `b12c4-rpt-reports-api`, from `main`. Report `docs/sessions/B12c4-rpt-reports-api.md`. Inserted by B12 continued 3 (A-391, ADR-0026 Amendments): B12 continued 3 built RPT's read model and the daily exception report to the phase's gate (ADR-0103: every abuse case 1 to 18 and every later source, each item with its abuse cases, actor, amount and subject document; CR-059's review and five kinds; BL-108; the reused proof-of-delivery photograph). Gate: runReport answers every report code listReportDefinitions lists, each in its contract example's columns, and exports it as PDF and XLSX (the statements and the exception report among them); the owner dashboard answers within NFR-023 from the `hk_report` connection with `alerts` and `exceptionsToday` no longer pending; the public API's keys and signed webhooks pass their abuse tests. If the phase cannot reach that gate it splits again at the first boundary its context will not reach (the reports, exports and dashboard, then API), after a merged green gate.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c3-rpt-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/rpt.md and api.md, the RPT and API cards in docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0103 and
ADR-0026, and section 4 of docs/security/THREAT_MODEL.md (cases 9 and 73, and the rows 74 and 75 this phase may add).
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 4 only, on branch b12c4-rpt-reports-api, in this order (CAP was finished in B12 continued,
ADR-0101, CST in B12 continued 2, ADR-0102, and the daily exception report in B12 continued 3, ADR-0103: never change
their answers; a new exception source is a classifier entry and its test):
1. RPT: report definitions and schedules (`rpt.report_definition`, `rpt.report_schedule`, `rpt.report_run`), with the
   reporting facts each report reads (`docs/data-model/rpt.md`) and FR-RPT-010's nightly comparison of their key totals
   (`rpt.ProjectionDriftDetected`). runReport must implement every report code listReportDefinitions lists,
   SALES_SUMMARY and PURCHASES included (CR-018), each matching its contract example's columns; every export audited
   with its row count (a bulk export needs step-up and lands on the exception report as BULK_EXPORT, which B12
   continued 3 already reads from the audit trail).
The owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
NFR-023 performance budget, move its reads onto the hk_report connection, and remove `alerts` and
`exceptionsToday` from RPT's PENDING_FIGURES (the daily exception report answers them now: B12 continued 3).
The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-060 to CR-062. Every margin is over the selling
price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23),
CR-060's margin per crate included. Grant the report permissions to the Owner and the Manager (and the Accountant for
the financial reports). Add the egg report codes (CR-060), the VAT return (CR-061), and the statement and exception
report exports (CR-062: PROFIT_AND_LOSS, BALANCE_SHEET, TRIAL_BALANCE and DAILY_EXCEPTIONS, their figures the
operations' own). With CR-062's report seed, extend the seed as B12 to B12 continued 3 left it: invented data so the
seeded farm exercises the investor portal (logins seeded only without a usable password, set through the reset), a
CST allocation run, and at least one exception item of each kind on a seeded day. Never seed a password, token or key.
2. API: the public API with keys and webhooks.
Stop at the gate and write docs/sessions/B12c4-rpt-reports-api.md.
```

## B12f — The frontend's F10o follow-ups: who approved a quote version, and the receipt SMS for every till sale

Branch `b12f-f10o-approver-receipt-sms`, from `main`. Report `docs/sessions/B12f-f10o-approver-receipt-sms.md`. Inserted by the parent session on the owner's decisions of 2026-11-24, from the frontend's F10o, as one small phase before B12 continued 5 (A-396, ADR-0026 Amendments). It reads B12 continued 4's report; B12 continued 5 then reads B12f's. Gate: an approved quote version names its approver in `QuoteVersion.approvedBy` and every other version answers null, never on the buyer's views, and the approver's `issueQuoteVersion` is still refused while another person's succeeds; a till sale with the buyer's phone and a live till link gets exactly one receipt text, a replayed sync or a redelivered event never a second, a sale with no phone none and a sale with no till link `NO_LINK`; a live counter sale gets one too if its till makes a receipt link, and if it does not (ADR-0083), it sends none and the report says why, with POS unchanged. One small phase, no split planned.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c4-rpt-reports-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the QUO, NTF and POS requirement blocks of docs/SRS.md that these items touch (nothing else from
the SRS), docs/data-model/quo.md and ntf.md, ADR-0074, ADR-0083, ADR-0084, ADR-0096 and ADR-0097, and A-349 and A-376
in docs/ASSUMPTIONS.md. Load hakorem-endpoint, hakorem-offline, hakorem-security-review and hakorem-tests.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12f only, on branch b12f-f10o-approver-receipt-sms from main, test-first, in this order. The owner,
2026-11-24, from the frontend's F10o (A-396), verbatim:
"Quote versions: say who approved each version, so the console can hide 'Issue and send' from the approver instead of
letting them be refused." and "Till receipts: send the receipt link by SMS to the customer's phone, using the messaging
built in B11. The link is the shop's address followed by /r/{token}, with the shop's address from configuration, never
hard-coded." The owner then chose: every till sale where the buyer gave a phone number gets the receipt text, online or
offline. This amends A-349 (c), which sent it only for a sale synced after the till was offline.
1. QUO: `QuoteVersion.approvedBy` (PrincipalRef or null: null unless the version went through approval and was
   approved), read from the approval decision already recorded, never stored twice; additive, optional to clients and
   LOUD as a new field on an existing answer. Only callers who may already read the quote version see it, never the
   buyer's views (`viewQuoteByLink`, `listMyQuotes`). The rule is unchanged and stays tested: `issueQuoteVersion` by
   the approver is refused (`APPROVER_CANNOT_ISSUE`), by another person it issues.
2. NTF: the receipt text for every counter sale a till made, live or synced, where the sale carries the buyer's phone,
   once, to that number read at send. Keep everything A-349 and ADR-0084 built: the link made at send by POS's
   `issueMessageLinkIn`, bound to the sale's till link, `RECEIPT_LINK_BASE_URL` + `/r/` + token, never hard-coded and
   never stored; a sale with no till link gets no text (`NO_LINK`, BL-118 unchanged); transactional (A-376: a marketing
   opt-out never stops it), but the hourly limit does; a replayed sync or a duplicate event sends one text, never two.
   Check first whether a live sale's till makes a receipt link (ADR-0083); if it does not, a live sale sends nothing
   and the report records why, rather than changing POS. POS, IAM and PAY change only additively; an existing POS
   function, constraint or answer changes only with the parent session's leave.
Stop at the gate and write docs/sessions/B12f-f10o-approver-receipt-sms.md.
```

## B12 continued 5 — Reports, exports, the dashboard and the public API

**Split by B12 continued 5 itself (A-399):** it built BL-133, the live counter sale's receipt link, to its gate (migration 0377, `CounterSale.receiptToken`, contract 2.51.0, A-398), and moved the rest, unchanged, to B12 continued 6 below. The opener is kept as it ran.

Branch `b12c5-rpt-reports-api`, from `main`. Report `docs/sessions/B12c5-rpt-reports-api.md`. Inserted by B12 continued 4 (A-395, ADR-0026 Amendments): B12 continued 4 built the seeded farm's reporting slice (A-392: two investors' portal logins, a posted CST run, an exception item of every kind on the seed's day), closed the exception report's coverage of abuse cases 1 to 73 (22, 39 and 46 named; 38 and 52 prevented), made the checkout holding threshold the Owner's audited setting (the owner, 2026-11-24, ADR-0104, A-394) and seeded CR-062's report grants (A-393: `rpt.report.read` and `rpt.report.export` for the Owner, the Manager and the Accountant; `rpt.report.export.bulk` the Owner's). Gate: runReport answers every report code listReportDefinitions lists, each in its contract example's columns, and exports it as PDF and XLSX (the statements and the exception report among them); the owner dashboard answers within NFR-023 from the `hk_report` connection with `alerts` and `exceptionsToday` no longer pending; the public API's keys and signed webhooks pass their abuse tests. If the phase cannot reach that gate it splits again at the first boundary its context will not reach (the reports, exports and dashboard, then API), after a merged green gate. B12f, inserted before it on the owner's decisions of 2026-11-24 (A-396), runs first, so B12 continued 5 reads B12f's report.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12f-f10o-approver-receipt-sms.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/rpt.md and api.md, the RPT and API cards in docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0103, ADR-0104
and ADR-0026, and section 4 of docs/security/THREAT_MODEL.md (cases 9 and 73, and the rows 74 and 75 this phase may add).
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 5 only, on branch b12c5-rpt-reports-api, in this order (CAP was finished in B12 continued,
ADR-0101, CST in B12 continued 2, ADR-0102, the daily exception report in B12 continued 3, ADR-0103, and the seed and
the exception rules setting in B12 continued 4, ADR-0104: never change their answers; a new exception source is a
classifier entry and its test, and a new seeded item goes through farm-rpt.ts):
1. RPT: report definitions and schedules (`rpt.report_definition`, `rpt.report_schedule`, `rpt.report_run`), with the
   reporting facts each report reads (`docs/data-model/rpt.md`) and FR-RPT-010's nightly comparison of their key totals
   (`rpt.ProjectionDriftDetected`). runReport must implement every report code listReportDefinitions lists,
   SALES_SUMMARY and PURCHASES included (CR-018), each matching its contract example's columns; every export audited
   with its row count (a bulk export needs `rpt.report.export.bulk` with step-up and lands on the exception report as
   BULK_EXPORT, which B12 continued 3 already reads from the audit trail). The permissions and their grants exist
   (migrations 0374 and 0375, A-393): decide in the application which reports the Accountant runs (the financial ones).
The owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
NFR-023 performance budget, move its reads onto the hk_report connection, and remove `alerts` and
`exceptionsToday` from RPT's PENDING_FIGURES (the daily exception report answers them now: B12 continued 3).
The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-060 to CR-062. Every margin is over the selling
price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23),
CR-060's margin per crate included. Add the egg report codes (CR-060), the VAT return (CR-061, tied to the ledger's tax
accounts to the pesewa), and the statement and exception report exports (CR-062: PROFIT_AND_LOSS, BALANCE_SHEET,
TRIAL_BALANCE and DAILY_EXCEPTIONS, their figures the operations' own). Extend farm-rpt.ts with a seeded report run and
schedule. Never seed a password, token or key.
2. API: the public API with keys (hashed, scoped, revocable, rate-limited) and webhooks (signed, replay-safe, retried
   through the outbox).
Stop at the gate and write docs/sessions/B12c5-rpt-reports-api.md.
```

## B12 continued 6 — Reports, exports, the dashboard and the public API

**Split by B12 continued 6 itself (A-401):** it built the owner's decision of 2026-11-25 on the 'no link' receipt items ("Count them, list only refusals": a till sale that sent no receipt token is counted, one line per branch and day, `countLines`, migration 0378, A-400) and CR-064 (the store's read of an order says what the customer is asked), confirmed BL-108 already built in B12 continued 3, and moved the rest, unchanged, to B12 continued 7 below. The opener is kept as it ran.

Branch `b12c6-rpt-reports-api`, from `main`. Report `docs/sessions/B12c6-rpt-reports-api.md`. Inserted by B12 continued 5 (A-399, ADR-0026 Amendments): B12 continued 5 built BL-133 to its gate (a live counter sale's till makes its receipt link, so the receipt text goes for every till sale where the buyer gave a phone number, online or offline: `CounterSale.receiptToken`, migration 0377, `pos.CounterSaleFlagged`, NTF's `SALE_RECEIPT` for every till sale, ADR-0083 and ADR-0084 Amendments, A-398) and moved the rest of its scope here unchanged. Gate: runReport answers every report code listReportDefinitions lists, each in its contract example's columns, and exports it as PDF and XLSX (the statements and the exception report among them); the owner dashboard answers within NFR-023 from the `hk_report` connection with `alerts` and `exceptionsToday` no longer pending; the public API's keys and signed webhooks pass their abuse tests. If the phase cannot reach that gate it splits again at the first boundary its context will not reach (the reports, exports and dashboard, then API), after a merged green gate.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c5-rpt-reports-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/rpt.md and api.md, the RPT and API cards in docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0103, ADR-0104
and ADR-0026, and section 4 of docs/security/THREAT_MODEL.md (cases 9 and 73, and the rows 74 and 75 this phase may add).
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 6 only, on branch b12c6-rpt-reports-api, in this order (CAP was finished in B12 continued,
ADR-0101, CST in B12 continued 2, ADR-0102, the daily exception report in B12 continued 3, ADR-0103, the seed and
the exception rules setting in B12 continued 4, ADR-0104, and BL-133 in B12 continued 5: never change their answers;
a new exception source is a classifier entry and its test, and a new seeded item goes through farm-rpt.ts):
1. RPT: report definitions and schedules (`rpt.report_definition`, `rpt.report_schedule`, `rpt.report_run`), with the
   reporting facts each report reads (`docs/data-model/rpt.md`) and FR-RPT-010's nightly comparison of their key totals
   (`rpt.ProjectionDriftDetected`). runReport must implement every report code listReportDefinitions lists,
   SALES_SUMMARY and PURCHASES included (CR-018), each matching its contract example's columns; every export audited
   with its row count (a bulk export needs `rpt.report.export.bulk` with step-up and lands on the exception report as
   BULK_EXPORT, which B12 continued 3 already reads from the audit trail). The permissions and their grants exist
   (migrations 0374 and 0375, A-393): decide in the application which reports the Accountant runs (the financial ones).
The owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
NFR-023 performance budget, move its reads onto the hk_report connection, and remove `alerts` and
`exceptionsToday` from RPT's PENDING_FIGURES (the daily exception report answers them now: B12 continued 3).
The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-060 to CR-062. Every margin is over the selling
price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23),
CR-060's margin per crate included. Add the egg report codes (CR-060), the VAT return (CR-061, tied to the ledger's tax
accounts to the pesewa), and the statement and exception report exports (CR-062: PROFIT_AND_LOSS, BALANCE_SHEET,
TRIAL_BALANCE and DAILY_EXCEPTIONS, their figures the operations' own). Bring in BL-108 for mobile money: a success
the provider reports after the payment had failed is raised as a break (`PROVIDER_PAID_AFTER_FAILURE`), as a card's
is, and reaches the exception report (PAY is shared: additive only; ask the parent session before changing an
existing function). Extend farm-rpt.ts with a seeded report run and schedule. Never seed a password, token or key.
2. API: the public API with keys (hashed, scoped, revocable, rate-limited) and webhooks (signed, replay-safe, retried
   through the outbox).
Stop at the gate and write docs/sessions/B12c6-rpt-reports-api.md.
```

## B12g — The frontend's F10p follow-ups: a bad-debt write-off approved by the Owner or the Manager, and the card customer's return (CR-065)

Branch `b12g-f10p-bad-debt-card-return`, from `main`. Report `docs/sessions/B12g-f10p-bad-debt-card-return.md`. Inserted by the parent session on the owner's decisions of 2026-11-25, from the frontend's F10p, as one small phase before B12 continued 7 (A-402, A-403, ADR-0026 Amendments). It reads B12 continued 6's report; B12 continued 7 then reads B12g's. Gate: a Manager approves an Accountant's partial write-off and it posts Dr 6940 Cr 1200 for exactly that amount, an Owner likewise; the Owner who raised one cannot approve it (`MAKER_CANNOT_CHECK`), every other role is refused, a write-off without a reason or above what is owed is refused; the remainder stays owed, in its ageing bucket by its original due date, moves to the next bucket as the application clock passes, ties to 1200 and can be paid exactly or written off again; Paystack is given the fixed return route `/checkout/return` under the shop's configured address with no token and no order id; a 503 with the order placed names its number and tracking token in `details`, a replay answers the same, and a 503 with nothing placed names neither. One small phase, no split planned.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c6-rpt-reports-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the WHL (FR-WHL-012), SHP and PAY (card) requirement blocks of docs/SRS.md that these items touch
(nothing else from the SRS), docs/data-model/whl.md, ADR-0003 (the bad-debt posting), ADR-0074 and ADR-0090, the B09c
report (docs/sessions/B09c-card-payment.md) for the card page and its return address, and A-287, A-321, A-402 and A-403
in docs/ASSUMPTIONS.md. Load hakorem-migration, hakorem-endpoint, hakorem-security-review and hakorem-tests.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12g only, on branch b12g-f10p-bad-debt-card-return from main, test-first, in this order.
1. WHL, the owner, 2026-11-25 (A-402), verbatim: "Bad-debt write-off: allow a partial write-off of any amount up to
   what is owed, not only the whole balance. Every write-off needs a reason and approval by an Owner or Manager who did
   not raise it, and the remaining balance stays owed and keeps ageing. Test a partial write-off and that the maker
   can't approve it." Part or all of an open item, a required reason and maker-checker held by the database are on
   main already (ADR-0090, A-321); grant `whl.bad_debt.approve` to the MANAGER in a new migration (in the rollback
   walk and the seeded role matrix), the makers unchanged (the Accountant and the Owner). Prove: a Manager and an Owner
   each approve an Accountant's partial write-off, Dr 6940 Cr 1200 exactly; the Owner who raised one cannot approve it;
   every other role refused; no reason or more than is owed refused; the remainder outstanding, aged by its original
   due date, moving bucket by the application clock, tying to 1200, paid exactly or written off again. Update the
   contract's description, LOUD.
2. CR-065, the parent session's decision of 2026-11-25 (A-403): (1) the return address is a fixed shop route,
   `/checkout/return`, under the shop's address from configuration, never hard-coded; it carries nothing of the farm's
   beyond what Paystack itself appends, the tracking token never travels through Paystack, and the backend never
   treats Paystack's `reference` as a key to any read; the shop reads the order with `trackOrder` from the token
   `placeOrder` answered, and a customer on another device uses the tracking SMS link. Say so in `placeOrder`'s
   description and the card checkout's documentation, and test the address Paystack is given. (2) A 503
   `PAYMENT_PROVIDER_UNAVAILABLE` with the order placed names the order's number and its tracking token in `details`
   (the same token `placeOrder` would have answered); a replay answers the same; a 503 with nothing placed names
   neither. The card provider was lane A's: change PAY and SHP only additively; anything more needs the parent
   session first.
Stop at the gate and write docs/sessions/B12g-f10p-bad-debt-card-return.md.
```

## B12 continued 7 — Reports, exports, the dashboard and the public API

**Split by B12 continued 7 itself (A-410):** it built the reports' framework (definitions, runs on the reporting connection, exports made by the worker, the bulk export rule; migrations 0380 to 0385, ADR-0106, contract 2.54.0) and the first four codes (`SALES_SUMMARY`, `SALES_BY_CASHIER`, `PURCHASES`, `CUSTOMER_LIST`), and moved the rest, unchanged, to B12 continued 8 below. The opener is kept as it ran.

Branch `b12c7-rpt-reports-api`, from `main`. Report `docs/sessions/B12c7-rpt-reports-api.md`. Inserted by B12 continued 6 (A-401, ADR-0026 Amendments): B12 continued 6 built the owner's decision of 2026-11-25 on the 'no link' receipt items ("Count them, list only refusals": `DailyExceptionReport.countLines`, `TILL_SALES_WITHOUT_RECEIPT_TOKEN`, migration 0378, A-400) and CR-064 (`OrderFulfilmentView.pendingConsent`), found BL-108's mobile money half already built in B12 continued 3 (ADR-0103, case 73) and marked it done, and moved the rest of its scope here unchanged. B12g (the frontend's F10p follow-ups, A-402, A-403) was inserted before it by the parent session, so it reads B12g's report. Gate: runReport answers every report code listReportDefinitions lists, each in its contract example's columns, and exports it as PDF and XLSX (the statements and the exception report among them); the owner dashboard answers within NFR-023 from the `hk_report` connection with `alerts` and `exceptionsToday` no longer pending; the public API's keys and signed webhooks pass their abuse tests. If the phase cannot reach that gate it splits again at the first boundary its context will not reach, after a merged green gate: (a) report definitions, schedules and runs with runReport for the listed codes and their exports; (b) the egg reports, the VAT return, the four statement and exception exports, the reporting facts and FR-RPT-010, and the dashboard's move; (c) the public API. Six phases in a row have built the small items first and split before the reports: start with the reports.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12g-f10p-bad-debt-card-return.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/rpt.md and api.md, the RPT and API cards in docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0103, ADR-0104
and ADR-0026, and section 4 of docs/security/THREAT_MODEL.md (cases 9 and 73, and the rows 75 to 79 this phase may add).
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 7 only, on branch b12c7-rpt-reports-api, in this order (CAP was finished in B12 continued,
ADR-0101, CST in B12 continued 2, ADR-0102, the daily exception report in B12 continued 3, ADR-0103, the seed and
the exception rules setting in B12 continued 4, ADR-0104, BL-133 in B12 continued 5, and the count of till sales
without a receipt token in B12 continued 6, A-400: never change their answers; a new exception source is a classifier
entry and its test, and a new seeded item goes through farm-rpt.ts):
1. RPT: report definitions and schedules (`rpt.report_definition`, `rpt.report_schedule`, `rpt.report_run`), with the
   reporting facts each report reads (`docs/data-model/rpt.md`) and FR-RPT-010's nightly comparison of their key totals
   (`rpt.ProjectionDriftDetected`). runReport must implement every report code listReportDefinitions lists,
   SALES_SUMMARY and PURCHASES included (CR-018), each matching its contract example's columns; every export audited
   with its row count (a bulk export needs `rpt.report.export.bulk` with step-up and lands on the exception report as
   BULK_EXPORT, which B12 continued 3 already reads from the audit trail). The permissions and their grants exist
   (migrations 0374 and 0375, A-393): decide in the application which reports the Accountant runs (the financial ones).
The owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
NFR-023 performance budget, move its reads onto the hk_report connection, and remove `alerts` and
`exceptionsToday` from RPT's PENDING_FIGURES (the daily exception report answers them now: B12 continued 3).
The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-060 to CR-062. Every margin is over the selling
price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23),
CR-060's margin per crate included. Add the egg report codes (CR-060), the VAT return (CR-061, tied to the ledger's tax
accounts to the pesewa), and the statement and exception report exports (CR-062: PROFIT_AND_LOSS, BALANCE_SHEET,
TRIAL_BALANCE and DAILY_EXCEPTIONS, their figures the operations' own; DAILY_EXCEPTIONS carries the report's count
lines as well as its items). Extend farm-rpt.ts with a seeded report run and schedule. Never seed a password, token
or key.
2. API: the public API with keys (hashed, scoped, revocable, rate-limited) and webhooks (signed, replay-safe, retried
   through the outbox).
Stop at the gate and write docs/sessions/B12c7-rpt-reports-api.md.
```

## B12 continued 8 — Reports, exports, the dashboard and the public API

**Split by B12 continued 8 itself (A-416):** it built the six operational reports (`STOCK_ON_HAND`, `AGEING_STOCK`, `EXPIRING_LOTS`, `MORTALITY_RATE`, `FEED_CONVERSION`, `DELIVERY_PERFORMANCE`; migrations 0386 to 0389, ADR-0107, contract 2.55.0) and moved the rest, unchanged, to B12 continued 9 below. The opener is kept as it ran.

Branch `b12c8-rpt-reports-api`, from `main`. Report `docs/sessions/B12c8-rpt-reports-api.md`. Inserted by B12 continued 7 (A-410, ADR-0026 Amendments): B12 continued 7 built the reports' framework to a merged green gate (report definitions and runs on the reporting connection `hk_report`, `runReport` on screen and as PDF and XLSX through the worker's `report-exports`, the run list and the run, the bulk export rule with step-up, ADR-0106, A-405 to A-409, contract 2.54.0) with `SALES_SUMMARY`, `SALES_BY_CASHIER`, `PURCHASES` and `CUSTOMER_LIST`, and moved the rest of its scope here unchanged. Gate: runReport answers every report code the contract names, each in its contract example's columns, and exports it as PDF and XLSX (the stock, livestock and delivery reports, the egg reports, the VAT return, the statements and the exception report among them); a schedule delivers once per occurrence; the owner dashboard answers within NFR-023 from the `hk_report` connection with `alerts` and `exceptionsToday` no longer pending; the public API's keys and signed webhooks pass their abuse tests. If the phase cannot reach that gate it splits again at the first boundary its context will not reach, after a merged green gate: (a) the six remaining codes with the facts they read and FR-RPT-010, and schedules; (b) the egg reports, the VAT return, the four statement and exception exports and the dashboard's move; (c) the public API.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c7-rpt-reports-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/rpt.md and api.md, the RPT and API cards in docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0103, ADR-0104,
ADR-0106 and ADR-0026, and section 4 of docs/security/THREAT_MODEL.md (cases 9, 73 and 76, and the rows 77 to 79 this
phase may add). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 8 only, on branch b12c8-rpt-reports-api, in this order (the reports' framework was built
in B12 continued 7, ADR-0106: a new code is a definition row by migration, a ReportSource read over published views on
the reporting connection, a pure tabulation in RPT's domain in its contract example's columns, and its tests; never
change the four codes' answers; CAP, CST, the daily exception report, its seed and its rules setting as before):
1. RPT: the six remaining codes (STOCK_ON_HAND, AGEING_STOCK and EXPIRING_LOTS, valued as INV values each line, which
   INV publishes additively; MORTALITY_RATE, FEED_CONVERSION and DELIVERY_PERFORMANCE), with the reporting facts they
   read (docs/data-model/rpt.md) and FR-RPT-010's nightly comparison of their key totals (rpt.ProjectionDriftDetected);
   the operational ones need rpt.report.operational (A-405). Report schedules (rpt.report_schedule,
   listReportSchedules, createReportSchedule, updateReportSchedule, FR-RPT-006: once per occurrence, through the export
   path and NTF, recipients who hold the report's permissions when it runs).
The owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
NFR-023 performance budget, move its reads onto the hk_report connection (REPORT_UNIT_OF_WORK, ADR-0106), and remove
`alerts` and `exceptionsToday` from RPT's PENDING_FIGURES (the daily exception report answers them now).
The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-060 to CR-062. Every margin is over the selling
price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23),
CR-060's margin per crate included. Add the egg report codes (CR-060), the VAT return (CR-061, tied to the ledger's tax
accounts to the pesewa), and the statement and exception report exports (CR-062: PROFIT_AND_LOSS, BALANCE_SHEET,
TRIAL_BALANCE and DAILY_EXCEPTIONS, their figures the operations' own; DAILY_EXCEPTIONS carries the report's count
lines as well as its items). Extend farm-rpt.ts with a seeded report schedule. Never seed a password, token or key.
2. API: the public API with keys (hashed, scoped, revocable, rate-limited; a key never in a log line) and webhooks
   (signed, replay-safe, retried through the outbox).
Stop at the gate and write docs/sessions/B12c8-rpt-reports-api.md.
```

## B12 continued 9 — Reporting facts, schedules, the egg reports, the VAT return, exports, the dashboard and the public API

**Split by B12 continued 9 itself (A-298):** it built the reporting facts with FR-RPT-010's nightly comparison and report schedules with the seeded schedule (migrations 0390 to 0395, ADR-0108, contract 2.56.0) and moved the rest, unchanged, to B12 continued 10 below. The opener is kept as it ran.

Branch `b12c9-rpt-reports-api`, from `main`. Report `docs/sessions/B12c9-rpt-reports-api.md`. Inserted by B12 continued 8 (A-416, ADR-0026 Amendments): B12 continued 8 built the six operational reports to a merged green gate (ADR-0107, A-411 to A-415, migrations 0386 to 0389, contract 2.55.0), each read from its module's published views on the reporting connection and valued or measured by that module's own pure rules, and moved the rest of its scope here unchanged. Gate: the reporting facts (`docs/data-model/rpt.md`) are projected and rebuildable, and FR-RPT-010's nightly comparison reports a projected total changed by 1 pesewa as `rpt.ProjectionDriftDetected` and corrects nothing; a schedule delivers once per occurrence; runReport answers the egg reports, the VAT return and the statement and exception exports in their contract examples' columns, as PDF and XLSX; the owner dashboard answers within NFR-023 from the `hk_report` connection with `alerts` and `exceptionsToday` no longer pending; the public API's keys and signed webhooks pass their abuse tests. If the phase cannot reach that gate it splits again at the first boundary its context will not reach, after a merged green gate: (a) the facts with FR-RPT-010, and schedules; (b) the egg reports, the VAT return, the four statement and exception exports and the dashboard's move; (c) the public API.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c8-rpt-reports-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/rpt.md and api.md, the RPT and API cards in docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0103, ADR-0104,
ADR-0106, ADR-0107 and ADR-0026, and section 4 of docs/security/THREAT_MODEL.md (cases 9, 73 and 76, and the rows 77 to
82 this phase may add). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 9 only, on branch b12c9-rpt-reports-api, in this order (the reports' framework was built
in B12 continued 7, ADR-0106, and the six operational reports in B12 continued 8, ADR-0107: a new code is a definition
row by migration, a ReportSource read over published views on the reporting connection, a pure tabulation in RPT's
domain in its contract example's columns, and its tests; never change the ten codes' answers; CAP, CST, the daily
exception report, its seed and its rules setting as before):
1. RPT: the reporting facts (docs/data-model/rpt.md: at least the stock position and the daily sales totals) and
   FR-RPT-010's nightly comparison of their key totals with the modules of record (rpt.ProjectionDriftDetected, both
   figures, nothing corrected; a past day's stock report may then read the daily stock position, A-411). Report
   schedules (rpt.report_schedule, listReportSchedules, createReportSchedule, updateReportSchedule, FR-RPT-006: once
   per occurrence, through the export path and NTF, recipients who hold the report's permissions when it runs).
The owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
NFR-023 performance budget, move its reads onto the hk_report connection (REPORT_UNIT_OF_WORK, ADR-0106), and remove
`alerts` and `exceptionsToday` from RPT's PENDING_FIGURES (the daily exception report answers them now).
The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-060 to CR-062. Every margin is over the selling
price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23),
CR-060's margin per crate included. Add the egg report codes (CR-060), the VAT return (CR-061, tied to the ledger's tax
accounts to the pesewa), and the statement and exception report exports (CR-062: PROFIT_AND_LOSS, BALANCE_SHEET,
TRIAL_BALANCE and DAILY_EXCEPTIONS, their figures the operations' own; DAILY_EXCEPTIONS carries the report's count
lines as well as its items). Extend farm-rpt.ts with a seeded report schedule. Never seed a password, token or key.
2. API: the public API with keys (hashed, scoped, revocable, rate-limited; a key never in a log line) and webhooks
   (signed, replay-safe, retried through the outbox).
Stop at the gate and write docs/sessions/B12c9-rpt-reports-api.md.
```

## B12 continued 10 — The egg reports, the VAT return, the statement and exception exports, the dashboard's move and the public API

**Split by B12 continued 10 itself (A-423):** it built the owner dashboard on the reporting connection with its cache and its exceptions, the VAT return and the four statement and exception exports (migrations 0396 to 0399, ADR-0109, A-420 to A-422, contract 2.57.0) and moved the egg reports (CR-060) and the public API, unchanged, to B12 continued 11 below. The opener is kept as it ran.

Branch `b12c10-rpt-reports-api`, from `main`. Report `docs/sessions/B12c10-rpt-reports-api.md`. Inserted by B12 continued 9 (A-298, ADR-0026 Amendments): B12 continued 9 built the reporting facts (`rpt.sale_fact`, the daily stock position) with FR-RPT-010's nightly comparison, and report schedules (each occurrence once, one export per permitted recipient made as that recipient, told in the console) with the seeded schedule, to a merged green gate (ADR-0108, A-417 to A-419, A-297, migrations 0390 to 0395, contract 2.56.0), and moved the rest of its scope here unchanged. Gate: runReport answers the egg reports, the VAT return and the statement and exception exports in their contract examples' columns, as PDF and XLSX; the owner dashboard answers within NFR-023 from the `hk_report` connection with `alerts` and `exceptionsToday` no longer pending; the public API's keys and signed webhooks pass their abuse tests. If the phase cannot reach that gate it splits again at the first boundary its context will not reach, after a merged green gate: (b) the egg reports, the VAT return, the four statement and exception exports and the dashboard's move; (c) the public API.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c9-rpt-reports-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/rpt.md and api.md, the RPT and API cards in docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0103, ADR-0104,
ADR-0106, ADR-0107, ADR-0108 and ADR-0026, and section 4 of docs/security/THREAT_MODEL.md (cases 9, 73 and 76, and the
rows 77 to 82 this phase may add). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 10 only, on branch b12c10-rpt-reports-api, in this order (the reports' framework was built
in B12 continued 7, ADR-0106, the six operational reports in B12 continued 8, ADR-0107, and the reporting facts and
schedules in B12 continued 9, ADR-0108: a new code is a definition row by migration, a ReportSource read over published
views on the reporting connection, a pure tabulation in RPT's domain in its contract example's columns, and its tests;
never change the ten codes' answers, the facts or the schedules; CAP, CST, the daily exception report, its seed and its
rules setting as before):
1. RPT: the owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
   NFR-023 performance budget, move its reads onto the hk_report connection (REPORT_UNIT_OF_WORK, ADR-0106), and remove
   `alerts` and `exceptionsToday` from RPT's PENDING_FIGURES (the daily exception report answers them now).
   The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-060 to CR-062. Every margin is over the selling
   price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23),
   CR-060's margin per crate included. Add the egg report codes (CR-060), the VAT return (CR-061, tied to the ledger's
   tax accounts to the pesewa), and the statement and exception report exports (CR-062: PROFIT_AND_LOSS, BALANCE_SHEET,
   TRIAL_BALANCE and DAILY_EXCEPTIONS, their figures the operations' own; DAILY_EXCEPTIONS carries the report's count
   lines as well as its items). Each new code may be scheduled as the others are (ADR-0108). Never seed a password,
   token or key.
2. API: the public API with keys (hashed, scoped, revocable, rate-limited; a key never in a log line) and webhooks
   (signed, replay-safe, retried through the outbox).
Stop at the gate and write docs/sessions/B12c10-rpt-reports-api.md.
```

## B12 continued 11 — The egg reports and the public API

Branch `b12c11-rpt-eggs-api`, from `main`. Report `docs/sessions/B12c11-rpt-eggs-api.md`. Inserted by B12 continued 10 (A-423, ADR-0026 Amendments): B12 continued 10 built the owner dashboard on the reporting connection with its cache and its exceptions, the VAT return and the four statement and exception exports, to a merged green gate (ADR-0109, A-420 to A-422, migrations 0396 to 0399, contract 2.57.0), and moved the rest of its scope here unchanged. Gate: runReport answers the four egg report codes in their contract examples' columns, on screen and as PDF and XLSX, each tied to its module of record (eggs sold to ORD's completed lines, cost and breakage to INV's movements, stock to `getStockOnHand`); the public API's keys and signed webhooks pass their abuse tests. If the phase cannot reach that gate it splits again at the first boundary its context will not reach, after a merged green gate: (a) the egg reports; (b) the public API. **CR-067 added (the parent session, 2026-12-01, ADR-0026 Amendments):** between (a) and (b), `pendingApproval` on PAY's `Payment` and `ReconciliationBreak` (CR-067), its gate that both reads answer it for every reader, null once decided or cancelled, `EXPIRED` past `expiresAt`, and that `approvalRequestId` opens nothing without `iam.approval.read`. **Split by B12 continued 11 (A-428):** the egg reports were built and merged to their gate (ADR-0110, A-424 to A-427, migrations 0400 to 0404, contract 2.58.0); CR-067, BL-108 and the public API moved to B12 continued 12.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c10-rpt-reports-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/rpt.md and api.md, the RPT and API cards in docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0103, ADR-0104,
ADR-0106, ADR-0107, ADR-0108, ADR-0109 and ADR-0026, and section 4 of docs/security/THREAT_MODEL.md (cases 9, 73 and
76, and the rows 77 to 82 this phase may add). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 11 only, on branch b12c11-rpt-eggs-api, in this order (the reports' framework was built
in B12 continued 7, ADR-0106, the operational reports in B12 continued 8, ADR-0107, the reporting facts and schedules
in B12 continued 9, ADR-0108, and the ledger's reports and the dashboard's move in B12 continued 10, ADR-0109: a new
code is a definition row by migration, a ReportSource read over published views on the reporting connection, a pure
tabulation in RPT's domain in its contract example's columns, and its tests; never change the fifteen codes' answers,
the facts, the schedules or the dashboard; CAP, CST, the daily exception report, its seed and its rules setting as
before):
1. RPT: the egg report codes (CR-060, the owner, 2026-11-23, from the frontend's F12): EGG_SALES_BY_SHOP,
   EGG_CRATE_MARGIN, EGG_BREAKAGE and EGG_STOCK_VALUATION, each listed with its parameters and a named example, on
   screen and as PDF and XLSX; quantities in eggs (the base unit `EGG`) with the crate's figure beside them, money in
   integer pesewas, stock at cost never at price. Every margin is over the selling price, (price less cost) over
   price, and anything over cost is markup and named markup (the owner, 2026-11-23), the margin per crate included,
   with breakage spread over the good crates. Each may be scheduled as the others are (ADR-0108). Never seed a
   password, token or key.
2. API: the public API with keys (hashed, scoped, revocable, rate-limited; a key never in a log line) and webhooks
   (signed, replay-safe, retried through the outbox).
Stop at the gate and write docs/sessions/B12c11-rpt-eggs-api.md.
```

## B12 continued 12 — A payment's waiting approval, a late mobile money success and the public API

Branch `b12c12-pay-api`, from `main`. Report `docs/sessions/B12c12-pay-api.md`. Inserted by B12 continued 11 (A-428, ADR-0026 Amendments): B12 continued 11 built the four egg reports to a merged green gate (ADR-0110, A-424 to A-427, migrations 0400 to 0404, contract 2.58.0) and moved the rest of its scope here. Gate: `getPayment` and `getReconciliationBreak` answer `pendingApproval` in CR-067's `PendingApproval` shape for every caller who may read them (a waiting reversal on the payment and on a check about it; a waiting confirmation or resolution on both; null once decided or cancelled; `EXPIRED` past `expiresAt`; `approvalRequestId` opens nothing for a reader without `iam.approval.read`); a mobile money success the provider reports after the payment had failed is raised as a `PROVIDER_PAID_AFTER_FAILURE` break, as a card's is, and reaches the daily exception report (BL-108); the public API's keys (hashed, scoped, revocable, rate-limited, never in a log line) and signed webhooks (replay-safe, retried through the outbox) pass their abuse tests, which reach the exception report. If the phase cannot reach that gate it splits at the first boundary its context will not reach, after a merged green gate: (a) CR-067 and BL-108; (b) the public API. **BL-108 corrected (the parent session, 2026-12-01, ADR-0026 Amendments):** BL-108 was already built in B12 continued 3 (ADR-0103, threat model case 73; `settleIn` raises a mobile money success after failure once as an URGENT `PROVIDER_PAID_AFTER_FAILURE` break, tested in `test/integration/pay/payment-edge-cases.integration.spec.ts`); this phase only confirms that its test holds and that the break reaches the daily exception report, fixing only what does not, and never rebuilds it. **Split by B12 continued 12 (A-431):** CR-067 was built and merged to its gate (ADR-0111, A-429, A-430, contract 2.59.0) and BL-108 confirmed (its test now also reads the item on the daily exception report); the public API moved to B12 continued 13.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c11-rpt-eggs-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read CR-067 on the frontend's main, BL-108 in docs/BACKLOG.md, the API requirement block of docs/SRS.md
(nothing else from the SRS), docs/data-model/pay.md, iam.md and api.md, the PAY, IAM and API cards in
docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0026, ADR-0035 and section 4 of docs/security/THREAT_MODEL.md (cases 9, 73 and
76, and the rows 77 to 82 this phase may add). Use docs/prompts/module-build-prompt.md as the recipe. Load
hakorem-endpoint and hakorem-security-review.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 12 only, on branch b12c12-pay-api, in this order (PAY and IAM are shared: additive only, a
new read through IAM's index.ts for the approval by subject and no change to any existing function's answer; ask the
parent session first before changing an existing function):
1. PAY: `pendingApproval` on `Payment` and `ReconciliationBreak` (CR-067), always sent, null when nothing waits, in the
   requested `PendingApproval` shape: `waitsOn` names the approving permission and the seeded role codes that hold it
   at the branch (never people's names) and that the requester cannot decide it; no new permission. Tests: a waiting
   reversal shows on the payment and on a check about it; a waiting confirmation shows on both; null once decided or
   cancelled; `EXPIRED` past `expiresAt`; a reader without `iam.approval.read` still sees the field but cannot open the
   request.
2. PAY: BL-108 is already built (B12 continued 3, ADR-0103): confirm that its test in
   test/integration/pay/payment-edge-cases.integration.spec.ts holds and that its `PROVIDER_PAID_AFTER_FAILURE` break
   reaches the daily exception report; fix only what does not, and never rebuild it.
3. API: the public API with keys (hashed, scoped, revocable, rate-limited; a key never in a log line) and webhooks
   (signed, replay-safe, retried through the outbox; hakorem-security-review; abuse cases 77 onward reach the
   exception report). Extend the seed with an API client that has no usable secret; never seed a password, token or
   key.
Stop at the gate and write docs/sessions/B12c12-pay-api.md.
```

## B12 continued 13 — The public API

Branch `b12c13-public-api`, from `main`. Report `docs/sessions/B12c13-public-api.md`. Inserted by B12 continued 12 (A-431, ADR-0026 Amendments): B12 continued 12 built CR-067 (`pendingApproval` on `Payment` and `ReconciliationBreak`) to a merged green gate (ADR-0111, A-429, A-430, contract 2.59.0) and confirmed BL-108, and moved the public API here unchanged. Gate: the public API's keys (hashed, scoped, revocable, rate-limited, never in a log line) and signed outbound webhooks (replay-safe, retried through the outbox with exponential backoff and a dead letter, refused to private addresses at save and at send) pass their abuse tests, each new abuse case (threat model rows 77 onward) blocked or made visible and appearing on the daily exception report; the accounting export; the seeded farm holds an API client with no usable secret. If the phase cannot reach that gate it splits at the first boundary its context will not reach, after a merged green gate: (a) integrations and their keys; (b) outbound webhooks; (c) the accounting export. **Split by B12 continued 13 (A-436):** (a) was built to a merged green gate; (b) and (c) moved to B12 continued 14.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c12-pay-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the API requirement block of docs/SRS.md (FR-API-007 to FR-API-013; nothing else from the SRS),
docs/data-model/api.md and the `iam.api_credential` table in docs/data-model/iam.md, the API and IAM cards in
docs/MODULE_BOUNDARIES.md, ADR-0014, ADR-0016, ADR-0023, ADR-0026 and ADR-0035, and section 4 of
docs/security/THREAT_MODEL.md (cases 5, 9 and 76, and the rows 77 to 82 this phase may add). Grep the contract for the
planned `api` operations and the `apiKey` security scheme. Use docs/prompts/module-build-prompt.md as the recipe. Load
hakorem-module, hakorem-migration, hakorem-endpoint, hakorem-security-review, hakorem-tests and hakorem-seed.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 13 only, on branch b12c13-public-api (IAM, PAY and every module outside CAP, CST, RPT and
API are shared: additive only; ask the parent session first before changing an existing function):
1. API: integrations and their keys (FR-API-007): a key shown once and stored hashed, scoped to named permissions,
   revocable and rotated, rate-limited per key (failing closed), never in a log line, audit row, outbox payload or
   trace; a key with too wide a scope refused; every use authorised in the handler as any caller is.
2. API: outbound webhooks (FR-API-008 to FR-API-010): signed payloads with a timestamp, replay-safe for the receiver,
   written to the outbox in the business transaction and delivered by the worker with exponential backoff and a dead
   letter; an endpoint URL that is not HTTPS or resolves to a private, loopback or link-local address refused at save
   and at send.
3. API: the accounting export (FR-API-012), if the context carries it to its gate.
Every new abuse path gets a threat model row from 77 and reaches the daily exception report, each with its two tests.
Extend the seed with an API client that has no usable secret; never seed a password, token or key.
Stop at the gate and write docs/sessions/B12c13-public-api.md.
```

## B12 continued 14 — Outbound webhooks and the accounting export

Branch `b12c14-webhooks-export`, from `main`. Report `docs/sessions/B12c14-webhooks-export.md`. Inserted by B12 continued 13 (A-436, ADR-0026 Amendments): B12 continued 13 built integrations and their API keys to a merged green gate (FR-API-007, ADR-0112, A-432 to A-435, abuse cases 77 to 79, contract 2.60.0, migrations 0405 to 0407, the seeded API client with no usable secret), and moved the rest of the public API here unchanged. Gate: signed outbound webhooks (replay-safe, retried through the outbox with exponential backoff and a dead letter, refused to private addresses at save and at send) pass their abuse tests, each new abuse case (threat model rows 80 onward) blocked or made visible and appearing on the daily exception report; the accounting export. If the phase cannot reach that gate it splits after a merged green gate between (b) outbound webhooks and (c) the accounting export. **Split by B12 continued 14 (A-441):** (b) was built to a merged green gate; (c) moved to B12 continued 15.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c13-public-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the API requirement block of docs/SRS.md (FR-API-008 to FR-API-013; nothing else from the SRS),
docs/data-model/api.md, the API card in docs/MODULE_BOUNDARIES.md, ADR-0010, ADR-0014, ADR-0023, ADR-0026, ADR-0035
and ADR-0112, and section 4 of docs/security/THREAT_MODEL.md (cases 5, 9 and 76 to 79, and the rows 80 onward this
phase may add). Grep the contract for the planned webhook and accounting export operations. Use
docs/prompts/module-build-prompt.md as the recipe. Load hakorem-module, hakorem-migration, hakorem-endpoint,
hakorem-security-review, hakorem-ledger, hakorem-tests and hakorem-seed.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 14 only, on branch b12c14-webhooks-export (IAM, PAY, FIN and every module outside CAP, CST,
RPT and API are shared: additive only; ask the parent session first before changing an existing function):
1. API: outbound webhooks (FR-API-008 to FR-API-010): an integration's endpoints subscribed to event types, signed
   payloads with a timestamp (HMAC-SHA-256 over the raw body with the endpoint's secret, encrypted at rest and never
   logged), replay-safe for the receiver, written to the outbox in the business transaction and delivered by the
   worker with exponential backoff and a dead letter, redelivered by a person; an endpoint URL that is not HTTPS or
   resolves to a private, loopback or link-local address refused at save and at send (DNS rebinding); a payload
   carries only what the integration's scope may read.
2. API: the accounting export (FR-API-012), if the context carries it to its gate.
Every new abuse path gets a threat model row from 80 and reaches the daily exception report, each with its two tests.
No live third party: tests use a local receiver.
Stop at the gate and write docs/sessions/B12c14-webhooks-export.md.
```

## B12 continued 15 — The accounting export

Branch `b12c15-accounting-export`, from `main`. Report `docs/sessions/B12c15-accounting-export.md`. Inserted by B12 continued 14 (A-441, ADR-0026 Amendments): B12 continued 14 built signed outbound webhooks to a merged green gate (FR-API-008 to FR-API-010, ADR-0113, A-437 to A-440, abuse cases 80 to 82, contract 2.61.0, migrations 0408 to 0410, the seeded endpoint paused at a documentation address), and moved the accounting export here unchanged. Gate: `createAccountingExport` and `listAccountingExports` (FR-API-012) export a period's journals through the accounting export port in a neutral format (`CSV_GENERIC_JOURNAL`), reading FIN only through its published views; the file's debit and credit totals are equal and equal the trial balance for the period to the pesewa, proved by a test against a hand total; running it twice returns the same export; it is audited with its row count, needs its permission and a step-up, and appears on the daily exception report as an export; a wrong role and a stale step-up are refused; any new abuse path has its threat model row (83 onward) and reaches the report.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c14-webhooks-export.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read FR-API-011 and FR-API-012 in docs/SRS.md (nothing else from the SRS), docs/data-model/api.md (the
`api.accounting_export` table), the published views of docs/data-model/fin.md, the API and FIN cards in
docs/MODULE_BOUNDARIES.md, ADR-0003, ADR-0014, ADR-0026, ADR-0035, ADR-0112 and ADR-0113, and section 4 of
docs/security/THREAT_MODEL.md (cases 9 and 80 to 82, and the rows 83 onward this phase may add). Grep the contract for
`listAccountingExports`, `createAccountingExport` and the `AccountingExport` schemas. Use docs/prompts/module-build-prompt.md
as the recipe. Load hakorem-module, hakorem-migration, hakorem-endpoint, hakorem-security-review, hakorem-ledger,
hakorem-money, hakorem-tests and hakorem-seed.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 15 only, on branch b12c15-accounting-export (IAM, PAY, FIN and every module outside CAP, CST,
RPT and API are shared: additive only; ask the parent session first before changing an existing function):
1. API: the accounting export (FR-API-012): the export port with its neutral CSV adapter (no named package, BL-039),
   reading journals for a period only through FIN's published views (a new view is additive), the file stored and
   hashed (`api.accounting_export`, LEDGER), idempotent by period and version, audited with its row count, a step-up
   permission; its totals tie to the trial balance for the period to the pesewa, tested with an exact hand total.
Every new abuse path gets a threat model row from 83 and reaches the daily exception report, each with its two tests.
Stop at the gate and write docs/sessions/B12c15-accounting-export.md.
```

## B13 — Hardening, smoke suite and deploy

Branch `b13-hardening-deploy`, from `main`. Report `docs/sessions/B13-hardening-deploy.md`. **Split after (a) by B13 (A-449): (a) built and merged; (b) to (d) are B13 continued's, below.** **The repository part (the owner, 2026-12-02):** everything that can be done and proved in this repository and on local Docker. What needs the owner's real servers, DNS and accounts is **B13 deploy**, below. Gate: the owner's security decisions of 2026-12-02 built and tested (R16 closed: a price lookup answers only on a channel the caller's role sells on at that branch, a refusal audited and on the daily exception report; every investor enrols and uses a second factor; the investor portal on its own host with its own host-only cookie, neither session's cookie accepted on the other's host); every threat model abuse case with its two tests, indexed; k6 for every target in the non-functional table and the smoke suite under 60 seconds against the local Compose stack, the figures marked local; one runbook per failure mode, data migration with a dry run, retention jobs and data-subject requests, the restore drill on local Docker timed, BL-134, the release checklist with the owner's review order, and the exact branch protection steps.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read the non-functional requirements table in docs/SHARED_BRIEF.md,
docs/security/THREAT_MODEL.md sections 4 and 5, docs/UAT.md, docs/OPERATIONS.md, docs/DEPLOYMENT.md,
docs/TEST_STRATEGY.md and ADR-0025, and docs/security/COMPLIANCE.md. Do not read any other document
unless this phase needs it. Load hakorem-pricing, hakorem-security-review, hakorem-tests, hakorem-runbook and
hakorem-release as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13, the repository part, only (the owner, 2026-12-02): nothing here calls a real server, DNS, Paystack's
live API or a live key.
(a) The owner's security decisions of 2026-12-02: R16 closed by scoping price lookups to what the caller's role may
    sell (a cashier sees retail, a wholesale role wholesale, contract prices only for the customer named; a refused
    lookup audited), with a wrong-role test for each list kind and a test that nothing sellable changes; every investor
    enrols an authenticator at first login and needs its code to sign in, through IAM's existing TOTP machinery (A-385
    closed); the investor portal on its own subdomain with its own host-only session cookie, configured in the
    Caddyfile and the API, with a test that neither session's cookie is sent to, or accepted by, the other.
(b) The abuse-case sweep: every abuse case of the threat model with two tests, one that the control blocks it or makes
    it visible and one that the attempt appears on GET /exceptions/daily-report under the kind the threat model names,
    with the actor, amount, subject document and its case number in abuseCases (a case blocked but absent from the
    report is a failing test; a case stated "prevented, never reported" keeps that statement, tested), and an index of
    the case and its two test files.
(c) Performance and smoke, locally: k6 scripts for every target in the non-functional table run against the local
    Compose stack, the figures recorded in docs/OPERATIONS.md marked "local, not the live server"; the smoke suite
    under 60 seconds against the local stack, ready to point at staging; a ZAP baseline against the local stack if the
    image can be pulled, otherwise the exact command for B13 deploy.
(d) Operations: one runbook per failure mode; data migration with a dry-run mode; retention jobs and data-subject
    requests, as ADR-0026 proposes; the restore drill against local Docker with the time taken; BL-134 (the Caddy
    access log and Sentry filtering of customer tokens and API keys, in the repository's config, tested where it can
    be); a runbook step for B13 deploy to purge or restrict logs and traces from before B12g's token fix and revoke the
    links they name; the release checklist and the owner's release review (what to review, in what order) in
    docs/DEPLOYMENT.md; the exact steps for branch protection after launch.
Split at the first of (a) to (d) your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13-hardening-deploy.md, and merge into main when every run on the pull request
is green.
```

## B13 continued — The abuse-case sweep, local performance and smoke, and operations

Branch `b13c-hardening-ops`, from `main`. Report `docs/sessions/B13c-hardening-ops.md`. **Split after (b) by B13 continued (A-453): (b) built and merged; (c) and (d) are B13 continued 2's, below.** Inserted by B13 (A-449, ADR-0026 Amendments): B13 split after (a), the owner's security decisions (ADR-0115). This phase carries (b) to (d) of B13 unchanged; nothing here calls a real server, DNS, Paystack's live API or a live key. Gate: every abuse case of the threat model (1 to 84, and any added) has two tests, one that the control blocks it or makes it visible and one that the attempt appears on `GET /exceptions/daily-report` under the kind the threat model names with the actor, amount, subject document and case number in `abuseCases` (a case stated "prevented, never reported" keeps that statement, tested), with an index of the case and its two test files; k6 scripts for every target in the non-functional table and the smoke suite under 60 seconds run against the local Compose stack, the figures in `docs/OPERATIONS.md` marked "local, not the live server"; the ZAP baseline against the local stack, or the exact command for B13 deploy; one runbook per failure mode; data migration with a dry-run mode; retention jobs and data-subject requests as ADR-0026 proposes; the restore drill against local Docker, timed; BL-134 in the repository's config (`infra/caddy/Caddyfile` writes no access log until then), tested where it can be; the runbook step for B13 deploy to purge or restrict logs and traces from before B12g's token fix and revoke the links they name; the release checklist and the owner's release review order in `docs/DEPLOYMENT.md`; the exact branch protection steps.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B13-hardening-deploy.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read the non-functional requirements table in docs/SHARED_BRIEF.md,
docs/security/THREAT_MODEL.md sections 4 and 5, docs/OPERATIONS.md, docs/DEPLOYMENT.md, docs/TEST_STRATEGY.md,
ADR-0025, ADR-0115 and docs/security/COMPLIANCE.md. Do not read any other document unless this phase needs it.
Load hakorem-security-review, hakorem-tests, hakorem-runbook and hakorem-release as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 continued only: nothing here calls a real server, DNS, Paystack's live API or a live key.
(b) The abuse-case sweep: every abuse case of the threat model (1 to 84, and any you add) with two tests, one that the
    control blocks it or makes it visible and one that the attempt appears on GET /exceptions/daily-report under the
    kind the threat model names, with the actor, amount, subject document and its case number in abuseCases (a case
    blocked but absent from the report is a failing test; a case stated "prevented, never reported" keeps that
    statement, tested). Most exist already: build an index (the case, then its two test files) in docs/TEST_STRATEGY.md
    or the threat model, and add only the missing ones.
(c) Performance and smoke, locally: k6 scripts for every target in the non-functional table run against the local
    Compose stack, the figures recorded in docs/OPERATIONS.md marked "local, not the live server"; the smoke suite
    under 60 seconds against the local stack, ready to point at staging; a ZAP baseline against the local stack if the
    image can be pulled, otherwise the exact command for B13 deploy.
(d) Operations: one runbook per failure mode; data migration with a dry-run mode; retention jobs and data-subject
    requests, as ADR-0026 proposes; the restore drill against local Docker with the time taken; BL-134 (the Caddy
    access log, which infra/caddy/Caddyfile does not write yet, and Sentry filtering of customer tokens and API keys,
    in the repository's config, tested where it can be); a runbook step for B13 deploy to purge or restrict logs and
    traces from before B12g's token fix and revoke the links they name; the release checklist and the owner's release
    review (what to review, in what order) in docs/DEPLOYMENT.md; the exact steps for branch protection after launch.
Split at the first of (b) to (d) your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13c-hardening-ops.md, and merge into main when every run on the pull request
is green.
```

## B13 continued 2 — Local performance and smoke, and operations

Branch `b13c2-hardening-ops`, from `main`. Report `docs/sessions/B13c2-hardening-ops.md`. **Split after (c) by B13 continued 2 (A-299): (c) built and merged; (d) is B13 continued 3's, below.** Inserted by B13 continued (A-453, ADR-0026 Amendments): B13 continued built (b), the abuse-case sweep, and split; this phase carries (c) and (d) unchanged, with the owner's decision 5 of 2026-12-02 (the Caddy configuration validated before B13 deploy; validated by hand in B13 continued, A-454; the CI check is this phase's). Nothing here calls a real server, DNS, Paystack's live API or a live key. Gate: k6 scripts for every target in the non-functional table and the smoke suite under 60 seconds run against the local Compose stack, the figures in `docs/OPERATIONS.md` marked "local, not the live server"; the ZAP baseline against the local stack, or the exact command for B13 deploy; one runbook per failure mode; data migration with a dry-run mode; retention jobs and data-subject requests as ADR-0026 proposes; the restore drill against local Docker, timed; BL-134 in the repository's config (`infra/caddy/Caddyfile` writes no access log until then), tested where it can be; the runbook step for B13 deploy to purge or restrict logs and traces from before B12g's token fix and revoke the links they name; the release checklist and the owner's release review order in `docs/DEPLOYMENT.md`; the exact branch protection steps; `caddy validate` on `infra/caddy/Caddyfile` in CI with a Caddy pinned by exact version and checksum (or digest), under an ADR (ADR-0116 onward), inside the shard time limits and raising no timeout.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B13c-hardening-ops.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read the non-functional requirements table in docs/SHARED_BRIEF.md, docs/OPERATIONS.md,
docs/DEPLOYMENT.md, docs/TEST_STRATEGY.md sections 3.5 and 13, ADR-0025, A-454 and docs/security/COMPLIANCE.md. Do not
read any other document unless this phase needs it. Load hakorem-tests, hakorem-runbook, hakorem-release,
hakorem-security-review and hakorem-adr as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 continued 2 only: nothing here calls a real server, DNS, Paystack's live API or a live key.
(c) Performance and smoke, locally: k6 scripts for every target in the non-functional table run against the local
    Compose stack, the figures recorded in docs/OPERATIONS.md marked "local, not the live server"; the smoke suite
    under 60 seconds against the local stack, ready to point at staging; a ZAP baseline against the local stack if the
    image can be pulled, otherwise the exact command for B13 deploy.
(d) Operations: one runbook per failure mode; data migration with a dry-run mode; retention jobs and data-subject
    requests, as ADR-0026 proposes; the restore drill against local Docker with the time taken; BL-134 (the Caddy
    access log, which infra/caddy/Caddyfile does not write yet, and Sentry filtering of customer tokens and API keys,
    in the repository's config, tested where it can be); a runbook step for B13 deploy to purge or restrict logs and
    traces from before B12g's token fix and revoke the links they name; the release checklist and the owner's release
    review (what to review, in what order) in docs/DEPLOYMENT.md; the exact steps for branch protection after launch;
    caddy validate on infra/caddy/Caddyfile in CI with a Caddy pinned by exact version and checksum (the owner's
    decision 5 of 2026-12-02; A-454 records the route that worked here), under an ADR, inside the shard time limits.
Split at the first of (c) and (d) your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13c2-hardening-ops.md, and merge into main when every run on the pull request
is green.
```

## B13 continued 3 — Operations

Branch `b13c3-operations`, from `main`. Report `docs/sessions/B13c3-operations.md`. **Split by B13 continued 3 (A-463): the Caddy check in CI (ADR-0119), BL-134, the runbooks and the purge step built and merged; data migration, retention and data-subject requests, the restore drill, the release checklist and review order and the branch protection steps are B13 continued 4's, below.** Inserted by B13 continued 2 (A-299, ADR-0026 Amendments). B13 continued 2 built (c) to a merged green gate: the smoke suite, the k6 scripts and their local figures, and the ZAP scan. It then split. This phase carries (d) unchanged, with the owner's decision 5 of 2026-12-02 (the Caddy configuration validated in CI). Nothing here calls a real server, DNS, Paystack's live API or a live key. Gate: one runbook per failure mode (including those B13 continued 2 found under load: BL-144, BL-145); data migration with a dry-run mode; retention jobs and data-subject requests as ADR-0026 proposes; the restore drill against local Docker, timed; BL-134 in the repository's config (`infra/caddy/Caddyfile` writes no access log until then), tested where it can be; the runbook step for B13 deploy to purge or restrict logs and traces from before B12g's token fix and revoke the links they name; the release checklist and the owner's release review order in `docs/DEPLOYMENT.md`; the exact branch protection steps; `caddy validate` on `infra/caddy/Caddyfile` in CI with a Caddy pinned by exact version and checksum (or digest), under an ADR (ADR-0118 onward), inside the shard time limits and raising no timeout.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B13c2-hardening-ops.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read docs/OPERATIONS.md, docs/DEPLOYMENT.md, docs/DATA_MIGRATION.md, ADR-0025, A-454, BL-134,
BL-144, BL-145 and docs/security/COMPLIANCE.md. Do not read any other document unless this phase needs it. Load
hakorem-runbook, hakorem-release, hakorem-security-review, hakorem-migration and hakorem-adr as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 continued 3 only: nothing here calls a real server, DNS, Paystack's live API or a live key.
(d) Operations: one runbook per failure mode, including the ones B13 continued 2 found under load (BL-144 and
    BL-145); data migration with a dry-run mode; retention jobs and data-subject requests, as ADR-0026 proposes;
    the restore drill against local Docker, with the time taken; BL-134 (the Caddy access log, which
    infra/caddy/Caddyfile does not write yet, and Sentry filtering of customer tokens and API keys, in the
    repository's config, tested where it can be); a runbook step for B13 deploy to purge or restrict logs and traces
    from before B12g's token fix and revoke the links they name; the release checklist and the owner's release
    review (what to review, in what order) in docs/DEPLOYMENT.md; the exact steps for branch protection after launch;
    caddy validate on infra/caddy/Caddyfile in CI with a Caddy pinned by exact version and checksum (the owner's
    decision 5 of 2026-12-02; A-454 records the route that worked here), under an ADR, inside the shard time limits.
Split at the first part your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13c3-operations.md, and merge into main when every run on the pull request
is green.
```

## B13 continued 4 — Data migration, retention and data-subject requests, the restore drill and the release review

Branch `b13c4-operations`, from `main`. Report `docs/sessions/B13c4-operations.md`. **Split by B13 continued 4 (A-468): CR-068 and data migration with a dry run (ADR-0120) built and merged; retention jobs and data-subject requests, the restore drill, the release checklist and review order and the branch protection steps are B13 continued 5's, below.** Inserted by B13 continued 3 (A-463, ADR-0026 Amendments). B13 continued 3 built, to a merged green gate, the first four items of (d) in the parent session's order: `caddy validate` in CI with Caddy 2.8.4 pinned by version and SHA-512 (ADR-0119), BL-134's filtered access log proved on a running Caddy and Sentry guarded, one runbook per failure mode that had none (BL-144, BL-145, a failed deploy, a certificate), and the purge-and-revoke step for B13 deploy. This phase carries the rest of (d) unchanged, in this order, with the frontend's CR-068. Nothing here calls a real server, DNS, Paystack's live API or a live key. Gate: data migration with a dry-run mode (the import validators and the `VALIDATED` dry run exist since B04e and B05; what DATA_MIGRATION section 16 still asks of B13 is the row-level templates with a generated `lists` sheet, and a runner that validates a whole cut-over folder without writing, with a wrong-role test for anything new); retention jobs and data-subject requests as ADR-0026 proposes (COMPLIANCE sections 5.3, 5.5 and 7, ADR-0022, `aud.retention_policy` and `aud.data_subject_request` as `docs/data-model/aud.md` describes them: identity recorded before release, deletion under maker-checker, the customer master anonymised and the subject key destroyed, `retained_categories` named; never deleting or rewriting a financial, stock, audit or document row; each control with its wrong-role test and its threat model row from 86, on the daily exception report); the restore drill against local Docker, timed and written in OPERATIONS section 9.6's format; the release checklist and the owner's release review (what to review, in what order) in `docs/DEPLOYMENT.md`; the exact branch protection steps after launch; CR-068 (the staff a scheduled report may be sent to, under `rpt.schedule.manage`, ids and display names only, with its wrong-role test).

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B13c3-operations.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read docs/OPERATIONS.md section 9, docs/DEPLOYMENT.md sections 7 and 8, docs/DATA_MIGRATION.md
sections 6, 14 and 16, ADR-0022, ADR-0025, ADR-0026, docs/data-model/aud.md, docs/security/DATA_CLASSIFICATION.md
section 4 and docs/security/COMPLIANCE.md. Do not read any other document unless this phase needs it. Load
hakorem-migration, hakorem-endpoint, hakorem-security-review, hakorem-tests, hakorem-runbook, hakorem-release and
hakorem-adr as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 continued 4 only, in this order: nothing here calls a real server, DNS, Paystack's live API or a live key.
(d) Operations, the rest: data migration with a dry-run mode (the row-level import templates with a generated lists
    sheet, DATA_MIGRATION section 16, and a runner that validates a whole cut-over folder without writing);
    retention jobs and data-subject requests, as ADR-0026 proposes, never deleting or rewriting a financial, stock,
    audit or document row (COMPLIANCE sections 5.3 and 7, ADR-0022), each control with its wrong-role test and its
    threat model row from 86, reaching the daily exception report; the restore drill against local Docker, with the
    time taken; the release checklist and the owner's release review (what to review, in what order) in
    docs/DEPLOYMENT.md; the exact steps for branch protection after launch.
CR-068: list the staff a scheduled report may be sent to, under rpt.schedule.manage (ids and display names only),
    with its wrong-role test and a contract changelog entry.
Split at the first part your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13c4-operations.md, and merge into main when every run on the pull request
is green.
```

## B13 continued 5 — Retention and data-subject requests, the restore drill and the release review

Branch `b13c5-operations`, from `main`. Report `docs/sessions/B13c5-operations.md`. **Split by B13 continued 5 (A-479): data-subject requests and the retention policies, job and first target (ADR-0121) built and merged; the remaining retention targets, the restore drill, the release checklist and review order and the branch protection steps are B13 continued 6's, below.** Inserted by B13 continued 4 (A-468, ADR-0026 Amendments). B13 continued 4 built, to a merged green gate, the frontend's CR-068 (`listReportScheduleRecipients`, contract 2.64.0) and data migration with a dry-run mode (`pnpm cutover:templates` and `pnpm cutover:dry-run`, ADR-0120). This phase carries the rest of (d) unchanged, in this order. Nothing here calls a real server, DNS, Paystack's live API or a live key. Gate: retention jobs and data-subject requests as ADR-0026 proposes (COMPLIANCE sections 5.3, 5.5 and 7, ADR-0022, `aud.retention_policy` and `aud.data_subject_request` as `docs/data-model/aud.md` describes them: identity recorded before release, deletion under maker-checker, the customer master anonymised and the subject key destroyed, `retained_categories` named; never deleting or rewriting a financial, stock, audit or document row; each control with its wrong-role test and its threat model row from 86, on the daily exception report); the restore drill against local Docker, timed and written in OPERATIONS section 9.6's format; the release checklist and the owner's release review (what to review, in what order) in `docs/DEPLOYMENT.md`; the exact branch protection steps after launch.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B13c4-operations.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read docs/OPERATIONS.md section 9, docs/DEPLOYMENT.md sections 7 and 8, ADR-0022, ADR-0025,
ADR-0026, docs/data-model/aud.md, docs/security/DATA_CLASSIFICATION.md section 4 and docs/security/COMPLIANCE.md.
Do not read any other document unless this phase needs it. Load hakorem-migration, hakorem-endpoint,
hakorem-security-review, hakorem-tests, hakorem-runbook, hakorem-release and hakorem-adr as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 continued 5 only, in this order: nothing here calls a real server, DNS, Paystack's live API or a live key.
(d) Operations, the rest: retention jobs and data-subject requests, as ADR-0026 proposes, never deleting or rewriting
    a financial, stock, audit or document row (COMPLIANCE sections 5.3 and 7, ADR-0022), each control with its
    wrong-role test and its threat model row from 86, reaching the daily exception report; the restore drill against
    local Docker, with the time taken; the release checklist and the owner's release review (what to review, in what
    order) in docs/DEPLOYMENT.md; the exact steps for branch protection after launch.
Split at the first part your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13c5-operations.md, and merge into main when every run on the pull request
is green.
```

## B13 continued 6 — Retention targets, the restore drill, the release review and branch protection

Branch `b13c6-operations`, from `main`. Report `docs/sessions/B13c6-operations.md`. **Split by B13 continued 6 (A-486): the five retention targets of BL-150 (ADR-0122, contract 2.66.0) built and merged; the restore drill, the release checklist and review order and the branch protection steps are B13 continued 7's, below.** Inserted by B13 continued 5 (A-479, ADR-0026 Amendments). B13 continued 5 built, to a merged green gate, data-subject requests for customers and the retention policies, the daily retention job and its first target (ADR-0121, A-474 to A-478, contract 2.65.0). This phase carries the rest of (d), in this order. Nothing here calls a real server, DNS, Paystack's live API or a live key. Gate: the retention targets not yet registered (BL-150): `CART` (SHP), `CUSTOMER_PROFILE` (MDM, 36 months after the last order), `NOTIFICATION_BODY` (NTF), `SESSION` and `STAFF_ACCOUNT` (IAM, additive), each a `RetentionTarget` its owning module registers (ADR-0121), test-first, purging or anonymising only `WORK` and `MASTER` rows and the named mutable columns of a `DOCUMENT` (DATA_CLASSIFICATION L-3), never a `LEDGER` row or a posted document, each run in `aud.retention_run`; the restore drill against local Docker, timed and written in OPERATIONS section 9.6's format, re-applying every erasure completed after the backup (DATA_CLASSIFICATION L-2, BL-151: the list of erased subjects kept outside the database and the runbook step, under an ADR if built); the release checklist and the owner's release review (what to review, in what order) in `docs/DEPLOYMENT.md`; the exact branch protection steps after launch.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B13c5-operations.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read ADR-0121, A-474 to A-479 in docs/ASSUMPTIONS.md, BL-150 and BL-151 in docs/BACKLOG.md,
docs/OPERATIONS.md section 9, docs/runbooks/restore-from-backup.md, docs/DEPLOYMENT.md sections 7 and 8, ADR-0022,
ADR-0025, ADR-0026, docs/data-model/aud.md and docs/security/DATA_CLASSIFICATION.md sections 4 and 5.
Do not read any other document unless this phase needs it. Load hakorem-migration, hakorem-module,
hakorem-security-review, hakorem-tests, hakorem-runbook, hakorem-release and hakorem-adr as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 continued 6 only, in this order: nothing here calls a real server, DNS, Paystack's live API or a live key.
(d) Operations, the rest: the retention targets not yet registered (BL-150: carts, customer profiles, message bodies,
    sessions, staff accounts), each registered by its owning module, test-first, never touching a LEDGER row or a
    posted document; the restore drill against local Docker, with the time taken, in OPERATIONS 9.6's format,
    re-applying the erasures completed after the backup (BL-151); the release checklist and the owner's release
    review (what to review, in what order) in docs/DEPLOYMENT.md; the exact steps for branch protection after launch.
Split at the first part your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13c6-operations.md, and merge into main when every run on the pull request
is green.
```

## B13 continued 7 — The restore drill, the release review and branch protection

Branch `b13c7-operations`, from `main`. Report `docs/sessions/B13c7-operations.md`. Inserted by B13 continued 6 (A-486, ADR-0026 Amendments). B13 continued 6 built, to a merged green gate, the five retention targets of BL-150, each registered by its owning module, with the `SubjectActivitySource` port that keeps a customer while any module answers for them, migrations 0421 and 0422 and the daily report's `RETENTION_RUN` (ADR-0122, A-480 to A-484, contract 2.66.0). This phase carries the rest of (d), in this order. Nothing here calls a real server, DNS, Paystack's live API or a live key. Gate: the restore drill against local Docker, timed and written in OPERATIONS section 9.6's format, re-applying every erasure completed after the backup (DATA_CLASSIFICATION L-2, BL-151: the list of erased subjects kept outside the database and the runbook step, under an ADR if built), with a test that a subject erased after the backup is erased again before the system opens; the release checklist and the owner's release review (what to review, in what order) in `docs/DEPLOYMENT.md`; the exact branch protection steps after launch.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B13c6-operations.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read ADR-0121, ADR-0122, A-478 and A-486 in docs/ASSUMPTIONS.md, BL-151 in docs/BACKLOG.md,
docs/OPERATIONS.md section 9, docs/runbooks/restore-from-backup.md, docs/DEPLOYMENT.md sections 7 and 8, ADR-0022,
ADR-0025, ADR-0026 and docs/security/DATA_CLASSIFICATION.md section 5 (L-2).
Do not read any other document unless this phase needs it. Load hakorem-migration, hakorem-security-review,
hakorem-tests, hakorem-runbook, hakorem-release and hakorem-adr as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 continued 7 only, in this order: nothing here calls a real server, DNS, Paystack's live API or a live key.
(d) Operations, the rest: the restore drill against local Docker, with the time taken, in OPERATIONS 9.6's format,
    re-applying the erasures completed after the backup (BL-151); the release checklist and the owner's release
    review (what to review, in what order) in docs/DEPLOYMENT.md; the exact steps for branch protection after launch.
Split at the first part your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13c7-operations.md, and merge into main when every run on the pull request
is green.
```

## B13 decisions — Bulk exports by content, the mortality measure, webhook retries, the public API to the Owner

Branch `b13e-owner-decisions`, from `main`. Report `docs/sessions/B13e-owner-decisions.md`. Inserted by B13 continued on the owner's decisions 2 to 4 of 2026-12-02 (relayed by the parent session; A-406, A-413 and A-437 decided; ADR-0026 Amendments), with the owner's decision 6 of the same day, raised by the frontend's F10s (A-455). It runs after B13 continued (and after any "B13 continued 2", "B13 continued 3", "B13 continued 4", "B13 continued 5", "B13 continued 6" and "B13 continued 7"), before B13 local (the owner's plan change of 2026-12-03, A-473; B13 deploy is on hold). Each decision changes behaviour already built (RPT's and API's exports, the mortality report, the outbound webhook retries, who manages the public API), so each is a loud contract change. Gate: test-first for each decision; (2) an export's bulk is judged by its content: one containing personal data (customers' phones or addresses, investor details, staff details) is bulk above 100 rows, needing step-up and an audit entry, and one of figures only (profit and loss, the egg reports) is never bulk, each new control with its wrong-role test; (3) mortality is deaths in the period divided by (opening head count plus animals added in the period), as a percentage, with head-days shown beside it, checked against a hand-worked figure; (4) webhook retries back off for up to 24 hours, not 6, the end checked on the application clock (ADR-0067); after the last try the delivery is marked failed and raised on the daily exception report, and it can be resent by hand, the resend audited and refused to the wrong role; (6) the three public API manage permissions (`api.integration.manage`, `iam.api_credential.manage`, `api.webhook.manage`) narrowed to the Owner only, the Manager losing them: the role grants narrowed in a new migration (0406 and 0409 granted them) and in every role list that names them (`iam/authentication`'s included), the seed updated, one test per operation under the three (11: `createIntegration`, `updateIntegration`, `suspendIntegration`, `resumeIntegration`, `createApiCredential`, `rotateApiCredential`, `revokeApiCredential`, `createWebhookEndpoint`, `updateWebhookEndpoint`, `redeliverWebhook`, `testWebhookEndpoint`) refusing the Manager (403) and allowing the Owner, an ADR-0112 amendment stating the known consequence (ADR-0112 lets the Owner or the Manager revoke a leaked key with one fresh code; revoking is under `iam.api_credential.manage`, so the Manager loses it too, as decided, and the hand resend of (4) under `api.webhook.manage` is the Owner's alone), and the threat model rows 78 and 81 updated; the contract changelog entries for each, (6) flagged LOUD (the permission codes are unchanged, the Manager loses them). The owner's decisions 2 to 5 of 2026-12-03 (A-469 to A-472, ADR-0026 Amendments) add four items: (7) the load target: 50 cashiers selling at once across the whole farm, one sale every 5 to 15 s each, the ceiling, measured locally with the stack in containers limited to a few sizes (for example 2 vCPU / 4 GB, 4 / 8, 8 / 16) and the cashiers spread over the seeded farm's selling branches, reporting the smallest VPS size (CPU and memory) that holds every response target, marked "local estimate" for B13 deploy to confirm on the bought server; if no size holds the write target, the report says so and why, and no target is loosened; (8) BL-148 decided: the app never creates storage buckets (the deploy steps create them once, with admin credentials), runs with object read and write only, checks at startup that its buckets exist and refuses to start with a clear error if one is missing, tested (a missing bucket stops startup with that error; the app's own credentials cannot create a bucket, where the local object store allows the test), the deploy steps and the runbook updated; (9) the Accountant's staff read: exactly which staff fields the Accountant role can read today, listed through every route that reads staff, CR-068's included; names and roles only, no phone, address or other personal data unless a named report needs one (that report and field named); narrowed test-first where wider, with a test that the Accountant gets only those fields, and a contract changelog entry flagged LOUD if any response loses fields for that role; (10) the minimum client version (for the frontend's F13): the API states a minimum supported client version so an out-of-date till or console can be told to update, additive only (a new field or header, or a small public read), chosen under an ADR, stated in the contract with a minor version bump, configured per deployment and never hard-coded to a date; this answers the frontend's CR-069 (`Health.minimumClientContract`, deferred here by B13 continued 6, A-485), so the report answers CR-069 with the shape chosen.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read A-406, A-413, A-437, A-455 and A-469 to A-472 in docs/ASSUMPTIONS.md (the owner's decisions of
2026-12-02 and 2026-12-03 are recorded there), BL-146 and BL-148 in docs/BACKLOG.md, docs/OPERATIONS.md section 12,
ADR-0032, ADR-0112, ADR-0113, docs/data-model/rpt.md and docs/data-model/api.md. Do not read any other document unless
this phase needs it. Load hakorem-endpoint, hakorem-security-review, hakorem-tests, hakorem-migration, hakorem-adr and
hakorem-runbook as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 decisions only, test-first:
(2) An export's bulk is decided by its content, not only its row count: an export containing personal data
    (customers' phones or addresses, investor details, staff details) is bulk above 100 rows and needs step-up and an
    audit entry; an export of figures only (profit and loss, the egg reports) is never bulk. A wrong-role test for each
    new control; the daily exception report's BULK_EXPORT follows the same rule.
(3) Mortality = deaths in the period / (opening head count + animals added in the period), as a percentage, with
    head-days shown beside it; checked against a hand-worked figure.
(4) Outbound webhook retries back off for up to 24 hours, not 6; the end is judged on the application clock. After
    the last try the delivery is marked failed, raised on GET /exceptions/daily-report, and can be resent by hand: the
    resend audited and refused to the wrong role.
(6) The three public API manage permissions, api.integration.manage, iam.api_credential.manage and api.webhook.manage,
    narrow to the Owner only; the Manager loses them (a key acts without a second factor, so creating one is the
    Owner's decision; A-455). Narrow the role grants in a new migration and in iam/authentication's role list, update
    the seed, and test each of the 11 operations under the three: the Manager refused (403), the Owner allowed. Amend
    ADR-0112 and state its known consequence there and in the report: revoking a leaked key is under
    iam.api_credential.manage, so the Manager can no longer revoke one; only the Owner can. The read permissions are
    not part of the decision: leave them as they are and ask the owner in the report.
(7) The load target (A-469): 50 cashiers selling at once across the whole farm, one sale every 5 to 15 s each, is
    the ceiling. Measure it locally: run the stack in containers limited to a few sizes (for example 2 vCPU / 4 GB,
    4 / 8, 8 / 16), with the cashiers spread over the seeded farm's selling branches, and report the smallest VPS size
    (CPU and memory) that holds every response target, marked "local estimate" (B13 deploy confirms it on the bought
    server). If no size holds the write target, say so and say why. Never loosen a target.
(8) BL-148 decided (A-470): the app never creates storage buckets; the deploy steps create them once, with admin
    credentials. The app runs with object read and write only, checks at startup that its buckets exist and refuses to
    start with a clear error if one is missing. Test that a missing bucket stops startup with that error, and that the
    app's own credentials cannot create a bucket where the local object store allows the test. Update the deploy steps
    and the runbook.
(9) The Accountant's staff read (A-471): list exactly which staff fields the Accountant role can read today, through
    every route that reads staff, CR-068's included. It should see names and roles only: no phone, address or other
    personal data, unless a named report needs one (name that report and that field). Narrow it if it is wider,
    test-first: a test that the Accountant gets only those fields. A contract changelog entry, flagged LOUD if any
    response loses fields for that role.
(10) The minimum client version (A-472, for the frontend's F13): the API states a minimum supported client version,
    so an out-of-date till or console can be told to update. Additive only (a new field or header, or a small public
    read), chosen under an ADR, stated in the contract with a minor version bump, configured per deployment and never
    hard-coded to a date.
Each is a behaviour change: bump the contract, write each in docs/CONTRACT_CHANGELOG.md (6 flagged LOUD: the
permission codes are unchanged, the Manager loses them; 9 flagged LOUD if a response loses fields), and name it in the report.
Stop at the gate, write docs/sessions/B13e-owner-decisions.md, and merge into main when every run on the pull request
is green.
```

## B13 local — The whole backend on the owner's Mac for local testing

Branch `b13l-local-testing`, from `main`. Report `docs/sessions/B13l-local-testing.md`. Inserted by the owner's plan change of 2026-12-03 (relayed by the parent session; A-473, ADR-0026 Amendments). It runs after B13 decisions and any split of it, immediately before B13 deploy, which is on hold. After it the build stops and waits for the owner. Nothing here calls a real server, DNS, Paystack's live API or a live key. Gate: (1) one command starts everything on a Mac (Postgres, Redis, the object store, the API and the worker) with the demo farm loaded (eggs, stock, customers, a supplier and an investor); the seed stays as it is, never seeding Kasoa or KNUST, and a local-only demo step creates the Kasoa and KNUST branches through the same application service the API uses, refusing any environment but development, tested for that refusal and for changing nothing when run twice; (2) one demo login for every role (Owner, Manager, Accountant, Cashier, Storekeeper, Driver, Farm hand `FARM_HAND`, Sales `SALES`, and an investor), all names invented, no password or authenticator secret in the repository (the setup generates them into an ignored local file, mode 600), a local command printing the current authenticator code for a demo user, the guide saying how each role passes the code locally, maker and checker still different users; (3) Paystack in test mode only, with the key from the owner's own ignored `.env` (with no key, the guide says what still works); SMS and email caught in a local log or local inbox and never sent (`MESSAGING_MODE` capture, or an equivalent for email), a new image or dependency under an ADR pinned by digest, nothing real committed; (4) how to reset the demo data and how to stop everything; (5) all of it in `docs/LOCAL_TESTING.md`, linked from `docs/README.md` and `docs/ONBOARDING.md`, with the Mac specifics (Docker Desktop or an equivalent, Apple Silicon images, the Node and pnpm versions); (6) every step of the guide run from a clean checkout before hand-back, the commands and the time to a working login recorded, the report saying plainly which Mac-specific steps could not be run on the session's Linux. The owner's further decision of 2026-12-03 (A-473) adds (7): the frontend's three local apps, all calling the API on port 3000, are allowed as origins in the development configuration only, with credentials as the console and portal sessions need, exactly these three: `http://localhost:4173` (the console and till), `http://127.0.0.1:4174` (the investor portal, keeping its own-host session rules of ADR-0115) and `http://localhost:3100` (the shop); a production or staging configuration naming any `localhost`, `127.0.0.1` or other loopback origin refuses to start with a clear error; tested: a production configuration with a `localhost` origin fails to start, the same with a `127.0.0.1` origin, and development accepts the three and refuses a fourth; the three origins and which app uses each in `docs/LOCAL_TESTING.md`.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read A-473 in docs/ASSUMPTIONS.md, docs/ONBOARDING.md, docs/OPERATIONS.md (the local stack),
ADR-0022 and the seeded farm's section of docs/TEST_STRATEGY.md. Do not read any other document unless this phase
needs it. Load hakorem-seed, hakorem-security-review, hakorem-tests, hakorem-adr and hakorem-runbook as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 local only: nothing here calls a real server, DNS, Paystack's live API or a live key.
(1) One command starts everything on a Mac: Postgres, Redis, the object store, the API and the worker, with the demo
    farm loaded (eggs, stock, customers, a supplier and an investor). The seed stays as it is: Kasoa and KNUST are
    real selling points the owner creates through the API, never seeded. A local-only demo step creates Kasoa and
    KNUST through the same application service the API uses, as the owner would; it refuses any environment but
    development. Test that refusal, and that running it twice changes nothing.
(2) One demo login for every role: Owner, Manager, Accountant, Cashier, Storekeeper, Driver, Farm hand (FARM_HAND),
    Sales (SALES) and an investor, all names invented. No password or authenticator secret in the repository: the
    setup generates them and writes them to an ignored local file, mode 600, and a local command prints the current
    authenticator code for a demo user. The guide says how each role passes the code locally. Maker and checker are
    still different users.
(3) Paystack in test mode only, with the key from the owner's own ignored .env; with no key, the guide says what still
    works. SMS and email are caught in a local log or local inbox, never sent (MESSAGING_MODE capture, or an
    equivalent for email). A new image or dependency needs an ADR, pinned by digest. Nothing real is ever committed.
(4) How to reset the demo data, and how to stop everything.
(5) All of it in docs/LOCAL_TESTING.md, linked from docs/README.md and docs/ONBOARDING.md, with the Mac specifics:
    Docker Desktop (or an equivalent), Apple Silicon images, the Node and pnpm versions.
(6) Run every step of the guide from a clean checkout before hand-back and record the commands and the time to a
    working login. The session runs on Linux: say plainly which Mac-specific steps could not be run there.
(7) The frontend's three local apps call the API on port 3000. Allow exactly these origins, in the development
    configuration only, with credentials as the console and portal sessions need: http://localhost:4173 (the console
    and till), http://127.0.0.1:4174 (the investor portal; keep its own-host session rules, ADR-0115) and
    http://localhost:3100 (the shop). A production or staging configuration naming any localhost, 127.0.0.1 or other
    loopback origin refuses to start with a clear error. Tests: a production config with a localhost origin fails to
    start; the same with 127.0.0.1; development accepts the three and refuses a fourth. Name the three origins and
    which app uses each in docs/LOCAL_TESTING.md.
Stop at the gate, write docs/sessions/B13l-local-testing.md, and merge into main when every run on the pull request
is green. Next: stop and wait for the owner; B13 deploy is on hold.
```

## B13 deploy — Provisioning, staging, the live webhook and acceptance

Branch `b13d-deploy`, from `main`. Report `docs/sessions/B13d-deploy.md`. Inserted by the owner on 2026-12-02 (ADR-0026 Amendments, A-445): the parts of B13 that need the owner's real servers, DNS and accounts. **On hold until the owner says otherwise (the owner's plan change of 2026-12-03, A-473): it never starts after B13 local on its own.** It runs once the owner has the two servers, the domain's DNS and the provider accounts ready. Gate (from the original B13 gate): every non-functional target met and evidenced on the live server (the k6 figures measured there, beside the local ones); the smoke suite on the deployed staging server, including one real Paystack sandbox payment whose webhook Paystack delivers to the live webhook endpoint and which posts exactly once (one payment, one journal, the order paid, a redelivery of the same webhook posting nothing); the hand-paid sandbox card cases (a paid card, its refund, a dispute); the OWASP ZAP baseline against staging with no high finding; the restore drill on the real server, timed; the seven UAT scenarios run on staging with someone non-technical driving; the live key configured and never used by a test; the owner's release review signed off before production; branch protection on `main` after launch and CLAUDE.md step 6 changed to match.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read the non-functional requirements table in docs/SHARED_BRIEF.md, docs/UAT.md,
docs/OPERATIONS.md, docs/DEPLOYMENT.md (its release checklist and branch protection steps first), docs/runbooks/,
ADR-0025 and docs/security/COMPLIANCE.md. Load hakorem-release, hakorem-runbook, hakorem-security-review and
hakorem-tests. Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 deploy only, with the owner, on branch b13d-deploy: provision staging and production as
docs/DEPLOYMENT.md specifies (the DNS records, the investor portal's subdomain among them); run the OWASP ZAP baseline
against staging with the command B13 left; run the smoke suite on the deployed staging server with its one real Paystack
sandbox payment, delivered by Paystack's webhook to the live endpoint, posting exactly once (one payment, one journal,
the order paid, a redelivery posting nothing), with the Paystack test key from the server's environment only; pay the
hand-paid sandbox card cases (a paid card, its refund, a dispute); run the restore drill on the real server and write
down the time taken; run the k6 scripts against the live server and record the figures in docs/OPERATIONS.md beside the
local ones; run the seven scenarios of docs/UAT.md against staging with someone non-technical driving (anything they
cannot complete without a developer is not finished); configure the live key at deployment, never used by a test; walk
the owner through the release review in docs/DEPLOYMENT.md and deploy to production only after the owner signs it off;
after launch, set branch protection on main (or give the owner the exact steps) and change CLAUDE.md step 6 to match.
Run the runbook step that purges or restricts logs and traces from before B12g's token fix and revokes the links they
name. Never put a key, a secret or a real person's data in the repository.
Stop at the gate, write docs/sessions/B13d-deploy.md, and merge into main when every run on the pull request is green.
```

## B09r — The reconciliation rules rewritten against the real files

Branch `b09r-reconciliation-real-files`, from `main`. Report `docs/sessions/B09r-reconciliation-real-files.md`. Inserted by the owner on 2026-11-16 (ADR-0065, A-214). It runs after B13 deploy (the owner, 2026-12-02), once the live key has produced a real Paystack settlement covering real payments, available through the Settlements API, and the owner has provided one real statement export from the farm's bank. Until then, matching stays on today's provisional rules (A-214). Gate: the settlement is read from Paystack's Settlements API, not a CSV export; the bank statement parser reads the bank's real export format; every format and matching rule names the file it came from, in ADR-0065 and in the test that holds it; fixtures replicate each real file's layout and quirks with invented values, and no real file or production value is committed; B09a continued 1c's database rules (a matched line posts once, ties never auto-match, idempotent import, a break resolves only through an approved posting) still hold; ADR-0065 is ready for the owner and the Accountant to accept.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, read ADR-0065 (its "Evidence required" section first), A-214, docs/data-model/pay.md, the PAY card in
docs/MODULE_BOUNDARIES.md, B09a continued 2's report on the Settlements API, and the two real files the owner provides
(read them where the owner puts them; never copy them into the repository). Load hakorem-ledger, hakorem-money,
hakorem-migration, hakorem-seed, hakorem-security-review and hakorem-tests.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09r only: replace the settlement CSV import with a scheduled pull from Paystack's Settlements API
(idempotent by settlement id, the transactions matched by our reference), keeping the import endpoint only if the
owner asks; rewrite the bank statement parser against the bank's real export (header rows, date and amount formats,
debit and credit columns, references in the narration, charges, reversals); rewrite each matching rule against what
the files actually contain, test-first, each test naming its source file; invented fixtures only. Any rule the files
cannot settle goes to the owner as a question, never a guess.
Stop at the gate, write docs/sessions/B09r-reconciliation-real-files.md, and merge into main when every run on the pull
request is green.
```

---

## Two lanes (owner, 2026-11-17)

From 2026-11-17 the remaining phases before B12 run in two lanes at once, each in its own worktree and branch.

- **Lane A:** the rest of B9b (B09b continued to B09b continued 4, and any split of them), then B09c.
- **Lane B:** B08 continued 2d, then B09u, then B10, then B10 continued, then B10 continued 2, then B10 continued 3, then B10 continued 4, then B10 continued 5, then B11, then B11 continued, then B10 continued 6 (inserted by the owner, 2026-11-23), then B11 continued 2, then B11 continued 3 (inserted by B11 continued 2, A-346), then B11 continued 4 (inserted by B11 continued 3, A-348), then B11 continued 5 (inserted by B11 continued 4, A-361), then B11 continued 6 (inserted by B11 continued 5, A-363), then B11 continued 7 (inserted by B11 continued 6, A-365), then B11 continued 8 (inserted by B11 continued 7, A-367), then B11 continued 9 (inserted by B11 continued 8, A-371), then B11 continued 10 (inserted by B11 continued 9, A-373), then B11 continued 11 (inserted by B11 continued 10, A-375), then B11 continued 12 (inserted by B11 continued 11, A-377), then B11 continued 13 (inserted by B11 continued 12, A-379), then B11u, the UAT scenario 2 corrections (inserted by the parent session on the owner's decision of 2026-11-23), then B11u continued, the rest of UAT scenario 2 (inserted by the parent session on the owner's decision of 2026-11-24) (and any split of them). B08 continued 2d moves into lane B because
  B10 reads its report and it needs only PAY's payments (B9a) and WHL, which lane B opens.
- **B12, then B13, start only when both lanes have merged.** B09r still waits for the owner's real files.

The rules, which add to everything else in this file and in CLAUDE.md (test first, stop conditions, merge on green,
never re-run red without naming the cause):

1. **Neither lane touches the other's modules.**
   - Lane A owns POS, IAM and PAY's card provider.
   - Lane B owns WHL, QUO, ORD, SHP, DEL, NTF and CST.
   - Shared modules may be changed by either lane, additively only (a new function, column, operation, reason code or
     seed row, never a changed one). They are MDM, INV, PUR, BIL, PAY (outside the card provider), FIN, DOC, AUD and
     RPT, `src/platform`, the kernel, the seed, the contract, CLAUDE.md and the shared docs.
   - A lane that needs to change the other lane's module, or an existing shape in a shared one, stops that piece and
     asks the parent session. It never makes that change on its own.
2. **Merges into main go one at a time, through the merge slot.**
   - Take the slot with the parent session's lock (`merge-slot.sh acquire <lane>`; the brief names its path).
   - Holding it:
     1. Rebase the lane branch on the latest main.
     2. Renumber the lane's migrations above main's highest if the other lane merged first.
     3. Rebuild the contract (`pnpm contract:generate`) and bump its version on top of whatever main publishes, with
        its changelog entry above main's.
     4. Push, and wait for both CI runs (push and pull_request) on the head to go green.
     5. Merge, and wait for main's push run.
     6. Release the slot.
   - Edits to the seed, CLAUDE.md and shared docs land the same way: only through the slot.
3. **Ids never collide, because each lane draws from its own block.**

   | Lane | Assumptions | ADRs | Backlog | Threat model abuse cases |
   | --- | --- | --- | --- | --- |
   | A | A-274 to A-299 | ADR-0077 to ADR-0084 | BL-077 to BL-089 | 35 to 39 |
   | B | A-300 to A-329 | ADR-0085 to ADR-0092 | BL-090 to BL-099 | 40 to 44 |

   A lane that runs out of its block asks the parent session for more. Migration numbers are renumbered at the
   rebase (rule 2); contract versions are bumped at the rebase.
4. **Docker is shared.** A local run that starts the compose stack (`pnpm run setup`, `pnpm dev`, `pnpm test:e2e`,
   `pnpm test:smoke`) binds fixed host ports, so it runs under the compose lock (`flock` on the file the brief
   names). Testcontainers runs need no lock.
5. **Usage.** If the usage limit stops either lane, the parent session resumes one lane at a time until that lane
   merges, rather than leave both stopped halfway.

## If a session cannot finish

Stop at the nearest green commit, push, write the report with a clearly marked "continued" section, and open the next session with the same opener, changing only the report it reads and adding "continued" after the identifier (`B05 continued`). Never split in the middle of a module.

## Keeping this file true

- A session that changes the plan (a split, a moved item, an owner decision on a proposed assignment) updates ADR-0026 or adds an ADR, then updates this file in the same pull request.
- A new document that a later session must read is added to that session's opener.
- The ids, slugs and branches here are the ones used in every report and every branch name. Do not rename one without renaming all three.
