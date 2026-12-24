export type { RiskLevel } from "@/types";
import type { RiskLevel } from "@/types";

export type FactorCategory = "ATTENDANCE" | "ACADEMIC" | "ENGAGEMENT" | "HISTORICAL";
export type FactorImpact = "HIGH" | "MEDIUM" | "LOW";

export interface ContributingFactor {
  factor: string;
  category: FactorCategory;
  impact: FactorImpact;
  details: string;
  thresholdValue: string;
  studentValue: string;
  pointsContributed: number;
}

export interface RecommendedAction {
  id: string;
  title: string;
  description: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  category: "ACADEMIC_SUPPORT" | "ATTENDANCE_CHECK" | "ENGAGEMENT" | "DATA_VERIFICATION";
  suggestedRole: "MENTOR" | "ADVISOR" | "FACULTY" | "DEPARTMENT_HEAD";
}

export interface DataCoverage {
  hasCgpa: boolean;
  hasGpa?: boolean; // Deprecated alias
  hasAttendance: boolean;
  hasCourseMarks: boolean;
  hasAssignmentData: boolean;
  hasLmsActivity: boolean;
  completenessPercentage: number;
  missingFields: string[];
  isInsufficientData: boolean;
  warningMessage?: string;
}

export interface CourseRecordSummary {
  courseCode: string;
  courseName?: string;
  credits?: number;
  attendancePercentage?: number | null;
  midtermScore?: number;
  endSemScore?: number;
  totalMarks?: number;
  letterGrade?: string;
  gradePoint?: number | null;
  resultStatus?: string;
  assignmentSubmissionRate?: number;
  assignmentsCompleted?: number;
  totalAssignments?: number;
  isBacklog?: boolean;
  attemptNumber?: number;
  reExamStatus?: string;
}

export type RiskEngineVersion = "rule-v1.0" | "rule-v2.0";

export interface PolicyContextResult {
  institutionalAttendanceTarget?: number;
  debarmentThreshold?: number;
  backlogProbationLimit?: number;
  isDebarmentRisk?: boolean;
  isPolicyAvailable?: boolean;
  activeBacklogsCount?: number;
  isCondonationEligible?: boolean;
  condonationThreshold?: number;
  isProvisionalPolicy?: boolean;
}

export interface RiskAssessmentInput {
  studentId: string;
  institutionId?: string;
  firstName?: string;
  lastName?: string;
  currentCgpa?: number | null;
  currentSgpa?: number | null;
  /** @deprecated Use currentCgpa */
  currentGpa?: number | null;
  attendanceRate?: number | null;
  assignmentSubmissionRate?: number | null;
  lmsActivityHoursPerWeek?: number | null;
  semester?: number;
  backlogCount?: number;
  isInsufficientData?: boolean;
  is_insufficient_data?: boolean;
  institutionPolicy?: any; // IInstitutionPolicy
  courses?: CourseRecordSummary[];
}

export interface RiskAssessmentResult {
  studentId: string;
  riskScore: number; // 0 to 100
  riskLevel: RiskLevel;
  riskClassification?: RiskLevel;
  engineType: "RULE_BASED";
  modelVersion: string; // e.g. "rule-v1.0" | "rule-v2.0"
  assessmentDate: Date;
  explanation: string;
  contributingFactors: ContributingFactor[];
  recommendedActions: RecommendedAction[];
  dataCoverage: DataCoverage;
  confidenceScore: number; // 0.0 to 1.0 based on data completeness
  actionRecommended?: string; // Summary of primary recommendation
  policyContext?: PolicyContextResult;
}

export interface RiskEngineThresholds {
  attendance: {
    critical: number; // e.g. 70.0%
    warning: number;  // e.g. 75.0%
    watch: number;    // e.g. 80.0%
  };
  cgpa: {
    critical: number; // 5.00
    warning: number;  // 6.25
    watch: number;    // 7.00
  };
  /** @deprecated Use cgpa */
  gpa?: {
    critical: number;
    warning: number;
    watch: number;
  };
  courseMidterm: {
    critical: number; // 50.0%
    warning: number;  // 60.0%
  };
  assignments: {
    critical: number; // 60.0%
    warning: number;  // 75.0%
    watch: number;    // 85.0%
  };
  lmsActivity: {
    critical: number; // 2.0 hrs/wk
    warning: number;  // 4.0 hrs/wk
  };
}

export interface RiskEngineWeights {
  attendanceMaxPoints: number;    // 35
  academicCgpaMaxPoints: number;  // 35
  academicGpaMaxPoints?: number;  // 35
  assignmentsMaxPoints: number;   // 18
  lmsEngagementMaxPoints: number; // 12
}

export interface RiskEngineConfig {
  version: string;
  thresholds: RiskEngineThresholds;
  weights: RiskEngineWeights;
  criticalScoreThreshold: number; // 60
  moderateScoreThreshold: number; // 30
}
