import { BaseERPConnector } from "./base.ts";
import { validateOutboundUrl, safeFetchWithSsrf } from "../ssrf.ts";
import type {
  ERPConnectionTestResult,
  ERPRawStudent,
  ERPRawAcademicRecord,
  ERPFetchOptions,
  ERPPaginatedStudents,
  ERPProviderMetadata,
} from "../types.ts";

export interface GenericRestConnectorOptions {
  providerId?: string;
  providerName?: string;
  endpointUrl: string;
  authType: "NONE" | "API_KEY" | "BEARER" | "BASIC" | "OAUTH2";
  credentials?: {
    apiKey?: string;
    apiKeyHeader?: string;
    bearerToken?: string;
    username?: string;
    password?: string;
  };
  timeoutMs?: number;
  allowedHosts?: string[];
}

export class GenericRestERPConnector extends BaseERPConnector {
  readonly providerId: string;
  readonly providerName: string;
  readonly isSimulated = false; // Genuinely connected live provider adapter
  private readonly endpointUrl: string;
  private readonly authType: "NONE" | "API_KEY" | "BEARER" | "BASIC" | "OAUTH2";
  private readonly credentials?: GenericRestConnectorOptions["credentials"];
  private readonly timeoutMs: number;
  private readonly allowedHosts?: string[];

  constructor(options: GenericRestConnectorOptions) {
    super();
    this.providerId = options.providerId || "generic-rest-erp";
    this.providerName = options.providerName || "Generic REST SIS/ERP Connector";
    this.endpointUrl = options.endpointUrl;
    this.authType = options.authType;
    this.credentials = options.credentials;
    this.timeoutMs = options.timeoutMs || 15_000;
    this.allowedHosts = options.allowedHosts;
  }

  private buildAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": "EDU-INSIGHT-ERP-Connector/1.0",
    };

    if (this.authType === "API_KEY" && this.credentials?.apiKey) {
      const headerName = this.credentials.apiKeyHeader || "X-API-Key";
      headers[headerName] = this.credentials.apiKey;
    } else if (this.authType === "BEARER" && this.credentials?.bearerToken) {
      headers["Authorization"] = `Bearer ${this.credentials.bearerToken}`;
    } else if (this.authType === "BASIC" && this.credentials?.username) {
      const authStr = `${this.credentials.username}:${this.credentials.password || ""}`;
      headers["Authorization"] = `Basic ${Buffer.from(authStr).toString("base64")}`;
    }

    return headers;
  }

  async testConnection(): Promise<ERPConnectionTestResult> {
    const startTime = Date.now();

    // 1. SSRF outbound destination check
    const ssrfCheck = validateOutboundUrl(this.endpointUrl, { allowedHosts: this.allowedHosts });
    if (!ssrfCheck.isValid) {
      return {
        success: false,
        latencyMs: Date.now() - startTime,
        provider: this.providerName,
        message: `Connection rejected: ${ssrfCheck.error}`,
        timestamp: new Date().toISOString(),
        isSimulated: false,
        endpoint: this.endpointUrl,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const headers = this.buildAuthHeaders();
      const res = await safeFetchWithSsrf(
        this.endpointUrl,
        {
          method: "HEAD",
          headers,
          signal: controller.signal,
        },
        { allowedHosts: this.allowedHosts }
      ).catch(async () => {
        // Fallback to GET with small limit if HEAD is unsupported by vendor
        return await safeFetchWithSsrf(
          `${this.endpointUrl}?limit=1`,
          {
            method: "GET",
            headers,
            signal: controller.signal,
          },
          { allowedHosts: this.allowedHosts }
        );
      });

      clearTimeout(timer);
      const latencyMs = Date.now() - startTime;

      if (res.ok || res.status === 200 || res.status === 204) {
        return {
          success: true,
          latencyMs,
          provider: this.providerName,
          message: `Connection successfully established with ${this.providerName} (HTTP ${res.status}).`,
          timestamp: new Date().toISOString(),
          isSimulated: false,
          endpoint: this.endpointUrl,
        };
      }

      return {
        success: false,
        latencyMs,
        provider: this.providerName,
        message: `ERP gateway rejected handshake with HTTP ${res.status}: ${res.statusText}`,
        timestamp: new Date().toISOString(),
        isSimulated: false,
        endpoint: this.endpointUrl,
      };
    } catch (err: any) {
      clearTimeout(timer);
      const latencyMs = Date.now() - startTime;
      const isTimeout = err.name === "AbortError";

      return {
        success: false,
        latencyMs,
        provider: this.providerName,
        message: isTimeout
          ? `ERP gateway connection timed out after ${this.timeoutMs}ms.`
          : `Network handshake failed: ${err.message}`,
        timestamp: new Date().toISOString(),
        isSimulated: false,
        endpoint: this.endpointUrl,
      };
    }
  }

  async fetchRawStudents(options?: ERPFetchOptions): Promise<ERPRawStudent[] | ERPPaginatedStudents> {
    const ssrfCheck = validateOutboundUrl(this.endpointUrl, { allowedHosts: this.allowedHosts });
    if (!ssrfCheck.isValid) {
      throw new Error(`SSRF Validation Failed: ${ssrfCheck.error}`);
    }

    const targetUrl = new URL(this.endpointUrl);
    if (options?.page) targetUrl.searchParams.set("page", String(options.page));
    if (options?.limit) targetUrl.searchParams.set("limit", String(options.limit));
    if (options?.cursor) targetUrl.searchParams.set("cursor", options.cursor);
    if (options?.sinceTimestamp) {
      const iso =
        options.sinceTimestamp instanceof Date
          ? options.sinceTimestamp.toISOString()
          : String(options.sinceTimestamp);
      targetUrl.searchParams.set("since", iso);
    }

    const headers = this.buildAuthHeaders();
    let attempts = 0;
    const maxAttempts = 3;
    let lastError: any = null;

    while (attempts < maxAttempts) {
      attempts++;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const res = await safeFetchWithSsrf(
          targetUrl.toString(),
          {
            method: "GET",
            headers,
            signal: controller.signal,
          },
          { allowedHosts: this.allowedHosts }
        );

        clearTimeout(timer);

        if (res.status === 429 || res.status === 503) {
          // Bounded backoff
          const retryAfter = Number(res.headers.get("Retry-After")) || attempts * 1000;
          await new Promise((r) => setTimeout(r, Math.min(retryAfter, 3000)));
          continue;
        }

        if (!res.ok) {
          const bodyText = await res.text().catch(() => "");
          throw new Error(`Upstream ERP API error (${res.status}): ${bodyText.slice(0, 200)}`);
        }

        const json = await res.json();

        // Handle envelope responses: { data: [...], total, hasMore }
        if (Array.isArray(json)) {
          return json as ERPRawStudent[];
        }

        if (json && Array.isArray(json.data || json.students || json.items)) {
          const list = (json.data || json.students || json.items) as ERPRawStudent[];
          if (options?.limit) {
            return {
              students: list,
              hasMore: Boolean(json.hasMore ?? (list.length >= (options.limit || 0))),
              nextCursor: json.nextCursor || (options.page ? String(options.page + 1) : undefined),
              totalCount: json.total || json.totalCount,
              page: options.page || 1,
            };
          }
          return list;
        }

        throw new Error("Unexpected payload format from upstream ERP API: missing student array.");
      } catch (err: any) {
        clearTimeout(timer);
        lastError = err;
        if (attempts >= maxAttempts) break;
        await new Promise((r) => setTimeout(r, 500 * attempts));
      }
    }

    throw lastError || new Error("Failed to fetch records from upstream ERP after multiple retries.");
  }

  getProviderMetadata(): ERPProviderMetadata {
    return {
      providerType: "GENERIC_REST",
      providerName: this.providerName,
      isSimulated: false,
      supportedAuthTypes: ["NONE", "API_KEY", "BEARER", "BASIC"],
      capabilities: {
        pagination: true,
        incrementalSync: true,
        academicRecords: true,
        webhooks: true,
      },
    };
  }
}
