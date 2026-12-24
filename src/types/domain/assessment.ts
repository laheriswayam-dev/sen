/**
 * Pure TypeScript domain definitions for Assessments and StudentAssessmentScores.
 * Corresponds to PostgreSQL tables 'assessments' and 'student_assessment_scores'.
 */

import type { ProvenanceState } from "./academic-record";

export type DetailedAssessmentType =
  | "INTERNAL"
  | "MIDTERM"
  | "END_SEMESTER"
  | "PRACTICAL"
  | "ASSIGNMENT"
  | "QUIZ";

export type SubmissionStatus =
  | "SUBMITTED"
  | "GRADED"
  | "ABSENT"
  | "EXCUSED"
  | "PENDING"
  | "LATE";

export interface IAssessment {
  id?: string;
  _id?: string;
  institutionId: string;
  classId?: string | null;
  classRef?: string | null;
  departmentCode: "CS" | "BBA" | "IT" | string;
  academicTerm: string;
  studyYear: number;
  semester: number;
  courseCode: string;
  courseName: string;
  assessmentType: DetailedAssessmentType;
  title: string;
  maxMarks: number;
  weightagePercentage?: number | null;
  assessmentDate: Date | string;
  resultPublicationDate?: Date | string | null;
  provenanceState: ProvenanceState;
  createdBy?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface IStudentAssessmentScore {
  id?: string;
  _id?: string;
  institutionId: string;
  assessmentId: string;
  studentId: string;
  studentRef?: string | null;
  marksObtained: number | null;
  submissionStatus: SubmissionStatus;
  remarks?: string | null;
  recordedTimestamp?: Date | string;
  updatedAt?: Date | string;
  // Joined or resolved fields for UI convenience
  assessmentTitle?: string;
  courseCode?: string;
  courseName?: string;
  maxMarks?: number;
  assessmentType?: DetailedAssessmentType;
}

export interface IAssessmentSummary {
  assessmentId: string;
  title: string;
  maxMarks: number;
  totalSubmissions: number;
  gradedCount: number;
  absentCount: number;
  pendingCount: number;
  averageMarks: number | null;
  highestMarks: number | null;
  lowestMarks: number | null;
  passingCount: number;
  passingThreshold?: number;
  passingPercentage?: number;
  passRatePercentage?: number | null;
  passingCriteriaSource?: "EXPLICIT_MARKS" | "EXPLICIT_PERCENTAGE" | "INSTITUTION_POLICY" | "DEFAULT_STANDARD_40";
}

