/**
 * RedisStore — Redis-backed persistent storage (Pro feature)
 * Requires: npm install ioredis
 */
import { logger } from '../utils/logger';
import type { IStorage } from '../types';

export class RedisStore implements IStorage {
  public readonly type = 'redis';
  private _client: any = null;
  private readonly _prefix: string;
  private readonly _redisUrl: string;
  private _connectPromise: Promise<void> | null = null;

  constructor(redisUrl: string = 'redis://localhost:6379', prefix: string = 'uptime-telegram:') {
    this._redisUrl = redisUrl;
    this._prefix   = prefix;
  }

  async get(key: string): Promise<unknown> {
    const client = await this._getClient();
    const raw = await client.get(this._key(key));
    if (raw === null) return null;
    try { return JSON.parse(raw); } catch { return raw; }
  }

  async set(key: string, value: unknown): Promise<void> {
    const client = await this._getClient();
    await client.set(this._key(key), JSON.stringify(value));
  }

  async setEx(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    const client = await this._getClient();
    await client.set(this._key(key), JSON.stringify(value), 'EX', ttlSeconds);
  }

  async delete(key: string): Promise<void> {
    const client = await this._getClient();
    await client.del(this._key(key));
  }

  async has(key: string): Promise<boolean> {
    const client = await this._getClient();
    return (await client.exists(this._key(key))) === 1;
  }

  async keys(): Promise<string[]> {
    const client = await this._getClient();
    const allKeys: string[] = await client.keys(`${this._prefix}*`);
    return allKeys.map((k) => k.slice(this._prefix.length));
  }

  async clear(): Promise<void> {
    const client = await this._getClient();
    const allKeys: string[] = await client.keys(`${this._prefix}*`);
    if (allKeys.length > 0) await client.del(allKeys);
  }

  async disconnect(): Promise<void> {
    if (this._client) {
      await this._client.quit();
      this._client = null;
    }
  }

  private _key(key: string): string { return `${this._prefix}${key}`; }

  private async _getClient(): Promise<any> {
    if (this._client && this._client.status === 'ready') return this._client;
    if (!this._connectPromise) this._connectPromise = this._connect();
    await this._connectPromise;
    this._connectPromise = null;
    if (!this._client) throw new Error('[RedisStore] Failed to connect to Redis');
    return this._client;
  }

  private async _connect(): Promise<void> {
    try {
      let IoRedis: any;
      try {
        const m = await import('ioredis' as any);
        IoRedis = m.default ?? m;
      } catch {
        throw new Error('[RedisStore] ioredis not installed. Run: npm install ioredis');
      }
      this._client = new IoRedis(this._redisUrl);
      this._client.on('connect', () => logger.info(`[RedisStore] Connected to ${this._redisUrl}`));
      this._client.on('error', (err: any) => logger.error(`[RedisStore] Error: ${err.message}`));
      await new Promise<void>((resolve, reject) => {
        this._client.on('ready', resolve);
        this._client.on('error', reject);
        setTimeout(() => reject(new Error('[RedisStore] Connection timeout')), 10_000);
      });
    } catch (err) {
      this._client = null;
      throw err;
    }
  }
}
