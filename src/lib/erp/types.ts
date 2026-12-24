export type ERPProviderType =
  | "GENERIC_REST"
  | "BANNER_SIS"
  | "PEOPLESOFT_SIS"
  | "CSV_FALLBACK"
  /** @deprecated Unsupported in production. Existing records will fail safely. */
  | "SIMULATED_MOCK";

export interface ERPRawStudent {
  external_student_id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  institutional_email: string;
  department: string;
  academic_year?: string;
  cohort?: string;
  semester?: number | string;
  enrollment_status?: string;
  program?: string;
  specialization?: string;
  current_gpa?: number | string;
  current_cgpa?: number | string;
  current_sgpa?: number | string;
  total_credits_earned?: number | string;
  attendance_rate?: number | string;
  assignment_submission_rate?: number | string;
  lms_hours_per_week?: number | string;
  mentor_name?: string;
  mentor_email?: string;
}

export interface ERPRawAcademicRecord {
  external_record_id: string;
  external_student_id: string;
  course_code: string;
  course_name: string;
  credits: number;
  term_code: string;
  attendance_percentage: number;
  midterm_score?: number;
  final_grade?: string;
}

export interface ERPConnectionTestResult {
  success: boolean;
  latencyMs: number;
  provider: string;
  message: string;
  timestamp: string;
  isSimulated: boolean;
  endpoint?: string;
}

export type ERPValidationStatus =
  | "READY_TO_INSERT"
  | "DUPLICATE_SKIPPED"
  | "VALIDATION_ERROR";

export interface ERPMappedStudentPreview {
  raw: ERPRawStudent;
  mapped: {
    studentId: string;
    firstName: string;
    lastName: string;
    email: string;
    department: string;
    academicYear?: string;
    cohort: string;
    semester: number;
    status: string;
    program?: string;
    specialization?: string;
    currentGpa: number;
    attendanceRate: number;
    assignmentSubmissionRate: number;
    lmsActivityHoursPerWeek: number;
    sourceSystem: string;
    externalSourceId: string;
    assignedMentorName?: string;
    assignedMentorEmail?: string;
  };
  status: ERPValidationStatus;
  reasons: string[];
  existingStudentId?: string;
}

export interface ERPPreviewResult {
  providerId: string;
  providerName: string;
  isSimulated: boolean;
  discoveredCount: number;
  insertableCount: number;
  skippedCount: number;
  rejectedCount: number;
  previews: ERPMappedStudentPreview[];
  generatedAt: string;
}

export interface ERPSyncOptions {
  syncMode?: "INSERT_ONLY" | "UPDATE_METRICS_ONLY" | "FULL_SYNC";
  selectedExternalIds?: string[];
}

export interface ERPSyncResult {
  jobId: string;
  success: boolean;
  providerId: string;
  providerName: string;
  isSimulated: boolean;
  syncMode: "INSERT_ONLY" | "UPDATE_METRICS_ONLY" | "FULL_SYNC";
  counts: {
    discovered: number;
    inserted: number;
    updated: number;
    skipped: number;
    rejected: number;
    failed: number;
  };
  insertedStudentIds: string[];
  durationMs: number;
  diagnostics: Array<{
    studentId?: string;
    externalId?: string;
    reason: string;
    severity: "ERROR" | "WARNING" | "INFO";
  }>;
}

export interface ERPFetchOptions {
  page?: number;
  limit?: number;
  cursor?: string;
  sinceTimestamp?: string | Date;
  incremental?: boolean;
}

export interface ERPPaginatedStudents {
  students: ERPRawStudent[];
  hasMore: boolean;
  nextCursor?: string;
  totalCount?: number;
  page?: number;
}

export interface ERPProviderMetadata {
  providerType: ERPProviderType;
  providerName: string;
  isSimulated: boolean;
  supportedAuthTypes: Array<"NONE" | "API_KEY" | "BEARER" | "BASIC" | "OAUTH2">;
  capabilities: {
    pagination: boolean;
    incrementalSync: boolean;
    academicRecords: boolean;
    webhooks: boolean;
  };
}

export interface IERPConnector {
  readonly providerId: string;
  readonly providerName: string;
  readonly isSimulated: boolean;
  testConnection(): Promise<ERPConnectionTestResult>;
  fetchRawStudents(options?: ERPFetchOptions): Promise<ERPRawStudent[] | ERPPaginatedStudents>;
  fetchRawAcademicRecords?(options?: ERPFetchOptions): Promise<ERPRawAcademicRecord[]>;
  getProviderMetadata?(): ERPProviderMetadata;
}
