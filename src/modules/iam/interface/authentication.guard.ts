import { createHash } from 'node:crypto';
import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { APP_CONFIG, type AppConfig } from '../../../platform/config/app-config';
import { bindActor, type Realm } from '../../../platform/context/request-context';
import { ForbiddenError, OriginNotAllowedError, RateLimitedError, ServiceUnavailableError, UnauthenticatedError, ValidationFailedError } from '../../../platform/errors/api-error';
import { translate } from '../../../platform/i18n/messages';
import { acceptsApiKey, OPERATION_METADATA, type OperationSpec } from '../../../platform/http/operation';
import { RATE_LIMIT_RULES, RateLimiter, type RateLimitGroup } from '../../../platform/http/rate-limiter';
import { originAllowed } from '../../../platform/http/security-headers';
import { Settings } from '../../../platform/settings/settings';
import { ApiCredentials, KEY_AUDIT_WINDOW_SECONDS } from '../application/api-credentials';
import { AuthenticationService, type AuthenticatedRequest } from '../application/authentication.service';
import { CsrfTokenInvalidError, PasswordChangeRequiredError } from '../application/errors';
import { LOGIN_REALM, realmsOnHost } from '../domain/surface';
import { accessCookieName, readCookies } from './cookies';

/** What the guard leaves on the request for the controller: the authenticated session, if any. */
export interface GuardedRequest extends Request {
  hkAuth?: AuthenticatedRequest;
}

const SAFE_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS']);
const BEARER = /^Bearer\s+/i;
/** A key's rate limit is per minute (FR-API-007, SA-15). */
const KEY_WINDOW_SECONDS = 60;

/** The `realm` query parameter, when a browser holds sessions in more than one realm. */
export function requestedRealm(req: Request, allowed: readonly Realm[]): Realm | undefined {
  const value = req.query['realm'];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value)) {
    throw new ValidationFailedError('realm is not one of the operation realms', [{ field: '/realm', code: 'ENUM', message: translate('error.field_invalid') }]);
  }
  return value as Realm;
}

function addressKey(req: Request): string {
  return createHash('sha256').update(req.ip ?? 'unknown').digest('hex').slice(0, 32);
}

/**
 * The one door every route passes (ADR-0016, ADR-0017). It refuses a route that declares no operation (deny by
 * default), applies the route's rate-limit group, authenticates the session cookie of the operation's realm,
 * checks Origin and X-CSRF-Token on state changes, holds back accounts with a temporary password, and binds the
 * actor to the request context. Permissions are checked by the handler, through the policy engine, not here.
 */
@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuthenticationService) private readonly authentication: AuthenticationService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
    @Inject(Settings) private readonly settings: Settings,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(ApiCredentials) private readonly keys: ApiCredentials,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const spec = this.reflector.get<OperationSpec | undefined>(OPERATION_METADATA, context.getHandler());
    if (spec === undefined) {
      throw new ForbiddenError(`${context.getClass().name}.${context.getHandler().name} declares no operation`);
    }
    const req = context.switchToHttp().getRequest<GuardedRequest>();
    const allowedOrigins = this.config.CORS_ALLOWED_ORIGINS ?? [];
    if (spec.rateLimit !== 'console') {
      await this.limit(spec.rateLimit, addressKey(req));
    }
    const onHost = realmsOnHost(req.header('Host'), this.config.INVESTOR_PORTAL_HOST);
    if (spec.access === 'PUBLIC') {
      // A login opens a session only on a host that takes its realm (ADR-0115): an investor signs in on the portal's.
      const loginRealm = LOGIN_REALM[spec.operationId];
      if (loginRealm !== undefined && !onHost.includes(loginRealm)) {
        throw new UnauthenticatedError(`${spec.operationId} is not served on this host`);
      }
      if (spec.originRequired === true && !originAllowed(req, allowedOrigins)) {
        throw new OriginNotAllowedError(`${spec.operationId} from ${req.header('Origin') ?? 'no origin'}`);
      }
      if (spec.publicActor !== undefined) bindActor(spec.publicActor);
      return true;
    }
    const authorization = req.header('Authorization') ?? '';
    if (BEARER.test(authorization)) {
      // An integration's key is a principal like any other (ADR-0016, ADR-0112): read before any cookie, never with one.
      await this.authenticateKey(spec, authorization.replace(BEARER, '').trim());
      return true;
    }
    const cookies = readCookies(req);
    // Only the sessions this host takes are read (ADR-0115): an investor's cookie is never accepted on the console's
    // host, nor a staff or customer cookie on the investor portal's.
    const served = spec.realms.filter((realm) => onHost.includes(realm));
    const realms = served.filter((realm) => cookies.has(accessCookieName(realm)));
    const asked = requestedRealm(req, spec.realms);
    if (asked !== undefined && !served.includes(asked)) {
      throw new UnauthenticatedError(`no ${asked} session is accepted on this host`);
    }
    const realm = asked ?? (realms.length === 1 ? realms[0] : undefined);
    if (realm === undefined) {
      if (realms.length > 1) {
        throw new ValidationFailedError('sessions in more than one realm; say which', [
          { field: '/realm', code: 'REQUIRED', message: translate('error.field_required') },
        ]);
      }
      if (spec.acceptsLoginChallenge === true) {
        return true;
      }
      throw new UnauthenticatedError('no session cookie');
    }
    const token = cookies.get(accessCookieName(realm));
    const authenticated = token === undefined ? null : await this.authentication.authenticate(realm, token);
    if (authenticated === null) {
      throw new UnauthenticatedError('no valid session');
    }
    if (spec.csrf && !SAFE_METHODS.has(req.method)) {
      if (!originAllowed(req, allowedOrigins)) {
        throw new OriginNotAllowedError(`${spec.operationId} from ${req.header('Origin') ?? 'no origin'}`);
      }
      if (!this.authentication.csrfMatches(authenticated.session, req.header('X-CSRF-Token'))) {
        throw new CsrfTokenInvalidError(`${spec.operationId}: missing or wrong CSRF token`);
      }
    }
    if (authenticated.session.mustChangePassword && spec.allowedWithTemporaryPassword !== true) {
      throw new PasswordChangeRequiredError(`${spec.operationId}: temporary password`);
    }
    bindActor(authenticated.actor);
    req.hkAuth = authenticated;
    if (spec.rateLimit === 'console') {
      await this.limit('console', authenticated.actor.principalId);
    }
    return true;
  }

  /**
   * An integration's key (FR-API-007, ADR-0112): authenticated by IAM (401 alike for every refusal), limited per key
   * per minute failing closed (429; 503 when the limiter is down), taken only where `acceptsApiKey` allows (403), then
   * bound as the request's actor so the handler authorises it by its grants. Each refusal of a known key is audited at
   * most once a minute per key and reason; the key itself is never logged or audited.
   */
  private async authenticateKey(spec: OperationSpec, presented: string): Promise<void> {
    const result = await this.keys.authenticate(presented);
    if (result.kind === 'REFUSED') {
      if (result.credentialId !== null && result.principalId !== null && result.keyPrefix !== null) {
        await this.auditOnce('API_KEY_REFUSED', { credentialId: result.credentialId, principalId: result.principalId, keyPrefix: result.keyPrefix, reason: result.reason, operationId: spec.operationId });
      }
      throw new UnauthenticatedError(`API key ${result.keyPrefix ?? 'of no known form'} refused: ${result.reason}`);
    }
    const refusal = { credentialId: result.credentialId, principalId: result.actor.principalId, keyPrefix: presented.split('.')[0]!, operationId: spec.operationId };
    const decision = await this.limiter.consume('api_key', result.credentialId, result.rateLimitPerMinute, KEY_WINDOW_SECONDS, true);
    if (!decision.allowed) {
      if (decision.reason === 'UNAVAILABLE') {
        throw new ServiceUnavailableError('API key rate limiter unavailable; failing closed');
      }
      await this.auditOnce('API_KEY_RATE_LIMITED', { ...refusal, reason: 'LIMIT' });
      throw new RateLimitedError(decision.retryAfterSeconds, 'API key limit reached');
    }
    if (!acceptsApiKey(spec)) {
      await this.auditOnce('API_KEY_NOT_ACCEPTED', { ...refusal, reason: 'NOT_ACCEPTED' });
      throw new ForbiddenError(`${spec.operationId} takes no API key`);
    }
    bindActor(result.actor);
  }

  private async auditOnce(action: 'API_KEY_REFUSED' | 'API_KEY_RATE_LIMITED' | 'API_KEY_NOT_ACCEPTED', refusal: { readonly credentialId: string; readonly principalId: string; readonly keyPrefix: string; readonly reason: string; readonly operationId: string }): Promise<void> {
    const first = await this.limiter.consume('api_key_audit', `${refusal.credentialId}:${action}:${refusal.reason}`, 1, KEY_AUDIT_WINDOW_SECONDS, false);
    if (first.allowed) await this.keys.recordKeyRefusal(action, refusal);
  }

  private async limit(group: RateLimitGroup, subject: string): Promise<void> {
    const rule = RATE_LIMIT_RULES[group];
    const limit = await this.settings.integer(rule.settingKey, rule.defaultLimit);
    const decision = await this.limiter.consume(group, subject, limit, rule.windowSeconds, rule.failClosed);
    if (!decision.allowed) {
      if (decision.reason === 'UNAVAILABLE') {
        throw new ServiceUnavailableError(`${group} rate limiter unavailable; failing closed`);
      }
      throw new RateLimitedError(decision.retryAfterSeconds, `${group} limit reached`);
    }
  }
}
