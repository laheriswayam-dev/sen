/**
 * Pure TypeScript domain definitions for Intervention entities.
 * Decoupled from Mongoose / MongoDB dependencies.
 */

export type InterventionType =
  | "ACADEMIC_TUTORING"
  | "ATTENDANCE_COUNSELING"
  | "WELLNESS_CHECK"
  | "ADVISING_SESSION";

export type InterventionStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "FOLLOW_UP_REQUIRED"
  | "RESOLVED"
  | "COMPLETED"
  | "CANCELLED";

export type InterventionPriority = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export interface IFollowUpEntry {
  id: string;
  date: Date | string;
  actorId: string;
  actorName: string;
  actorRole: string;
  actionTaken: string;
  observations: string;
  outcome?: string;
  nextSteps?: string;
  nextFollowUpDate?: Date | string;
  createdAt?: Date | string;
}

export interface IStudentMetricSnapshot {
  gpa: number;
  attendanceRate: number;
  riskScore: number;
  riskLevel: string;
  recordedAt?: Date | string;
}

export interface IIntervention {
  id?: string;
  _id?: string;
  institutionId: string;
  studentId: string;
  studentRef?: string | null;
  title: string;
  department?: string;
  assignedMentorId?: string | null;
  assignedStaffId?: string | null;
  assignedStaffName?: string;
  assignedStaffEmail?: string;
  assignedStaffRole?: string;
  mentorName: string;
  interventionType: InterventionType;
  priority: InterventionPriority;
  status: InterventionStatus;
  sessionDate: Date | string;
  dueDate?: Date | string;
  notes: string;
  actionItems: string[];
  nextFollowUpDate?: Date | string;
  outcomeSummary?: string;
  linkedRiskScore?: number | null;
  linkedRiskLevel?: string;
  triggerReason?: string;
  followUps: IFollowUpEntry[];
  completedAt?: Date | string;
  completedBy?: string;
  completionNotes?: string;
  finalOutcome?: "RECOVERED" | "IMPROVED" | "MAINTAINED" | "UNRESOLVED" | "TRANSFERRED" | "WITHDRAWN" | string;
  baselineSnapshot?: IStudentMetricSnapshot;
  postOutcomeSnapshot?: IStudentMetricSnapshot;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

