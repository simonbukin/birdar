import { LRUCache } from "lru-cache";

const DEFAULT_TTL = 5 * 60 * 1000; // 5 minutes

const cache = new LRUCache<string, NonNullable<unknown>>({
  max: 500,
  ttl: DEFAULT_TTL,
});

export function getCached<T>(key: string): T | undefined {
  return cache.get(key) as T | undefined;
}

export function setCache(key: string, data: NonNullable<unknown>, ttl?: number): void {
  cache.set(key, data, { ttl: ttl ?? DEFAULT_TTL });
}
