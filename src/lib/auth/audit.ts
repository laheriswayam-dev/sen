/**
 * EDU-INSIGHT — Immutable Security Audit Logging Service (Supabase-Only)
 *
 * Persists security audit events to Supabase PostgreSQL via SupabaseRepository.
 * Enforces sanitization: never logs plaintext passwords, hashes, tokens, or sensitive secrets.
 */

import { SupabaseRepository } from "../db/supabase-repository.ts";

export interface LogAuditParams {
  institutionId: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action:
    | "AUTH_LOGIN_SUCCESS"
    | "AUTH_LOGIN_FAILED"
    | "AUTH_LOGOUT"
    | "USER_CREATED"
    | "USER_UPDATED"
    | "USER_DEACTIVATED"
    | "USER_STATUS_CHANGED"
    | "USER_ROLE_CHANGED"
    | "STUDENT_RECORD_ACCESSED"
    | "STUDENT_RECORD_MODIFIED"
    | "STUDENT_CREATED"
    | "STUDENT_UPDATED"
    | "STUDENT_ARCHIVED"
    | "ACADEMIC_RECORD_CREATED"
    | "ACADEMIC_RECORD_UPDATED"
    | "CSV_IMPORT_COMPLETED"
    | "INTERVENTION_RECORDED"
    | "INTERVENTION_CREATED"
    | "INTERVENTION_UPDATED"
    | "INTERVENTION_REASSIGNED"
    | "INTERVENTION_STATUS_CHANGED"
    | "INTERVENTION_FOLLOW_UP_ADDED"
    | "INTERVENTION_COMPLETED"
    | "RISK_ASSESSED"
    | "RISK_BATCH_ASSESSED"
    | "ML_PREDICTION_GENERATED"
    | "REPORT_EXPORTED"
    | "ANALYTICS_VIEWED"
    | "AI_QUERY_EXECUTED"
    | "AI_RISK_EXPLAINED"
    | "CLASS_CREATED"
    | "CLASS_UPDATED"
    | "FACULTY_ASSIGNED_TO_CLASS"
    | "RISK_ASSESSED"
    | "RISK_ASSESSMENT_COMPLETED"
    | "RISK_BATCH_ASSESSED"
    | "ERP_CONNECTOR_CONFIGURED"
    | "ERP_CONFIG_UPDATED"
    | "ERP_CONNECTION_TESTED"
    | "ERP_SYNC_PREVIEWED"
    | "ERP_SYNC_COMMITTED"
    | "ERP_WEBHOOK_ACCEPTED"
    | "ERP_WEBHOOK_REJECTED"
    | "SYSTEM_CONFIG_CHANGED"
    | "ATTENDANCE_SESSION_CREATED"
    | "ATTENDANCE_RECORD_UPDATED"
    | "ATTENDANCE_SESSION_CANCELLED"
    | "ATTENDANCE_SESSION_UPDATED"
    | "ATTENDANCE_AUDIT_CLASSIFIED"
    | "BBA_FACULTY_ALLOCATED"
    | "FACULTY_PROFILE_UPDATED";
  resourceType: "STUDENT" | "ACADEMIC_RECORD" | "RISK_PREDICTION" | "INTERVENTION" | "USER" | "SYSTEM_CONFIG" | "REPORT" | "CLASS" | "ATTENDANCE_SESSION" | "ATTENDANCE_RECORD" | "FACULTY_PROFILE";
  resourceId?: string;
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Persists an immutable security audit event.
 * Never logs plaintext passwords, hashes, tokens, or sensitive personal data.
 */
export async function recordAuditLog(params: LogAuditParams): Promise<void> {
  try {
    // Sanitize details to guarantee no secrets or passwords are included
    const sanitizedDetails: Record<string, any> = {};
    if (params.details) {
      for (const [k, v] of Object.entries(params.details)) {
        if (/password|token|secret|hash|authorization/i.test(k)) {
          sanitizedDetails[k] = "[REDACTED]";
        } else {
          sanitizedDetails[k] = v;
        }
      }
    }

    await SupabaseRepository.recordAuditLog({
      institutionId: params.institutionId,
      actorId: params.actorId,
      actorEmail: params.actorEmail.toLowerCase(),
      actorRole: params.actorRole,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      details: sanitizedDetails,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
  } catch (err) {
    // Audit logging failure must never crash the main application flow
    console.error("[AuditLog Failure]:", err);
  }
}
