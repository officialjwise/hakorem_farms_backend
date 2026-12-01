import { Module, type DynamicModule, type Type } from '@nestjs/common';
import type { Clock } from '@hakorem/kernel';
import type { Logger } from 'pino';
import type { AppConfig } from './platform/config/app-config';
import { AudModule } from './modules/aud';
import { IamModule } from './modules/iam';
import { DocModule } from './modules/doc';
import { MdmModule } from './modules/mdm';
import { FinModule } from './modules/fin';
import { InvModule } from './modules/inv';
import { LivModule } from './modules/liv';
import { PrcModule } from './modules/prc';
import { PosModule } from './modules/pos';
import { PurModule } from './modules/pur';
import { BilModule } from './modules/bil';
import { OrdModule } from './modules/ord';
import { PayModule } from './modules/pay';
import { DelModule } from './modules/del';
import { ShpModule } from './modules/shp';
import { RptModule } from './modules/rpt';
import { WhlModule } from './modules/whl';
import { QuoModule } from './modules/quo';
import { NtfModule } from './modules/ntf';
import { CapModule } from './modules/cap';
import { CstModule } from './modules/cst';
import { ApiModule } from './modules/api';
import { PlatformModule } from './platform/platform.module';

/**
 * The modular monolith's root. Platform first, then the modules from the lowest layer up; each module session adds
 * its module here and nowhere else.
 */
@Module({})
export class AppModule {
  static forRoot(
    config: AppConfig,
    logger: Logger,
    clock?: Clock,
    extra: ReadonlyArray<DynamicModule | Type> = [],
  ): DynamicModule {
    return {
      module: AppModule,
      imports: [PlatformModule.forRoot(config, logger, clock), IamModule, AudModule, MdmModule, DocModule, FinModule, InvModule, LivModule, PrcModule, BilModule, PayModule, PurModule, DelModule, OrdModule, PosModule, ShpModule, QuoModule, WhlModule, CapModule, CstModule, RptModule, NtfModule, ApiModule, ...extra],
    };
  }
}
