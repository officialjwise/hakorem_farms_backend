import { Body, Controller, Get, Inject, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { z } from 'zod';
import type { Actor } from '../../../platform/context/request-context';
import { CurrentActor } from '../../../platform/http/actor-param';
import { IdempotencyKeyHeader, Operation } from '../../../platform/http/operation';
import { zodPipe } from '../../../platform/http/validation';
import { ACCOUNTING_EXPORT_CREATE, ACCOUNTING_EXPORT_READ, AccountingExports, type AccountingExportView } from '../application/accounting-exports';
import type { Page } from '../application/integrations';
import { AccountingExportCreate, IntegrationPageQuery } from './schemas';

/** The accounting export (FR-API-012, ADR-0114): parses and delegates; the handler authorises every call. */
@Controller('accounting-exports')
export class AccountingExportsController {
  constructor(@Inject(AccountingExports) private readonly exports: AccountingExports) {}

  @Get()
  @Operation({ operationId: 'listAccountingExports', access: 'SESSION', realms: ['STAFF'], permission: ACCOUNTING_EXPORT_READ, idempotent: false, csrf: false, rateLimit: 'console' })
  listAccountingExports(@CurrentActor() actor: Actor | undefined, @Query(zodPipe(IntegrationPageQuery)) q: z.infer<typeof IntegrationPageQuery>): Promise<Page<AccountingExportView>> {
    return this.exports.list(actor, q);
  }

  @Post()
  @Operation({ operationId: 'createAccountingExport', access: 'SESSION', realms: ['STAFF'], permission: ACCOUNTING_EXPORT_CREATE, idempotent: true, csrf: true, rateLimit: 'console' })
  async createAccountingExport(
    @CurrentActor() actor: Actor | undefined,
    @Body(zodPipe(AccountingExportCreate)) body: z.infer<typeof AccountingExportCreate>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AccountingExportView> {
    const response = await this.exports.create(actor, { periodId: body.periodId.toLowerCase(), format: body.format, branchId: body.branchId?.toLowerCase() }, key);
    res.status(response.status);
    return response.body;
  }
}
