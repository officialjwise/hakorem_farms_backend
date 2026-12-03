import { describe, expect, it } from 'vitest';
import { errorReporterPackages, errorReporterProblems, readRepository } from './error-reporter';

describe('the error reporter arrives only with the link-token filter (BL-134, ADR-0119)', () => {
  const sentry = { dependencies: { '@sentry/node': '9.0.0', pino: '9.14.0' } };

  it('refuses a Sentry package with no beforeSend through redactPath', () => {
    const sources = [{ path: 'src/platform/observability/errors.ts', text: "Sentry.init({ dsn, beforeSend: (event) => event });" }];
    expect(errorReporterProblems(sentry, sources)).toEqual([
      '@sentry/node in package.json, but no source file sets a beforeSend that passes the URL through redactPath (BL-134, ADR-0119)',
    ]);
  });

  it('takes a Sentry package whose beforeSend redacts the URL', () => {
    const sources = [
      {
        path: 'src/platform/observability/errors.ts',
        text: 'Sentry.init({ dsn, beforeSend: (event) => ({ ...event, request: { url: redactPath(event.request.url) } }) });',
      },
    ];
    expect(errorReporterProblems(sentry, sources)).toEqual([]);
  });

  it('finds a reporter among development and optional packages too', () => {
    expect(errorReporterPackages({ devDependencies: { '@sentry/profiling-node': '1' }, optionalDependencies: { raven: '2' } })).toEqual([
      '@sentry/profiling-node',
      'raven',
    ]);
  });

  it('holds for the repository as it is', () => {
    const { manifest, sources } = readRepository();
    expect(sources.length).toBeGreaterThan(100);
    expect(errorReporterProblems(manifest, sources)).toEqual([]);
  });
});
