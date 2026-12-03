import type { Transaction } from '../../../platform/database/unit-of-work';
import type { DataRequestKind, DataRequestStatus, RetentionAction } from '../domain/data-requests';

export type DataSubjectType = 'CUSTOMER' | 'SUPPLIER' | 'INVESTOR' | 'STAFF';

/** One row of `aud.data_subject_request`. */
export interface DataRequestRecord {
  readonly id: string;
  readonly requestNo: string | null;
  readonly kind: DataRequestKind;
  readonly subjectType: DataSubjectType;
  readonly subjectId: string;
  readonly receivedAt: Date;
  readonly receivedVia: string;
  readonly note: string | null;
  readonly dueBy: string;
  readonly identityVerifiedBy: string | null;
  readonly approvalRequestId: string | null;
  readonly retainedCategories: readonly string[];
  readonly exportFileId: string | null;
  readonly subjectKeyDestroyedAt: Date | null;
  readonly completedAt: Date | null;
  readonly rejectionReason: string | null;
  readonly status: DataRequestStatus;
  readonly branchId: string;
  readonly version: number;
  readonly createdBy: string;
}

export interface NewDataRequest {
  readonly id: string;
  readonly kind: DataRequestKind;
  readonly subjectType: DataSubjectType;
  readonly subjectId: string;
  readonly receivedAt: Date;
  readonly receivedVia: string;
  readonly note: string | null;
  readonly dueBy: string;
  readonly branchId: string;
  readonly now: Date;
  readonly actorId: string;
}

/** One live row of `aud.retention_policy`. */
export interface RetentionPolicyRecord {
  readonly id: string;
  readonly dataCategory: string;
  readonly classification: string;
  readonly retainMonths: number;
  readonly actionAfter: RetentionAction;
  readonly legalBasis: string;
  readonly blocksDeletionRequest: boolean;
  readonly version: number;
}

/** AUD's own tables, `aud.retention_policy`, `aud.retention_run` and `aud.data_subject_request` (ADR-0121). */
export interface ComplianceStore {
  insertRequest(tx: Transaction, r: NewDataRequest): Promise<void>;
  request(tx: Transaction, id: string, forUpdate?: boolean): Promise<DataRequestRecord | null>;
  /** Newest first, below `beforeId`. */
  requests(tx: Transaction, filter: { readonly status: string | null; readonly kind: string | null }, beforeId: string | null, limit: number): Promise<DataRequestRecord[]>;
  /** Writes the named columns of a request at the version it was read at; false when it moved meanwhile. */
  updateRequest(tx: Transaction, id: string, version: number, columns: Readonly<Record<string, unknown>>, actorId: string, now: Date): Promise<boolean>;
  policies(tx: Transaction, afterCategory: string | null, limit: number): Promise<RetentionPolicyRecord[]>;
  policy(tx: Transaction, id: string, forUpdate?: boolean): Promise<RetentionPolicyRecord | null>;
  updatePolicy(
    tx: Transaction,
    id: string,
    version: number,
    change: { readonly retainMonths: number; readonly actionAfter: RetentionAction; readonly legalBasis: string },
    actorId: string,
    now: Date,
  ): Promise<boolean>;
  insertRun(
    tx: Transaction,
    run: { readonly id: string; readonly policyId: string; readonly cutoff: Date; readonly rowsAffected: number; readonly action: 'PURGE' | 'ANONYMISE'; readonly now: Date; readonly actorId: string },
  ): Promise<void>;
}

export const COMPLIANCE_STORE = Symbol('COMPLIANCE_STORE');
