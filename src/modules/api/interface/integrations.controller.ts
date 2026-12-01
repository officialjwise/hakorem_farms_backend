import { Body, Controller, Get, Inject, Param, Patch, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { z } from 'zod';
import type { Actor } from '../../../platform/context/request-context';
import { CurrentActor } from '../../../platform/http/actor-param';
import { IdempotencyKeyHeader, Operation } from '../../../platform/http/operation';
import { zodPipe } from '../../../platform/http/validation';
import {
  CREDENTIAL_MANAGE,
  CREDENTIAL_READ,
  INTEGRATION_MANAGE,
  INTEGRATION_READ,
  Integrations,
  type ApiCredentialSecretView,
  type ApiCredentialView,
  type IntegrationView,
  type Page,
} from '../application/integrations';
import { ApiCredentialCreate, ApiCredentialIdParam, ApiCredentialPageQuery, IntegrationCreate, IntegrationIdParam, IntegrationPageQuery, IntegrationUpdate, ReasonRequest } from './schemas';

const READ = { access: 'SESSION', realms: ['STAFF'], idempotent: false, csrf: false, rateLimit: 'console' } as const;
const WRITE = { access: 'SESSION', realms: ['STAFF'], idempotent: true, csrf: true, rateLimit: 'console' } as const;

/** Integrations and their API keys (FR-API-007): parses and delegates; the handler authorises every call. */
@Controller()
export class IntegrationsController {
  constructor(@Inject(Integrations) private readonly integrations: Integrations) {}

  @Get('integrations')
  @Operation({ operationId: 'listIntegrations', ...READ, permission: INTEGRATION_READ })
  listIntegrations(@CurrentActor() actor: Actor | undefined, @Query(zodPipe(IntegrationPageQuery)) q: z.infer<typeof IntegrationPageQuery>): Promise<Page<IntegrationView>> {
    return this.integrations.list(actor, q);
  }

  @Post('integrations')
  @Operation({ operationId: 'createIntegration', ...WRITE, permission: INTEGRATION_MANAGE })
  async createIntegration(
    @CurrentActor() actor: Actor | undefined,
    @Body(zodPipe(IntegrationCreate)) body: z.infer<typeof IntegrationCreate>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<IntegrationView> {
    const response = await this.integrations.create(actor, body, key);
    res.status(response.status);
    return response.body;
  }

  @Get('integrations/:id')
  @Operation({ operationId: 'getIntegration', ...READ, permission: INTEGRATION_READ })
  getIntegration(@CurrentActor() actor: Actor | undefined, @Param('id', zodPipe(IntegrationIdParam)) id: string): Promise<IntegrationView> {
    return this.integrations.get(actor, id.toLowerCase());
  }

  @Patch('integrations/:id')
  @Operation({ operationId: 'updateIntegration', ...WRITE, permission: INTEGRATION_MANAGE })
  async updateIntegration(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(IntegrationIdParam)) id: string,
    @Body(zodPipe(IntegrationUpdate)) body: z.infer<typeof IntegrationUpdate>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<IntegrationView> {
    const response = await this.integrations.update(actor, id.toLowerCase(), body, key);
    res.status(response.status);
    return response.body;
  }

  @Post('integrations/:id/suspend')
  @Operation({ operationId: 'suspendIntegration', ...WRITE, permission: INTEGRATION_MANAGE })
  async suspendIntegration(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(IntegrationIdParam)) id: string,
    @Body(zodPipe(ReasonRequest)) body: z.infer<typeof ReasonRequest>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<IntegrationView> {
    const response = await this.integrations.setStatus(actor, id.toLowerCase(), 'SUSPENDED', body.reason, key);
    res.status(response.status);
    return response.body;
  }

  @Post('integrations/:id/resume')
  @Operation({ operationId: 'resumeIntegration', ...WRITE, permission: INTEGRATION_MANAGE })
  async resumeIntegration(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(IntegrationIdParam)) id: string,
    @Body(zodPipe(ReasonRequest)) body: z.infer<typeof ReasonRequest>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<IntegrationView> {
    const response = await this.integrations.setStatus(actor, id.toLowerCase(), 'ACTIVE', body.reason, key);
    res.status(response.status);
    return response.body;
  }

  @Get('iam/api-credentials')
  @Operation({ operationId: 'listApiCredentials', ...READ, permission: CREDENTIAL_READ })
  listApiCredentials(@CurrentActor() actor: Actor | undefined, @Query(zodPipe(ApiCredentialPageQuery)) q: z.infer<typeof ApiCredentialPageQuery>): Promise<Page<ApiCredentialView>> {
    return this.integrations.listCredentials(actor, q);
  }

  @Post('iam/api-credentials')
  @Operation({ operationId: 'createApiCredential', ...WRITE, permission: CREDENTIAL_MANAGE })
  async createApiCredential(
    @CurrentActor() actor: Actor | undefined,
    @Body(zodPipe(ApiCredentialCreate)) body: z.infer<typeof ApiCredentialCreate>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiCredentialSecretView> {
    const response = await this.integrations.createCredential(actor, body, key);
    res.status(response.status);
    return response.body;
  }

  @Post('iam/api-credentials/:id/rotate')
  @Operation({ operationId: 'rotateApiCredential', ...WRITE, permission: CREDENTIAL_MANAGE })
  async rotateApiCredential(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(ApiCredentialIdParam)) id: string,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiCredentialSecretView> {
    const response = await this.integrations.rotateCredential(actor, id.toLowerCase(), key);
    res.status(response.status);
    return response.body;
  }

  @Post('iam/api-credentials/:id/revoke')
  @Operation({ operationId: 'revokeApiCredential', ...WRITE, permission: CREDENTIAL_MANAGE })
  async revokeApiCredential(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(ApiCredentialIdParam)) id: string,
    @Body(zodPipe(ReasonRequest)) body: z.infer<typeof ReasonRequest>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiCredentialView> {
    const response = await this.integrations.revokeCredential(actor, id.toLowerCase(), body.reason, key);
    res.status(response.status);
    return response.body;
  }
}
