import { Inject, Module, type OnModuleInit } from '@nestjs/common';
import type { Clock } from '@hakorem/kernel';
import { AuditTrail } from '../../platform/audit/audit-trail';
import { APP_CONFIG, type AppConfig } from '../../platform/config/app-config';
import { UnitOfWork } from '../../platform/database/unit-of-work';
import { DocumentRegistry } from '../../platform/documents/document-registry';
import { NumberSeries } from '../../platform/documents/number-series';
import { DomainEvents } from '../../platform/events/domain-events';
import { Cursors } from '../../platform/http/cursor';
import { RateLimiter } from '../../platform/http/rate-limiter';
import { Idempotency } from '../../platform/idempotency/idempotency';
import { CLOCK } from '../../platform/platform.module';
import { PersonalDataRegistry } from '../../platform/privacy/personal-data';
import { Settings } from '../../platform/settings/settings';
import { DocModule, Documents } from '../doc';
import { Approvals, Authoriser, IamModule, PRINCIPAL_NAMES, STAFF_SESSIONS_SEEN, type PrincipalNames, type StaffSessionsSeen } from '../iam';
import { InvModule, Reservations, StockQueries, StockUnits } from '../inv';
import { MasterDataRefs, MdmModule, PartiesAdmin, PricingService, Storefront, TaxService } from '../mdm';
import { OrdModule, Orders } from '../ord';
import { QUOTE_STORE, type QuoteStore } from './application/quote-store';
import { QUOTE_BELOW_MARGIN_KIND, QuoteExpiry, Quotes } from './application/quotes';
import { Rfqs } from './application/rfqs';
import { PgQuoteStore } from './infrastructure/pg-quote-store';
import { QUO_CUSTOMER_ACTIVITY } from './infrastructure/customer-activity';
import { QuoteLinksController } from './interface/quote-links.controller';
import { MyQuotesController, QuotesController, RfqsController } from './interface/quotes.controller';

/**
 * QUO (layer 10): requests for quote and quotes made of immutable versions (B10). It calls down to MDM (pricing, tax,
 * units, parties), INV (costs and reservations), ORD (the converted order) and IAM (authorisation and the
 * QUOTE_BELOW_MARGIN approval, whose handler it registers). No module imports QUO.
 */
@Module({
  imports: [IamModule, MdmModule, DocModule, InvModule, OrdModule],
  controllers: [RfqsController, QuotesController, MyQuotesController, QuoteLinksController],
  providers: [
    { provide: QUOTE_STORE, useClass: PgQuoteStore },
    {
      provide: Quotes,
      useFactory: (
        uow: UnitOfWork,
        store: QuoteStore,
        refs: MasterDataRefs,
        pricing: PricingService,
        tax: TaxService,
        units: StockUnits,
        stock: StockQueries,
        reservations: Reservations,
        orders: Orders,
        approvals: Approvals,
        authoriser: Authoriser,
        principals: PrincipalNames,
        idempotency: Idempotency,
        audit: AuditTrail,
        events: DomainEvents,
        registry: DocumentRegistry,
        numbers: NumberSeries,
        settings: Settings,
        cursors: Cursors,
        clock: Clock,
        staffSessions: StaffSessionsSeen,
        documents: Documents,
        storefront: Storefront,
      ) => new Quotes(uow, store, refs, pricing, tax, units, stock, reservations, orders, approvals, authoriser, principals, idempotency, audit, events, registry, numbers, settings, cursors, clock, staffSessions, documents, storefront),
      inject: [UnitOfWork, QUOTE_STORE, MasterDataRefs, PricingService, TaxService, StockUnits, StockQueries, Reservations, Orders, Approvals, Authoriser, PRINCIPAL_NAMES, Idempotency, AuditTrail, DomainEvents, DocumentRegistry, NumberSeries, Settings, Cursors, CLOCK, STAFF_SESSIONS_SEEN, Documents, Storefront],
    },
    {
      provide: Rfqs,
      useFactory: (
        uow: UnitOfWork,
        store: QuoteStore,
        refs: MasterDataRefs,
        parties: PartiesAdmin,
        units: StockUnits,
        authoriser: Authoriser,
        principals: PrincipalNames,
        idempotency: Idempotency,
        audit: AuditTrail,
        events: DomainEvents,
        registry: DocumentRegistry,
        numbers: NumberSeries,
        limiter: RateLimiter,
        settings: Settings,
        cursors: Cursors,
        clock: Clock,
        config: AppConfig,
      ) => new Rfqs(uow, store, refs, parties, units, authoriser, principals, idempotency, audit, events, registry, numbers, limiter, settings, cursors, clock, Buffer.from(config.LOOKUP_HMAC_KEY, 'base64')),
      inject: [UnitOfWork, QUOTE_STORE, MasterDataRefs, PartiesAdmin, StockUnits, Authoriser, PRINCIPAL_NAMES, Idempotency, AuditTrail, DomainEvents, DocumentRegistry, NumberSeries, RateLimiter, Settings, Cursors, CLOCK, APP_CONFIG],
    },
    { provide: QuoteExpiry, useFactory: (quotes: Quotes) => new QuoteExpiry(quotes), inject: [Quotes] },
  ],
  exports: [Quotes, Rfqs, QuoteExpiry],
})
export class QuoModule implements OnModuleInit {
  constructor(
    @Inject(Approvals) private readonly approvals: Approvals,
    @Inject(Quotes) private readonly quotes: Quotes,
    @Inject(DomainEvents) private readonly events: DomainEvents,
    @Inject(PersonalDataRegistry) private readonly personalData: PersonalDataRegistry,
  ) {}

  onModuleInit(): void {
    // A customer profile is kept while QUO answers for them (ADR-0122).
    this.personalData.registerActivity(QUO_CUSTOMER_ACTIVITY);
    this.approvals.registerHandler(QUOTE_BELOW_MARGIN_KIND, this.quotes.approvalHandler);
    this.events.registerConsumer(this.quotes.archiveLinks);
  }
}
