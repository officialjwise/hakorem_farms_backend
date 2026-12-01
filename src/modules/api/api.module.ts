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
import { ApiCredentials, Authoriser, IamModule } from '../iam';
import { IntegrationReach } from './application/integration-reach';
import { INTEGRATION_STORE, type IntegrationStore } from './application/integration-store';
import { Integrations } from './application/integrations';
import { WebhookFanout } from './application/webhook-fanout';
import { WebhookSender } from './application/webhook-sender';
import { ADDRESS_RESOLVER, WEBHOOK_STORE, WEBHOOK_TRANSPORT, type AddressResolver, type WebhookStore, type WebhookTransport } from './application/webhook-store';
import { Webhooks } from './application/webhooks';
import { DnsAddressResolver } from './infrastructure/dns-address-resolver';
import { HttpsWebhookTransport } from './infrastructure/https-webhook-transport';
import { PgIntegrationStore } from './infrastructure/pg-integration-store';
import { PgWebhookStore } from './infrastructure/pg-webhook-store';
import { IntegrationsController } from './interface/integrations.controller';
import { WebhooksController } from './interface/webhooks.controller';

/**
 * API (layer 11): integrations (FR-API-007, ADR-0112) and their outbound webhooks (FR-API-008 to FR-API-010,
 * ADR-0113). A key's identity, grants and hash are IAM's (`ApiCredentials`); this module holds the integration, its
 * webhook endpoints and deliveries, and authorises every call to them. The webhooks' outbox consumer is registered
 * here; the sender is the worker's `webhook-send` job. The accounting export is B12 continued 15's.
 */
@Module({
  imports: [IamModule],
  // The webhooks' controller first: its `/integrations/event-types` must not be read as an integration's id.
  controllers: [WebhooksController, IntegrationsController],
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
  ],
  exports: [Integrations, Webhooks, WebhookSender, WEBHOOK_STORE],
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
