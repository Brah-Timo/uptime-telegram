/**
 * retry — Exponential backoff retry utility
 *
 * Wraps any async function with configurable retry logic.
 * Uses exponential backoff with jitter to avoid thundering herd.
 */

import { logger } from './logger';

export interface RetryOptions {
  /** Number of retry attempts (default: 2) */
  retries?: number;
  /** Initial delay in ms (default: 1000) */
  minTimeout?: number;
  /** Maximum delay in ms (default: 5000) */
  maxTimeout?: number;
  /** Exponential factor (default: 2) */
  factor?: number;
  /** Predicate: return true to retry, false to abort immediately */
  shouldRetry?: (err: unknown) => boolean;
  /** Called before each retry with the error and attempt number */
  onRetry?: (err: unknown, attempt: number) => void;
}

/**
 * Execute an async function with automatic retry on failure.
 *
 * @example
 * const result = await withRetry(
 *   () => fetch('https://api.example.com'),
 *   { retries: 3, minTimeout: 500 }
 * );
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const {
    retries      = 2,
    minTimeout   = 1_000,
    maxTimeout   = 5_000,
    factor       = 2,
    shouldRetry  = () => true,
    onRetry,
  } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;

      // Don't retry on the last attempt
      if (attempt === retries) break;

      // Check if we should retry at all
      if (!shouldRetry(err)) {
        logger.debug(`Retry aborted by shouldRetry predicate on attempt ${attempt + 1}`);
        throw err;
      }

      // Calculate delay: min * factor^attempt + jitter
      const baseDelay = Math.min(minTimeout * Math.pow(factor, attempt), maxTimeout);
      const jitter    = Math.random() * baseDelay * 0.1; // ±10% jitter
      const delay     = Math.round(baseDelay + jitter);

      logger.debug(`Retry attempt ${attempt + 1}/${retries} in ${delay}ms...`);

      if (onRetry) {
        onRetry(err, attempt + 1);
      }

      await sleep(delay);
    }
  }

  throw lastError;
}

/**
 * Simple promise-based sleep.
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Attempt an async function once, catching any error and returning null.
 * Useful for optional operations that shouldn't fail the main flow.
 */
export async function attempt<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch {
    return null;
  }
}
