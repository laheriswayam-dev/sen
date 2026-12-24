/**
 * EDU-INSIGHT — Supabase HTTPS Client & Health Boundary
 *
 * Provides a secure, server-side HTTPS database connection to Supabase PostgreSQL.
 * Operates over HTTPS port 443, eliminating static IP and firewall allowlist constraints.
 * Enforces fail-closed error handling and complete credential sanitization.
 */

import { createClient, SupabaseClient } from "@supabase/supabase-js";
import dns from "node:dns";

// Global DNS resolver hook to guarantee resolution of Supabase domains in restricted local network environments
if (typeof window === "undefined") {
  try {
    const resolver = new dns.promises.Resolver();
    resolver.setServers(["8.8.8.8", "1.1.1.1", "9.9.9.9"]);
    const origLookup = dns.lookup;
    (dns as any).lookup = (hostname: string, options: any, callback: any) => {
      if (typeof options === "function") {
        callback = options;
        options = {};
      }
      if (hostname && hostname.includes("supabase.co")) {
        resolver.resolve4(hostname)
          .then((addresses) => {
            if (!addresses || addresses.length === 0) {
              origLookup(hostname, options, callback);
              return;
            }
            if (options && options.all) {
              callback(null, addresses.map((addr) => ({ address: addr, family: 4 })));
            } else {
              callback(null, addresses[0], 4);
            }
          })
          .catch(() => {
            origLookup(hostname, options, callback);
          });
        return;
      }
      return origLookup(hostname, options, callback);
    };
  } catch {
    // Ignore DNS hook error if not supported in runtime
  }
}

let cachedSupabase: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY)?.trim();
  return Boolean(url && key && !url.includes("<") && !key.includes("<"));
}

/**
 * Normalizes a Supabase URL by trimming whitespace, removing trailing slashes,
 * and stripping any redundant '/rest/v1' suffix.
 */
export function normalizeSupabaseUrl(url?: string): string {
  if (!url) return "";
  let cleaned = url.trim();
  cleaned = cleaned.replace(/\/+$/, "");
  cleaned = cleaned.replace(/\/rest\/v1\/?$/, "");
  return cleaned;
}

/**
 * Extracts a safe, redacted project reference for identification and isolation audits.
 */
export function extractProjectRef(url?: string): string {
  if (!url) return "unknown";
  try {
    const cleaned = normalizeSupabaseUrl(url);
    const u = new URL(cleaned);
    const host = u.host;
    const ref = host.split(".")[0];
    if (ref.length > 8) {
      return `${ref.slice(0, 4)}...${ref.slice(-4)}`;
    }
    return ref;
  } catch {
    return "unknown";
  }
}

/**
 * Sets an explicit Supabase client instance (used for automated test mocking).
 */
export function setSupabaseClientForTesting(client: SupabaseClient | null): void {
  cachedSupabase = client;
}

/**
 * Returns an authenticated Supabase client for server-side operations.
 * Uses the Service Role Key to bypass RLS for trusted server services.
 */
export function getSupabaseClient(): SupabaseClient {
  if (cachedSupabase) {
    return cachedSupabase;
  }

  const rawUrl = process.env.SUPABASE_URL?.trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY)?.trim();

  if (!rawUrl || !key || rawUrl.includes("<") || key.includes("<")) {
    throw new Error("SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is unconfigured.");
  }

  const url = normalizeSupabaseUrl(rawUrl);

  cachedSupabase = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedSupabase;
}

export interface SupabaseHealthStatus {
  status: "connected" | "disconnected" | "unconfigured";
  provider: "supabase";
  projectRef?: string;
  latencyMs?: number;
  error?: string;
}

/**
 * Tests active connectivity to Supabase PostgreSQL over HTTPS.
 */
export async function testSupabaseHealth(): Promise<SupabaseHealthStatus> {
  if (!isSupabaseConfigured()) {
    return {
      status: "unconfigured",
      provider: "supabase",
      error: "Supabase environment variables (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) are missing or placeholder.",
    };
  }

  const startTime = Date.now();
  try {
    const client = getSupabaseClient();
    // Quick HTTPS ping query against classes or users
    const { error } = await client
      .from("classes")
      .select("id")
      .limit(1);

    if (error) {
      throw new Error(`Supabase query failed: ${error.message} (${error.code})`);
    }

    const latencyMs = Date.now() - startTime;
    return {
      status: "connected",
      provider: "supabase",
      projectRef: extractProjectRef(process.env.SUPABASE_URL),
      latencyMs,
    };
  } catch (err: any) {
    const safeError = (err?.message || String(err)).replace(
      /[a-zA-Z0-9_-]{20,}/g,
      "[REDACTED_KEY]"
    );
    return {
      status: "disconnected",
      provider: "supabase",
      error: safeError,
    };
  }
}

