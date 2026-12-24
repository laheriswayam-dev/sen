/**
 * Core Application Types
 * Includes both frontend view models and independent backend domain models.
 */

// Export all pure domain models
import type { RiskLevel, InterventionPriority } from "./domain";
export * from "./domain";

export interface Student {
  id: string;
  studentId: string; // e.g. STU-2026-0812
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  cohort: string; // e.g. "Class of 2027"
  semester: number;
  currentGpa: number;
  attendanceRate?: number | null; // e.g. 74.5 (%)
  assignmentSubmissionRate?: number | null; // e.g. 68.0 (%)
  lmsActivityHoursPerWeek?: number | null;
  riskLevel: RiskLevel;
  riskScore?: number | null; // 0 to 100, or null if unassessed/insufficient data
  flaggedDate: string;
  primaryRiskFactors: string[];
  assignedMentor?: {
    name: string;
    email: string;
    department: string;
  };
  academicYear?: "FY" | "SY" | "TY" | "Final Year" | string;
  division?: "A" | "B" | "C" | "D" | "E" | string;
  classId?: string;
  specialization?: string;
  program?: string;
  status?: "ENROLLED" | "ON_LEAVE" | "WITHDRAWN" | "GRADUATED" | string;
  interventionsCount: number;
}

export interface MetricSummary {
  totalStudents: number;
  criticalRiskCount: number;
  moderateRiskCount: number;
  lowRiskCount: number;
  averageAttendanceRate: number;
  activeInterventionsCount: number;
  attendanceTrendPercentage: number;
  gpaAverage: number;
}

export interface EarlyWarningAlert {
  id: string;
  studentId: string;
  studentName: string;
  department: string;
  riskLevel: RiskLevel;
  triggerReason: string;
  timestamp: string;
  acknowledged: boolean;
}

export interface AcademicRecord {
  courseCode: string;
  courseName: string;
  credits: number;
  midtermScore: number;
  assignmentsCompleted: number;
  totalAssignments: number;
  attendanceRate: number;
  gradeEstimate: string;
}

export interface RiskFactorExplanation {
  factor: string;
  category: "ATTENDANCE" | "ACADEMIC" | "ENGAGEMENT" | "HISTORICAL";
  impact: "HIGH" | "MEDIUM" | "LOW";
  details: string;
  thresholdValue: string;
  studentValue: string;
}

export type InterventionStatusType =
  | "OPEN"
  | "IN_PROGRESS"
  | "FOLLOW_UP_REQUIRED"
  | "RESOLVED"
  | "COMPLETED"
  | "CANCELLED";

export interface FollowUpEntry {
  id: string;
  date: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  actionTaken: string;
  observations: string;
  outcome?: string;
  nextSteps?: string;
  nextFollowUpDate?: string;
  createdAt: string;
}

export interface InterventionRecord {
  id: string;
  studentId: string;
  studentName?: string;
  title?: string;
  department?: string;
  date: string;
  dueDate?: string;
  mentorName: string;
  assignedStaffEmail?: string;
  assignedStaffRole?: string;
  interventionType: "ACADEMIC_TUTORING" | "ATTENDANCE_COUNSELING" | "WELLNESS_CHECK" | "ADVISING_SESSION";
  priority?: InterventionPriority;
  notes: string;
  actionItems: string[];
  status: InterventionStatusType;
  nextFollowUpDate?: string;
  linkedRiskScore?: number;
  linkedRiskLevel?: string;
  triggerReason?: string;
  followUps?: FollowUpEntry[];
  completedAt?: string;
  completedBy?: string;
  completionNotes?: string;
  finalOutcome?: string;
}
