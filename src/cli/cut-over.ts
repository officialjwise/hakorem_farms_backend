import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { ACTIVE_STAFF, type ActiveStaff } from '../modules/iam';
import { CUT_OVER_ORDER, MdmImports, type FolderDryRun } from '../modules/mdm';
import { loadConfig } from '../platform/config/app-config';
import { runWithRequestContext, type Actor } from '../platform/context/request-context';
import { UnitOfWork } from '../platform/database/unit-of-work';
import { createLogger } from '../platform/logging/logger';
import { NestPinoLogger } from '../platform/logging/nest-logger';
import { runCli } from './run-cli';

/** The most bytes one file of a folder may hold: a 5,000-row sheet is far smaller. */
const MAX_FILE_BYTES = 20 * 1024 * 1024;

const USAGE = 'usage: pnpm cutover:templates --as <staff principal id> --out <folder> | pnpm cutover:dry-run --as <staff principal id> --folder <folder>';

function option(args: readonly string[], name: string): string {
  const at = args.indexOf(`--${name}`);
  const value = at === -1 ? undefined : args[at + 1];
  if (value === undefined || value.startsWith('--')) throw new Error(`--${name} is required; ${USAGE}`);
  return value;
}

/** What a dry run found, one line per file and one per error, never a cell's value (the row readers name none). */
function describeDryRun(result: FolderDryRun): string {
  const lines: string[] = [];
  for (const file of result.files) {
    const counts = file.rowsTotal === null ? '' : `: ${String(file.rowsTotal)} rows, ${String(file.rowsToCreate)} to create, ${String(file.rowsToUpdate)} to change`;
    lines.push(`${file.status} ${file.name}${file.entity === null ? '' : ` (${file.entity})`}${file.reason === undefined ? '' : ` ${file.reason}`}${counts}`);
    for (const error of file.errors) lines.push(`  row ${String(error.rowNo)}${error.column === null ? '' : `, ${error.column}`}: ${error.message}`);
  }
  lines.push(result.valid ? 'The folder is valid. Nothing was written.' : 'The folder is NOT valid. Nothing was written.');
  return `${lines.join('\n')}\n`;
}

/**
 * The cut-over tools (DATA_MIGRATION sections 6 and 14, ADR-0120), run by the administrator on the server:
 *
 * - `cutover:templates` writes each entity's row-level template (`data` and `lists`) into a folder;
 * - `cutover:dry-run` checks a whole cut-over folder in the cut-over order and writes nothing; it exits 1 unless every
 *   file is valid.
 *
 * Each acts as the active staff member named by `--as`, with that person's own permissions (deny by default): the dry
 * run needs everything applying the folder needs. Neither starts HTTP or the worker.
 */
runCli('cutover', async () => {
  const [command, ...args] = process.argv.slice(2);
  if (command !== 'templates' && command !== 'dry-run') throw new Error(USAGE);
  const principalId = option(args, 'as').toLowerCase();
  const manifest = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as { version: string };
  const config = loadConfig(process.env, manifest.version);
  const logger = createLogger({ level: 'warn', service: 'hakorem-cutover', version: config.version });
  const app = await NestFactory.createApplicationContext(AppModule.forRoot(config, logger), { logger: new NestPinoLogger(logger), abortOnError: false });
  try {
    const person = (await app.get(UnitOfWork).run({ isolation: 'read committed' }, (tx) => app.get<ActiveStaff>(ACTIVE_STAFF).list(tx))).find((p) => p.id === principalId);
    if (person === undefined) throw new Error(`--as ${principalId} is not an active staff member`);
    const actor: Actor = { principalId: person.id, kind: 'USER', displayName: person.displayName, realm: 'STAFF', sessionId: null, steppedUpAt: null };
    const as = <T>(fn: () => Promise<T>) => runWithRequestContext({ correlationId: randomUUID(), ip: null, userAgent: null, actor }, fn);
    const imports = app.get(MdmImports);
    if (command === 'templates') {
      const out = resolve(option(args, 'out'));
      mkdirSync(out, { recursive: true });
      for (const entity of CUT_OVER_ORDER) {
        const template = await as(() => imports.template(actor, entity));
        writeFileSync(join(out, template.fileName), template.content);
        process.stdout.write(`cutover: wrote ${join(out, template.fileName)}\n`);
      }
      return;
    }
    const folder = resolve(option(args, 'folder'));
    const files = readdirSync(folder)
      .filter((name) => statSync(join(folder, name)).isFile())
      .map((name) => {
        if (statSync(join(folder, name)).size > MAX_FILE_BYTES) throw new Error(`${name} is larger than ${String(MAX_FILE_BYTES)} bytes`);
        return { name, content: readFileSync(join(folder, name)) };
      });
    const result = await as(() => imports.dryRunFolder(actor, files));
    process.stdout.write(describeDryRun(result));
    if (!result.valid) process.exitCode = 1;
  } finally {
    await app.close();
  }
});
