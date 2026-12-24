import { SupabaseRepository } from "../../db/supabase-repository.ts";
import { GenericRestERPConnector } from "./generic-rest-connector.ts";
import { decryptCredential } from "../crypto.ts";
import type { IERPConnector, ERPProviderType } from "../types.ts";

/**
 * Resolves and instantiates the authorized ERP connector for a given institution.
 * Dynamically switches between supported live Generic REST, Banner, or PeopleSoft SIS adapters.
 * Strictly prohibits simulated / mock data generation in production runtime.
 */
export async function getERPConnectorForInstitution(institutionId: string): Promise<IERPConnector> {
  if (!institutionId || institutionId.trim().length === 0) {
    throw new Error("Institution ID is required to resolve ERP connector.");
  }

  const config = await SupabaseRepository.getInstitutionERPConfig(institutionId);

  if (!config || !config.isActive) {
    throw new Error(`No active ERP configuration found for institution: ${institutionId}`);
  }

  if (config.providerType === "SIMULATED_MOCK") {
    throw new Error(
      `SIMULATED_MOCK is not a supported operational ERP provider. Please configure a genuine Generic REST, Banner SIS, or PeopleSoft SIS integration for institution: ${institutionId}`
    );
  }

  return instantiateConnectorFromConfig(config);
}

/**
 * Instantiates an adapter directly from a configuration object.
 * Useful for connection testing before committing configuration to the database.
 */
export function instantiateConnectorFromConfig(config: {
  providerType?: ERPProviderType;
  providerName?: string;
  endpointUrl?: string;
  authType?: "NONE" | "API_KEY" | "BEARER" | "BASIC" | "OAUTH2";
  encryptedCredentials?: string;
  rawCredentials?: Record<string, string>;
}): IERPConnector {
  const providerType = config.providerType || "GENERIC_REST";

  if (providerType === "SIMULATED_MOCK") {
    throw new Error(
      "SIMULATED_MOCK is disabled in production runtime. Please configure a genuine Generic REST, Banner SIS, or PeopleSoft SIS integration."
    );
  }

  if (
    providerType === "GENERIC_REST" ||
    providerType === "BANNER_SIS" ||
    providerType === "PEOPLESOFT_SIS"
  ) {
    if (!config.endpointUrl) {
      throw new Error("ERP endpoint URL is required for live REST/SIS connectors.");
    }

    let credentials: any = config.rawCredentials || {};
    if (config.encryptedCredentials) {
      try {
        const decryptedStr = decryptCredential(config.encryptedCredentials);
        credentials = JSON.parse(decryptedStr);
      } catch (err) {
        console.error("[ERP Factory] Failed to decrypt connector credentials:", err);
      }
    }

    return new GenericRestERPConnector({
      providerId: `${providerType.toLowerCase()}-${config.providerName?.toLowerCase().replace(/\s+/g, "-") || "custom"}`,
      providerName: config.providerName || `${providerType} SIS Gateway`,
      endpointUrl: config.endpointUrl,
      authType: config.authType || "NONE",
      credentials,
    });
  }

  throw new Error(
    `Unsupported ERP provider type: ${providerType}. Supported operational providers: GENERIC_REST, BANNER_SIS, PEOPLESOFT_SIS.`
  );
}
