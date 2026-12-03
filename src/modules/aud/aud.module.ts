import { Inject, Module, type OnModuleInit } from '@nestjs/common';
import type { Clock } from '@hakorem/kernel';
import { AuditTrail } from '../../platform/audit/audit-trail';
import { UnitOfWork } from '../../platform/database/unit-of-work';
import { Idempotency } from '../../platform/idempotency/idempotency';
import { CLOCK } from '../../platform/platform.module';
import { SubjectKeys } from '../../platform/crypto/subject-keys';
import { DocumentRegistry } from '../../platform/documents/document-registry';
import { NumberSeries } from '../../platform/documents/number-series';
import { Cursors } from '../../platform/http/cursor';
import { PersonalDataRegistry, RetentionTargets } from '../../platform/privacy/personal-data';
import { Settings } from '../../platform/settings/settings';
import { FileStore } from '../../platform/storage/file-store';
import { Approvals, Authoriser, IamModule, PRINCIPAL_NAMES, type PrincipalNames } from '../iam';
import { DATA_DELETION, DataSubjectRequests } from './application/data-subject-requests';
import { Retention } from './application/retention';
import { COMPLIANCE_STORE, type ComplianceStore } from './application/compliance-store';
import { PgComplianceStore } from './infrastructure/pg-compliance-store';
import { ComplianceController } from './interface/compliance.controller';
import { BusinessProfiles } from './application/business-profiles';
import { SettingsAdmin } from './application/settings-admin';
import { BusinessProfileController } from './interface/business-profile.controller';
import { SettingsController } from './interface/settings.controller';

/**
 * AUD (layer 3): audit, compliance and administration. From B07 continued, the audited administration of settings
 * (FR-AUD-007, `updateSetting`), first for the purchase order approval limit (A-168); from B09x continued, the business
 * profile (FR-AUD-008) and the shop's contact details read from it (CR-028); from B13 continued 5, retention and
 * data-subject requests (FR-AUD-009, FR-AUD-010, ADR-0121) over the personal data holders the modules register on the
 * platform. Reading the audit log and number series arrive in their phases.
 */
@Module({
  imports: [IamModule],
  controllers: [SettingsController, BusinessProfileController, ComplianceController],
  providers: [
    {
      provide: SettingsAdmin,
      useFactory: (uow: UnitOfWork, settings: Settings, authoriser: Authoriser, idempotency: Idempotency, audit: AuditTrail, principals: PrincipalNames, clock: Clock) =>
        new SettingsAdmin(uow, settings, authoriser, idempotency, audit, principals, clock),
      inject: [UnitOfWork, Settings, Authoriser, Idempotency, AuditTrail, PRINCIPAL_NAMES, CLOCK],
    },
    {
      provide: BusinessProfiles,
      useFactory: (uow: UnitOfWork, settings: Settings, authoriser: Authoriser, idempotency: Idempotency, audit: AuditTrail, files: FileStore, clock: Clock) =>
        new BusinessProfiles(uow, settings, authoriser, idempotency, audit, files, clock),
      inject: [UnitOfWork, Settings, Authoriser, Idempotency, AuditTrail, FileStore, CLOCK],
    },
    { provide: COMPLIANCE_STORE, useClass: PgComplianceStore },
    {
      provide: DataSubjectRequests,
      useFactory: (
        uow: UnitOfWork,
        store: ComplianceStore,
        holders: PersonalDataRegistry,
        authoriser: Authoriser,
        approvals: Approvals,
        idempotency: Idempotency,
        audit: AuditTrail,
        documents: DocumentRegistry,
        numbers: NumberSeries,
        keys: SubjectKeys,
        files: FileStore,
        principals: PrincipalNames,
        cursors: Cursors,
        clock: Clock,
      ) => new DataSubjectRequests(uow, store, holders, authoriser, approvals, idempotency, audit, documents, numbers, keys, files, principals, cursors, clock),
      inject: [UnitOfWork, COMPLIANCE_STORE, PersonalDataRegistry, Authoriser, Approvals, Idempotency, AuditTrail, DocumentRegistry, NumberSeries, SubjectKeys, FileStore, PRINCIPAL_NAMES, Cursors, CLOCK],
    },
    {
      provide: Retention,
      useFactory: (uow: UnitOfWork, store: ComplianceStore, registry: PersonalDataRegistry, targets: RetentionTargets, authoriser: Authoriser, idempotency: Idempotency, audit: AuditTrail, cursors: Cursors, clock: Clock) =>
        new Retention(uow, store, registry, targets, authoriser, idempotency, audit, cursors, clock),
      inject: [UnitOfWork, COMPLIANCE_STORE, PersonalDataRegistry, RetentionTargets, Authoriser, Idempotency, AuditTrail, Cursors, CLOCK],
    },
  ],
  exports: [SettingsAdmin, BusinessProfiles, DataSubjectRequests, Retention],
})
export class AudModule implements OnModuleInit {
  constructor(
    @Inject(Approvals) private readonly approvals: Approvals,
    @Inject(DataSubjectRequests) private readonly requests: DataSubjectRequests,
    @Inject(RetentionTargets) private readonly targets: RetentionTargets,
    @Inject(Idempotency) private readonly idempotency: Idempotency,
  ) {}

  /** The deletion's checker (ADR-0017) and the one retention target the platform itself owns (ADR-0121). */
  onModuleInit(): void {
    this.approvals.registerHandler(DATA_DELETION, this.requests.approvalHandler);
    this.targets.register({ category: 'IDEMPOTENCY_KEY', action: 'PURGE', applyIn: (tx, cutoff) => this.idempotency.purgeIn(tx, cutoff) });
  }
}
