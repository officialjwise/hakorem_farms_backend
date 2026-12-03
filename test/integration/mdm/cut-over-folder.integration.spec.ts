import { randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MdmImports } from '../../../src/modules/mdm';
import { runWithRequestContext, type Actor } from '../../../src/platform/context/request-context';
import { ForbiddenError } from '../../../src/platform/errors/api-error';
import { readXlsx } from '../../../src/platform/spreadsheet/xlsx';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { createUser, relaxRateLimits, testStartTime, type RoleCode } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The cut-over's dry run (DATA_MIGRATION sections 6, 14 and 16; ADR-0120; A-466, A-467): each entity's row-level
 * template with a `lists` sheet generated from the database, and a whole cut-over folder checked in the cut-over order
 * without writing anything: every file is checked and, when it has no error, applied inside one transaction that is
 * always rolled back, so a later file sees what an earlier one would create (opening stock in a new store). Only a
 * person who may apply every file's import may run it; the template needs the import permission.
 */
let database: TestDatabase;
let api: TestApp;
let owner: Actor;
let manager: Actor;
const wrong = new Map<string, Actor>();
const admin = () => database.pool('admin');
/** As the cut-over CLI calls it: in a request context carrying the named person (`pnpm import:dry-run`). */
const imports = () => {
  const service = api.app.get(MdmImports);
  const as = <T>(actor: Actor, fn: () => Promise<T>) => runWithRequestContext({ correlationId: randomUUID(), ip: null, userAgent: null, actor }, fn);
  return {
    template: (actor: Actor, entity: Parameters<MdmImports['template']>[1]) => as(actor, () => service.template(actor, entity)),
    dryRunFolder: (actor: Actor, files: Parameters<MdmImports['dryRunFolder']>[1]) => as(actor, () => service.dryRunFolder(actor, files)),
  };
};
const actorOf = (principalId: string): Actor => ({ principalId, kind: 'USER', displayName: '', realm: 'STAFF', sessionId: null, steppedUpAt: null });
const csv = (...lines: string[]) => ({ content: Buffer.from(lines.join('\r\n')) });

/** Row counts of every table a cut-over writes, and the import jobs: a dry run leaves each as it was. */
async function footprint(): Promise<Record<string, number>> {
  const { rows } = await admin().query<Record<string, number>>(
    `SELECT (SELECT count(*)::int FROM mdm.location) AS locations, (SELECT count(*)::int FROM mdm.customer) AS customers,
            (SELECT count(*)::int FROM mdm.import_job) AS jobs, (SELECT count(*)::int FROM inv.stock_movement) AS movements,
            (SELECT count(*)::int FROM inv.goods_receipt) AS receipts, (SELECT count(*)::int FROM fin.journal_entry) AS journals,
            (SELECT count(*)::int FROM platform.audit_event) AS audits, (SELECT count(*)::int FROM platform.outbox_message) AS outbox`,
  );
  return rows[0]!;
}

beforeAll(async () => {
  database = await createTestDatabase();
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock: new ManualClock(testStartTime()) });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }));
  const branchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  owner = actorOf((await createUser(database, { name: 'Nana Ama Korsah', grants: [{ role: 'OWNER', branchId }] })).principalId);
  manager = actorOf((await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId }] })).principalId);
  for (const role of ['ACCOUNTANT', 'STOREKEEPER', 'CASHIER', 'SALES', 'DRIVER', 'FARM_HAND'] as const satisfies readonly RoleCode[]) {
    wrong.set(role, actorOf((await createUser(database, { name: `Wrong ${role.toLowerCase()}`, grants: [{ role, branchId }] })).principalId));
  }
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('the row-level templates (DATA_MIGRATION section 6)', () => {
  it('gives each entity its data sheet header and a lists sheet of the codes the database holds now', async () => {
    const template = await imports().template(owner, 'OPENING_STOCK');
    expect(template.fileName).toBe('opening-stock.xlsx');
    expect(readXlsx(template.content, 10)).toEqual([['branch', 'location', 'sku', 'qty', 'valuePesewas', 'batch', 'expiresOn', 'tag', 'sex', 'weightKg']]);
    const lists = readXlsx(template.content, 5_000, 'lists');
    expect(lists[0]).toEqual(['list', 'code', 'name', 'note']);
    const codes = (list: string) => lists.slice(1).filter((row) => row[0] === list).map((row) => row[1]);
    expect(codes('BRANCH')).toContain('DDW');
    expect(codes('LOCATION')).toContain('PENS');
    expect(lists.find((row) => row[0] === 'LOCATION' && row[1] === 'PENS')?.[3]).toBe('DDW');
    for (const list of ['CATEGORY', 'UOM', 'SPECIES', 'TAX_CATEGORY', 'GRADE', 'PRICE_LIST', 'CUSTOMER_TIER', 'PAYMENT_METHOD', 'REASON_CODE']) expect(codes(list).length, list).toBeGreaterThan(0);
    expect((await imports().template(owner, 'CUSTOMER')).fileName).toBe('customers.xlsx');
  });

  it('refuses the template to every role that may not import, and the lists name no person', async () => {
    for (const [role, actor] of wrong) await expect(imports().template(actor, 'PRODUCT'), role).rejects.toBeInstanceOf(ForbiddenError);
    const lists = readXlsx((await imports().template(manager, 'CUSTOMER')).content, 5_000, 'lists');
    expect(new Set(lists.slice(1).map((row) => row[0]))).not.toContain('CUSTOMER');
    expect(lists.flat().some((cell) => /^\+233/.test(cell))).toBe(false);
  });
});

describe('a whole cut-over folder, without writing (DATA_MIGRATION section 14.1)', () => {
  it('checks every file in the cut-over order, opening stock seeing the store its locations file makes, and writes nothing', async () => {
    const before = await footprint();
    const result = await imports().dryRunFolder(owner, [
      { name: 'opening-stock.csv', ...csv('branch,location,sku,qty,valuePesewas', 'DDW,STORE-9,PRD-0004,6,120000') },
      { name: 'customers.csv', ...csv('publicId,kind,name,phone', ',INDIVIDUAL,Adwoa Nyarko,+233245550199') },
      { name: 'locations.csv', ...csv('branch,code,name,kind', 'DDW,STORE-9,Feed store,STORE') },
    ]);
    expect(result.files.map((f) => [f.name, f.entity, f.status, f.rowsTotal, f.rowsToCreate, f.errors.length]), JSON.stringify(result.files)).toEqual([
      ['locations.csv', 'LOCATION', 'VALID', 1, 1, 0],
      ['customers.csv', 'CUSTOMER', 'VALID', 1, 1, 0],
      ['opening-stock.csv', 'OPENING_STOCK', 'VALID', 1, 1, 0],
    ]);
    expect(result.valid).toBe(true);
    expect(await footprint()).toEqual(before);
    expect((await admin().query("SELECT 1 FROM mdm.location WHERE code = 'STORE-9'")).rowCount).toBe(0);
  });

  it('names every row error and every file it cannot place, and the folder is not valid', async () => {
    const before = await footprint();
    const result = await imports().dryRunFolder(owner, [
      { name: 'opening-stock.csv', ...csv('branch,location,sku,qty,valuePesewas', 'DDW,STORE-8,PRD-0004,6,120000') },
      { name: 'locations.xlsx', content: Buffer.from('not a workbook') },
      { name: 'animals.csv', ...csv('tag', 'GH-0142') },
    ]);
    expect(result.valid).toBe(false);
    expect(result.files.map((f) => [f.name, f.status, f.reason ?? null])).toEqual([
      ['animals.csv', 'REFUSED', 'NOT_A_TEMPLATE'],
      ['locations.xlsx', 'UNREADABLE', null],
      ['opening-stock.csv', 'INVALID', null],
    ]);
    expect(result.files[2]!.errors).toEqual([{ rowNo: 2, column: 'location', message: 'No location STORE-8 at DDW' }]);
    expect(await footprint()).toEqual(before);
  });

  it('refuses the whole folder to anyone who may not apply every file in it: the Manager loads no opening stock, the other roles nothing', async () => {
    const folder = [
      { name: 'locations.csv', ...csv('branch,code,name,kind', 'DDW,STORE-9,Feed store,STORE') },
      { name: 'opening-stock.csv', ...csv('branch,location,sku,qty,valuePesewas', 'DDW,STORE-9,PRD-0004,6,120000') },
    ];
    await expect(imports().dryRunFolder(manager, folder)).rejects.toBeInstanceOf(ForbiddenError);
    const alone = await imports().dryRunFolder(manager, folder.slice(0, 1));
    expect(alone.valid, JSON.stringify(alone.files)).toBe(true);
    for (const [role, actor] of wrong) await expect(imports().dryRunFolder(actor, folder.slice(0, 1)), role).rejects.toBeInstanceOf(ForbiddenError);
  });
});
