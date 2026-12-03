import type { Clock } from '@hakorem/kernel';
import type { AuditTrail } from '../../../platform/audit/audit-trail';
import { currentActor } from '../../../platform/context/request-context';
import { openWithSubjectKey, type Subject, type SubjectKeys } from '../../../platform/crypto/subject-keys';
import type { Transaction } from '../../../platform/database/unit-of-work';
import type { CustomerLogins } from '../../iam';
import type { Erasure, HeldSubject, HomeBranch, PersonalDataHolder } from '../../../platform/privacy/personal-data';

/** The name an erased customer keeps on every document that still names them by id (COMPLIANCE 5.3). */
export const ERASED_CUSTOMER_NAME = 'Erased customer';
/** What an erased address keeps: no recipient, no place finer than its region (the region is kept for the tax records). */
const ERASED = 'Erased';
/** A number in a format that is never assigned (NANP area code 000), so the NOT NULL phone of an address holds nothing. */
const ERASED_PHONE = '+10000000000';
const ERASE_REASON = 'Data-subject erasure';
/** The reason a customer profile anonymised by the retention job records (ADR-0122, DC-20). */
export const RETENTION_REASON = 'Retention period ended';

const tinPlace = (customerId: string): string => `mdm.customer.tin_enc:${customerId}`;

interface CustomerRow {
  id: string;
  customer_no: string;
  public_id: string;
  kind: string;
  name: string;
  phone_e164: string | null;
  email: string | null;
  tin_enc: Buffer | null;
  marketing_consent_at: Date | null;
  status: string;
  principal_id: string | null;
  created_at: Date;
}

interface AddressRow {
  id: string;
  label: string;
  recipient_name: string;
  recipient_phone_e164: string;
  line1: string;
  area: string;
  city: string;
  region: string;
  digital_address: string | null;
  directions: string | null;
  latitude: string | null;
  longitude: string | null;
}

/**
 * MDM's customer as a holder of personal data (ADR-0121, COMPLIANCE 5.3): the customer master and its addresses, read
 * for an access request and anonymised in place for an approved deletion, each change audited with its personal fields
 * sealed by the customer's key before AUD destroys it. The customer keeps its id, number, tier and history, so every
 * order, invoice, payment and journal that names it is untouched; its status becomes `ANONYMISED`. A linked storefront
 * login's own key (subject `CUSTOMER` with the login's principal id, as IAM keeps it) is returned for AUD to destroy.
 * Nothing here reads another module's table.
 */
export class CustomerPersonalData implements PersonalDataHolder {
  readonly name = 'mdm.customer';
  readonly subjectType = 'CUSTOMER' as const;

  constructor(
    private readonly audit: AuditTrail,
    private readonly subjectKeys: SubjectKeys,
    private readonly logins: CustomerLogins,
    private readonly clock: Clock,
  ) {}

  async describeIn(tx: Transaction, subjectId: string): Promise<HeldSubject | null> {
    const row = await this.customer(tx, subjectId);
    return row === null ? null : { displayName: row.status === 'ANONYMISED' ? ERASED_CUSTOMER_NAME : row.name, erased: row.status === 'ANONYMISED' };
  }

  async subjectOfLoginIn(tx: Transaction, principalId: string): Promise<string | null> {
    const { rows } = await tx.query<{ id: string }>('SELECT id FROM mdm.customer WHERE principal_id = $1', [principalId]);
    return rows[0]?.id ?? null;
  }

  async exportIn(tx: Transaction, subjectId: string): Promise<Readonly<Record<string, unknown>>> {
    const row = await this.customer(tx, subjectId);
    if (row === null) return {};
    let tin: string | null = null;
    if (row.tin_enc !== null) {
      const key = await this.subjectKeys.keyFor(tx, { type: 'CUSTOMER', id: row.id }, actorId());
      tin = openWithSubjectKey(key.key, row.tin_enc, tinPlace(row.id));
    }
    const addresses = await this.addresses(tx, subjectId, false);
    return {
      customerNo: row.customer_no,
      publicId: row.public_id,
      kind: row.kind,
      name: row.name,
      phone: row.phone_e164,
      email: row.email,
      tin,
      marketingConsentAt: row.marketing_consent_at?.toISOString() ?? null,
      status: row.status,
      login: row.principal_id === null ? null : await this.logins.describeIn(tx, row.principal_id),
      createdAt: row.created_at.toISOString(),
      addresses: addresses.map((a) => ({
        label: a.label,
        recipientName: a.recipient_name,
        recipientPhone: a.recipient_phone_e164,
        line1: a.line1,
        area: a.area,
        city: a.city,
        region: a.region,
        digitalAddress: a.digital_address,
        directions: a.directions,
        latitude: a.latitude,
        longitude: a.longitude,
      })),
    };
  }

  eraseIn(tx: Transaction, subjectId: string): Promise<Erasure> {
    return this.anonymiseIn(tx, subjectId, ERASE_REASON);
  }

  /**
   * Anonymises the customer in place, audited with the reason given: a data-subject erasure (AUD then destroys the keys
   * returned) or the end of the customer profile's retention period (ADR-0122, which destroys no key: the audit trail
   * keeps its own period, DC-28).
   */
  async anonymiseIn(tx: Transaction, subjectId: string, reason: string): Promise<Erasure> {
    const row = await this.customer(tx, subjectId, true);
    if (row === null) return { subjectKeys: [] };
    const actor = actorId();
    const now = this.clock.now();
    const subject: Subject = { type: 'CUSTOMER', id: subjectId };
    for (const a of await this.addresses(tx, subjectId, true)) {
      await tx.query(
        `UPDATE mdm.customer_address
            SET label = $2, recipient_name = $2, recipient_phone_e164 = $3, line1 = $2, area = $2, city = $2, digital_address = NULL,
                directions = NULL, latitude = NULL, longitude = NULL, is_default = false, updated_at = $6, updated_by = $4,
                deleted_at = $6, deleted_by = $4, delete_reason = $5, version = version + 1
          WHERE id = $1`,
        [a.id, ERASED, ERASED_PHONE, actor, reason, now],
      );
      await this.audit.record(tx, {
        module: 'mdm',
        action: 'ANONYMISE',
        entityType: 'CustomerAddress',
        entityId: a.id,
        before: { recipientName: a.recipient_name, recipientPhone: a.recipient_phone_e164, line1: a.line1, directions: a.directions, digitalAddress: a.digital_address, latitude: a.latitude, longitude: a.longitude },
        after: { reason },
        subject,
        personalFields: ['recipientName', 'recipientPhone', 'line1', 'directions', 'digitalAddress', 'latitude', 'longitude'],
      });
    }
    await tx.query(
      `UPDATE mdm.customer
          SET name = $2, phone_e164 = NULL, phone_hash = NULL, email = NULL, tin_enc = NULL, marketing_consent_at = NULL,
              status = 'ANONYMISED', updated_at = $4, updated_by = $3, version = version + 1
        WHERE id = $1`,
      [subjectId, ERASED_CUSTOMER_NAME, actor, now],
    );
    await this.audit.record(tx, {
      module: 'mdm',
      action: 'ANONYMISE',
      entityType: 'Customer',
      entityId: subjectId,
      before: { name: row.name, phone: row.phone_e164, email: row.email, status: row.status },
      after: { name: ERASED_CUSTOMER_NAME, status: 'ANONYMISED', reason },
      subject,
      personalFields: ['name', 'phone', 'email'],
    });
    if (row.principal_id === null) return { subjectKeys: [] };
    await this.logins.eraseIn(tx, row.principal_id, actor, now, reason);
    return { subjectKeys: [{ type: 'CUSTOMER', id: row.principal_id }] };
  }

  private async customer(tx: Transaction, id: string, forUpdate = false): Promise<CustomerRow | null> {
    const { rows } = await tx.query<CustomerRow>(
      `SELECT id, customer_no, public_id, kind, name, phone_e164, email, tin_enc, marketing_consent_at, status, principal_id, created_at
         FROM mdm.customer WHERE id = $1${forUpdate ? ' FOR UPDATE' : ''}`,
      [id],
    );
    return rows[0] ?? null;
  }

  private async addresses(tx: Transaction, customerId: string, forUpdate: boolean): Promise<AddressRow[]> {
    const { rows } = await tx.query<AddressRow>(
      `SELECT id, label, recipient_name, recipient_phone_e164, line1, area, city, region, digital_address, directions,
              latitude::text AS latitude, longitude::text AS longitude
         FROM mdm.customer_address WHERE customer_id = $1 AND deleted_at IS NULL ORDER BY created_at, id${forUpdate ? ' FOR UPDATE' : ''}`,
      [customerId],
    );
    return rows;
  }
}

/** The branch farm-wide records are kept at: the first active branch that is not a test branch (as MDM's imports keep). */
export async function homeBranchIn(tx: Transaction): Promise<HomeBranch | null> {
  const { rows } = await tx.query<HomeBranch>("SELECT id, code FROM mdm.branch WHERE deleted_at IS NULL AND status = 'ACTIVE' AND NOT is_test ORDER BY created_at, code LIMIT 1");
  return rows[0] ?? null;
}

function actorId(): string {
  const actor = currentActor();
  if (actor === undefined) throw new Error('a personal data holder runs inside a request or the scheduler, never without an actor');
  return actor.principalId;
}
