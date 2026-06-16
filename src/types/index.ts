/**
 * uptime-telegram — Complete TypeScript Type Definitions
 * All interfaces, types, and enums used throughout the package.
 */

// ═══════════════════════════════════════════════════════════════
// ENUMS
// ═══════════════════════════════════════════════════════════════

export enum SiteState {
  UP = 'up',
  DOWN = 'down',
  RECOVERING = 'recovering',
  UNKNOWN = 'unknown',
}

export enum DownReason {
  WRONG_STATUS = 'WRONG_STATUS',
  CONTENT_MISMATCH = 'CONTENT_MISMATCH',
  TIMEOUT = 'TIMEOUT',
  CONNECTION_REFUSED = 'CONNECTION_REFUSED',
  CONNECTION_RESET = 'CONNECTION_RESET',
  DNS_FAILURE = 'DNS_FAILURE',
  DNS_NOT_FOUND = 'DNS_NOT_FOUND',
  SSL_EXPIRED = 'SSL_EXPIRED',
  SSL_INVALID = 'SSL_INVALID',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

export enum StorageBackend {
  MEMORY = 'memory',
  FILE = 'file',
  REDIS = 'redis',
}

export enum LogLevel {
  ERROR = 'error',
  WARN = 'warn',
  INFO = 'info',
  DEBUG = 'debug',
  VERBOSE = 'verbose',
}

// ═══════════════════════════════════════════════════════════════
// TELEGRAM CONFIGURATION
// ═══════════════════════════════════════════════════════════════

export interface TelegramConfig {
  /** Bot token from @BotFather */
  token: string;
  /** Chat ID, Group ID, or Channel ID */
  chatId: string | number;
  /** Optional: Custom message template for down alerts */
  downTemplate?: string;
  /** Optional: Custom message template for recovery alerts */
  recoveryTemplate?: string;
  /** Silent notification (no sound on mobile) — default false */
  silent?: boolean;
}

// ═══════════════════════════════════════════════════════════════
// SMS CONFIGURATION
// ═══════════════════════════════════════════════════════════════

export interface SMSConfig {
  accountSid: string;
  authToken: string;
  /** Twilio phone number (e.g., +15551234567) */
  from: string;
  /** Recipient phone number */
  to: string | string[];
  /** Custom SMS template */
  template?: string;
}

// ═══════════════════════════════════════════════════════════════
// STORAGE CONFIGURATION
// ═══════════════════════════════════════════════════════════════

export interface StorageConfig {
  backend: StorageBackend | 'memory' | 'file' | 'redis';
  /** Path to JSON file (for 'file' backend) */
  filePath?: string;
  /** Redis connection URL (for 'redis' backend) */
  redisUrl?: string;
  /** Redis key prefix */
  redisPrefix?: string;
}

// ═══════════════════════════════════════════════════════════════
// LOGGING CONFIGURATION
// ═══════════════════════════════════════════════════════════════

export interface LoggingConfig {
  level: LogLevel | 'error' | 'warn' | 'info' | 'debug' | 'verbose';
  /** Enable file logging */
  toFile?: boolean;
  /** Log file path */
  filePath?: string;
  /** Maximum log file size (e.g., '20m') */
  maxSize?: string;
  /** Maximum number of log files to keep */
  maxFiles?: number;
  /** Silent mode — suppress all console output */
  silent?: boolean;
}

// ═══════════════════════════════════════════════════════════════
// DASHBOARD CONFIGURATION
// ═══════════════════════════════════════════════════════════════

export interface DashboardConfig {
  enabled: boolean;
  port?: number;
  host?: string;
  /** Basic auth username */
  username?: string;
  /** Basic auth password */
  password?: string;
  /** CORS allowed origins */
  cors?: string[];
}

// ═══════════════════════════════════════════════════════════════
// GLOBAL CONFIGURATION
// ═══════════════════════════════════════════════════════════════

export interface GlobalConfig {
  /** Telegram bot configuration (required) */
  telegram: TelegramConfig;
  /** SMS fallback via Twilio. Pass true/false to enable/disable, or full SMSConfig object */
  sms?: boolean | SMSConfig;
  /** Google TTS API key for voice alerts */
  ttsApiKey?: string;
  /** How many times to repeat voice alert */
  callRepeat?: number;
  /** ms between repeated voice alerts */
  callRepeatInterval?: number;
  /** Storage backend configuration */
  storage?: StorageConfig;
  /** Logging configuration */
  logging?: LoggingConfig;
  /** Web dashboard configuration */
  dashboard?: DashboardConfig;
}

// ═══════════════════════════════════════════════════════════════
// PER-MONITOR OPTIONS
// ═══════════════════════════════════════════════════════════════

export interface MonitorOptions {
  /** URL to monitor */
  url?: string;
  /** Check interval: '10s' | '1m' | 30000 (ms) */
  check?: string | number;
  /** Enable Telegram voice alert on down */
  call?: boolean;
  /** Enable SMS alert on down — pass true/false, or full SMSConfig object */
  sms?: boolean | SMSConfig;
  /** HTTP request timeout in ms (default: 10000) */
  timeout?: number;
  /** Consecutive failures before triggering alert (default: 2) */
  failureThreshold?: number;
  /** Consecutive successes before marking recovered (default: 1) */
  recoveryThreshold?: number;
  /** Valid HTTP status codes (default: [200, 201, 204, 301, 302]) */
  expectedStatus?: number[];
  /** String that MUST exist in response body (null disables check) */
  expectedContent?: string | null;
  /** Follow HTTP redirects (default: true) */
  followRedirects?: boolean;
  /** Custom HTTP headers to send with each check */
  headers?: Record<string, string>;
  /** HTTP Basic Auth */
  auth?: {
    username: string;
    password: string;
  };
  /** HTTP method (default: 'GET') */
  method?: 'GET' | 'HEAD' | 'POST';
  /** Request body for POST checks */
  body?: string;
}

/** Merged config: GlobalConfig + MonitorOptions + url */
export type FullMonitorConfig = GlobalConfig & MonitorOptions & { url: string };

// ═══════════════════════════════════════════════════════════════
// CHECK RESULT
// ═══════════════════════════════════════════════════════════════

export interface CheckResult {
  /** 'up' or 'down' */
  state: SiteState | 'up' | 'down';
  /** The URL that was checked */
  url: string;
  /** HTTP status code received (null if no response) */
  statusCode: number | null;
  /** Round-trip latency in milliseconds */
  latency: number;
  /** Rolling average latency */
  avgLatency: number;
  /** Reason for failure (null if up) */
  reason: DownReason | string | null;
  /** Raw error message */
  errorMessage: string | null;
  /** ISO timestamp of check */
  checkedAt: string;
  /** Response headers */
  headers: Record<string, string>;
  /** Whether DNS resolved successfully */
  dnsOk: boolean;
  /** SSL certificate expiry info */
  sslExpiry?: {
    valid: boolean;
    daysUntilExpiry: number;
    expiresAt: string;
  };
}

// ═══════════════════════════════════════════════════════════════
// STATE CHANGE
// ═══════════════════════════════════════════════════════════════

export interface StateChange {
  from: SiteState | 'up' | 'down';
  to: SiteState | 'up' | 'down';
  incident?: Incident;
  downtimeDuration?: number;
}

// ═══════════════════════════════════════════════════════════════
// INCIDENT
// ═══════════════════════════════════════════════════════════════

export interface Incident {
  id: number;
  url: string;
  startedAt: Date;
  endedAt: Date | null;
  /** Duration in ms (null if ongoing) */
  duration: number | null;
  reason: string | null;
  /** Status code at time of incident */
  statusCode: number | null;
}

// ═══════════════════════════════════════════════════════════════
// MONITOR STATUS (returned by .getStatus())
// ═══════════════════════════════════════════════════════════════

export interface MonitorStatus {
  url: string;
  isRunning: boolean;
  state: SiteState | 'up' | 'down' | 'unknown';
  /** e.g., '99.987' */
  uptime: string;
  lastCheck: CheckResult | null;
  startedAt: Date | null;
  totalChecks: number;
  incidents: Incident[];
  /** Current consecutive failure count */
  consecutiveFails: number;
  /** Average latency in ms */
  avgLatency: number;
}

// ═══════════════════════════════════════════════════════════════
// NOTIFIER INTERFACE
// ═══════════════════════════════════════════════════════════════

export type NotifierEvent = 'down' | 'recovery' | 'check';

export interface NotificationPayload {
  url: string;
  result: CheckResult;
  stateChange?: StateChange;
  incident?: Incident;
  config: FullMonitorConfig;
}

export interface INotifier {
  name: string;
  send(event: NotifierEvent, payload: NotificationPayload): Promise<void>;
}

// ═══════════════════════════════════════════════════════════════
// STORAGE INTERFACE
// ═══════════════════════════════════════════════════════════════

export interface IStorage {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
  has(key: string): Promise<boolean>;
  keys(): Promise<string[]>;
  clear(): Promise<void>;
}

// ═══════════════════════════════════════════════════════════════
// EVENTS
// ═══════════════════════════════════════════════════════════════

export interface MonitorEvents {
  started: (data: { url: string; at: Date }) => void;
  stopped: (data: { url: string }) => void;
  check: (data: { url: string; result: CheckResult; stateChange: StateChange | null }) => void;
  down: (data: { url: string; result: CheckResult; incident: Incident }) => void;
  up: (data: { url: string; result: CheckResult; downtimeDuration: number | null }) => void;
  incident: (incident: Incident) => void;
  error: (error: Error) => void;
}
