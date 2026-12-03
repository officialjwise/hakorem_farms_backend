import { Body, Controller, Get, Inject, Param, Patch, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { z } from 'zod';
import type { Actor } from '../../../platform/context/request-context';
import { CurrentActor } from '../../../platform/http/actor-param';
import { IdempotencyKeyHeader, Operation } from '../../../platform/http/operation';
import { zodPipe } from '../../../platform/http/validation';
import type { PrincipalRef } from '../../iam';
import { ReportSchedules, SCHEDULE_MANAGE, SCHEDULE_READ, type ReportScheduleView } from '../application/report-schedules';
import type { Page } from '../application/reports';
import { ReportPageQuery, ReportRecipientQuery, ReportScheduleCreate, ReportScheduleIdParam, ReportScheduleUpdate } from './schemas';

const READ = { access: 'SESSION', realms: ['STAFF'], idempotent: false, csrf: false, rateLimit: 'console' } as const;
const WRITE = { access: 'SESSION', realms: ['STAFF'], idempotent: true, csrf: true, rateLimit: 'console' } as const;

/** Scheduled reports (FR-RPT-006): parses and delegates; the handler authorises every schedule and recipient. */
@Controller()
export class SchedulesController {
  constructor(@Inject(ReportSchedules) private readonly schedules: ReportSchedules) {}

  @Get('report-schedules')
  @Operation({ operationId: 'listReportSchedules', ...READ, permission: SCHEDULE_READ })
  listReportSchedules(@CurrentActor() actor: Actor | undefined, @Query(zodPipe(ReportPageQuery)) q: z.infer<typeof ReportPageQuery>): Promise<Page<ReportScheduleView>> {
    return this.schedules.list(actor, q);
  }

  @Get('report-schedules/recipients')
  @Operation({ operationId: 'listReportScheduleRecipients', ...READ, permission: SCHEDULE_MANAGE })
  listReportScheduleRecipients(@CurrentActor() actor: Actor | undefined, @Query(zodPipe(ReportRecipientQuery)) q: z.infer<typeof ReportRecipientQuery>): Promise<Page<PrincipalRef>> {
    return this.schedules.recipients(actor, q);
  }

  @Post('report-schedules')
  @Operation({ operationId: 'createReportSchedule', ...WRITE, permission: SCHEDULE_MANAGE })
  async createReportSchedule(
    @CurrentActor() actor: Actor | undefined,
    @Body(zodPipe(ReportScheduleCreate)) body: z.infer<typeof ReportScheduleCreate>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ReportScheduleView> {
    const response = await this.schedules.create(actor, body, key);
    res.status(response.status);
    return response.body;
  }

  @Patch('report-schedules/:id')
  @Operation({ operationId: 'updateReportSchedule', ...WRITE, permission: SCHEDULE_MANAGE })
  async updateReportSchedule(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(ReportScheduleIdParam)) id: string,
    @Body(zodPipe(ReportScheduleUpdate)) body: z.infer<typeof ReportScheduleUpdate>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ReportScheduleView> {
    const response = await this.schedules.update(actor, id, body, key);
    res.status(response.status);
    return response.body;
  }
}
