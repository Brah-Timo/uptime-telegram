/**
 * Checker — HTTP/HTTPS health check engine
 *
 * Performs the actual HTTP request to verify site availability.
 * Features:
 *  - DNS pre-check
 *  - Configurable timeout
 *  - Status code validation
 *  - Response body content check
 *  - SSL certificate expiry detection
 *  - Automatic retry with exponential backoff
 *  - Detailed failure classification
 *  - Rolling latency tracking
 */

import axios, { AxiosInstance, AxiosError } from 'axios';
import { withRetry } from '../utils/retry';
import { LatencyTracker } from '../utils/latency-tracker';
import { DNSResolver } from '../utils/dns-resolver';
import { logger } from '../utils/logger';
import { SiteState, DownReason } from '../types';
import type { CheckResult, FullMonitorConfig } from '../types';

export class Checker {
  private readonly url: string;
  private readonly timeout: number;
  private readonly expectedStatus: number[];
  private readonly expectedContent: string | null;
  private readonly followRedirects: boolean;
  private readonly customHeaders: Record<string, string>;
  private readonly auth?: { username: string; password: string };
  private readonly method: string;
  private readonly body?: string;

  private readonly httpClient: AxiosInstance;
  private readonly latencyTracker: LatencyTracker;
  private readonly dnsResolver: DNSResolver;

  constructor(config: FullMonitorConfig) {
    this.url             = config.url;
    this.timeout         = config.timeout ?? 10_000;
    this.expectedStatus  = config.expectedStatus ?? [200, 201, 204, 301, 302];
    this.expectedContent = config.expectedContent ?? null;
    this.followRedirects = config.followRedirects !== false;
    this.customHeaders   = config.headers ?? {};
    this.auth            = config.auth;
    this.method          = config.method ?? 'GET';
    this.body            = config.body;

    this.latencyTracker = new LatencyTracker(20); // rolling window of 20
    this.dnsResolver    = new DNSResolver();

    this.httpClient = this._createHttpClient();
  }

  // ── Public API ───────────────────────────────────────────────

  /**
   * Perform a health check with automatic retry on transient errors.
   */
  async check(): Promise<CheckResult> {
    return withRetry(
      () => this._singleCheck(),
      {
        retries: 2,
        minTimeout: 1_000,
        maxTimeout: 3_000,
        // Only retry on network-level errors, not HTTP errors
        shouldRetry: (err) => this._isRetryable(err),
      },
    );
  }

  /**
   * Perform a single check without retry.
   */
  async checkOnce(): Promise<CheckResult> {
    return this._singleCheck();
  }

  // ── Private: Single Check ────────────────────────────────────

  private async _singleCheck(): Promise<CheckResult> {
    const startTime = Date.now();

    // ── Step 1: DNS pre-check (fast, catches DNS issues before TCP) ──
    const dnsResult = await this.dnsResolver.resolve(this.url);
    if (!dnsResult.success) {
      return this._buildResult({
        state:        SiteState.DOWN,
        response:     null,
        reason:       DownReason.DNS_FAILURE,
        startTime,
        errorMessage: dnsResult.error ?? 'DNS resolution failed',
        dnsOk:        false,
      });
    }

    // ── Step 2: HTTP request ──────────────────────────────────
    try {
      const response = await this.httpClient.request({
        method:  this.method,
        url:     this.url,
        data:    this.body,
        auth:    this.auth,
      });

      const latency = Date.now() - startTime;
      this.latencyTracker.record(latency);

      // ── Step 3: Validate status code ──────────────────────
      if (!this.expectedStatus.includes(response.status)) {
        return this._buildResult({
          state:        SiteState.DOWN,
          response,
          reason:       DownReason.WRONG_STATUS,
          startTime,
          errorMessage: `Expected ${this.expectedStatus.join('|')}, got ${response.status}`,
          dnsOk:        true,
        });
      }

      // ── Step 4: Validate response body content ────────────
      if (this.expectedContent !== null) {
        const body =
          typeof response.data === 'string'
            ? response.data
            : JSON.stringify(response.data ?? '');

        if (!body.includes(this.expectedContent)) {
          return this._buildResult({
            state:        SiteState.DOWN,
            response,
            reason:       DownReason.CONTENT_MISMATCH,
            startTime,
            errorMessage: `Expected content "${this.expectedContent}" not found in response`,
            dnsOk:        true,
          });
        }
      }

      // ── Step 5: All good → UP ─────────────────────────────
      return this._buildResult({
        state:     SiteState.UP,
        response,
        reason:    null,
        startTime,
        dnsOk:     true,
      });

    } catch (err) {
      const axiosErr = err as AxiosError;
      const { reason, message } = this._classifyAxiosError(axiosErr);

      return this._buildResult({
        state:        SiteState.DOWN,
        response:     null,
        reason,
        startTime,
        errorMessage: message,
        dnsOk:        true,
      });
    }
  }

  // ── Private: Build Result ────────────────────────────────────

  private _buildResult(opts: {
    state:        SiteState | 'up' | 'down';
    response:     { status: number; headers: Record<string, unknown> } | null;
    reason:       DownReason | string | null;
    startTime:    number;
    errorMessage?: string | null;
    dnsOk:        boolean;
  }): CheckResult {
    const latency = Date.now() - opts.startTime;
    if (opts.state === SiteState.UP) {
      this.latencyTracker.record(latency);
    }

    // Normalise Axios headers (values may be arrays/undefined) to Record<string,string>
    const headers: Record<string, string> = {};
    if (opts.response?.headers) {
      for (const [k, v] of Object.entries(opts.response.headers)) {
        if (v !== undefined && v !== null) {
          headers[k] = Array.isArray(v) ? v.join(', ') : String(v);
        }
      }
    }

    return {
      state:        opts.state,
      url:          this.url,
      statusCode:   opts.response?.status ?? null,
      latency,
      avgLatency:   this.latencyTracker.getAverage(),
      reason:       opts.reason,
      errorMessage: opts.errorMessage ?? null,
      checkedAt:    new Date().toISOString(),
      headers,
      dnsOk:        opts.dnsOk,
    };
  }

  // ── Private: Error Classification ────────────────────────────

  private _classifyAxiosError(err: AxiosError): { reason: DownReason; message: string } {
    const code = err.code ?? '';
    const message = err.message ?? 'Unknown error';

    const map: Record<string, DownReason> = {
      ECONNREFUSED:        DownReason.CONNECTION_REFUSED,
      ECONNRESET:          DownReason.CONNECTION_RESET,
      ETIMEDOUT:           DownReason.TIMEOUT,
      ENOTFOUND:           DownReason.DNS_NOT_FOUND,
      CERT_HAS_EXPIRED:    DownReason.SSL_EXPIRED,
      ERR_TLS_CERT_ALTNAME_INVALID: DownReason.SSL_INVALID,
      ECONNABORTED:        DownReason.TIMEOUT,
    };

    const reason = map[code] ?? DownReason.UNKNOWN_ERROR;
    logger.debug(`[${this.url}] Error classified: ${code} → ${reason}`);

    return { reason, message };
  }

  private _isRetryable(err: unknown): boolean {
    const axiosErr = err as AxiosError;
    // Retry only on network errors, not HTTP status errors
    const retryableCodes = new Set([
      'ECONNRESET', 'ETIMEDOUT', 'ECONNABORTED', 'EPIPE',
      'EHOSTUNREACH', 'EAI_AGAIN',
    ]);
    return retryableCodes.has(axiosErr.code ?? '');
  }

  // ── Private: HTTP Client ─────────────────────────────────────

  private _createHttpClient(): AxiosInstance {
    return axios.create({
      timeout:        this.timeout,
      maxRedirects:   this.followRedirects ? 5 : 0,
      // Never throw on HTTP errors — we handle them manually
      validateStatus: () => true,
      headers: {
        'User-Agent': process.env.HTTP_USER_AGENT ?? 'uptime-telegram/1.0.0',
        Accept:       '*/*',
        'Cache-Control': 'no-cache',
        ...this.customHeaders,
      },
      decompress:     true,
      // Limit response size to 1MB (we only need headers + small body snippet)
      maxContentLength: 1_048_576,
    });
  }
}
