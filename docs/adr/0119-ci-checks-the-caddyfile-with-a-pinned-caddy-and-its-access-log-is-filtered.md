# ADR-0119: CI checks the Caddyfile with the official Caddy release pinned by version and SHA-512, and its access log is filtered

- **Status:** Accepted (backend track, B13 continued 3; the check itself is the owner's decision 5 of 2026-12-02)
- **Date:** 2026-12-03
- **Session:** B13 continued 3
- **Deciders:** backend track; the owner decided that the Caddy configuration is validated before B13 deploy
- **Amends:** none

## Context

`infra/caddy/Caddyfile` is the file in force on both servers (ADR-0025, ADR-0115, DEPLOYMENT section 5.1). Nothing in CI read it, so a typo would first fail on a server during a deploy, after the smoke gate had passed, and Caddy would refuse to reload. The owner decided on 2026-12-02 (decision 5) that the configuration is validated before B13 deploy; B13 continued did it once by hand (A-454) with the official 2.8.4 release binary, because Docker Hub and its mirror's blob host were refused from that machine.

The same file was to gain the proxy's access log (BL-134, abuse case 75). Caddy's JSON access log writes `request.uri` in full and the request headers, so a customer's link token (`/v1/shop/orders/track/trk_…`), a signed download's query, an `X-Api-Key` or a device credential would be written to disk. Caddy redacts `Authorization` and `Cookie` by default, but not a custom header. Until a filter existed the file wrote no access log at all.

ADR-0118 runs k6 and ZAP as images pinned by digest on a developer's machine. This check runs in every CI run, inside a job's time limit (NFR-016, ADR-0082), so its own decision is recorded here.

## Options considered

1. **The `caddy` image from Docker Hub, pinned by digest.** The same pattern as ADR-0118. Docker Hub's blob host was refused from the session's machine (A-454), so the digest could not be pulled and proved here, and a check that cannot be run locally before CI is a guess. A pull limit (429, B13) would also fail an unrelated pull request.
2. **The official release archive from GitHub, pinned by version and SHA-512.** The route that worked in A-454. A 14 MB download, cached outside the repository, the checksum checked on every run. Nothing is vendored. Runs the same way on a laptop and in CI.
3. **A Caddy binary or image committed to the repository.** Forbidden by the owner's rules for this phase and by SEC-034's spirit: a binary nobody reviews.

For the access log:

1. **A file per site under `/var/log/caddy`,** as DEPLOYMENT's baseline sketched. Needs a volume and its own rotation on the box.
2. **Standard output,** like every other container (ADR-0025: "Logs are JSON on standard output with Docker's rotation"), so the `json-file` limits and the nightly off-box archive (OPERATIONS section 5) cover it with nothing new.

## Decision

- **The check is `pnpm check:caddy`** (`scripts/check/caddy.sh`), and CI's job `caddy` runs it on every pull request and push, with `timeout-minutes: 5`. It:
  1. downloads `caddy_2.8.4_linux_amd64.tar.gz` from `github.com/caddyserver/caddy/releases/download/v2.8.4/` once into a cache outside the repository and checks its SHA-512 (`b8bec15d…2485`, written in full in the script) on every run; a mismatch fails the run;
  2. runs `caddy validate --adapter caddyfile` on the Caddyfile with invented `example.test` hosts; the deploy script's `/etc/caddy/upstream.caddy` exists only on a server, so the validated copy differs in that one import path and nothing else (checked);
  3. fails unless `caddy fmt` leaves the file unchanged;
  4. serves the Caddyfile's own `(access_log)` snippet on `127.0.0.1`, sends requests carrying each kind of secret (the four shop link routes, the shop's `/r/` and `/track/` pages, a signed query, an `Authorization`, an `X-Api-Key`, a session cookie and a device credential, all invented at run time) and fails if any reaches the log, or if a request's line is missing.
- **The access log** (BL-134) is the snippet `(access_log)` in the Caddyfile, imported by the API's host, the investor portal's host and the shop's apex; the console's static files write none. It writes JSON to standard output through Caddy's `filter` format:
  - `request>uri` replaces every path segment that could be a token with `:redacted`, by the rule of `src/platform/logging/safe-path.ts` (two to eight letters and `_`, or 20 characters or more), and the whole query string with `?:redacted`;
  - `request>headers` and `resp_headers` are deleted.
- Updating Caddy is a reviewed change of the version and the checksum together, taken from the release's own checksums file.
- **Sentry** (BL-134's other half): no error reporter is in the repository yet. `scripts/check/error-reporter.ts` fails the unit suite if an `@sentry/` package enters `package.json` while no source file passes its events through `redactPath` in a `beforeSend`, so the SDK cannot arrive without the filter.

## Consequences

- A broken Caddyfile or an unfiltered access log fails CI, not a deploy.
- CI downloads 14 MB from GitHub per run (no cache is kept between runs, so the checksum is checked on a fresh download every time). If GitHub's release host is down, the job fails before any check: that is a registry outage, reported, never re-run to green.
- The Caddyfile now writes an access log; the filter and the check change together. The log's figures (status, duration, sizes, client address) are kept with the container's output: about 250 MB on the box, 90 days off it.
- DEPLOYMENT section 5.1 and OPERATIONS section 5 are updated; BL-134 is closed for Caddy and guarded for Sentry.
- Forbidden: a Caddy binary or image in the repository; an unpinned tag; a site block that logs without `import access_log`.

## Verification

- `pnpm check:caddy` locally: valid, formatted, and the log free of every planted value, in under 2 seconds with the archive cached.
- Each step proved failing on purpose (B13 continued 3): the regexp line removed (a token in the log), the header deletion removed (`X-Api-Key` and `X-Device-Credential` in the log), an indentation changed (`caddy fmt`), a directive misspelt (`caddy validate`), the archive altered (SHA-512).
- `scripts/check/error-reporter.spec.ts`: an `@sentry/node` dependency without the filter fails; with it, passes.
