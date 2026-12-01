import { Body, Controller, Get, Inject, Param, Patch, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { z } from 'zod';
import type { Actor } from '../../../platform/context/request-context';
import { CurrentActor } from '../../../platform/http/actor-param';
import { IdempotencyKeyHeader, Operation } from '../../../platform/http/operation';
import { zodPipe } from '../../../platform/http/validation';
import type { Page } from '../application/integrations';
import {
  EVENT_TYPES_READ,
  WEBHOOK_MANAGE,
  WEBHOOK_READ,
  Webhooks,
  type EventTypeView,
  type WebhookDeliveryView,
  type WebhookEndpointCreatedView,
  type WebhookEndpointView,
} from '../application/webhooks';
import { IntegrationIdParam, IntegrationPageQuery, WebhookDeliveryIdParam, WebhookDeliveryPageQuery, WebhookEndpointCreate, WebhookEndpointIdParam, WebhookEndpointUpdate } from './schemas';

const READ = { access: 'SESSION', realms: ['STAFF'], idempotent: false, csrf: false, rateLimit: 'console' } as const;
const WRITE = { access: 'SESSION', realms: ['STAFF'], idempotent: true, csrf: true, rateLimit: 'console' } as const;

/**
 * Outbound webhooks (FR-API-008 to FR-API-010, ADR-0113): parses and delegates; the handler authorises every call.
 * Registered before the integrations' controller, so `/integrations/event-types` is not read as an integration's id.
 */
@Controller()
export class WebhooksController {
  constructor(@Inject(Webhooks) private readonly webhooks: Webhooks) {}

  @Get('integrations/event-types')
  @Operation({ operationId: 'listEventTypes', ...READ, permission: EVENT_TYPES_READ })
  listEventTypes(@CurrentActor() actor: Actor | undefined, @Query(zodPipe(IntegrationPageQuery)) q: z.infer<typeof IntegrationPageQuery>): Promise<Page<EventTypeView>> {
    return this.webhooks.listEventTypes(actor, q);
  }

  @Get('integrations/:id/webhook-endpoints')
  @Operation({ operationId: 'listWebhookEndpoints', ...READ, permission: WEBHOOK_READ })
  listWebhookEndpoints(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(IntegrationIdParam)) id: string,
    @Query(zodPipe(IntegrationPageQuery)) q: z.infer<typeof IntegrationPageQuery>,
  ): Promise<Page<WebhookEndpointView>> {
    return this.webhooks.listEndpoints(actor, id.toLowerCase(), q);
  }

  @Post('integrations/:id/webhook-endpoints')
  @Operation({ operationId: 'createWebhookEndpoint', ...WRITE, permission: WEBHOOK_MANAGE })
  async createWebhookEndpoint(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(IntegrationIdParam)) id: string,
    @Body(zodPipe(WebhookEndpointCreate)) body: z.infer<typeof WebhookEndpointCreate>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebhookEndpointCreatedView> {
    const response = await this.webhooks.create(actor, id.toLowerCase(), body, key);
    res.status(response.status);
    return response.body;
  }

  @Patch('webhook-endpoints/:id')
  @Operation({ operationId: 'updateWebhookEndpoint', ...WRITE, permission: WEBHOOK_MANAGE })
  async updateWebhookEndpoint(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(WebhookEndpointIdParam)) id: string,
    @Body(zodPipe(WebhookEndpointUpdate)) body: z.infer<typeof WebhookEndpointUpdate>,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebhookEndpointView> {
    const response = await this.webhooks.update(actor, id.toLowerCase(), body, key);
    res.status(response.status);
    return response.body;
  }

  @Post('webhook-endpoints/:id/test')
  @Operation({ operationId: 'testWebhookEndpoint', ...WRITE, permission: WEBHOOK_MANAGE })
  async testWebhookEndpoint(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(WebhookEndpointIdParam)) id: string,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebhookDeliveryView> {
    const response = await this.webhooks.test(actor, id.toLowerCase(), key);
    res.status(response.status);
    return response.body;
  }

  @Get('webhook-deliveries')
  @Operation({ operationId: 'listWebhookDeliveries', ...READ, permission: WEBHOOK_READ })
  listWebhookDeliveries(@CurrentActor() actor: Actor | undefined, @Query(zodPipe(WebhookDeliveryPageQuery)) q: z.infer<typeof WebhookDeliveryPageQuery>): Promise<Page<WebhookDeliveryView>> {
    return this.webhooks.listDeliveries(actor, q);
  }

  @Post('webhook-deliveries/:id/redeliver')
  @Operation({ operationId: 'redeliverWebhook', ...WRITE, permission: WEBHOOK_MANAGE })
  async redeliverWebhook(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', zodPipe(WebhookDeliveryIdParam)) id: string,
    @IdempotencyKeyHeader() key: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebhookDeliveryView> {
    const response = await this.webhooks.redeliver(actor, id.toLowerCase(), key);
    res.status(response.status);
    return response.body;
  }
}
