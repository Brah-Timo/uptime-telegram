/**
 * Test fixtures — Mock HTTP responses and check results
 */

import { SiteState, DownReason } from '../../src/types';
import type { CheckResult } from '../../src/types';

export const MOCK_URL = 'https://test-site.example.com';

export function makeCheckResult(overrides: Partial<CheckResult> = {}): CheckResult {
  return {
    state:        SiteState.UP,
    url:          MOCK_URL,
    statusCode:   200,
    latency:      123,
    avgLatency:   115,
    reason:       null,
    errorMessage: null,
    checkedAt:    new Date().toISOString(),
    headers:      { 'content-type': 'text/html' },
    dnsOk:        true,
    ...overrides,
  };
}

export const MOCK_UP_RESULT = makeCheckResult();

export const MOCK_DOWN_RESULT = makeCheckResult({
  state:        SiteState.DOWN,
  statusCode:   500,
  latency:      8000,
  reason:       DownReason.WRONG_STATUS,
  errorMessage: 'Expected 200, got 500',
});

export const MOCK_TIMEOUT_RESULT = makeCheckResult({
  state:        SiteState.DOWN,
  statusCode:   null,
  latency:      10000,
  reason:       DownReason.TIMEOUT,
  errorMessage: 'Request timed out',
  dnsOk:        true,
});

export const MOCK_DNS_RESULT = makeCheckResult({
  state:        SiteState.DOWN,
  statusCode:   null,
  latency:      50,
  reason:       DownReason.DNS_FAILURE,
  errorMessage: 'DNS resolution failed',
  dnsOk:        false,
});

export const MOCK_CONFIGS = {
  minimal: {
    url: MOCK_URL,
    telegram: {
      token:  '7123456789:AABBccddEEFFggHHiiJJkkLLmmNNoo11223344',
      chatId: '123456789',
    },
    check:            '60s',
    timeout:          10000,
    failureThreshold: 2,
    recoveryThreshold: 1,
    expectedStatus:   [200, 201, 204, 301, 302, 307, 308],
    expectedContent:  null,
    followRedirects:  true,
    headers:          {},
    method:           'GET' as const,
    call:             false,
    sms:              false,
    callRepeat:       3,
    callRepeatInterval: 60000,
  },
};
