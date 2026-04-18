import { request } from 'https';
import { FibSSOError } from './error.js';

const AUTHORIZED_STATES = new Set(['AUTHORIZED', 'APPROVED']);

export class FibSSOService {
  constructor({ clientIdentifier, clientSecret, baseUrl }) {
    this._basicToken = Buffer.from(`${clientIdentifier}:${clientSecret}`).toString('base64');
    this._baseUrl = baseUrl;
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  /**
   * Initiate an SSO session.
   * Returns a QR code and app links for the user to scan/tap in the FIB app.
   *
   * @returns {Promise<InitiateSSOResponse>}
   */
  async initiate() {
    return this._request('POST', '/external/v1/sso');
  }

  /**
   * Get the authorization status and user details for an SSO session.
   * Poll this after initiate() until the user has approved or rejected.
   *
   * @param {string} ssoAuthorizationCode - The code returned by initiate()
   * @returns {Promise<UserDetails>}
   */
  async getUserDetails(ssoAuthorizationCode) {
    this._requireValue(ssoAuthorizationCode, 'ssoAuthorizationCode');
    return this._request('GET', `/external/v1/sso/${ssoAuthorizationCode}/details`);
  }

  /**
   * Convenience helper: poll getUserDetails() until the user approves (returns
   * user fields) or the timeout is exceeded.
   *
   * @param {string} ssoAuthorizationCode
   * @param {object} [options]
   * @param {number} [options.intervalMs=3000]   - Polling interval in ms
   * @param {number} [options.timeoutMs=300000]  - Max wait time in ms (default: 5 min)
   * @returns {Promise<UserDetails>}
   */
  async waitForAuthorization(ssoAuthorizationCode, { intervalMs = 3000, timeoutMs = 300_000 } = {}) {
    this._requireValue(ssoAuthorizationCode, 'ssoAuthorizationCode');

    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
      try {
        const details = await this.getUserDetails(ssoAuthorizationCode);
        // A non-empty response with at least one user field means the user approved
        if (details && Object.keys(details).length > 0) return details;
      } catch (err) {
        // 404 / 202 means user hasn't acted yet — keep polling
        if (err instanceof FibSSOError && (err.statusCode === 404 || err.statusCode === 202)) {
          await this._sleep(intervalMs);
          continue;
        }
        throw err;
      }
      await this._sleep(intervalMs);
    }

    throw new Error(
      `[FibSSO] Timed out waiting for user to authorize SSO session ${ssoAuthorizationCode}.`,
    );
  }

  // ─── Internals ──────────────────────────────────────────────────────────────

  async _request(method, path) {
    const url = new URL(path, this._baseUrl);

    const headers = {
      Authorization: `Basic ${this._basicToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    return new Promise((resolve, reject) => {
      const req = request(
        { hostname: url.hostname, path: url.pathname + url.search, method, headers },
        (res) => {
          let raw = '';
          res.on('data', (chunk) => (raw += chunk));
          res.on('end', () => {
            if (!raw || res.statusCode === 204) return resolve(null);
            try {
              const parsed = JSON.parse(raw);
              if (res.statusCode >= 400) {
                return reject(
                  new FibSSOError(
                    parsed.message || parsed.error || `Request failed with status ${res.statusCode}`,
                    res.statusCode,
                    parsed,
                  ),
                );
              }
              resolve(parsed);
            } catch {
              reject(new Error(`[FibSSO] Failed to parse response: ${raw}`));
            }
          });
        },
      );
      req.on('error', reject);
      req.end();
    });
  }

  _requireValue(value, name) {
    if (!value || typeof value !== 'string') {
      throw new Error(`[FibSSO] ${name} must be a non-empty string.`);
    }
  }

  _sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }
}

/**
 * @typedef {object} InitiateSSOResponse
 * @property {string}      ssoAuthorizationCode - Pass to getUserDetails() / waitForAuthorization()
 * @property {string}      qrCode               - Base64 PNG data URI — render as <img src={qrCode} />
 * @property {string}      validUntil            - ISO-8601 expiry of the QR code
 * @property {string|null} redirectionUrl        - Pre-configured redirect URI (may be null)
 * @property {string}      personalAppLink       - Deep-link for FIB Personal app
 * @property {string}      businessAppLink       - Deep-link for FIB Business app
 * @property {string}      corporateAppLink      - Deep-link for FIB Corporate app
 */

/**
 * @typedef {object} UserDetails
 * @property {string} [name]
 * @property {string} [iban]
 * @property {string} [dateOfBirth]   - ISO date string, e.g. "1989-03-17"
 * @property {string} [phoneNumber]   - E.164 format, e.g. "+9647729387829"
 * @property {string} [Gender]        - "MALE" | "FEMALE"
 */