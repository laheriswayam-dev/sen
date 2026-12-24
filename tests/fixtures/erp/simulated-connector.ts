import { SIMULATED_ERP_STUDENTS } from "./mock-data.ts";
import { BaseERPConnector } from "../../../src/lib/erp/connectors/base.ts";
import type {
  ERPConnectionTestResult,
  ERPRawStudent,
  ERPFetchOptions,
  ERPPaginatedStudents,
  ERPProviderMetadata,
} from "../../../src/lib/erp/types.ts";

export class SimulatedMITADTERPConnector extends BaseERPConnector {
  readonly providerId = "simulated-mitadt-erp";
  readonly providerName = "MIT-ADT Simulated Campus ERP Gateway";
  readonly isSimulated = true;

  async testConnection(): Promise<ERPConnectionTestResult> {
    const startTime = Date.now();
    // Simulate real gateway network handshake (~75ms)
    await new Promise((resolve) => setTimeout(resolve, 75));

    return {
      success: true,
      latencyMs: Date.now() - startTime,
      provider: this.providerName,
      message: "Gateway handshake verified (Simulation Mode - Demo Environment)",
      timestamp: new Date().toISOString(),
      isSimulated: true,
      endpoint: "https://erp-gateway.mitadt.internal/api/v1/students/sync",
    };
  }

  async fetchRawStudents(options?: ERPFetchOptions): Promise<ERPRawStudent[] | ERPPaginatedStudents> {
    const records = JSON.parse(JSON.stringify(SIMULATED_ERP_STUDENTS));

    if (options && options.limit) {
      const page = options.page || 1;
      const start = (page - 1) * options.limit;
      const paginated = records.slice(start, start + options.limit);
      const hasMore = start + options.limit < records.length;

      return {
        students: paginated,
        hasMore,
        totalCount: records.length,
        page,
        nextCursor: hasMore ? String(page + 1) : undefined,
      };
    }

    return records;
  }

  getProviderMetadata(): ERPProviderMetadata {
    return {
      providerType: "SIMULATED_MOCK",
      providerName: this.providerName,
      isSimulated: true,
      supportedAuthTypes: ["NONE"],
      capabilities: {
        pagination: true,
        incrementalSync: false,
        academicRecords: false,
        webhooks: false,
      },
    };
  }
}

export const defaultERPConnector = new SimulatedMITADTERPConnector();
