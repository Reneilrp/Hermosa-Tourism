const MAX_ENTRIES = 60;

interface CacheEntry<T> {
  value: T;
  ts: number;
}

const store = new Map<string, CacheEntry<unknown>>();
let sessionEpoch = 1;

export function getSwrEpoch(): number {
  return sessionEpoch;
}

export function onSessionReset(): void {
  sessionEpoch += 1;
  store.clear();
}

function makeKey(scope: string, key: string): string {
  return `${scope}::${key}`;
}

export function readSwr<T>(scope: string, key: string, maxAgeMs = 5 * 60 * 1000): T | null {
  const fullKey = makeKey(scope, key);
  const hit = store.get(fullKey);
  if (!hit) return null;
  if (Date.now() - hit.ts > maxAgeMs) {
    store.delete(fullKey);
    return null;
  }
  // LRU bump
  store.delete(fullKey);
  store.set(fullKey, hit);
  return hit.value as T;
}

export function writeSwrScoped<T>(scope: string, expectedEpoch: number, key: string, value: T): boolean {
  if (expectedEpoch !== sessionEpoch) {
    return false;
  }
  const fullKey = makeKey(scope, key);
  if (store.has(fullKey)) {
    store.delete(fullKey);
  } else if (store.size >= MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest !== undefined) store.delete(oldest);
  }
  store.set(fullKey, { value, ts: Date.now() });
  return true;
}
