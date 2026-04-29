import net from 'node:net';
import tls from 'node:tls';
import { URL } from 'node:url';
import type { RateLimitStore } from '../middleware/rateLimit.js';

/**
 * Minimal Redis client for the school-pilot rate limiter.
 *
 * Why this exists instead of pulling in a large dependency: the pilot build keeps
 * the backend dependency surface small. The implementation is intentionally
 * narrow: AUTH/SELECT/PING/EVAL/QUIT over RESP2, enough for an atomic token
 * bucket counter. For a high-scale production launch, replacing this file with
 * ioredis/node-redis is straightforward because RedisRateLimitStore exposes the
 * same RateLimitStore interface.
 */
class MinimalRedisClient {
  private socket: net.Socket | tls.TLSSocket | null = null;
  private buffer = Buffer.alloc(0);
  private queue: Array<{ resolve: (value: any) => void; reject: (err: Error) => void }> = [];
  private connecting: Promise<void> | null = null;
  private readonly parsed: URL;
  private readonly tlsEnabled: boolean;

  constructor(private readonly url: string) {
    this.parsed = new URL(url);
    this.tlsEnabled = this.parsed.protocol === 'rediss:';
    if (!['redis:', 'rediss:'].includes(this.parsed.protocol)) {
      throw new Error('REDIS_URL must use redis:// or rediss://');
    }
  }

  async connect(): Promise<void> {
    if (this.socket && !this.socket.destroyed) return;
    if (this.connecting) return this.connecting;

    this.connecting = new Promise<void>((resolve, reject) => {
      const port = Number(this.parsed.port || 6379);
      const host = this.parsed.hostname;
      const sock = this.tlsEnabled
        ? tls.connect({ host, port, servername: host })
        : net.createConnection({ host, port });
      const readyEvent = this.tlsEnabled ? 'secureConnect' : 'connect';
      sock.setTimeout(5_000, () => sock.destroy(new Error('Redis connection timeout')));

      const onError = (err: Error) => {
        this.disconnect(err);
        reject(err);
      };

      sock.once('error', onError);
      sock.once(readyEvent, async () => {
        sock.setTimeout(0);
        sock.off('error', onError);
        sock.on('error', (err) => this.disconnect(err));
        sock.on('close', () => this.disconnect());
        sock.on('data', (chunk) => this.onData(chunk));
        this.socket = sock;
        try {
          const password = this.parsed.password ? decodeURIComponent(this.parsed.password) : '';
          const username = this.parsed.username ? decodeURIComponent(this.parsed.username) : '';
          if (password) {
            if (username) await this.send(['AUTH', username, password]);
            else await this.send(['AUTH', password]);
          }
          const db = this.parsed.pathname?.replace(/^\//, '');
          if (db) await this.send(['SELECT', db]);
          await this.send(['PING']);
          resolve();
        } catch (err: any) {
          this.disconnect(err);
          reject(err);
        }
      });
    }).finally(() => { this.connecting = null; });

    return this.connecting;
  }

  disconnect(reason?: Error): void {
    const pending = this.queue.splice(0);
    for (const item of pending) item.reject(reason || new Error('Redis connection closed'));
    if (this.socket && !this.socket.destroyed) this.socket.destroy();
    this.socket = null;
    this.buffer = Buffer.alloc(0);
  }

  async command(args: Array<string | number>): Promise<any> {
    await this.connect();
    return this.send(args);
  }

  private async send(args: Array<string | number>): Promise<any> {
    if (!this.socket || this.socket.destroyed) throw new Error('Redis socket is not connected');
    const payload = this.serialize(args.map((v) => String(v)));
    return new Promise((resolve, reject) => {
      const item = { resolve, reject };
      this.queue.push(item);
      this.socket!.write(payload, (err) => {
        if (err) {
          const index = this.queue.indexOf(item);
          if (index >= 0) this.queue.splice(index, 1);
          item.reject(err);
        }
      });
    });
  }

  private serialize(args: string[]): Buffer {
    const parts = [`*${args.length}\r\n`];
    for (const arg of args) {
      const b = Buffer.from(arg);
      parts.push(`$${b.length}\r\n`, arg, '\r\n');
    }
    return Buffer.from(parts.join(''));
  }

  private onData(chunk: Buffer): void {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.queue.length) {
      const parsed = this.parseValue(0);
      if (!parsed) return;
      this.buffer = this.buffer.subarray(parsed.next);
      const item = this.queue.shift()!;
      if (parsed.value instanceof Error) item.reject(parsed.value);
      else item.resolve(parsed.value);
    }
  }

  private parseValue(offset: number): { value: any; next: number } | null {
    if (offset >= this.buffer.length) return null;
    const prefix = String.fromCharCode(this.buffer[offset]);
    if (prefix === '+') return this.parseSimple(offset, false);
    if (prefix === '-') return this.parseSimple(offset, true);
    if (prefix === ':') return this.parseInteger(offset);
    if (prefix === '$') return this.parseBulk(offset);
    if (prefix === '*') return this.parseArray(offset);
    throw new Error(`Unsupported Redis RESP prefix ${prefix}`);
  }

  private readLine(offset: number): { line: string; next: number } | null {
    const end = this.buffer.indexOf('\r\n', offset);
    if (end < 0) return null;
    return { line: this.buffer.subarray(offset, end).toString('utf8'), next: end + 2 };
  }

  private parseSimple(offset: number, isError: boolean) {
    const line = this.readLine(offset + 1);
    if (!line) return null;
    return { value: isError ? new Error(line.line) : line.line, next: line.next };
  }

  private parseInteger(offset: number) {
    const line = this.readLine(offset + 1);
    if (!line) return null;
    return { value: Number(line.line), next: line.next };
  }

  private parseBulk(offset: number) {
    const line = this.readLine(offset + 1);
    if (!line) return null;
    const len = Number(line.line);
    if (len === -1) return { value: null, next: line.next };
    const end = line.next + len;
    if (this.buffer.length < end + 2) return null;
    return { value: this.buffer.subarray(line.next, end).toString('utf8'), next: end + 2 };
  }

  private parseArray(offset: number) {
    const line = this.readLine(offset + 1);
    if (!line) return null;
    const count = Number(line.line);
    if (count === -1) return { value: null, next: line.next };
    const out: any[] = [];
    let next = line.next;
    for (let i = 0; i < count; i += 1) {
      const item = this.parseValue(next);
      if (!item) return null;
      out.push(item.value);
      next = item.next;
    }
    return { value: out, next };
  }
}

const CONSUME_SCRIPT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[2]) end
local ttl = redis.call('PTTL', KEYS[1])
return { current, ttl }
`;

export class RedisRateLimitStore implements RateLimitStore {
  private readonly client: MinimalRedisClient;

  constructor(redisUrl: string, private readonly prefix = 'clincomm:ratelimit') {
    this.client = new MinimalRedisClient(redisUrl);
  }

  async connect(): Promise<void> {
    await this.client.connect();
  }

  async close(): Promise<void> {
    this.client.disconnect();
  }

  async consume(key: string, max: number, windowMs: number, now: number) {
    const redisKey = `${this.prefix}:${key}`;
    const result = await this.client.command(['EVAL', CONSUME_SCRIPT, 1, redisKey, max, windowMs]);
    const count = Number(result?.[0] ?? 0);
    const ttlMs = Number(result?.[1] ?? windowMs);
    const resetAt = now + (ttlMs > 0 ? ttlMs : windowMs);
    if (count > max) return { allowed: false, remaining: 0, resetAt };
    return { allowed: true, remaining: Math.max(0, max - count), resetAt };
  }
}
