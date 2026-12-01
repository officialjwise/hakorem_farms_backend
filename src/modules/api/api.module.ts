import { Inject, Module, type OnModuleInit } from '@nestjs/common';
import type { Clock } from '@hakorem/kernel';
import type { Logger } from 'pino';
import { AuditTrail } from '../../platform/audit/audit-trail';
import type { KeyRing } from '../../platform/crypto/key-ring';
import { UnitOfWork } from '../../platform/database/unit-of-work';
import { DomainEvents } from '../../platform/events/domain-events';
import { Cursors } from '../../platform/http/cursor';
import { Idempotency } from '../../platform/idempotency/idempotency';
import { CLOCK, KEY_RING, LOGGER } from '../../platform/platform.module';
import { FileStore } from '../../platform/storage/file-store';
import { FinModule, JournalExportSource } from '../fin';
import { ApiCredentials, Authoriser, IamModule, PRINCIPAL_NAMES, type PrincipalNames } from '../iam';
import { MasterDataRefs, MdmModule } from '../mdm';
import { ACCOUNTING_EXPORT_ADAPTERS, ACCOUNTING_EXPORT_STORE, type AccountingExportAdapter, type AccountingExportStore } from './application/accounting-export-store';
import { AccountingExports } from './application/accounting-exports';
import { IntegrationReach } from './application/integration-reach';
import { INTEGRATION_STORE, type IntegrationStore } from './application/integration-store';
import { Integrations } from './application/integrations';
import { WebhookFanout } from './application/webhook-fanout';
import { WebhookSender } from './application/webhook-sender';
import { ADDRESS_RESOLVER, WEBHOOK_STORE, WEBHOOK_TRANSPORT, type AddressResolver, type WebhookStore, type WebhookTransport } from './application/webhook-store';
import { Webhooks } from './application/webhooks';
import { CsvGenericJournal } from './infrastructure/csv-generic-journal';
import { DnsAddressResolver } from './infrastructure/dns-address-resolver';
import { PgAccountingExportStore } from './infrastructure/pg-accounting-export-store';
import { HttpsWebhookTransport } from './infrastructure/https-webhook-transport';
import { PgIntegrationStore } from './infrastructure/pg-integration-store';
import { PgWebhookStore } from './infrastructure/pg-webhook-store';
import { AccountingExportsController } from './interface/accounting-exports.controller';
import { IntegrationsController } from './interface/integrations.controller';
import { WebhooksController } from './interface/webhooks.controller';

/**
 * API (layer 11): integrations (FR-API-007, ADR-0112) and their outbound webhooks (FR-API-008 to FR-API-010,
 * ADR-0113). A key's identity, grants and hash are IAM's (`ApiCredentials`); this module holds the integration, its
 * webhook endpoints and deliveries, and authorises every call to them. The webhooks' outbox consumer is registered
 * here; the sender is the worker's `webhook-send` job. The accounting export (FR-API-012, ADR-0114) reads a locked
 * period's journal through FIN's door and writes it through the accounting export port's adapters.
 */
@Module({
  imports: [IamModule, MdmModule, FinModule],
  // The webhooks' controller first: its `/integrations/event-types` must not be read as an integration's id.
  controllers: [WebhooksController, IntegrationsController, AccountingExportsController],
  providers: [
    { provide: INTEGRATION_STORE, useClass: PgIntegrationStore },
    { provide: WEBHOOK_STORE, useClass: PgWebhookStore },
    { provide: ADDRESS_RESOLVER, useFactory: () => new DnsAddressResolver() },
    { provide: WEBHOOK_TRANSPORT, useFactory: () => new HttpsWebhookTransport() },
    {
      provide: Integrations,
      useFactory: (uow: UnitOfWork, store: IntegrationStore, credentials: ApiCredentials, authoriser: Authoriser, idempotency: Idempotency, audit: AuditTrail, cursors: Cursors, clock: Clock, webhooks: WebhookStore) =>
        new Integrations(uow, store, credentials, authoriser, idempotency, audit, cursors, clock, webhooks),
      inject: [UnitOfWork, INTEGRATION_STORE, ApiCredentials, Authoriser, Idempotency, AuditTrail, Cursors, CLOCK, WEBHOOK_STORE],
    },
    {
      provide: Webhooks,
      useFactory: (uow: UnitOfWork, store: WebhookStore, integrations: IntegrationStore, credentials: ApiCredentials, authoriser: Authoriser, resolver: AddressResolver, idempotency: Idempotency, audit: AuditTrail, keyRing: KeyRing, cursors: Cursors, clock: Clock) =>
        new Webhooks(uow, store, new IntegrationReach(integrations, credentials, authoriser), authoriser, resolver, idempotency, audit, keyRing, cursors, clock),
      inject: [UnitOfWork, WEBHOOK_STORE, INTEGRATION_STORE, ApiCredentials, Authoriser, ADDRESS_RESOLVER, Idempotency, AuditTrail, KEY_RING, Cursors, CLOCK],
    },
    {
      provide: WebhookFanout,
      useFactory: (store: WebhookStore, authoriser: Authoriser, clock: Clock) => new WebhookFanout(store, authoriser, clock),
      inject: [WEBHOOK_STORE, Authoriser, CLOCK],
    },
    {
      provide: WebhookSender,
      useFactory: (uow: UnitOfWork, store: WebhookStore, authoriser: Authoriser, resolver: AddressResolver, transport: WebhookTransport, events: DomainEvents, audit: AuditTrail, keyRing: KeyRing, clock: Clock, logger: Logger) =>
        new WebhookSender(uow, store, authoriser, resolver, transport, events, audit, keyRing, clock, logger),
      inject: [UnitOfWork, WEBHOOK_STORE, Authoriser, ADDRESS_RESOLVER, WEBHOOK_TRANSPORT, DomainEvents, AuditTrail, KEY_RING, CLOCK, LOGGER],
    },
    { provide: ACCOUNTING_EXPORT_STORE, useClass: PgAccountingExportStore },
    // The accounting export port's adapters, by format (FR-API-011): the neutral CSV only (BL-039).
    { provide: ACCOUNTING_EXPORT_ADAPTERS, useFactory: (): AccountingExportAdapter[] => [new CsvGenericJournal()] },
    {
      provide: AccountingExports,
      useFactory: (
        uow: UnitOfWork,
        store: AccountingExportStore,
        ledger: JournalExportSource,
        refs: MasterDataRefs,
        files: FileStore,
        authoriser: Authoriser,
        names: PrincipalNames,
        idempotency: Idempotency,
        audit: AuditTrail,
        cursors: Cursors,
        clock: Clock,
        logger: Logger,
        adapters: AccountingExportAdapter[],
      ) => new AccountingExports(uow, store, ledger, refs, files, authoriser, names, idempotency, audit, cursors, clock, logger, adapters),
      inject: [UnitOfWork, ACCOUNTING_EXPORT_STORE, JournalExportSource, MasterDataRefs, FileStore, Authoriser, PRINCIPAL_NAMES, Idempotency, AuditTrail, Cursors, CLOCK, LOGGER, ACCOUNTING_EXPORT_ADAPTERS],
    },
  ],
  exports: [Integrations, Webhooks, WebhookSender, WEBHOOK_STORE, AccountingExports],
})
export class ApiModule implements OnModuleInit {
  constructor(
    @Inject(DomainEvents) private readonly events: DomainEvents,
    @Inject(WebhookFanout) private readonly fanout: WebhookFanout,
  ) {}

  onModuleInit(): void {
    this.events.registerConsumer(this.fanout);
  }
}
