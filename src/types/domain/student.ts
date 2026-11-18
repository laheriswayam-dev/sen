/**
 * Pure TypeScript domain definitions for Student entities.
 * Decoupled from Mongoose / MongoDB dependencies.
 */

import type { ProvenanceState } from "./academic-record";
export type { ProvenanceState };

export type StudentStatus =
  | "ENROLLED"
  | "ON_LEAVE"
  | "WITHDRAWN"
  | "GRADUATED"
  | "ARCHIVED";

export type AcademicStanding =
  | "GOOD_STANDING"
  | "ACADEMIC_WARNING"
  | "ACADEMIC_PROBATION"
  | "NOT_EVALUATED";

export type StudentRiskLevel = "CRITICAL" | "MODERATE" | "LOW" | "INSUFFICIENT_DATA";
export type RiskLevel = StudentRiskLevel;

export interface IStudent {
  id?: string;
  _id?: string;
  institutionId: string;
  studentId: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  cohort: string;
  semester: number;
  status: StudentStatus;
  currentSgpa?: number | null;
  currentCgpa?: number | null;
  /** @deprecated Use currentCgpa */
  currentGpa?: number | null;
  /** Historical 4.0 GPA scale backup value */
  legacyGpa4Scale?: number | null;
  totalCreditsEarned?: number;
  totalCreditsRegistered?: number;
  academicStanding?: AcademicStanding;
  activeBacklogsCount?: number;
  attendanceRate?: number | null;
  assignmentSubmissionRate?: number | null;
  lmsActivityHoursPerWeek?: number | null;
  currentRiskLevel: StudentRiskLevel;
  currentRiskScore?: number | null;
  isInsufficientData?: boolean;
  assignedMentorId?: string | null;
  assignedMentorName?: string;
  assignedMentorEmail?: string;
  academicYear?: "FY" | "SY" | "TY" | "Final Year" | string;
  division?: "A" | "B" | "C" | "D" | "E" | string;
  classId?: string;
  classRef?: string | null;
  departmentCode?: "CS" | "BBA" | "IT" | string;
  studyYear?: number;
  section?: "A" | "B" | string;
  specialization?: string;
  program?: string;
  sourceSystem?: string;
  externalSourceId?: string;
  provenanceState?: ProvenanceState;
  gpaScaleVersion?: string;
  lastAssessmentDate?: Date | string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export type CourseHistoryStatusCategory =
  | "CONFIRMED_PASS"
  | "ACTIVE_BACKLOG"
  | "STATUS_CONFLICT"
  | "CLEARED_REEXAM"
  | "IN_PROGRESS";

export interface CourseAdvisoryRecord {
  courseCode: string;
  courseName: string;
  credits: number;
  creditsEarned?: number;
  grade: string;
  gradePoint: number;
  resultStatus: "PASS" | "FAIL" | "BACKLOG" | "IN_PROGRESS" | "ABSENT" | "WITHDRAWN" | string;
  isBacklog: boolean;
  statusLabel?: string;
  statusCategory?: CourseHistoryStatusCategory;
  attemptNumber?: number;
  reExamStatus?: string;
  semester?: number;
  academicTerm?: string;
  attemptsCount?: number;
  isClearedBacklog?: boolean;
  prerequisiteCourseCode?: string;
  prerequisiteCourseName?: string;
  isPrerequisiteOfficial?: boolean;
  prerequisiteDisclaimer?: string;
  concernsSummary?: string;
  hasModuleLevelEvidence?: boolean;
  attendancePercentage?: number | null;
  lecturesAttended?: number | null;
  lecturesConducted?: number | null;
  midtermScore?: number | null;
  endSemScore?: number | null;
  practicalScore?: number | null;
}

export interface StudentAdvisoryProfile {
  id: string;
  token?: string;
  studentId?: string;
  displayName: string;
  archetypeLabel?: string;
  institutionId?: string;
  department: string;
  program?: string;
  semester: number;
  academicYear?: string;
  division?: string;
  currentSgpa: number | null;
  currentCgpa: number | null;
  activeBacklogsCount: number;
  totalCreditsEarned?: number | null;
  totalCreditsRegistered?: number | null;
  totalProgrammeCredits?: number | null;
  attendanceRate?: number | null;
  assignmentSubmissionRate?: number | null;
  lmsActivityHoursPerWeek?: number | null;
  currentRiskScore?: number | null;
  currentRiskLevel?: StudentRiskLevel | null;
  courseRecords?: CourseAdvisoryRecord[];
  previousInterventions?: any[];
  missingIndicators?: string[];
  simulationNotes?: string;
  hasLongitudinalHistory?: boolean;
  applicableRegulations?: string;
  totalLecturesAttended?: number | null;
  totalLecturesConducted?: number | null;
  totalLecturesMissed?: number | null;
  institutionalAttendanceTarget?: number | null;
  remainingScheduledLectures?: number | null;
  attendanceDiscrepancyNote?: string | null;
  riskFactors?: Array<{
    factor: string;
    score?: number;
    pointsContributed?: number;
    category?: string;
    impact?: string;
    weight?: number;
    description?: string;
    details?: string;
  }>;
}

