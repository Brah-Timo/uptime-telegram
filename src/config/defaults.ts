/**
 * defaults.ts — Factory default configuration values
 *
 * These are the "sensible defaults" applied before any user config.
 * User config overrides these values via deep merge.
 */

import { StorageBackend, LogLevel } from '../types';
import type { GlobalConfig, MonitorOptions } from '../types';

// ─────────────────────────────────────────────────────────────────
// DEFAULT MONITOR OPTIONS
// ─────────────────────────────────────────────────────────────────

export const DEFAULT_MONITOR_OPTIONS: Required<
  Omit<MonitorOptions, 'url' | 'auth' | 'body'>
> & Pick<MonitorOptions, 'auth' | 'body'> = {
  check:              '60s',
  call:               false,
  sms:                false,
  timeout:            10_000,       // 10 seconds
  failureThreshold:   2,            // 2 consecutive failures → alert
  recoveryThreshold:  1,            // 1 success → recovered
  expectedStatus:     [200, 201, 204, 301, 302, 307, 308],
  expectedContent:    null as unknown as string,
  followRedirects:    true,
  headers:            {},
  method:             'GET',
  auth:               undefined,
  body:               undefined,
};

// ─────────────────────────────────────────────────────────────────
// DEFAULT GLOBAL CONFIG
// ─────────────────────────────────────────────────────────────────

export const DEFAULT_CONFIG: Partial<GlobalConfig> & {
  telegram: { token: string; chatId: string };
} = {
  // telegram is required — no defaults for token/chatId
  // but we provide shape defaults
  telegram: {
    token:           '',
    chatId:          '',
    silent:          false,
  },

  // Voice call defaults
  callRepeat:         3,
  callRepeatInterval: 60_000,  // 1 minute between repeats

  // Storage defaults
  storage: {
    backend:   StorageBackend.MEMORY,
  },

  // Logging defaults
  logging: {
    level:   LogLevel.INFO,
    toFile:  false,
  },

  // Dashboard defaults
  dashboard: {
    enabled:  false,
    port:     3001,
    host:     '0.0.0.0',
  },
};

// ─────────────────────────────────────────────────────────────────
// ENVIRONMENT VARIABLE DEFAULTS
// ─────────────────────────────────────────────────────────────────

/**
 * Build a GlobalConfig from environment variables.
 * Useful for zero-code CLI startup.
 */
export function buildConfigFromEnv(): Partial<GlobalConfig> {
  const config: Partial<GlobalConfig> = {};

  // Telegram
  if (process.env.TELEGRAM_BOT_TOKEN) {
    config.telegram = {
      token:  process.env.TELEGRAM_BOT_TOKEN,
      chatId: process.env.TELEGRAM_CHAT_ID ?? '',
      silent: process.env.TELEGRAM_SILENT === 'true',
    };
  }

  // TTS API key
  if (process.env.GOOGLE_TTS_API_KEY) {
    config.ttsApiKey = process.env.GOOGLE_TTS_API_KEY;
  }

  // Call repeat
  if (process.env.CALL_REPEAT_TIMES) {
    config.callRepeat = parseInt(process.env.CALL_REPEAT_TIMES, 10);
  }
  if (process.env.CALL_REPEAT_INTERVAL) {
    config.callRepeatInterval = parseInt(process.env.CALL_REPEAT_INTERVAL, 10);
  }

  // SMS via Twilio
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    config.sms = {
      accountSid: process.env.TWILIO_ACCOUNT_SID,
      authToken:  process.env.TWILIO_AUTH_TOKEN,
      from:       process.env.TWILIO_FROM_NUMBER ?? '',
      to:         process.env.ALERT_SMS_TO ?? '',
    };
  }

  // Storage
  const storageBackend = process.env.STORAGE_BACKEND as StorageBackend | undefined;
  if (storageBackend) {
    config.storage = {
      backend:   storageBackend,
      filePath:  process.env.STORAGE_FILE_PATH,
      redisUrl:  process.env.REDIS_URL,
    };
  }

  // Logging
  const logLevel = process.env.LOG_LEVEL as LogLevel | undefined;
  if (logLevel) {
    config.logging = {
      level:    logLevel,
      toFile:   process.env.LOG_TO_FILE === 'true',
      filePath: process.env.LOG_FILE_PATH,
    };
  }

  // Dashboard
  if (process.env.DASHBOARD_ENABLED === 'true') {
    config.dashboard = {
      enabled:  true,
      port:     parseInt(process.env.DASHBOARD_PORT ?? '3001', 10),
      host:     process.env.DASHBOARD_HOST ?? '0.0.0.0',
      username: process.env.DASHBOARD_USERNAME,
      password: process.env.DASHBOARD_PASSWORD,
    };
  }

  return config;
}

/**
 * Build MonitorOptions from environment variables.
 */
export function buildMonitorOptionsFromEnv(): Partial<MonitorOptions> {
  return {
    check:             process.env.DEFAULT_CHECK_INTERVAL ?? '60s',
    timeout:           parseInt(process.env.DEFAULT_TIMEOUT ?? '10000', 10),
    failureThreshold:  parseInt(process.env.DEFAULT_FAILURE_THRESHOLD ?? '2', 10),
    recoveryThreshold: parseInt(process.env.DEFAULT_RECOVERY_THRESHOLD ?? '1', 10),
  };
}
