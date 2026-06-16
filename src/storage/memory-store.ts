/**
 * MemoryStore — In-process key-value storage
 *
 * Default storage backend. Data lives only for the process lifetime.
 * Fast, zero dependencies, suitable for development and simple deployments.
 * Data is lost on process restart.
 */

import type { IStorage } from '../types';

export class MemoryStore implements IStorage {
  public readonly type = 'memory';
  private readonly _store: Map<string, unknown> = new Map();

  async get(key: string): Promise<unknown> {
    return this._store.get(key) ?? null;
  }

  async set(key: string, value: unknown): Promise<void> {
    this._store.set(key, value);
  }

  async delete(key: string): Promise<void> {
    this._store.delete(key);
  }

  async has(key: string): Promise<boolean> {
    return this._store.has(key);
  }

  async keys(): Promise<string[]> {
    return Array.from(this._store.keys());
  }

  async clear(): Promise<void> {
    this._store.clear();
  }

  /** Number of entries in the store */
  get size(): number {
    return this._store.size;
  }

  /** Get all entries as a plain object (for serialization) */
  toJSON(): Record<string, unknown> {
    const obj: Record<string, unknown> = {};
    this._store.forEach((value, key) => {
      obj[key] = value;
    });
    return obj;
  }
}
