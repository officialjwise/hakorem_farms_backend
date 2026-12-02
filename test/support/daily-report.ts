import { randomUUID } from "node:crypto";
import { toBusinessDate, type Clock } from "@hakorem/kernel";
import { expect } from "vitest";
import { EXCEPTION_PROJECTOR, ExceptionSweep } from "../../src/modules/rpt";
import { runAsSystem } from "../../src/platform/context/request-context";
import { UnitOfWork } from "../../src/platform/database/unit-of-work";
import { DomainEvents } from "../../src/platform/events/domain-events";
import {
  DISPATCHER_PRINCIPAL,
  OutboxDispatcher,
} from "../../src/platform/events/outbox-dispatcher";
import { DISPATCH_SETTINGS } from "./documents";
import { consoleGet, createUser, enrolAndLogin, type TestSession } from "./iam";
import type { TestApp } from "./test-app";
import type { TestDatabase } from "./test-database";

/**
 * The second test of every abuse case (B13, the owner's instruction of 2026-11-13; TEST_STRATEGY section 12): after
 * the attempt, blocked or not, the outbox is drained to the exception projector, the quarter-hourly sweep runs for the
 * day, and `GET /exceptions/daily-report` is read as the Owner, who reads the report and approves nothing in the spec
 * (THREAT_MODEL R1).
 */

/** An exception item as `GET /exceptions/daily-report` answers it: the fields the abuse-case tests read. */
export interface ReportedItem {
  readonly id: string;
  readonly kind: string;
  readonly sourceKind: string | null;
  readonly severity: string;
  readonly abuseCases: number[];
  readonly actor: { readonly id: string; readonly displayName: string } | null;
  readonly amountPesewas: number | null;
  readonly subjectDocument: {
    readonly id: string;
    readonly docType: string;
    readonly number: string | null;
  } | null;
  readonly branchId: string;
  readonly summary: string;
  readonly details: Record<string, unknown>;
}

export interface DailyReportOptions {
  /** The application's clock: the report's business day and the Owner's one-time code are taken from it. */
  readonly clock: Clock;
  /** The branch whose report is read; the Owner made here holds it. */
  readonly branchId: string;
  /** A business date other than the clock's (an attempt dated on another day). */
  readonly date?: string;
  /** The spec's own Owner, when it has one signed in with a second factor. */
  readonly owner?: TestSession;
  /**
   * Deliver every consumer's messages, not only the projector's: for an item raised by an event that another
   * consumer publishes while it handles the attempt's own (a message sent, suppressed or failed). Off by default, so
   * the report test never acts for the ledger, documents or messages in the middle of a spec.
   */
  readonly everyConsumer?: boolean;
}

const owners = new WeakMap<TestApp, Map<string, TestSession>>();

/**
 * Drains the outbox to the projector, sweeps the day, and answers the day's report items as the Owner reads them.
 * Without a `date`, it answers every day up to the clock's on which the spec recorded anything: a spec's clock runs on
 * for hours, so an attempt made before midnight is on that day's report, not on the one of the day the test reads it.
 */
export async function dailyReport(
  api: TestApp,
  database: TestDatabase,
  options: DailyReportOptions,
): Promise<ReportedItem[]> {
  if (options.date !== undefined)
    return (await dailyReportBody(api, database, options)).items;
  const items = new Map<string, ReportedItem>();
  for (const date of await recordedDates(
    database,
    toBusinessDate(options.clock.now()),
  )) {
    for (const item of (
      await dailyReportBody(api, database, { ...options, date })
    ).items)
      items.set(item.id, item);
  }
  return [...items.values()];
}

/** Each business day, up to and including `today`, on which an event or an audit row was recorded or dated. */
async function recordedDates(
  database: TestDatabase,
  today: string,
): Promise<string[]> {
  const { rows } = await database.pool("admin").query<{ day: string }>(
    `SELECT DISTINCT to_char(t AT TIME ZONE 'Africa/Accra', 'YYYY-MM-DD') AS day
       FROM (SELECT occurred_at AS t FROM platform.outbox_message UNION ALL SELECT recorded_at FROM platform.outbox_message
             UNION ALL SELECT occurred_at FROM platform.audit_event UNION ALL SELECT recorded_at FROM platform.audit_event) AS times`,
  );
  return [
    ...new Set([
      ...rows.map((row) => row.day).filter((day) => day < today),
      today,
    ]),
  ].sort();
}

/** The day's whole report as the Owner reads it: its items and its count lines (A-400). */
export async function dailyReportBody(
  api: TestApp,
  database: TestDatabase,
  options: DailyReportOptions,
): Promise<{
  readonly items: ReportedItem[];
  readonly countLines: {
    readonly code: string;
    readonly branchId: string;
    readonly count: number;
    readonly abuseCases: number[];
  }[];
}> {
  const events = api.app.get(DomainEvents);
  const only =
    options.everyConsumer === true
      ? events
      : ({
          consumerNames: () => [EXCEPTION_PROJECTOR],
          consumer: (name: string) => events.consumer(name),
        } as unknown as DomainEvents);
  const dispatcher = new OutboxDispatcher(
    api.app.get(UnitOfWork),
    only,
    options.clock,
    api.logger,
    DISPATCH_SETTINGS,
    () => 0.5,
  );
  for (let pass = 0; pass < 20; pass += 1) {
    const outcome = await runAsSystem(
      DISPATCHER_PRINCIPAL,
      `abuse-case-report-${randomUUID()}`,
      () => dispatcher.dispatchOnce(),
    );
    if (outcome.delivered === 0 && outcome.failed === 0) break;
  }
  const date = options.date ?? toBusinessDate(options.clock.now());
  await api.app.get(ExceptionSweep).sweepDay(date);
  const owner = options.owner ?? (await ownerOf(api, database, options));
  const response = await consoleGet(
    api.server,
    owner,
    `/v1/exceptions/daily-report?date=${date}&branchId=${options.branchId}`,
  );
  expect(response.status, JSON.stringify(response.body)).toBe(200);
  return response.body;
}

async function ownerOf(
  api: TestApp,
  database: TestDatabase,
  options: DailyReportOptions,
): Promise<TestSession> {
  const known = owners.get(api) ?? new Map<string, TestSession>();
  owners.set(api, known);
  const held = known.get(options.branchId);
  if (held !== undefined) return held;
  const user = await createUser(database, {
    name: "Report Reader Owner",
    grants: [{ role: "OWNER", branchId: options.branchId }],
  });
  const session = await enrolAndLogin(api.server, user, () =>
    options.clock.now(),
  );
  known.set(options.branchId, session);
  return session;
}

export interface ExpectedItem {
  readonly kind: string;
  readonly abuseCase: number;
  /** The person who made the attempt; `null` for an item no person raised (a provider's call, the system's sweep). */
  readonly actorId?: string | null;
  readonly amountPesewas?: number | null;
  /** The document the attempt was made on: the sale, adjustment, payment or record. */
  readonly subjectId?: string;
  readonly sourceKind?: string;
}

/**
 * The one item of the report that answers an attempt: of its kind, carrying its abuse case, its actor, its amount and
 * its subject document where the case has them. Fails naming what the kind did carry when no item matches.
 */
export function reported(
  items: readonly ReportedItem[],
  expected: ExpectedItem,
): ReportedItem {
  const matches = items.filter(
    (i) =>
      i.kind === expected.kind &&
      i.abuseCases.includes(expected.abuseCase) &&
      (expected.sourceKind === undefined ||
        i.sourceKind === expected.sourceKind) &&
      (expected.actorId === undefined ||
        (i.actor?.id ?? null) === expected.actorId) &&
      (expected.amountPesewas === undefined ||
        i.amountPesewas === expected.amountPesewas) &&
      (expected.subjectId === undefined ||
        i.subjectDocument?.id === expected.subjectId),
  );
  const seen = items
    .filter((i) => i.kind === expected.kind)
    .map((i) => ({
      sourceKind: i.sourceKind,
      abuseCases: i.abuseCases,
      actor: i.actor?.id ?? null,
      amountPesewas: i.amountPesewas,
      subject: i.subjectDocument?.id ?? null,
    }));
  expect(
    matches.length,
    `abuse case ${expected.abuseCase} as ${expected.kind} ${JSON.stringify(expected)}; the report's ${expected.kind} items: ${JSON.stringify(seen)}`,
  ).toBeGreaterThan(0);
  return matches[0]!;
}

/** An outbox message an attempt published, as `eachEventReported` reads it. */
export interface PublishedRow {
  readonly subjectId: string;
  readonly actorId: string;
  readonly recordedAt: Date;
  readonly payload: Record<string, unknown>;
}

/** What the report must show for every message of one event type the spec's attempts published. */
export interface EventExpectation {
  readonly type: string;
  readonly kind: string;
  readonly abuseCases: readonly number[];
  readonly actor: (row: PublishedRow) => string | null;
  readonly subject: (row: PublishedRow) => string;
  readonly amount?: (row: PublishedRow) => number | null;
  /** Only the messages that raise an item (an exact hand-in, a delivery kept whole, raise none). */
  readonly where?: (row: PublishedRow) => boolean;
}

/**
 * For a spec whose attempts are spread over many tests: every message of each type the attempts published, read
 * from the outbox as the module wrote it, has its item on the report of its own business day, of the kind, with each
 * abuse case, the actor, the subject and the amount. Fails when an attempt published nothing to check.
 */
export async function eachEventReported(
  api: TestApp,
  database: TestDatabase,
  options: DailyReportOptions,
  expectations: readonly EventExpectation[],
): Promise<number> {
  const byDate = new Map<string, ReportedItem[]>();
  let checked = 0;
  for (const expectation of expectations) {
    const { rows } = await database
      .pool("admin")
      .query<{
        subject_id: string;
        actor_id: string;
        recorded_at: Date;
        payload: Record<string, unknown>;
      }>("SELECT subject_id, actor_id, recorded_at, payload FROM platform.outbox_message WHERE event_type = $1 ORDER BY recorded_at, id", [expectation.type]);
    const published = rows
      .map((r) => ({
        subjectId: r.subject_id,
        actorId: r.actor_id,
        recordedAt: r.recorded_at,
        payload: r.payload,
      }))
      .filter((r) => expectation.where?.(r) ?? true);
    expect(
      published.length,
      `${expectation.type}: the attempts published nothing to read back`,
    ).toBeGreaterThan(0);
    for (const row of published) {
      const date = toBusinessDate(row.recordedAt);
      if (!byDate.has(date))
        byDate.set(
          date,
          await dailyReport(api, database, { ...options, date }),
        );
      for (const abuseCase of expectation.abuseCases) {
        reported(byDate.get(date)!, {
          kind: expectation.kind,
          abuseCase,
          actorId: expectation.actor(row),
          subjectId: expectation.subject(row),
          ...(expectation.amount === undefined
            ? {}
            : { amountPesewas: expectation.amount(row) }),
        });
        checked += 1;
      }
    }
  }
  return checked;
}

/** A payload field as a string id, for an expectation's actor or subject. */
export const field =
  (name: string) =>
  (row: PublishedRow): string =>
    row.payload[name] as string;
/** A payload field as a number of pesewas, for an expectation's amount. */
export const pesewasOf =
  (name: string) =>
  (row: PublishedRow): number =>
    Number(row.payload[name]);

/** NTF's messages: what a suppressed or failed message names, its order where it has one, else the message itself. */
export const messageSubject = (row: PublishedRow): string =>
  (row.payload["salesOrderId"] as string | null | undefined) ??
  (row.payload["messageId"] as string);
/** A suppression of one reason, as NTF publishes it with the abuse case that reason answers. */
export const suppressed =
  (reason: string) =>
  (row: PublishedRow): boolean =>
    row.payload["reason"] === reason;
