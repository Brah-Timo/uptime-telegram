/**
 * storage/index.ts — Storage factory
 *
 * Creates the correct IStorage implementation based on config.
 * Export point for all storage classes.
 */

import { MemoryStore } from './memory-store';
import { FileStore } from './file-store';
import { RedisStore } from './redis-store';
import { logger } from '../utils/logger';
import { StorageBackend } from '../types';
import type { StorageConfig, IStorage } from '../types';

export { MemoryStore, FileStore, RedisStore };

/**
 * Factory function — creates the appropriate storage backend.
 */
export function createStorage(config?: StorageConfig): IStorage {
  if (!config) {
    logger.debug('Storage: using MemoryStore (default)');
    return new MemoryStore();
  }

  const backend = config.backend ?? StorageBackend.MEMORY;

  switch (backend) {
    case StorageBackend.MEMORY:
    case 'memory':
      logger.debug('Storage: using MemoryStore');
      return new MemoryStore();

    case StorageBackend.FILE:
    case 'file': {
      const filePath = config.filePath ?? './uptime-state.json';
      logger.debug(`Storage: using FileStore (${filePath})`);
      return new FileStore(filePath);
    }

    case StorageBackend.REDIS:
    case 'redis': {
      const redisUrl = config.redisUrl ?? process.env.REDIS_URL ?? 'redis://localhost:6379';
      const prefix   = config.redisPrefix ?? 'uptime-telegram:';
      logger.debug(`Storage: using RedisStore (${redisUrl})`);
      return new RedisStore(redisUrl, prefix);
    }

    default:
      logger.warn(`Unknown storage backend "${String(backend)}" — falling back to MemoryStore`);
      return new MemoryStore();
  }
}
