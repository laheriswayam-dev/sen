/**
 * Pure TypeScript domain definitions for AcademicPerformanceSnapshots.
 * Corresponds to PostgreSQL table 'academic_performance_snapshots'.
 * Immutable pre-outcome feature snapshots designed for Gemma 4 training and inference.
 */

import type { ProvenanceState } from "./academic-record";

export type SnapshotCheckpoint =
  | "DAY_30_ONBOARDING"
  | "PRE_MIDTERM"
  | "POST_MIDTERM"
  | "PRE_FINAL_EXAM"
  | "END_OF_TERM_AUDIT";

export type SnapshotOutcomeStatus =
  | "PASS"
  | "FAIL"
  | "DETAINED"
  | "WITHDRAWN"
  | "PENDING";

export interface IAcademicPerformanceSnapshot {
  id?: string;
  _id?: string;
  institutionId: string;
  studentId: string;
  studentRef?: string | null;
  classId?: string | null;
  classRef?: string | null;
  departmentCode: "CS" | "BBA" | "IT" | string;
  academicTerm: string;
  studyYear: number;
  semester: number;
  subjectCode?: string | null;
  snapshotTimestamp: Date | string;
  snapshotCheckpoint: SnapshotCheckpoint;

  // Pre-outcome features at snapshot checkpoint
  attendancePercentage?: number | null;
  lecturesAttended?: number | null;
  lecturesConducted?: number | null;
  internalMarksAvailable?: number | null;
  maxInternalMarksAvailable?: number | null;
  assignmentSubmissionRate?: number | null;
  assignmentsCompleted?: number | null;
  totalAssignments?: number | null;
  lmsActivityHoursPerWeek?: number | null;
  previousSemesterSgpa?: number | null;
  cumulativeCgpa?: number | null;
  activeBacklogsCount?: number | null;
  dataCompletenessScore: number;
  featurePayload: Record<string, any>;

  // Governance & Immutability
  provenanceState: ProvenanceState;
  isImmutable: boolean;
  version: number;
  createdAt?: Date | string;

  // Ground truth outcome (attached strictly post-hoc)
  actualOutcomeStatus?: SnapshotOutcomeStatus | null;
  actualFinalGrade?: string | null;
  actualTotalMarks?: number | null;
  actualOutcomePublishedAt?: Date | string | null;
  outcomeRecordedAt?: Date | string | null;
}

export interface ISnapshotOutcomeAttachment {
  actualOutcomeStatus: SnapshotOutcomeStatus;
  actualFinalGrade?: string;
  actualTotalMarks?: number;
  actualOutcomePublishedAt: Date | string;
}

