/**
 * API's public door (MODULE_BOUNDARIES, API card). No other module imports API: it answers HTTP. The module and its
 * service are exported for the application's wiring, the seed and the tests.
 */
export { ApiModule } from './api.module';
export { Integrations, type ApiCredentialSecretView, type ApiCredentialView, type IntegrationView } from './application/integrations';
