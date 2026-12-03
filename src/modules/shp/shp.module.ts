import { Inject, Module, type OnModuleInit } from '@nestjs/common';
import type { Clock } from '@hakorem/kernel';
import { AuditTrail } from '../../platform/audit/audit-trail';
import { APP_CONFIG, type AppConfig } from '../../platform/config/app-config';
import { UnitOfWork } from '../../platform/database/unit-of-work';
import { DocumentRegistry } from '../../platform/documents/document-registry';
import { DomainEvents } from '../../platform/events/domain-events';
import { Cursors } from '../../platform/http/cursor';
import { Idempotency } from '../../platform/idempotency/idempotency';
import { CLOCK } from '../../platform/platform.module';
import { RetentionTargets } from '../../platform/privacy/personal-data';
import { Settings } from '../../platform/settings/settings';
import { AudModule, BusinessProfiles } from '../aud';
import { DelModule, Slots } from '../del';
import { IamModule } from '../iam';
import { InvModule, Reservations, StockQueries } from '../inv';
import { MasterDataRefs, MdmModule, PricingService, Storefront, TaxService } from '../mdm';
import { OnlineOrders, OrdModule } from '../ord';
import { PayModule, ProviderPayments } from '../pay';
import { AbandonedCarts } from './application/abandoned-carts';
import { Carts } from './application/carts';
import { Catalogue, CatalogueListing } from './application/catalogue';
import { Checkouts } from './application/checkouts';
import { SHP_STORE, type ShpStore } from './application/shp-store';
import { ShopProfile } from './application/shop-profile';
import { PgShpStore } from './infrastructure/pg-shp-store';
import { CartRetention } from './infrastructure/cart-retention';
import { ShopController } from './interface/shop.controller';

/**
 * SHP (layer 10): the online store. B07 continued 2 builds the public catalogue and its read model, guest carts with
 * prices re-resolved by MDM's engine and coupons, and checkout reserving every line through INV's `Reservations`
 * until the reservation lifetime ends. Order placement and payment are B09a; abandoned-cart messages B11.
 */
@Module({
  imports: [IamModule, AudModule, MdmModule, InvModule, DelModule, PayModule, OrdModule],
  controllers: [ShopController],
  providers: [
    { provide: SHP_STORE, useClass: PgShpStore },
    { provide: ShopProfile, useFactory: (profiles: BusinessProfiles) => new ShopProfile(profiles), inject: [BusinessProfiles] },
    {
      provide: CatalogueListing,
      useFactory: (uow: UnitOfWork, store: ShpStore, storefront: Storefront, pricing: PricingService, refs: MasterDataRefs, stock: StockQueries, settings: Settings, clock: Clock) =>
        new CatalogueListing(uow, store, storefront, pricing, refs, stock, settings, clock),
      inject: [UnitOfWork, SHP_STORE, Storefront, PricingService, MasterDataRefs, StockQueries, Settings, CLOCK],
    },
    {
      provide: Catalogue,
      useFactory: (uow: UnitOfWork, store: ShpStore, listing: CatalogueListing, storefront: Storefront, cursors: Cursors) => new Catalogue(uow, store, listing, storefront, cursors),
      inject: [UnitOfWork, SHP_STORE, CatalogueListing, Storefront, Cursors],
    },
    {
      provide: AbandonedCarts,
      useFactory: (uow: UnitOfWork, store: ShpStore, refs: MasterDataRefs, events: DomainEvents, clock: Clock) => new AbandonedCarts(uow, store, refs, events, clock),
      inject: [UnitOfWork, SHP_STORE, MasterDataRefs, DomainEvents, CLOCK],
    },
    {
      provide: Carts,
      useFactory: (
        uow: UnitOfWork,
        store: ShpStore,
        listing: CatalogueListing,
        storefront: Storefront,
        pricing: PricingService,
        refs: MasterDataRefs,
        stock: StockQueries,
        idempotency: Idempotency,
        audit: AuditTrail,
        clock: Clock,
        config: AppConfig,
      ) => new Carts(uow, store, listing, storefront, pricing, refs, stock, idempotency, audit, clock, Buffer.from(config.LOOKUP_HMAC_KEY, 'base64')),
      inject: [UnitOfWork, SHP_STORE, CatalogueListing, Storefront, PricingService, MasterDataRefs, StockQueries, Idempotency, AuditTrail, CLOCK, APP_CONFIG],
    },
    {
      provide: Checkouts,
      useFactory: (
        uow: UnitOfWork,
        store: ShpStore,
        carts: Carts,
        listing: CatalogueListing,
        storefront: Storefront,
        pricing: PricingService,
        tax: TaxService,
        stock: StockQueries,
        reservations: Reservations,
        slots: Slots,
        idempotency: Idempotency,
        audit: AuditTrail,
        events: DomainEvents,
        documents: DocumentRegistry,
        settings: Settings,
        clock: Clock,
        online: OnlineOrders,
        providerPayments: ProviderPayments,
        config: AppConfig,
      ) =>
        new Checkouts(uow, store, carts, listing, storefront, pricing, tax, stock, reservations, slots, idempotency, audit, events, documents, settings, clock, online, providerPayments, Buffer.from(config.LOOKUP_HMAC_KEY, 'base64')),
      inject: [UnitOfWork, SHP_STORE, Carts, CatalogueListing, Storefront, PricingService, TaxService, StockQueries, Reservations, Slots, Idempotency, AuditTrail, DomainEvents, DocumentRegistry, Settings, CLOCK, OnlineOrders, ProviderPayments, APP_CONFIG],
    },
  ],
  exports: [CatalogueListing, Carts, Checkouts, AbandonedCarts],
})
export class ShpModule implements OnModuleInit {
  constructor(
    @Inject(DomainEvents) private readonly events: DomainEvents,
    @Inject(Checkouts) private readonly checkouts: Checkouts,
    @Inject(RetentionTargets) private readonly retentionTargets: RetentionTargets,
  ) {}

  /**
   * A checkout ends in the transaction that ends one of its reservations (ADR-0010; MODULE_BOUNDARIES SHP card, A-178);
   * an idle cart is purged after its period (ADR-0122).
   */
  onModuleInit(): void {
    this.retentionTargets.register(new CartRetention());
    this.events.subscribeInTransaction('inv.ReservationExpired', (tx, event) => this.checkouts.reservationEndedIn(tx, event));
    this.events.subscribeInTransaction('inv.ReservationReleased', (tx, event) => this.checkouts.reservationEndedIn(tx, event));
  }
}
