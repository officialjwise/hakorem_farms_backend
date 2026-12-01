import { BusinessRuleError } from '../../../platform/errors/api-error';
import { registerMessages } from '../../../platform/i18n/messages';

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
