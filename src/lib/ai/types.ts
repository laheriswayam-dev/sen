/**
 * EDU-INSIGHT — Grounded AI Advisory & Evidence Domain Types
 *
 * Defines bounded, minimal, PII-stripped evidence Data Transfer Objects (DTOs)
 * for AI decision-support without exposing database models or leaking PII.
 */

import type { RiskLevel } from "@/types";
import type { ContributingFactor, RecommendedAction, PolicyContextResult } from "../risk-engine/types";

export interface SubjectEvidenceDTO {
  courseCode: string;
  courseName?: string;
  credits?: number;
  lecturesAttended?: number;
  lecturesConducted?: number;
  attendancePercentage?: number;
  midtermScore?: number;
  letterGrade?: string;
  gradePoint?: number | null;
  resultStatus?: string;
  isBacklog?: boolean;
}

export interface StudentAdvisingEvidenceDTO {
  // De-identified Academic Identification (Zero PII: No name, email, phone, address, etc.)
  studentIdentifier: string; // e.g. "STUDENT-ADT24CS1001" (masked/scoped token)
  department: string;
  academicYear: string;
  cohort: string;
  semester: number;

  // Academic Performance Facts
  currentCgpa: number | null;
  currentSgpa: number | null;
  academicStanding: string;
  attendanceRate: number | null;
  assignmentSubmissionRate: number | null;
  lmsActivityHoursPerWeek: number | null;
  activeBacklogsCount: number;

  // Detailed Coursework Records
  courses: SubjectEvidenceDTO[];

  // Deterministic Risk Engine v2.0 Findings (Authoritative Baseline)
  deterministicAssessment: {
    riskScore: number;
    riskLevel: RiskLevel;
    modelVersion: string;
    confidenceScore: number;
    contributingFactors: ContributingFactor[];
    recommendedActions: RecommendedAction[];
    isInsufficientData: boolean;
    missingFields: string[];
    policyContext?: PolicyContextResult;
  };

  // Institutional Policy Baseline
  policyContext: {
    minAttendanceRate: number;
    debarmentThreshold?: number;
    maxBacklogsWarning: number;
    maxBacklogsProbation: number;
    passingMarksThreshold: number;
  };

  // Evidence Provenance
  provenance: {
    isDemoData: boolean;
    evidenceGeneratedAt: string;
    dataSource: string;
  };
}

export interface CohortGroundedEvidenceDTO {
  institutionName: string;
  reportingPeriod: string;
  userRole: string;
  departmentScope?: string;
  totalMonitoredStudents: number;
  riskDistribution: {
    criticalRiskCount: number;
    moderateRiskCount: number;
    lowRiskCount: number;
    unassessedRiskCount: number;
  };
  academicMetrics: {
    cohortAverageAttendance: string;
    cohortAverageGpa: string;
    avgLmsHoursPerWeek: string;
    chronicAbsenteeismCount: number;
    institutionalAttendanceTarget: string;
  };
  interventionWorkload: {
    activeCases: number;
    overdueCases: number;
  };
  disclaimer: string;
}

export interface AIAdvisoryPlanResult {
  studentIdentifier: string;
  observedFacts: {
    attendanceSummary: string;
    academicSummary: string;
    backlogStatus: string;
  };
  ruleEngineFindings: {
    deterministicRiskScore: number;
    deterministicRiskLevel: RiskLevel;
    modelVersion: string;
    primaryFactors: string[];
  };
  aiGeneratedSuggestions: {
    focusArea: string;
    supportiveAdvisingSummary: string;
    recommendedDiscussionPoints: string[];
    potentialSupportResources: string[];
  };
  dataLimitations: {
    hasMissingData: boolean;
    missingFields: string[];
    isInsufficientData: boolean;
    disclosureNotice: string;
  };
  provenance: {
    model: string;
    latencyMs: number;
    isFallback: boolean;
    timestamp: string;
  };
}
