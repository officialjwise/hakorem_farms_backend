import { Body, Controller, Get, Inject, Param, Patch, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { z } from 'zod';
import type { Actor } from '../../../platform/context/request-context';
import { CurrentActor } from '../../../platform/http/actor-param';
import { IdempotencyKeyHeader, Operation } from '../../../platform/http/operation';
import { zodPipe } from '../../../platform/http/validation';
import { DataSubjectRequests, type DataDeletionPendingView, type DataRequestPage, type DataSubjectRequestView } from '../application/data-subject-requests';
import { Retention, type RetentionPolicyView } from '../application/retention';
import { DataRequestCreate, DataRequestListQuery, IdParam, IdentityVerification, ReasonRequest, RetentionPageQuery, RetentionPolicyUpdate, SelfDataRequest } from './compliance-schemas';

/**
 * Retention and data-subject requests (FR-AUD-009, FR-AUD-010, ADR-0121). Personal data never leaves through an
 * integration's key: every operation here refuses one. The controller parses and delegates; the handlers authorise.
 */
@Controller()
export class ComplianceController {
  constructor(
    @Inject(DataSubjectRequests) private readonly requests: DataSubjectRequests,
    @Inject(Retention) private readonly retention: Retention,
  ) {}

  @Get('compliance/retention-policies')
  @Operation({ operationId: 'listRetentionPolicies', refusesApiKey: true, access: 'SESSION', realms: ['STAFF'], permission: 'aud.retention.read', idempotent: false, csrf: false, rateLimit: 'console' })
  listRetentionPolicies(@CurrentActor() actor: Actor | undefined, @Query(zodPipe(RetentionPageQuery)) q: z.infer<typeof RetentionPageQuery>): ReturnType<Retention['list']> {
    return this.retention.list(actor, q);
  }

  @Patch('compliance/retention-policies/:id')
  @Operation({ operationId: 'updateRetentionPolicy', refusesApiKey: true, access: 'SESSION', realms: ['STAFF'], permission: 'aud.retention.manage', idempotent: true, csrf: true, rateLimit: 'console' })
  async updateRetentionPolicy(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(IdParam)) id: string,
    @Body(zodPipe(RetentionPolicyUpdate)) body: z.infer<typeof RetentionPolicyUpdate>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<RetentionPolicyView> {
    const response = await this.retention.update(actor, id.toLowerCase(), body, key);
    res.status(response.status);
    return response.body;
  }

  @Get('compliance/data-requests')
  @Operation({ operationId: 'listDataSubjectRequests', refusesApiKey: true, access: 'SESSION', realms: ['STAFF'], permission: 'aud.data_request.read', idempotent: false, csrf: false, rateLimit: 'console' })
  listDataSubjectRequests(@CurrentActor() actor: Actor | undefined, @Query(zodPipe(DataRequestListQuery)) q: z.infer<typeof DataRequestListQuery>): Promise<DataRequestPage> {
    return this.requests.list(actor, q);
  }

  @Post('compliance/data-requests')
  @Operation({ operationId: 'createDataSubjectRequest', refusesApiKey: true, access: 'SESSION', realms: ['STAFF'], permission: 'aud.data_request.manage', idempotent: true, csrf: true, rateLimit: 'console' })
  async createDataSubjectRequest(
    @CurrentActor() actor: Actor | undefined,
    @Body(zodPipe(DataRequestCreate)) body: z.infer<typeof DataRequestCreate>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DataSubjectRequestView> {
    const response = await this.requests.create(actor, { ...body, subjectId: body.subjectId.toLowerCase() }, key);
    res.status(response.status);
    return response.body;
  }

  @Get('compliance/data-requests/:id')
  @Operation({ operationId: 'getDataSubjectRequest', refusesApiKey: true, access: 'SESSION', realms: ['STAFF'], permission: 'aud.data_request.read', idempotent: false, csrf: false, rateLimit: 'console' })
  getDataSubjectRequest(@CurrentActor() actor: Actor | undefined, @Param('id', zodPipe(IdParam)) id: string): Promise<DataSubjectRequestView> {
    return this.requests.get(actor, id.toLowerCase());
  }

  @Post('compliance/data-requests/:id/verify-identity')
  @Operation({ operationId: 'verifyDataSubjectIdentity', refusesApiKey: true, access: 'SESSION', realms: ['STAFF'], permission: 'aud.data_request.manage', idempotent: true, csrf: true, rateLimit: 'console' })
  async verifyDataSubjectIdentity(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(IdParam)) id: string,
    @Body(zodPipe(IdentityVerification)) body: z.infer<typeof IdentityVerification>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DataSubjectRequestView> {
    const response = await this.requests.verify(actor, id.toLowerCase(), body, key);
    res.status(response.status);
    return response.body;
  }

  @Post('compliance/data-requests/:id/process')
  @Operation({ operationId: 'processDataSubjectRequest', refusesApiKey: true, access: 'SESSION', realms: ['STAFF'], permission: 'aud.data_request.process', idempotent: true, csrf: true, rateLimit: 'console' })
  async processDataSubjectRequest(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(IdParam)) id: string,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DataSubjectRequestView | DataDeletionPendingView> {
    const response = await this.requests.process(actor, id.toLowerCase(), key);
    res.status(response.status);
    return response.body;
  }

  @Post('compliance/data-requests/:id/reject')
  @Operation({ operationId: 'rejectDataSubjectRequest', refusesApiKey: true, access: 'SESSION', realms: ['STAFF'], permission: 'aud.data_request.manage', idempotent: true, csrf: true, rateLimit: 'console' })
  async rejectDataSubjectRequest(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(IdParam)) id: string,
    @Body(zodPipe(ReasonRequest)) body: z.infer<typeof ReasonRequest>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DataSubjectRequestView> {
    const response = await this.requests.reject(actor, id.toLowerCase(), body, key);
    res.status(response.status);
    return response.body;
  }

  @Post('me/data-requests')
  @Operation({ operationId: 'createMyDataRequest', access: 'SESSION', realms: ['CUSTOMER'], permission: null, idempotent: true, csrf: true, rateLimit: 'console' })
  async createMyDataRequest(
    @CurrentActor() actor: Actor | undefined,
    @Body(zodPipe(SelfDataRequest)) body: z.infer<typeof SelfDataRequest>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ readonly status: 'ACCEPTED'; readonly message: string }> {
    const response = await this.requests.createMine(actor, body, key);
    res.status(response.status);
    return response.body;
  }
}
