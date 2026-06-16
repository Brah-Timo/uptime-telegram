/**
 * FileStore — JSON file-based persistent storage
 *
 * Persists data to a JSON file on disk.
 * Data survives process restarts — perfect for single-server deployments.
 *
 * Features:
 *  - Atomic writes (write to temp file → rename) to prevent corruption
 *  - Read-through in-memory cache for performance
 *  - Auto-creates parent directories
 *  - Debounced writes (batches rapid writes into a single flush)
 */

import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';
import type { IStorage } from '../types';

export class FileStore implements IStorage {
  public readonly type = 'file';
  public readonly filePath: string;

  private _cache: Map<string, unknown> = new Map();
  private _loaded: boolean = false;
  private _flushTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly _flushDebounceMs: number = 500;

  constructor(filePath: string = './uptime-state.json') {
    this.filePath = path.resolve(filePath);
  }

  // ── IStorage Implementation ──────────────────────────────────

  async get(key: string): Promise<unknown> {
    await this._ensureLoaded();
    return this._cache.get(key) ?? null;
  }

  async set(key: string, value: unknown): Promise<void> {
    await this._ensureLoaded();
    this._cache.set(key, value);
    this._scheduleFLush();
  }

  async delete(key: string): Promise<void> {
    await this._ensureLoaded();
    this._cache.delete(key);
    this._scheduleFLush();
  }

  async has(key: string): Promise<boolean> {
    await this._ensureLoaded();
    return this._cache.has(key);
  }

  async keys(): Promise<string[]> {
    await this._ensureLoaded();
    return Array.from(this._cache.keys());
  }

  async clear(): Promise<void> {
    this._cache.clear();
    await this._flushNow();
  }

  // ── Public: Force flush ──────────────────────────────────────

  async flush(): Promise<void> {
    if (this._flushTimer !== null) {
      clearTimeout(this._flushTimer);
      this._flushTimer = null;
    }
    await this._flushNow();
  }

  // ── Private: Load from disk ──────────────────────────────────

  private async _ensureLoaded(): Promise<void> {
    if (this._loaded) return;
    await this._loadFromDisk();
    this._loaded = true;
  }

  private async _loadFromDisk(): Promise<void> {
    try {
      if (!fs.existsSync(this.filePath)) {
        logger.debug(`[FileStore] No existing file at ${this.filePath} — starting fresh`);
        return;
      }

      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Record<string, unknown>;

      Object.entries(parsed).forEach(([k, v]) => {
        this._cache.set(k, v);
      });

      logger.debug(`[FileStore] Loaded ${this._cache.size} entries from ${this.filePath}`);
    } catch (err) {
      const error = err as Error;
      logger.error(`[FileStore] Failed to load from disk: ${error.message}. Starting fresh.`);
      this._cache.clear();
    }
  }

  // ── Private: Write to disk ───────────────────────────────────

  private _scheduleFLush(): void {
    if (this._flushTimer !== null) {
      clearTimeout(this._flushTimer);
    }
    this._flushTimer = setTimeout(() => {
      this._flushNow().catch((err) =>
        logger.error(`[FileStore] Flush error: ${(err as Error).message}`),
      );
    }, this._flushDebounceMs);
  }

  private async _flushNow(): Promise<void> {
    try {
      // Ensure parent directory exists
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Serialize
      const data: Record<string, unknown> = {};
      this._cache.forEach((v, k) => { data[k] = v; });
      const json = JSON.stringify(data, null, 2);

      // Atomic write: write to temp → rename
      const tmpPath = `${this.filePath}.tmp`;
      fs.writeFileSync(tmpPath, json, 'utf-8');
      fs.renameSync(tmpPath, this.filePath);

      logger.debug(`[FileStore] Flushed ${this._cache.size} entries to ${this.filePath}`);
    } catch (err) {
      const error = err as Error;
      logger.error(`[FileStore] Failed to write to disk: ${error.message}`);
      throw error;
    }
  }
}
