/**
 * Pure TypeScript domain definitions for InstitutionConfig entities.
 * Decoupled from Mongoose / MongoDB dependencies.
 */

import type { IInstitutionPolicy } from "@/lib/academic/institution-policy";

export interface IRiskThresholds {
  minAttendanceRate?: number; // default: 75.0%
  criticalAttendanceRate?: number; // default: 70.0%
  attendanceWatchRate?: number; // default: 80.0%
  midtermPassMark?: number; // default: 50.0%
  minAssignmentCompletionRate?: number; // default: 75.0%
  criticalAssignmentCompletionRate?: number; // default: 60.0%
  assignmentWatchRate?: number; // default: 85.0%
  minCgpaWarning?: number; // default: 6.25
  criticalCgpa?: number; // default: 5.00
  cgpaWatch?: number; // default: 7.00

  // Database / test suite aliases
  attendanceCriticalThreshold?: number;
  attendanceModerateThreshold?: number;
  cgpaCriticalThreshold?: number;
  cgpaModerateThreshold?: number;
  midtermPassingScore?: number;
  assignmentWarningThreshold?: number;
  lmsActivityWarningThreshold?: number;
  [key: string]: any;
}

export type { IInstitutionPolicy };

export interface IInstitutionConfig {
  id?: string;
  _id?: string;
  institutionId: string;
  activeAcademicTerm?: string;
  riskThresholds: IRiskThresholds;
  institutionPolicy?: IInstitutionPolicy;
  updatedBy?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

