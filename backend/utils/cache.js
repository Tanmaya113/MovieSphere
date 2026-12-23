/**
 * Small in-memory cache with expiry and a size cap (least recently used goes
 * first). Expired entries are kept until evicted so they can still be served
 * when the upstream API is down.
 */
class Cache {
  constructor({ max = 1000 } = {}) {
    this.max = max;
    this.map = new Map();
  }

  /** @returns {{value: any, fresh: boolean} | undefined} */
  get(key) {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    this.map.delete(key);
    this.map.set(key, entry);
    return { value: entry.value, fresh: entry.expires > Date.now() };
  }

  set(key, value, ttlMs) {
    this.map.delete(key);
    this.map.set(key, { value, expires: Date.now() + ttlMs });
    if (this.map.size > this.max) this.map.delete(this.map.keys().next().value);
  }

  delete(key) {
    this.map.delete(key);
  }

  clear() {
    this.map.clear();
  }
}

module.exports = Cache;
