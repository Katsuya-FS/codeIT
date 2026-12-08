import type { IncomingMessage, ServerResponse } from 'node:http';
import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';
import proxyAddress from 'proxy-addr';
import { HttpError } from './errors';

const minute = 60_000;

function clientKey(address: string) {
  const ip = address.split('%')[0];
  if (isIP(ip) !== 6) return ip;
  const parsed = ipaddr.process(ip);
  if (!(parsed instanceof ipaddr.IPv6) || parsed.range() === 'loopback') return parsed.toString();
  const bytes = parsed.toByteArray();
  if (parsed.match(ipaddr.IPv6.parse('64:ff9b::'), 96)) return bytes.slice(12).join('.');
  return bytes.slice(0, 8).join(':') + '/64';
}

interface Bucket {
  hits: number[];
  resetAt: number;
  blockedUntil: number;
}

export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private sweepAfter = 0;

  check(request: IncomingMessage, response: ServerResponse, route: string, limit: number, proxyHops: number) {
    const now = Date.now();
    if (now >= this.sweepAfter) {
      for (const [key, bucket] of this.buckets) {
        if ((bucket.hits.at(-1) ?? 0) <= now && bucket.blockedUntil <= now) this.buckets.delete(key);
      }
      this.sweepAfter = now + minute;
    }

    const address = proxyAddress(request, (_ip, index) => index < proxyHops);
    const key = `${route} ${clientKey(address)}`;
    const bucket = this.buckets.get(key) ?? { hits: [], resetAt: now + minute, blockedUntil: 0 };
    this.buckets.set(key, bucket);
    if (bucket.blockedUntil > now) this.reject(response, bucket.blockedUntil - now);
    if (bucket.blockedUntil) {
      bucket.blockedUntil = 0;
      bucket.hits = [];
    }
    bucket.hits = bucket.hits.filter((expiresAt) => expiresAt > now);
    if (bucket.resetAt <= now) bucket.resetAt = now + minute;
    bucket.hits.push(now + minute);
    if (bucket.hits.length > limit) {
      bucket.blockedUntil = now + minute;
      this.reject(response, minute);
    }
    response.setHeader('X-RateLimit-Limit', limit);
    response.setHeader('X-RateLimit-Remaining', limit - bucket.hits.length);
    response.setHeader('X-RateLimit-Reset', Math.ceil((bucket.resetAt - now) / 1000));
  }

  private reject(response: ServerResponse, retryIn: number): never {
    response.setHeader('Retry-After', Math.ceil(retryIn / 1000));
    throw new HttpError(429, 'ThrottlerException: Too Many Requests');
  }
}
