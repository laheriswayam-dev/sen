/**
 * Pure TypeScript domain definitions for RiskPrediction entities.
 * Decoupled from Mongoose / MongoDB dependencies.
 */

import type { StudentRiskLevel } from "./student";

export interface IContributingFactor {
  factor: string;
  category: "ATTENDANCE" | "ACADEMIC" | "ENGAGEMENT" | "HISTORICAL";
  impact: "HIGH" | "MEDIUM" | "LOW";
  details: string;
  thresholdValue: string;
  studentValue: string;
  pointsContributed?: number;
}

export type IRiskFactorDetail = IContributingFactor;

export interface IRecommendedAction {
  id: string;
  title: string;
  description: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  category: "ACADEMIC_SUPPORT" | "ATTENDANCE_CHECK" | "ENGAGEMENT" | "DATA_VERIFICATION";
  suggestedRole?: "MENTOR" | "ADVISOR" | "FACULTY" | "DEPARTMENT_HEAD";
}

export interface IDataCoverage {
  hasGpa: boolean;
  hasAttendance: boolean;
  hasCourseMarks: boolean;
  hasAssignmentData: boolean;
  hasLmsActivity: boolean;
  completenessPercentage: number;
  missingFields: string[];
  isInsufficientData: boolean;
  warningMessage?: string;
}

export interface IRiskPrediction {
  id?: string;
  _id?: string;
  institutionId: string;
  studentId: string;
  studentRef?: string | null;
  classId?: string | null;
  academicTerm?: string;
  assessmentDate?: Date | string;
  engineType?: "RULE_BASED" | "ML_CLASSIFIER";
  riskScore?: number | null;
  predictedRiskScore?: number | null;
  riskLevel: StudentRiskLevel;
  confidenceScore?: number | null;
  modelVersion: string;
  explanation?: string;
  contributingFactors: IContributingFactor[];
  recommendedActions?: IRecommendedAction[];
  recommendedInterventions?: IRecommendedAction[];
  dataCoverage?: IDataCoverage;
  actionRecommended?: string;
  targetType?: "SUBJECT_FAILURE" | "SEMESTER_FAILURE" | "NEW_BACKLOG" | "ACADEMIC_DETERIORATION";
  targetSubjectCode?: string;
  targetSemester?: number;
  predictedFailureProbability?: number | null;
  modelProvider?: string;
  modelName?: string;
  featureSnapshotId?: string | null;
  predictionTimestamp?: Date | string;
  predictionHorizon?: "MID_TERM" | "END_OF_TERM" | "NEXT_SEMESTER" | "ACADEMIC_YEAR";
  dataQualityStatus?: "SUFFICIENT" | "PARTIAL" | "INSUFFICIENT";
  assessedByRole?: string | null;
  assessedByUserId?: string | null;
  calibrationVersion?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}
