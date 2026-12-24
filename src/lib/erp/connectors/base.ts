import type {
  IERPConnector,
  ERPConnectionTestResult,
  ERPRawStudent,
  ERPRawAcademicRecord,
  ERPFetchOptions,
  ERPPaginatedStudents,
  ERPProviderMetadata,
} from "../types.ts";

export abstract class BaseERPConnector implements IERPConnector {
  abstract readonly providerId: string;
  abstract readonly providerName: string;
  abstract readonly isSimulated: boolean;

  abstract testConnection(): Promise<ERPConnectionTestResult>;
  abstract fetchRawStudents(options?: ERPFetchOptions): Promise<ERPRawStudent[] | ERPPaginatedStudents>;
  fetchRawAcademicRecords?(options?: ERPFetchOptions): Promise<ERPRawAcademicRecord[]>;
  getProviderMetadata?(): ERPProviderMetadata;
}
