/**
 * format.ts — Shared formatting utilities
 *
 * Used by notifiers, dashboard, and CLI to format data consistently.
 */

/**
 * Format milliseconds into a human-readable duration string.
 * @example formatDuration(90000) → '1m 30s'
 */
export function formatDuration(ms: number): string {
  if (ms <= 0) return '0s';
  if (ms < 1_000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1_000).toFixed(1)}s`;
  if (ms < 3_600_000) {
    const m = Math.floor(ms / 60_000);
    const s = Math.floor((ms % 60_000) / 1_000);
    return s > 0 ? `${m}m ${s}s` : `${m}m`;
  }
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

/**
 * Format a Date to a locale string in a given timezone.
 * Falls back to UTC if timezone is invalid.
 */
export function formatDate(
  date: Date,
  timezone: string = 'UTC',
  locale: string = 'en-US',
): string {
  try {
    return date.toLocaleString(locale, {
      timeZone:   timezone,
      year:       'numeric',
      month:      '2-digit',
      day:        '2-digit',
      hour:       '2-digit',
      minute:     '2-digit',
      second:     '2-digit',
      hour12:     false,
    });
  } catch {
    return date.toISOString();
  }
}

/**
 * Format a latency number with color indicator.
 * Returns a string like '245ms (good)' or '3200ms (slow)'
 */
export function formatLatency(ms: number): string {
  if (ms < 500)   return `${ms}ms ⚡`;
  if (ms < 1_500) return `${ms}ms ✅`;
  if (ms < 3_000) return `${ms}ms ⚠️`;
  return `${ms}ms 🐢`;
}

/**
 * Truncate a string to a max length with ellipsis.
 */
export function truncate(str: string, maxLength: number = 50): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + '...';
}

/**
 * Escape MarkdownV2 special characters for Telegram messages.
 * Required by Telegram Bot API when using parse_mode: 'MarkdownV2'
 */
export function escapeTelegramMarkdown(text: string): string {
  if (!text) return '';
  // Telegram MarkdownV2 reserved characters
  return String(text).replace(/[_*[\]()~`>#+=|{}.!\-\\]/g, '\\$&');
}

/**
 * Format a URL for display — strips the scheme for brevity.
 * @example displayUrl('https://myapp.com/health') → 'myapp.com/health'
 */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, '');
}

/**
 * Build a status badge string.
 */
export function statusBadge(state: string): string {
  const badges: Record<string, string> = {
    up:         '🟢 UP',
    down:       '🔴 DOWN',
    recovering: '🟡 RECOVERING',
    unknown:    '⚪ UNKNOWN',
  };
  return badges[state.toLowerCase()] ?? `⚪ ${state.toUpperCase()}`;
}

/**
 * Format an uptime percentage with color indicator.
 */
export function formatUptime(pct: string | number): string {
  const n = typeof pct === 'string' ? parseFloat(pct) : pct;
  if (n >= 99.9)  return `${n}% 🏆`;
  if (n >= 99.0)  return `${n}% ✅`;
  if (n >= 95.0)  return `${n}% ⚠️`;
  return `${n}% 🔴`;
}
