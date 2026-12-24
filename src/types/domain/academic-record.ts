/**
 * Pure TypeScript domain definitions for AcademicRecord entities.
 * Decoupled from Mongoose / MongoDB dependencies.
 */

export type CourseResultStatus =
  | "PASS"
  | "FAIL"
  | "INCOMPLETE"
  | "AUDIT"
  | "ABSENT"
  | "WITHDRAWN"
  | "IN_PROGRESS"
  | "DETAINED"
  | "WITHHELD"
  | "EXEMPTED";

export type AssessmentType =
  | "INTERNAL_ONLY"
  | "FINAL_SEMESTER"
  | "CONTINUOUS_EVALUATION"
  | "INTERNAL"
  | "MIDTERM"
  | "END_SEMESTER"
  | "PRACTICAL"
  | "ASSIGNMENT"
  | "QUIZ";

export type ProvenanceState =
  | "VERIFIED_HISTORICAL"
  | "SYNTHETIC_DEMO"
  | "LIVE_OPERATIONAL"
  | "IMPORTED_UNVERIFIED";

export type ReExamStatus =
  | "ELIGIBLE"
  | "REGISTERED"
  | "PASSED"
  | "FAILED"
  | "NOT_APPLICABLE";

export interface IAcademicRecord {
  id?: string;
  _id?: string;
  institutionId: string;
  studentId: string;
  studentRef?: string | null;
  classId?: string | null;
  classRef?: string | null;
  academicTerm: string;
  semester?: number;
  studyYear?: number;
  academicYear?: string;
  courseCode: string;
  courseName: string;
  credits: number;
  attendancePercentage?: number | null;
  lecturesAttended?: number;
  lecturesConducted?: number;
  midtermScore?: number;
  endSemScore?: number;
  internalScore?: number;
  practicalScore?: number;
  totalMarks?: number;
  letterGrade?: string;
  gradePoint?: number | null;
  resultStatus: CourseResultStatus;
  creditsEarned: number;
  isBacklog?: boolean;
  attemptNumber?: number;
  reExamStatus?: ReExamStatus;
  assessmentType: AssessmentType;
  provenanceState?: ProvenanceState;
  assignmentSubmissionRate?: number;
  assignmentsCompleted?: number;
  totalAssignments?: number;
  lmsActivityHoursPerWeek?: number;
  estimatedGrade?: string;
  finalGrade?: string;
  isCurrentTerm?: boolean;
  sourceSystem?: string;
  originalGradeScale?: string;
  migrationRunId?: string;
  resultPublishedAt?: Date | string;
  verificationStatus?: string;
  verifiedAt?: Date | string;
  verifiedBy?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

