import { Body, Controller, Get, Inject, Param, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { z } from 'zod';
import type { Actor } from '../../../platform/context/request-context';
import { CurrentActor } from '../../../platform/http/actor-param';
import { IdempotencyKeyHeader, Operation } from '../../../platform/http/operation';
import { zodPipe } from '../../../platform/http/validation';
import { REPORT_READ, Reports, type Page, type ReportDefinitionView, type ReportRunView } from '../application/reports';
import { ReportCodeParam, ReportPageQuery, ReportRunCreate, ReportRunIdParam, ReportRunsQuery } from './schemas';

const READ = { access: 'SESSION', realms: ['STAFF'], idempotent: false, csrf: false, rateLimit: 'console' } as const;
const WRITE = { access: 'SESSION', realms: ['STAFF'], idempotent: true, csrf: true, rateLimit: 'console' } as const;

/** The reports (FR-RPT-004, FR-RPT-005): parses and delegates; the handler authorises every report and export. */
@Controller()
export class ReportsController {
  constructor(@Inject(Reports) private readonly reports: Reports) {}

  @Get('reports')
  @Operation({ operationId: 'listReportDefinitions', ...READ, permission: REPORT_READ })
  listReportDefinitions(@CurrentActor() actor: Actor | undefined, @Query(zodPipe(ReportPageQuery)) q: z.infer<typeof ReportPageQuery>): Promise<Page<ReportDefinitionView>> {
    return this.reports.listDefinitions(actor, q);
  }

  @Post('reports/:code/run')
  @Operation({ operationId: 'runReport', ...WRITE, permission: REPORT_READ })
  async runReport(
    @CurrentActor() actor: Actor | undefined,
    @Param('code', zodPipe(ReportCodeParam)) code: string,
    @Body(zodPipe(ReportRunCreate)) body: z.infer<typeof ReportRunCreate>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ReportRunView> {
    const response = await this.reports.run(actor, code, body, key);
    res.status(response.status);
    return response.body;
  }

  @Get('report-runs')
  @Operation({ operationId: 'listReportRuns', ...READ, permission: REPORT_READ })
  listReportRuns(@CurrentActor() actor: Actor | undefined, @Query(zodPipe(ReportRunsQuery)) q: z.infer<typeof ReportRunsQuery>): Promise<Page<ReportRunView>> {
    return this.reports.listRuns(actor, q);
  }

  @Get('report-runs/:id')
  @Operation({ operationId: 'getReportRun', ...READ, permission: REPORT_READ })
  getReportRun(@CurrentActor() actor: Actor | undefined, @Param('id', zodPipe(ReportRunIdParam)) id: string): Promise<ReportRunView> {
    return this.reports.getRun(actor, id);
  }
}
