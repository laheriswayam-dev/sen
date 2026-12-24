/**
 * Pure TypeScript domain definitions for AuditLog entities.
 * Decoupled from Mongoose / MongoDB dependencies.
 */

export interface IAuditLog {
  id?: string;
  _id?: string;
  institutionId: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType:
    | "STUDENT"
    | "ACADEMIC_RECORD"
    | "RISK_PREDICTION"
    | "INTERVENTION"
    | "USER"
    | "SYSTEM_CONFIG"
    | "REPORT"
    | string;
  resourceId?: string;
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  timestamp?: Date | string;
}

