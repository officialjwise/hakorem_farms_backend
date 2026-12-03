# ADR-0116: The System grants the Owner at the smoke-suite branch, once, and every grant there is on the daily exception report

- **Status:** Accepted (backend track, B13 continued 2; extends the ADR-0043 pattern of a SYSTEM-only bootstrap)
- **Date:** 2026-12-03
- **Session:** B13 continued 2
- **Deciders:** backend track
- **Amends:** none. It adds a path that only the SYSTEM principal can call and changes no existing grant.

## Context

The smoke suite (docs/TEST_STRATEGY.md section 3.5) sells and voids at the test branch `TST` (`mdm.branch.is_test`, ADR-0007, A-049). For that it needs a cashier and a supervisor granted at `TST`. A grant needs a granter who holds every permission of the role at the branch (`permissionsAtScope`, ADR-0017). Nobody is granted at `TST`, so nobody could ever grant there. The same holds for any new branch (BL-141).

## Options considered

- **(a) Raw SQL in the seed** inserting a grant. This bypasses the audit trail, the event and the rule that a person is granted through IAM's service. Refused by the seed rules.
- **(b) Let the Owner grant at any branch** whatever their grants there. This changes the grant rule for every branch, the live ones included: a wider change than the smoke suite needs.
- **(c) A SYSTEM-only bootstrap**, as ADR-0043 did for the first Owner. `AccessAdmin.bootstrapTestBranchOwner`, with no route, grants the Owner role at a live branch flagged `is_test` to a person who already holds the Owner role elsewhere. It does this once: a second call returns the grant already there. It goes through `grantInside`, so it is audited with the SYSTEM actor and published as `iam.RoleGranted` like any grant.

## Decision

Option (c). The bootstrap:

- refuses any actor but SYSTEM;
- refuses a branch that is not a live test branch;
- refuses a person who is not the Owner elsewhere.

After it, the Owner grants the smoke users at `TST` through the ordinary grant path, step-up included. `iam.RoleGranted` gains an optional `testBranch: true`. Every grant at the test branch is on the daily exception report as a `PERMISSION_CHANGE` item carrying abuse cases 16 and 85 (threat model row 85). `pnpm db:seed` runs the bootstrap in its `smoke-services` unit. In production, B13 deploy runs it once, as the documented command in docs/DEPLOYMENT.md.

## Consequences

- A test branch can be staffed, so the smoke suite runs against every environment as the same two users.
- The test branch is a place where real trade could be routed outside the statutory reports (row 85). Every grant there is on the owner's daily report. A sale at `TST` that is never voided remains residual risk R24.
- The general gap, that no new real branch can be staffed, is not solved here (BL-141).
- No existing grant, role or permission changes.
