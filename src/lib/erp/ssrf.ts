import { URL } from "url";

export interface SSRFValidationResult {
  isValid: boolean;
  error?: string;
  url?: URL;
}

/**
 * Checks whether an IPv4 address falls within private, link-local, or loopback ranges.
 */
function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) {
    return false;
  }

  // 0.0.0.0/8 (Current network)
  if (parts[0] === 0) return true;

  // 10.0.0.0/8 (Private)
  if (parts[0] === 10) return true;

  // 127.0.0.0/8 (Loopback)
  if (parts[0] === 127) return true;

  // 169.254.0.0/16 (Link-local, AWS/GCP metadata)
  if (parts[0] === 169 && parts[1] === 254) return true;

  // 172.16.0.0/12 (Private)
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;

  // 192.168.0.0/16 (Private)
  if (parts[0] === 192 && parts[1] === 168) return true;

  // 100.64.0.0/10 (Carrier-grade NAT)
  if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;

  return false;
}

/**
 * Checks whether an IPv6 address is loopback, unique local, link-local, or IPv4-mapped private.
 */
function isPrivateIPv6(ip: string): boolean {
  const clean = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    clean === "::1" ||
    clean === "::" ||
    clean.startsWith("fe80:") ||
    clean.startsWith("fc00:") ||
    clean.startsWith("fd00:")
  ) {
    return true;
  }

  // Check for IPv4-mapped IPv6 address (::ffff:x.x.x.x or ::ffff:xxxx:xxxx)
  if (clean.startsWith("::ffff:")) {
    const v4Part = clean.replace("::ffff:", "");
    if (v4Part.includes(".")) {
      return isPrivateIPv4(v4Part);
    }
    const hexParts = v4Part.split(":");
    if (hexParts.length === 2) {
      const p1 = parseInt(hexParts[0], 16);
      const p2 = parseInt(hexParts[1], 16);
      const b1 = (p1 >> 8) & 0xff;
      const b2 = p1 & 0xff;
      const b3 = (p2 >> 8) & 0xff;
      const b4 = p2 & 0xff;
      return isPrivateIPv4(`${b1}.${b2}.${b3}.${b4}`);
    }
    return true; // Conservative fail-safe: block unknown ::ffff: mapping
  }

  return false;
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
  "instance-data",
]);

/**
 * Validates an outbound URL to prevent Server-Side Request Forgery (SSRF).
 * Blocks loopback, RFC 1918 private subnets, cloud metadata services, and non-HTTP protocols.
 */
export function validateOutboundUrl(
  rawUrl: string,
  options: { allowHttpInDev?: boolean; allowedHosts?: string[] } = {}
): SSRFValidationResult {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { isValid: false, error: "ERP endpoint URL is required." };
  }

  const trimmed = rawUrl.trim();
  let parsed: URL;

  try {
    parsed = new URL(trimmed);
  } catch {
    return { isValid: false, error: "Malformed URL format. Must be a valid absolute URI." };
  }

  const isDev = process.env.NODE_ENV !== "production";
  const allowHttp = options.allowHttpInDev ?? isDev;

  // 1. Protocol Validation
  if (parsed.protocol !== "https:" && !(allowHttp && parsed.protocol === "http:")) {
    return {
      isValid: false,
      error: `Insecure protocol '${parsed.protocol}'. ERP connections must use 'https:'.`,
    };
  }

  const hostname = parsed.hostname.toLowerCase();

  // 2. Block direct credentials in URL (e.g. https://user:pass@evil.com)
  if (parsed.username || parsed.password) {
    return {
      isValid: false,
      error: "Embedding credentials in endpoint URLs is forbidden. Use credential fields instead.",
    };
  }

  // 3. Blocked hostnames check
  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith(".local") || hostname.endsWith(".internal")) {
    // Only permit .internal or localhost if explicitly whitelisted in allowedHosts
    if (!options.allowedHosts || !options.allowedHosts.includes(hostname)) {
      return {
        isValid: false,
        error: `SSRF Violation: Destination host '${hostname}' is an internal network address.`,
      };
    }
  }

  // 4. IP Range validation
  if (isPrivateIPv4(hostname) || isPrivateIPv6(hostname)) {
    if (!options.allowedHosts || !options.allowedHosts.includes(hostname)) {
      return {
        isValid: false,
        error: `SSRF Violation: Target IP '${hostname}' resides in a private, loopback, or metadata subnet.`,
      };
    }
  }

  // 5. Port restriction: only standard HTTP(S) ports or specified range
  if (parsed.port) {
    const portNum = Number(parsed.port);
    if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
      return { isValid: false, error: `Invalid port number: '${parsed.port}'.` };
    }
    // Block sensitive internal service ports (SSH, Redis, Mongo, MySQL, SMTP)
    const dangerousPorts = [22, 25, 465, 587, 3306, 5432, 6379, 27017, 27018, 9200, 11211];
    if (dangerousPorts.includes(portNum)) {
      return {
        isValid: false,
        error: `Port ${portNum} is restricted for security reasons.`,
      };
    }
  }

  return { isValid: true, url: parsed };
}

/**
 * Safe outbound fetch wrapper that blocks SSRF and strictly validates every redirect hop.
 * Uses redirect: "manual" to prevent automatic following to private subnets, loopback, or metadata endpoints.
 */
export async function safeFetchWithSsrf(
  initialUrl: string,
  options: RequestInit = {},
  ssrfOptions: { allowHttpInDev?: boolean; allowedHosts?: string[] } = {},
  maxRedirects = 3
): Promise<Response> {
  let currentUrl = initialUrl;
  let remainingRedirects = maxRedirects;

  while (remainingRedirects >= 0) {
    const check = validateOutboundUrl(currentUrl, ssrfOptions);
    if (!check.isValid) {
      throw new Error(`SSRF Blocked: ${check.error}`);
    }

    const res = await fetch(currentUrl, {
      ...options,
      redirect: "manual",
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) {
        throw new Error(`Redirect HTTP ${res.status} missing Location header.`);
      }

      if (remainingRedirects === 0) {
        throw new Error("Redirect limit exceeded (max 3 hops).");
      }

      // Resolve relative or absolute redirect destination
      const resolved = new URL(location, currentUrl).toString();
      const redirectCheck = validateOutboundUrl(resolved, ssrfOptions);
      if (!redirectCheck.isValid) {
        throw new Error(`SSRF Redirect Violation: Redirect to '${resolved}' rejected: ${redirectCheck.error}`);
      }

      currentUrl = resolved;
      remainingRedirects--;
      continue;
    }

    return res;
  }

  throw new Error("Redirect limit exceeded.");
}
