/**
 * Phase 2: PC-First Cache Service (Memory + Local SQLite Persistence + Optional Redis)
 * Runs entirely on the PC by default; attaches to Redis only if REDIS_URL is configured.
 */
const Redis = require('ioredis');
const config = require('../config');
const localDb = require('./local-db');

class CacheService {
  constructor() {
    this.mode = 'pc-local-cache';
    this.client = null;
    this.lastError = null;
    this.memoryStore = new Map();
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      flushes: 0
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
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        retryStrategy: () => null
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

    // Check PC SQLite persistent cache before reporting miss
    const persisted = localDb.getCache(key);
    if (persisted !== null) {
      this.memoryStore.set(key, {
        value: persisted,
        expiresAt: Date.now() + config.redis.defaultTtlSeconds * 1000
      });
      this.stats.hits++;
      return persisted;
    }

    this.stats.misses++;
    return null;
  }

  async set(key, value, ttlSeconds = config.redis.defaultTtlSeconds) {
    this.stats.sets++;
    this.memoryStore.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000
    });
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

  async checkRateLimit(ip, limit = 120, windowSeconds = 60) {
    const key = `rl:${ip}`;
    if (this.client && this.mode === 'redis-connected') {
      try {
        const count = await this.client.incr(key);
        if (count === 1) await this.client.expire(key, windowSeconds);
        return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
      } catch (err) {
        this.lastError = err.message;
      }
    }

    const now = Date.now();
    const bucket = this.rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.rateBuckets.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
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
      sqliteCachedKeys: localDb.getCounts().cacheKeys,
      hits: this.stats.hits,
      misses: this.stats.misses,
      hitRatio: total ? `${((this.stats.hits / total) * 100).toFixed(1)}%` : '0.0%',
      flushes: this.stats.flushes,
      recentActivity: this.activity.slice(0, 10),
      lastError: this.lastError
    };
  }

  async close() {
    if (this.client) {
      try { await this.client.quit(); } catch (e) {}
    }
  }
}

module.exports = new CacheService();
