# ADR-0118: The load and scan tools run as container images pinned by digest, never as packages of the application

- **Status:** Accepted (backend track, B13 continued 2)
- **Date:** 2026-12-03
- **Session:** B13 continued 2
- **Deciders:** backend track
- **Amends:** none

## Context

TEST_STRATEGY section 13 names k6 for the load runs and OWASP ZAP for the baseline scan. Neither is a JavaScript package of the application, and neither should enter `package.json` or the lockfile, where the dependency audit, the image and every install would carry them. They still have to be the same tool on every run, and never whatever tag a registry serves that day.

## Decision

- **k6** runs as `grafana/k6@sha256:3ddc8b1a33a2c3d8edc6e99b6a762ae36cba08788463458f5e6a7703e14eb77d` (1.3.0). The digest is named in `scripts/load/run-local.ts`, which `pnpm load:run` uses.
- **ZAP** runs as `zaproxy/zap-stable@sha256:7840969c7c9fead565bf9734b12f49f6886db90b1d35b1f74d79710bbd081dab` (2.16.1). The exact command is in docs/TEST_STRATEGY.md section 13.3.
- Both run with `docker run --rm`, with the host's network and the repository's scripts mounted read-only. Credentials are passed by name from the environment, never on the command line.
- Updating either tool is a reviewed change of the digest, never a moving tag.
- Neither tool is in the application's image or lockfile, so neither adds to the dependency audit.

## Consequences

- No new package and no new waiver.
- A run needs Docker and the image already pulled. Docker Hub was reachable here; B13 deploy's runner pulls by the same digest.
- The Caddy check that B13 continued 3 adds to CI is under its own ADR (ADR-0119 onward), because it runs inside CI and has a time limit.
