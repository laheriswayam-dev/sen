/**
 * Tenant-Isolated In-Memory Cache with Strict Scope Boundaries & TTL Invalidation
 *
 * Security & Isolation Guarantees:
 * 1. Every cache entry is strictly partitioned by `institutionId`.
 * 2. Cross-tenant retrieval is architecturally impossible: all lookups require institutionId prefix.
 * 3. Role and user scoping are strictly embedded into the cache key.
 * 4. Automatic TTL expiry (default 15-30s for real-time dashboards).
 * 5. Instant invalidation hooks for mutations (student edit, CSV import, intervention changes, ERP sync).
 * 6. Bounded memory capacity with LRU-style eviction to prevent memory leaks.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  institutionId: string;
  tag?: string;
}

const MAX_CACHE_ENTRIES = 500;
const memoryStore = new Map<string, CacheEntry<any>>();

/**
 * Builds a strict, collision-free, tenant-scoped cache key.
 */
export function buildTenantCacheKey(params: {
  institutionId: string;
  role: string;
  userId?: string;
  department?: string;
  endpoint: string;
  queryParams?: Record<string, any>;
}): string {
  const queryStr = params.queryParams
    ? Object.keys(params.queryParams)
        .sort()
        .map((k) => `${k}=${params.queryParams![k]}`)
        .join("&")
    : "";

  return [
    `inst:${params.institutionId}`,
    `role:${params.role}`,
    params.department ? `dept:${params.department}` : "dept:all",
    params.userId ? `user:${params.userId}` : "user:anon",
    `ep:${params.endpoint}`,
    queryStr ? `q:${queryStr}` : "",
  ]
    .filter(Boolean)
    .join("::");
}

/**
 * Retrieves a cached value if within valid TTL and matching institutionId.
 */
export function getTenantCache<T>(key: string, expectedInstitutionId: string): T | null {
  const entry = memoryStore.get(key);
  if (!entry) return null;

  // Strict cross-tenant leakage defense: reject mismatched tenant without evicting the legitimate entry
  if (entry.institutionId !== expectedInstitutionId) {
    return null;
  }

  // TTL expiration check
  if (Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }

  return entry.value as T;
}

/**
 * Stores a value in the tenant-isolated cache.
 */
export function setTenantCache<T>(params: {
  key: string;
  institutionId: string;
  value: T;
  ttlSeconds: number;
  tag?: string;
}): void {
  // Evict oldest entries if capacity exceeded
  if (memoryStore.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = memoryStore.keys().next().value;
    if (oldestKey) memoryStore.delete(oldestKey);
  }

  memoryStore.set(params.key, {
    value: params.value,
    institutionId: params.institutionId,
    expiresAt: Date.now() + params.ttlSeconds * 1000,
    tag: params.tag,
  });
}

/**
 * Invalidates all cache entries for a specific institution (e.g. after CSV import or ERP sync).
 */
export function invalidateTenantCache(institutionId: string, tag?: string): number {
  let invalidatedCount = 0;
  memoryStore.forEach((entry, key) => {
    if (entry.institutionId === institutionId) {
      if (!tag || entry.tag === tag) {
        memoryStore.delete(key);
        invalidatedCount++;
      }
    }
  });
  return invalidatedCount;
}

/**
 * Returns cache diagnostics for monitoring without exposing student data.
 */
export function getTenantCacheDiagnostics() {
  const now = Date.now();
  let activeEntries = 0;
  let expiredEntries = 0;

  memoryStore.forEach((entry) => {
    if (now > entry.expiresAt) {
      expiredEntries++;
    } else {
      activeEntries++;
    }
  });

  return {
    totalEntries: memoryStore.size,
    activeEntries,
    expiredEntries,
    maxCapacity: MAX_CACHE_ENTRIES,
  };
}
