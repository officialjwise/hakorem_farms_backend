import { Module } from '@nestjs/common';
import type { Clock } from '@hakorem/kernel';
import { AuditTrail } from '../../platform/audit/audit-trail';
import { UnitOfWork } from '../../platform/database/unit-of-work';
import { Cursors } from '../../platform/http/cursor';
import { Idempotency } from '../../platform/idempotency/idempotency';
import { CLOCK } from '../../platform/platform.module';
import { ApiCredentials, Authoriser, IamModule } from '../iam';
import { INTEGRATION_STORE, type IntegrationStore } from './application/integration-store';
import { Integrations } from './application/integrations';
import { PgIntegrationStore } from './infrastructure/pg-integration-store';
import { IntegrationsController } from './interface/integrations.controller';

/**
 * API (layer 11): integrations (FR-API-007, ADR-0112). B12 continued 13 builds integrations and their keys; outbound
 * webhooks and the accounting export are B12 continued 14's. A key's identity, grants and hash are IAM's
 * (`ApiCredentials`); this module holds the integration and authorises every call to it.
 */
@Module({
  imports: [IamModule],
  controllers: [IntegrationsController],
  providers: [
    { provide: INTEGRATION_STORE, useClass: PgIntegrationStore },
    {
      provide: Integrations,
      useFactory: (uow: UnitOfWork, store: IntegrationStore, credentials: ApiCredentials, authoriser: Authoriser, idempotency: Idempotency, audit: AuditTrail, cursors: Cursors, clock: Clock) =>
        new Integrations(uow, store, credentials, authoriser, idempotency, audit, cursors, clock),
      inject: [UnitOfWork, INTEGRATION_STORE, ApiCredentials, Authoriser, Idempotency, AuditTrail, Cursors, CLOCK],
    },
  ],
  exports: [Integrations],
})
export class ApiModule {}
