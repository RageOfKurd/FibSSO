import { FibSSOService } from './sso.js';

const ENVIRONMENTS = {
  stage: 'https://fib-stage.fib.iq',
  production: 'https://fib.prod.fib.iq',
};

export class FibSSO {
  /**
   * Create a new FibSSO SDK instance.
   *
   * ⚠️  SSO uses HTTP Basic Auth (not OAuth2).
   *     Use clientIdentifier + clientSecret, NOT clientId.
   *
   * @param {object} config
   * @param {string} config.clientIdentifier                      - Your FIB client_identifier
   * @param {string} config.clientSecret                         - Your FIB client_secret
   * @param {'stage'|'production'} [config.environment='stage']  - Target environment
   */
  constructor({ clientIdentifier, clientSecret, environment = 'stage' } = {}) {
    if (!clientIdentifier || !clientSecret) {
      throw new Error('[FibSSO] clientIdentifier and clientSecret are required.');
    }
    if (!ENVIRONMENTS[environment]) {
      throw new Error(
        `[FibSSO] Unknown environment "${environment}". Use "stage" or "production".`,
      );
    }

    const baseUrl = ENVIRONMENTS[environment];
    const service = new FibSSOService({ clientIdentifier, clientSecret, baseUrl });

    this.initiateSSO          = service.initiate.bind(service);
    this.getUserDetails       = service.getUserDetails.bind(service);
    this.waitForAuthorization = service.waitForAuthorization.bind(service);
  }
}