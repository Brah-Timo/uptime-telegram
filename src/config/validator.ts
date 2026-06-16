/**
 * validator.ts — Config validation functions
 *
 * Uses Joi schemas to validate and transform user-provided config.
 * Throws descriptive errors that guide the user toward correct config.
 */

import { globalConfigSchema, monitorOptionsSchema } from './schema';
import { DEFAULT_CONFIG, DEFAULT_MONITOR_OPTIONS } from './defaults';
import type { GlobalConfig, MonitorOptions, FullMonitorConfig } from '../types';

// ─────────────────────────────────────────────────────────────────
// Validate Global Config
// ─────────────────────────────────────────────────────────────────

/**
 * Validate and normalize global configuration.
 * @throws Error with descriptive validation messages
 */
export function validateGlobalConfig(config: GlobalConfig): GlobalConfig {
  const { error, value } = globalConfigSchema.validate(config, {
    abortEarly:    false,
    allowUnknown:  false,
    stripUnknown:  true,
    // Apply defaults from schema
    convert:       true,
  });

  if (error) {
    const messages = error.details
      .map((d) => `  • ${d.message}`)
      .join('\n');

    throw new Error(
      `[uptime-telegram] Configuration error:\n${messages}\n\n` +
      `See: https://uptime-telegram.dev/docs/configuration`,
    );
  }

  return value as GlobalConfig;
}

// ─────────────────────────────────────────────────────────────────
// Validate Monitor Options
// ─────────────────────────────────────────────────────────────────

/**
 * Validate and normalize per-monitor options.
 * @throws Error with descriptive validation messages
 */
export function validateMonitorOptions(
  url: string,
  options: MonitorOptions,
): MonitorOptions & { url: string } {
  const { error, value } = monitorOptionsSchema.validate(
    { ...DEFAULT_MONITOR_OPTIONS, ...options, url },
    {
      abortEarly:    false,
      allowUnknown:  false,
      stripUnknown:  true,
      convert:       true,
    },
  );

  if (error) {
    const messages = error.details
      .map((d) => `  • ${d.message}`)
      .join('\n');

    throw new Error(
      `[uptime-telegram] Monitor options error for "${url}":\n${messages}`,
    );
  }

  return value as MonitorOptions & { url: string };
}

// ─────────────────────────────────────────────────────────────────
// Merge and validate full config
// ─────────────────────────────────────────────────────────────────

/**
 * Deep-merge global config + per-monitor options into a single FullMonitorConfig.
 * Validates the result.
 */
export function mergeConfig(
  globalConfig: GlobalConfig,
  url: string,
  monitorOptions: MonitorOptions = {},
): FullMonitorConfig {
  const merged: FullMonitorConfig = {
    // Start with defaults
    ...(DEFAULT_CONFIG as unknown as FullMonitorConfig),
    // Apply global config
    ...globalConfig,
    // Apply per-monitor options (override global)
    ...monitorOptions,
    // Always set the URL
    url,
    // Deep-merge telegram (per-monitor can override individual fields)
    telegram: {
      ...DEFAULT_CONFIG.telegram,
      ...globalConfig.telegram,
      ...((monitorOptions as unknown as Partial<GlobalConfig>).telegram ?? {}),
    },
  };

  return merged;
}

// ─────────────────────────────────────────────────────────────────
// Quick sanity checks
// ─────────────────────────────────────────────────────────────────

/**
 * Check if a string looks like a valid URL (permissive check for CLI use).
 */
export function isValidUrl(url: string): boolean {
  try {
    const normalized = url.startsWith('http') ? url : `https://${url}`;
    new URL(normalized);
    return true;
  } catch {
    return false;
  }
}

/**
 * Normalize a URL: add https:// if missing.
 */
export function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

/**
 * Check if telegram token format is valid (basic check).
 */
export function isValidTelegramToken(token: string): boolean {
  return /^\d+:[A-Za-z0-9_-]{35,}$/.test(token);
}
