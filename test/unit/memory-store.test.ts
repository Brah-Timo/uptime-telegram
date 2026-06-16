import { MemoryStore } from '../../src/storage/memory-store';

describe('MemoryStore', () => {
  let store: MemoryStore;

  beforeEach(() => {
    store = new MemoryStore();
  });

  describe('set() and get()', () => {
    it('should store and retrieve a value', async () => {
      await store.set('key1', 'value1');
      expect(await store.get('key1')).toBe('value1');
    });

    it('should return null for missing key', async () => {
      expect(await store.get('nonexistent')).toBeNull();
    });

    it('should handle object values', async () => {
      const obj = { foo: 'bar', count: 42 };
      await store.set('obj', obj);
      expect(await store.get('obj')).toEqual(obj);
    });

    it('should overwrite existing value', async () => {
      await store.set('k', 'old');
      await store.set('k', 'new');
      expect(await store.get('k')).toBe('new');
    });
  });

  describe('has()', () => {
    it('should return true for existing key', async () => {
      await store.set('x', 1);
      expect(await store.has('x')).toBe(true);
    });

    it('should return false for missing key', async () => {
      expect(await store.has('missing')).toBe(false);
    });
  });

  describe('delete()', () => {
    it('should remove a key', async () => {
      await store.set('toDelete', 'value');
      await store.delete('toDelete');
      expect(await store.has('toDelete')).toBe(false);
      expect(await store.get('toDelete')).toBeNull();
    });

    it('should not throw when deleting nonexistent key', async () => {
      await expect(store.delete('ghost')).resolves.not.toThrow();
    });
  });

  describe('keys()', () => {
    it('should return all keys', async () => {
      await store.set('a', 1);
      await store.set('b', 2);
      await store.set('c', 3);
      const keys = await store.keys();
      expect(keys.sort()).toEqual(['a', 'b', 'c']);
    });

    it('should return empty array for empty store', async () => {
      expect(await store.keys()).toEqual([]);
    });
  });

  describe('clear()', () => {
    it('should remove all entries', async () => {
      await store.set('x', 1);
      await store.set('y', 2);
      await store.clear();
      expect(await store.keys()).toEqual([]);
      expect(store.size).toBe(0);
    });
  });

  describe('size', () => {
    it('should track size correctly', async () => {
      expect(store.size).toBe(0);
      await store.set('a', 1);
      expect(store.size).toBe(1);
      await store.set('b', 2);
      expect(store.size).toBe(2);
      await store.delete('a');
      expect(store.size).toBe(1);
    });
  });

  describe('toJSON()', () => {
    it('should serialize to a plain object', async () => {
      await store.set('x', { nested: true });
      const json = store.toJSON();
      expect(json).toHaveProperty('x');
      expect((json['x'] as { nested: boolean }).nested).toBe(true);
    });
  });
});
