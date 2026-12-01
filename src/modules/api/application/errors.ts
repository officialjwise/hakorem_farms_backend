import { BusinessRuleError } from '../../../platform/errors/api-error';
import { registerMessages, translate } from '../../../platform/i18n/messages';
import type { AccountingExportProblem } from '../domain/accounting-export';

/** API's user-facing messages (docs/API.md section 10.3). Registered when the module loads. */
registerMessages({
  'api.integration_name_taken': 'Another integration already has this name.',
  'api.api_key_shown_once': 'This key was issued by an earlier request with the same idempotency key and is shown only once. Rotate or revoke it.',
});

/** 422 `INTEGRATION_NAME_TAKEN`: a live integration already has this name, case and spaces aside. */
export class IntegrationNameTakenError extends BusinessRuleError {
  readonly code = 'INTEGRATION_NAME_TAKEN';
  readonly messageKey = 'api.integration_name_taken';

  constructor(name: string) {
    super(`an integration named ${name} exists`);
  }
}

/**
 * 422 `API_KEY_SHOWN_ONCE`: a replay of a request that issued a key. The secret is answered once and kept nowhere, the
 * stored answer included, so a replay cannot show it again (ADR-0112).
 */
export class ApiKeyShownOnceError extends BusinessRuleError {
  readonly code = 'API_KEY_SHOWN_ONCE';
  readonly messageKey = 'api.api_key_shown_once';

  constructor() {
    super('the key was issued by an earlier request and is shown once');
  }
}

registerMessages({
  'api.webhook_url_not_allowed': 'This address cannot receive webhooks: it must be HTTPS and reach a public address.',
  'api.webhook_url_rule': 'The URL breaks this rule.',
  'api.webhook_scope_too_wide': 'This integration may not be sent one or more of these events.',
  'api.webhook_scope_rule': 'The integration may not read this event where it happens.',
  'api.webhook_secret_shown_once': 'This endpoint was created by an earlier request with the same idempotency key, and its signing secret is shown only once.',
});

/**
 * 422 `WEBHOOK_URL_NOT_ALLOWED`: the URL is not HTTPS, carries a user name or password, names an internal host, or
 * resolves to an address that is not public (FR-API-010, SC-19, abuse case 80). The rule is named; the URL is not echoed.
 */
export class WebhookUrlNotAllowedError extends BusinessRuleError {
  readonly code = 'WEBHOOK_URL_NOT_ALLOWED';
  readonly messageKey = 'api.webhook_url_not_allowed';

  constructor(readonly problem: string) {
    super(`the webhook URL is refused: ${problem}`, [{ field: '/url', code: problem, message: translate('api.webhook_url_rule') }]);
  }
}

/**
 * 422 `WEBHOOK_SCOPE_TOO_WIDE`: an event type the catalogue does not hold (`UNKNOWN_EVENT`), or one the integration may
 * not read at every one of its branches (`NOT_IN_SCOPE`), each named (FR-API-008, A-438, abuse case 81).
 */
export class WebhookScopeTooWideError extends BusinessRuleError {
  readonly code = 'WEBHOOK_SCOPE_TOO_WIDE';
  readonly messageKey = 'api.webhook_scope_too_wide';

  constructor(readonly problems: readonly { readonly eventType: string; readonly reason: 'UNKNOWN_EVENT' | 'NOT_IN_SCOPE' }[]) {
    super('the webhook subscription is too wide', problems.map((p) => ({ field: `/eventTypes/${p.eventType}`, code: p.reason, message: translate('api.webhook_scope_rule') })));
  }
}

/** 422 `WEBHOOK_SECRET_SHOWN_ONCE`: a replay of a request that created an endpoint; its secret is not shown again. */
export class WebhookSecretShownOnceError extends BusinessRuleError {
  readonly code = 'WEBHOOK_SECRET_SHOWN_ONCE';
  readonly messageKey = 'api.webhook_secret_shown_once';

  constructor() {
    super('the endpoint was created by an earlier request and its secret is shown once');
  }
}

registerMessages({
  'api.accounting_export_invalid': 'This accounting export cannot be made.',
  'api.accounting_export_rule': 'The export breaks this rule.',
});

/**
 * 422 `ACCOUNTING_EXPORT_INVALID`: every reason in `details[].code` (FR-API-012, A-442): `PERIOD_UNKNOWN`,
 * `PERIOD_NOT_LOCKED` (only a LOCKED or CLOSED period), `PERIOD_CHANGED` (reopened, relocked or closed while the export
 * was read: ask again), and, never expected, `UNBALANCED`, `DEBITS_DIFFER_FROM_TRIAL_BALANCE` or
 * `CREDITS_DIFFER_FROM_TRIAL_BALANCE` (the file did not tie to the trial balance, so nothing was stored).
 */
export class AccountingExportInvalidError extends BusinessRuleError {
  readonly code = 'ACCOUNTING_EXPORT_INVALID';
  readonly messageKey = 'api.accounting_export_invalid';

  constructor(readonly problems: readonly AccountingExportProblem[]) {
    super(`the accounting export is refused: ${problems.join(', ')}`, problems.map((code) => ({ field: '/periodId', code, message: translate('api.accounting_export_rule') })));
  }
}
