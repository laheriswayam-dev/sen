/**
 * Pure TypeScript domain definitions for ERP and Sync entities.
 * Decoupled from Mongoose / MongoDB dependencies.
 */

export type ERPProviderType =
  | "GENERIC_REST"
  | "BANNER_SIS"
  | "PEOPLESOFT_SIS"
  | "CSV_FALLBACK"
  /** @deprecated Unsupported in production. Existing records will fail safely. */
  | "SIMULATED_MOCK";

export interface IInstitutionERPConfig {
  id?: string;
  _id?: string;
  institutionId: string;
  providerType: ERPProviderType;
  providerName: string;
  provider?: string;
  endpointUrl?: string;
  apiEndpoint?: string;
  authType: "NONE" | "API_KEY" | "BEARER" | "BASIC" | "OAUTH2";
  encryptedCredentials?: string;
  webhookSecretEncrypted?: string;
  syncMode?: "INSERT_ONLY" | "UPDATE_METRICS_ONLY" | "FULL_SYNC";
  syncFrequency?: string;
  lastSyncAt?: Date | string;
  lastSyncJobId?: string;
  lastSyncStatus?: string;
  syncStatus?: string;
  lastCheckpoint?: string;
  isActive: boolean;
  isEnabled?: boolean;
  fieldMappings?: Record<string, any>;
  updatedByEmail?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface IERPSyncLog {
  id?: string;
  _id?: string;
  institutionId: string;
  jobId?: string;
  providerId?: string;
  providerName?: string;
  triggerType?: string;
  isSimulated?: boolean;
  triggeredByEmail?: string;
  triggeredById?: string;
  status: "SUCCESS" | "PARTIAL_SUCCESS" | "FAILED" | "DRY_RUN";
  syncMode?: "INSERT_ONLY" | "UPDATE_METRICS_ONLY" | "FULL_SYNC" | "DRY_RUN";
  metrics?: {
    discovered: number;
    inserted: number;
    updated: number;
    skipped: number;
    rejected: number;
    failed: number;
  };
  recordsProcessed?: number;
  recordsCreated?: number;
  recordsUpdated?: number;
  recordsFailed?: number;
  diagnostics?: Array<{
    studentId?: string;
    externalId?: string;
    reason: string;
    severity: "ERROR" | "WARNING" | "INFO";
  }>;
  errorDetails?: Record<string, any>;
  durationMs: number;
  createdAt?: Date | string;
}
