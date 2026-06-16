/**
 * DNSResolver — Async DNS lookup utility
 *
 * Pre-checks DNS resolution before making HTTP requests.
 * This allows us to distinguish DNS failures from HTTP failures,
 * giving more accurate error classification in alerts.
 */

import dns from 'dns';
import { URL } from 'url';
import { promisify } from 'util';

const lookup = promisify(dns.lookup);

interface DNSResult {
  success: boolean;
  hostname: string;
  address?: string;
  family?: number;
  error?: string;
  durationMs: number;
}

export class DNSResolver {
  private readonly _cache: Map<string, { address: string; expiresAt: number }> = new Map();
  private readonly _cacheTtlMs: number;

  constructor(cacheTtlMs: number = 30_000) {
    // Cache DNS results for 30s by default to avoid hammering DNS
    this._cacheTtlMs = cacheTtlMs;
  }

  /**
   * Resolve the hostname from a URL.
   * Returns cached result if available and not expired.
   */
  async resolve(urlString: string): Promise<DNSResult> {
    const start = Date.now();
    let hostname: string;

    try {
      hostname = new URL(urlString).hostname;
    } catch {
      return {
        success:    false,
        hostname:   urlString,
        error:      'Invalid URL format',
        durationMs: Date.now() - start,
      };
    }

    // Check cache
    const cached = this._cache.get(hostname);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        success:    true,
        hostname,
        address:    cached.address,
        durationMs: Date.now() - start,
      };
    }

    // Perform actual DNS lookup
    try {
      const result = await lookup(hostname);
      const durationMs = Date.now() - start;

      // Cache the result
      this._cache.set(hostname, {
        address:   result.address,
        expiresAt: Date.now() + this._cacheTtlMs,
      });

      return {
        success: true,
        hostname,
        address: result.address,
        family:  result.family,
        durationMs,
      };
    } catch (err) {
      const error = (err as NodeJS.ErrnoException).message ?? 'DNS lookup failed';
      return {
        success:    false,
        hostname,
        error,
        durationMs: Date.now() - start,
      };
    }
  }

  /**
   * Clear the DNS cache (useful for testing).
   */
  clearCache(): void {
    this._cache.clear();
  }

  /**
   * Number of cached entries.
   */
  get cacheSize(): number {
    return this._cache.size;
  }
}
