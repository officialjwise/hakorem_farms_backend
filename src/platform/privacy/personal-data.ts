import type { Subject, SubjectType } from '../crypto/subject-keys';
import type { Transaction } from '../database/unit-of-work';

/** What a holder knows of a data subject: the name staff see on the request, and whether it was already erased. */
export interface HeldSubject {
  readonly displayName: string;
  readonly erased: boolean;
}

/** What a holder did to erase a subject: the further subject keys to destroy (a login's own key, ADR-0022). */
export interface Erasure {
  readonly subjectKeys: readonly Subject[];
}

/**
 * A module that holds a kind of data subject's personal data in its own mutable tables (ADR-0121). AUD sits below the
 * modules that hold the data (MODULE_BOUNDARIES rule 6), so each holder registers here when it starts and AUD asks
 * every holder of the subject's type, in AUD's own transaction. A holder never touches a financial, stock, audit or
 * document row: it reads and anonymises its own `MASTER` and `WORK` rows and audits what it changed (COMPLIANCE 5.3).
 */
export interface PersonalDataHolder {
  /** A stable name, the holder's section of an export: `mdm.customer`. */
  readonly name: string;
  readonly subjectType: SubjectType;
  /** The subject as this holder knows it, or null when the id is not one of its subjects. */
  describeIn(tx: Transaction, subjectId: string): Promise<HeldSubject | null>;
  /** The subject behind a login of the customer realm, when this holder links them (a self-service request). */
  subjectOfLoginIn?(tx: Transaction, principalId: string): Promise<string | null>;
  /** Everything personal it holds on the subject, as plain JSON values, for an access request (Act 843 section 35). */
  exportIn(tx: Transaction, subjectId: string): Promise<Readonly<Record<string, unknown>>>;
  /** Anonymises the subject's personal fields in place, audited, by the acting person of the request context. */
  eraseIn(tx: Transaction, subjectId: string): Promise<Erasure>;
}

/**
 * A module's evidence that a data subject still does business with the farm (ADR-0122): of the subjects given, those
 * with one of its records dated on or after `since`, or still open (an order not finished, money owed either way, an
 * account not closed). A retention target asks every source of the subject's type before it anonymises anyone, so a
 * customer is anonymised only when no module that holds their business answers for them. A source reads its own
 * module's tables only.
 */
export interface SubjectActivitySource {
  /** The module that answers: `ord`. */
  readonly name: string;
  readonly subjectType: SubjectType;
  activeIn(tx: Transaction, subjectIds: readonly string[], since: Date): Promise<ReadonlySet<string>>;
}

/** The branch farm-wide records are kept at, with its code for a document number. */
export interface HomeBranch {
  readonly id: string;
  readonly code: string;
}

/**
 * The registry of personal data holders (ADR-0121), and the one branch farm-wide records are kept at, which MDM
 * registers (the first active branch that is not a test branch, as MDM's imports and CAP keep theirs). It holds no rule.
 */
export class PersonalDataRegistry {
  private readonly holders: PersonalDataHolder[] = [];
  private readonly activity: SubjectActivitySource[] = [];
  private homeBranch: ((tx: Transaction) => Promise<HomeBranch | null>) | undefined;

  register(holder: PersonalDataHolder): void {
    if (this.holders.some((h) => h.name === holder.name)) throw new Error(`personal data holder ${holder.name} is already registered`);
    this.holders.push(holder);
  }

  holdersOf(subjectType: SubjectType): readonly PersonalDataHolder[] {
    return this.holders.filter((h) => h.subjectType === subjectType);
  }

  registerActivity(source: SubjectActivitySource): void {
    if (this.activity.some((a) => a.name === source.name && a.subjectType === source.subjectType)) throw new Error(`activity source ${source.name} is already registered`);
    this.activity.push(source);
  }

  activitySourcesOf(subjectType: SubjectType): readonly SubjectActivitySource[] {
    return this.activity.filter((a) => a.subjectType === subjectType);
  }

  registerHomeBranch(find: (tx: Transaction) => Promise<HomeBranch | null>): void {
    this.homeBranch = find;
  }

  async homeBranchIn(tx: Transaction): Promise<HomeBranch> {
    if (this.homeBranch === undefined) throw new Error('no home branch is registered; the MDM module registers it at start-up');
    const branch = await this.homeBranch(tx);
    if (branch === null) throw new Error('no active branch exists to keep farm-wide records at');
    return branch;
  }
}

/**
 * What the retention job does to one data category past its period (ADR-0121, DATA_CLASSIFICATION L-3): the owning
 * code's delete or anonymise of its own `WORK` or `MASTER` rows older than the cutoff, returning how many it changed.
 * Never a financial, stock, audit or document row.
 */
export interface RetentionTarget {
  readonly category: string;
  readonly action: 'PURGE' | 'ANONYMISE';
  applyIn(tx: Transaction, cutoff: Date): Promise<number>;
}

/** The registry of retention targets, by data category; AUD's job asks it for each live policy. */
export class RetentionTargets {
  private readonly targets = new Map<string, RetentionTarget>();

  register(target: RetentionTarget): void {
    if (this.targets.has(target.category)) throw new Error(`retention target ${target.category} is already registered`);
    this.targets.set(target.category, target);
  }

  of(category: string): RetentionTarget | undefined {
    return this.targets.get(category);
  }
}
