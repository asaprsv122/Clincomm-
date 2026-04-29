import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { env } from './env.js';

/**
 * Reject URLs that point to private / loopback / link-local / metadata ranges.
 * Used at LTI platform registration time so an admin can't register an auth
 * endpoint that resolves to 127.0.0.1, 169.254.169.254 (cloud metadata), or
 * 10.x / 192.168.x / ::1 etc. and turn our outbound JWKS/auth calls into SSRF.
 *
 * In non-production we allow private ranges so `localhost` / `127.0.0.1` test
 * platforms (e.g. a local Canvas dev container) still work.
 */

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return true; // fail-closed on malformed
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;  // link-local + AWS/GCP metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;  // CGNAT
  if (a >= 224) return true;  // multicast + reserved
  return false;
}

function isPrivateIPv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === '::1' || lower === '::') return true;
  if (lower.startsWith('fe80:')) return true;  // link-local
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true;  // ULA
  if (lower.startsWith('::ffff:')) return isPrivateIPv4(lower.slice('::ffff:'.length));  // IPv4-mapped
  return false;
}

export type UrlSafetyIssue = 'bad_scheme' | 'unsafe_host' | 'unresolvable' | 'disallowed_port';

export class UrlSafetyError extends Error {
  constructor(public reason: UrlSafetyIssue, message: string) {
    super(message);
  }
}

/**
 * Validate a URL is suitable as an outbound LTI endpoint:
 *  - https scheme only (http allowed in dev)
 *  - hostname doesn't resolve to a private / loopback / metadata range
 *  - port is not a service port we'd never legitimately call
 */
export async function assertSafeOutboundUrl(raw: string): Promise<void> {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new UrlSafetyError('bad_scheme', 'Invalid URL');
  }

  const isProd = env.NODE_ENV === 'production';
  if (isProd && parsed.protocol !== 'https:') {
    throw new UrlSafetyError('bad_scheme', 'Only https URLs are allowed in production');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new UrlSafetyError('bad_scheme', 'Only http(s) URLs are allowed');
  }

  if (parsed.port && !['', '80', '443', '8080', '8443'].includes(parsed.port)) {
    throw new UrlSafetyError('disallowed_port', `Port ${parsed.port} is not permitted`);
  }

  // Resolve hostname and ensure every A/AAAA record is a public address.
  const hostname = parsed.hostname;
  if (!hostname) throw new UrlSafetyError('unsafe_host', 'URL has no host');

  // Literal IP in the URL — check directly.
  const ipKind = isIP(hostname);
  if (ipKind === 4) {
    if (!isProd) return; // dev convenience: allow localhost testing
    if (isPrivateIPv4(hostname)) throw new UrlSafetyError('unsafe_host', 'Host resolves to a private address');
    return;
  }
  if (ipKind === 6) {
    if (!isProd) return;
    if (isPrivateIPv6(hostname)) throw new UrlSafetyError('unsafe_host', 'Host resolves to a private address');
    return;
  }

  // DNS-name host — resolve all addresses and check each.
  if (!isProd) return; // dev convenience: skip DNS checks for local testing

  let addrs: { address: string; family: number }[] = [];
  try {
    addrs = await lookup(hostname, { all: true });
  } catch {
    throw new UrlSafetyError('unresolvable', 'Host did not resolve');
  }
  if (addrs.length === 0) throw new UrlSafetyError('unresolvable', 'Host did not resolve');

  for (const a of addrs) {
    const bad = a.family === 6 ? isPrivateIPv6(a.address) : isPrivateIPv4(a.address);
    if (bad) {
      throw new UrlSafetyError('unsafe_host', `Host resolves to a private address (${a.address})`);
    }
  }
}
