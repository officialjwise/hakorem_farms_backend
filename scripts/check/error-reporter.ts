import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * BL-134's guard on the error reporter (ADR-0119). No Sentry SDK is in the repository yet; when one arrives, a URL it
 * reports must not carry a customer's link token, so it may arrive only with a `beforeSend` that passes the event's URL
 * through `redactPath` (src/platform/logging/safe-path.ts), as the API's own logs and traces do (abuse case 75).
 */

/** A source file: its path from the repository root, and its text. */
export interface SourceFile {
  readonly path: string;
  readonly text: string;
}

interface PackageJson {
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
  readonly optionalDependencies?: Readonly<Record<string, string>>;
}

/** The error-reporter packages the manifest names. */
export function errorReporterPackages(manifest: PackageJson): string[] {
  const names = [manifest.dependencies, manifest.devDependencies, manifest.optionalDependencies].flatMap((deps) => Object.keys(deps ?? {}));
  return names.filter((name) => name.startsWith('@sentry/') || name === 'raven' || name === 'sentry').sort();
}

/** Why the repository may not ship as it is: an error reporter with no `beforeSend` through `redactPath`. */
export function errorReporterProblems(manifest: PackageJson, sources: readonly SourceFile[]): string[] {
  const packages = errorReporterPackages(manifest);
  if (packages.length === 0) return [];
  const filtered = sources.some((file) => /\bbeforeSend\b/.test(file.text) && /\bredactPath\b/.test(file.text));
  return filtered
    ? []
    : [`${packages.join(', ')} in package.json, but no source file sets a beforeSend that passes the URL through redactPath (BL-134, ADR-0119)`];
}

function walk(dir: string, root: string): SourceFile[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return walk(full, root);
    return entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts') ? [{ path: full.slice(root.length + 1), text: readFileSync(full, 'utf8') }] : [];
  });
}

/** The repository as it is: its manifest and every non-test TypeScript file under `src/`. */
export function readRepository(root = resolve(__dirname, '../..')): { manifest: PackageJson; sources: SourceFile[] } {
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as PackageJson;
  return { manifest, sources: walk(join(root, 'src'), root) };
}
