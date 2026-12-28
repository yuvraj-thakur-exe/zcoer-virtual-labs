/**
 * ZCOER Virtual Labs — Local-First + Redis Scale Cache, Coalescing & Rate-Limiting Service
 * Supports 180-900 concurrent classroom users via Redis (with bounded RAM LRU + SQLite fallback),
 * in-flight request coalescing for identical compiler/catalog requests, and bounded semaphores.
 */
const Redis = require('ioredis');
const config = require('../config');
const localDb = require('./local-db');

const MAX_MEM_KEYS = 2000;

class CacheService {
  constructor() {
    this.mode = 'pc-local-cache';
    this.client = null;
    this.lastError = null;
    this.memoryStore = new Map();
    this.inflight = new Map();
    this.semaphores = new Map();
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      flushes: 0,
      coalesced: 0,
      queuedRuns: 0
    };
    this.activity = [];
    this.rateBuckets = new Map();

    if (config.redis.url) {
      this._initRedis(config.redis.url);
    }
  }

  _initRedis(url) {
    try {
      this.client = new Redis(url, {
        keyPrefix: config.redis.prefix,
        lazyConnect: true,
        maxRetriesPerRequest: 2,
        enableOfflineQueue: false,
        retryStrategy: (times) => (times <= 3 ? Math.min(times * 200, 1000) : null)
      });

      this.client.on('ready', () => {
        this.mode = 'redis-connected';
        this.lastError = null;
      });
      this.client.on('error', (err) => {
        this.mode = 'pc-local-cache';
        this.lastError = err.message;
      });

      this.client.connect().catch((err) => {
        this.mode = 'pc-local-cache';
        this.lastError = err.message;
      });
    } catch (err) {
      this.mode = 'pc-local-cache';
      this.lastError = err.message;
    }
  }

  _setMem(key, value, ttlSeconds) {
    if (this.memoryStore.has(key)) this.memoryStore.delete(key);
    this.memoryStore.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000
    });
    while (this.memoryStore.size > MAX_MEM_KEYS) {
      const oldestKey = this.memoryStore.keys().next().value;
      this.memoryStore.delete(oldestKey);
    }
  }

  async get(key) {
    if (this.client && this.mode === 'redis-connected') {
      try {
        const raw = await this.client.get(key);
        if (raw !== null) {
          this.stats.hits++;
          return JSON.parse(raw);
        }
      } catch (err) {
        this.lastError = err.message;
      }
    }

    const mem = this.memoryStore.get(key);
    if (mem && mem.expiresAt > Date.now()) {
      this.stats.hits++;
      return mem.value;
    }
    if (mem) this.memoryStore.delete(key);

    const persisted = localDb.getCache(key);
    if (persisted !== null) {
      this._setMem(key, persisted, config.redis.defaultTtlSeconds);
      this.stats.hits++;
      return persisted;
    }

    this.stats.misses++;
    return null;
  }

  async set(key, value, ttlSeconds = config.redis.defaultTtlSeconds) {
    this.stats.sets++;
    this._setMem(key, value, ttlSeconds);
    localDb.setCache(key, value, ttlSeconds);

    if (this.client && this.mode === 'redis-connected') {
      try {
        await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
      } catch (err) {
        this.lastError = err.message;
      }
    }
    return true;
  }

  async del(key) {
    this.memoryStore.delete(key);
    localDb.deleteCache(key);
    if (this.client && this.mode === 'redis-connected') {
      try {
        await this.client.del(key);
      } catch (err) {
        this.lastError = err.message;
      }
    }
    return true;
  }

  async flush() {
    this.stats.flushes++;
    this.memoryStore.clear();
    localDb.flushCache();
    if (this.client && this.mode === 'redis-connected') {
      try {
        const keys = await this.client.keys(`${config.redis.prefix}*`);
        if (keys.length) {
          const stripped = keys.map((k) => k.replace(config.redis.prefix, ''));
          await this.client.del(...stripped);
        }
      } catch (err) {
        this.lastError = err.message;
      }
    }
    return { flushed: true, timestamp: new Date().toISOString() };
  }

  async coalesce(key, workFn) {
    if (this.inflight.has(key)) {
      this.stats.coalesced++;
      return this.inflight.get(key);
    }
    const p = Promise.resolve().then(() => workFn());
    this.inflight.set(key, p);
    try {
      return await p;
    } finally {
      this.inflight.delete(key);
    }
  }

  async runQueued(poolName, maxConcurrent, workFn) {
    let pool = this.semaphores.get(poolName);
    if (!pool) {
      pool = { active: 0, waitQueue: [] };
      this.semaphores.set(poolName, pool);
    }
    if (pool.active >= maxConcurrent) {
      this.stats.queuedRuns++;
      await new Promise((resolve) => pool.waitQueue.push(resolve));
    }
    pool.active++;
    try {
      return await workFn();
    } finally {
      pool.active--;
      if (pool.waitQueue.length) {
        const next = pool.waitQueue.shift();
        next();
      }
    }
  }

  async trackLaunch(expId, label) {
    const key = `launches:${expId}`;
    let count = localDb.incrementCounter(key);

    if (this.client && this.mode === 'redis-connected') {
      try {
        count = await this.client.incr(key);
      } catch (err) {
        this.lastError = err.message;
      }
    }

    this.activity.unshift({
      expId,
      label: label || expId,
      timestamp: new Date().toISOString()
    });
    if (this.activity.length > 25) this.activity.pop();

    return count;
  }

  async checkRateLimit(actorKey, limit = 600, windowSeconds = 60) {
    const key = `rl:${actorKey}`;
    if (this.client && this.mode === 'redis-connected') {
      try {
        const multi = this.client.multi();
        multi.incr(key);
        multi.ttl(key);
        const results = await multi.exec();
        const count = Number(results && results[0] && results[0][1]) || 1;
        const ttl = Number(results && results[1] && results[1][1]);
        if (count === 1 || ttl < 0) {
          await this.client.expire(key, windowSeconds);
        }
        return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
      } catch (err) {
        this.lastError = err.message;
      }
    }

    const now = Date.now();
    const bucket = this.rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.rateBuckets.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
      if (this.rateBuckets.size > 5000) {
        for (const [bk, bv] of this.rateBuckets.entries()) {
          if (bv.resetAt <= now) this.rateBuckets.delete(bk);
        }
      }
      return { allowed: true, remaining: limit - 1 };
    }
    bucket.count++;
    return { allowed: bucket.count <= limit, remaining: Math.max(0, limit - bucket.count) };
  }

  getStatus() {
    const total = this.stats.hits + this.stats.misses;
    return {
      configured: Boolean(config.redis.url),
      mode: this.mode,
      prefix: config.redis.prefix,
      ttlSeconds: config.redis.defaultTtlSeconds,
      memoryKeys: this.memoryStore.size,
      inflightKeys: this.inflight.size,
      sqliteCachedKeys: localDb.getCounts().cacheKeys,
      hits: this.stats.hits,
      misses: this.stats.misses,
      coalesced: this.stats.coalesced,
      queuedRuns: this.stats.queuedRuns,
      hitRatio: total ? `${((this.stats.hits / total) * 100).toFixed(1)}%` : '0.0%',
      flushes: this.stats.flushes,
      recentActivity: this.activity.slice(0, 10),
      lastError: this.lastError
    };
  }

  async close() {
    if (this.client) {
      try {
        await this.client.quit();
      } catch {
        this.client.disconnect();
      }
    }
  }
}

module.exports = new CacheService();
