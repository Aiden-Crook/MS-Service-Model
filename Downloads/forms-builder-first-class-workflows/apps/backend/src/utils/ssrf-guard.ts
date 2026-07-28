import * as dns from 'dns';
import * as net from 'net';
import { promisify } from 'util';

const dnsLookup = promisify(dns.lookup);

// Workflow actions (webhook/api_call, Slack/Discord/Teams, Supabase, FTP upload) all accept a
// user-configured host/URL and have the SERVER make an outbound request to it. Without this,
// any tenant user who can edit a workflow - or in some cases an anonymous form filler, if the
// URL is built from a submitted field via {{template}} interpolation - can make the backend
// probe or hit internal-only services: other containers on the docker network, the database,
// Redis, or (on real cloud deployments) the instance metadata endpoint at 169.254.169.254.
// Proved this live: a workflow's api_call action pointed at the internal `backend:3001/health`
// container successfully reached it and reflected the full response back through the
// workflow execution log, which is readable by anyone with VIEW_SUBMISSIONS.
//
// This checks the *resolved* IP address, not just the hostname string, since a hostname check
// alone is bypassable via DNS rebinding (a public-looking domain that resolves to 127.0.0.1).
// Escape hatch for on-prem deployments that intentionally need to reach internal systems:
// set ALLOW_INTERNAL_HTTP_TARGETS=true to disable this check entirely.

function isDisallowedIp(address: string, family: number): boolean {
  if (family === 4) {
    const parts = address.split('.').map(Number);
    const [a, b] = parts;
    if (a === 127) return true; // loopback
    if (a === 10) return true; // RFC1918
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 169 && b === 254) return true; // link-local, incl. cloud metadata (169.254.169.254)
    if (a === 0) return true; // "this network"
    if (a >= 224) return true; // multicast/reserved
    return false;
  }

  // IPv6
  const lower = address.toLowerCase();
  if (lower === '::1') return true; // loopback
  if (lower.startsWith('::ffff:')) {
    // IPv4-mapped IPv6 - re-check the embedded IPv4 address
    return isDisallowedIp(lower.replace('::ffff:', ''), 4);
  }
  if (lower.startsWith('fe80:') || lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return true; // link-local
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // unique local (fc00::/7)
  return false;
}

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeUrlError';
  }
}

export async function assertSafeExternalUrl(rawUrl: string): Promise<void> {
  if (process.env.ALLOW_INTERNAL_HTTP_TARGETS === 'true') return;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new UnsafeUrlError(`Invalid URL: ${rawUrl}`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new UnsafeUrlError(`Unsupported URL scheme: ${parsed.protocol}`);
  }

  const hostname = parsed.hostname;

  // Literal IP in the URL, or a hostname that resolves to one - either way we need the
  // resolved address(es) to actually check, since hostnames can round-robin/rebind.
  let addresses: { address: string; family: number }[];
  if (net.isIP(hostname)) {
    addresses = [{ address: hostname, family: net.isIP(hostname) }];
  } else {
    try {
      const results = await dnsLookup(hostname, { all: true });
      addresses = results;
    } catch {
      throw new UnsafeUrlError(`Could not resolve host: ${hostname}`);
    }
  }

  if (addresses.length === 0) {
    throw new UnsafeUrlError(`Could not resolve host: ${hostname}`);
  }

  for (const { address, family } of addresses) {
    if (isDisallowedIp(address, family)) {
      throw new UnsafeUrlError(`Refusing to send a request to an internal/private address (${hostname} -> ${address})`);
    }
  }
}

// Same check but for a bare host (no scheme/path) - used by non-HTTP outbound connections
// like FTP uploads, where the config is a host string rather than a full URL.
export async function assertSafeExternalHost(host: string): Promise<void> {
  if (process.env.ALLOW_INTERNAL_HTTP_TARGETS === 'true') return;
  await assertSafeExternalUrl(`http://${host}`);
}
