/**
 * EDU-INSIGHT — Canonical Risk Classification Service
 *
 * Implements Revision 9.2 single authoritative risk classification contract:
 * - studentId
 * - riskScore (0 to 100)
 * - riskClassification ("LOW" | "MODERATE" | "CRITICAL")
 * - modelVersion ("rule-v2.0")
 * - assessmentId
 * - assessedAt (ISO 8601)
 * - confidence / data completeness
 *
 * Guarantees that EVERY application surface (Global Header Search, Student Directory,
 * Student Profile Header & Tabs, Dashboards, Analytics, Reports, and Interventions)
 * resolves to identical, synchronized score and classification.
 */

import type { RiskLevel } from "@/types";
import {
  calculateStudentRisk,
  buildRiskEngineConfig,
  DEFAULT_RISK_CONFIG_V2,
} from "./engine";
import type {
  RiskAssessmentInput,
  RiskAssessmentResult,
  CourseRecordSummary,
} from "./types";

export interface CanonicalRiskAssessment {
  studentId: string;
  riskScore: number | null;
  riskClassification: RiskLevel;
  riskLevel: RiskLevel; // Alias for full backward compatibility
  modelVersion: string;
  assessmentId?: string;
  assessedAt: string;
  confidenceScore?: number;
  completenessPercentage?: number;
  isInsufficientData?: boolean;
  contributingFactors?: any[];
  recommendedActions?: any[];
  explanation?: string;
  source: "PERSISTED_ASSESSMENT" | "RULE_V2_COMPUTED";
  isConsistent: boolean;
}

/**
 * Standard deterministic rule-v2.0 score-to-level threshold classifier.
 * Capped and partitioned:
 * - isInsufficientData: INSUFFICIENT_DATA (Assessment Pending)
 * - 0 .. 29: LOW
 * - 30 .. 59: MODERATE
 * - 60 .. 100: CRITICAL
 */
export function classifyRiskScore(score: number, isInsufficientData = false): RiskLevel {
  if (isInsufficientData) return "INSUFFICIENT_DATA";
  if (score >= 60) return "CRITICAL";
  if (score >= 30) return "MODERATE";
  return "LOW";
}

export class CanonicalRiskService {
  /**
   * Evaluates a student directly using the authoritative deterministic rule-v2.0 engine.
   */
  static evaluateStudent(
    student: any,
    courses: CourseRecordSummary[] = [],
    policy?: any,
    customThresholds?: any
  ): CanonicalRiskAssessment {
    const config = buildRiskEngineConfig(customThresholds, "rule-v2.0");

    const isExplicitlyInsufficient = Boolean(
      student.isInsufficientData ||
      student.is_insufficient_data ||
      ((student.currentCgpa === null || student.currentCgpa === undefined) &&
        (student.current_cgpa === null || student.current_cgpa === undefined) &&
        student.semester === 1)
    );

    const input: RiskAssessmentInput = {
      studentId: student.studentId || student.id,
      institutionId: student.institutionId || "inst-mitadt-pune",
      firstName: student.firstName,
      lastName: student.lastName,
      currentCgpa: student.currentCgpa ?? student.currentGpa,
      currentGpa: student.currentCgpa ?? student.currentGpa,
      currentSgpa: student.currentSgpa,
      attendanceRate: student.attendanceRate,
      assignmentSubmissionRate: student.assignmentSubmissionRate,
      lmsActivityHoursPerWeek: student.lmsActivityHoursPerWeek,
      semester: student.semester || 1,
      backlogCount: student.activeBacklogsCount ?? student.backlogsCount ?? 0,
      isInsufficientData: isExplicitlyInsufficient,
      is_insufficient_data: isExplicitlyInsufficient,
      courses: courses.length > 0 ? courses : student.courses || [],
      institutionPolicy: policy,
    };

    const result: RiskAssessmentResult = calculateStudentRisk(input, config, policy);

    const assessmentId = `risk-${input.studentId}-${result.assessmentDate.getTime()}`;

    if (result.dataCoverage.isInsufficientData || isExplicitlyInsufficient) {
      return {
        studentId: input.studentId,
        riskScore: null,
        riskClassification: "INSUFFICIENT_DATA",
        riskLevel: "INSUFFICIENT_DATA",
        modelVersion: result.modelVersion || "rule-v2.0",
        assessmentId,
        assessedAt: result.assessmentDate.toISOString(),
        confidenceScore: 0.0,
        completenessPercentage: result.dataCoverage.completenessPercentage,
        isInsufficientData: true,
        contributingFactors: [],
        recommendedActions: [
          {
            id: "act-data-missing",
            title: "Verify Academic Record Completeness",
            description: "Collect or verify missing baseline academic records with department registry rather than assuming student status.",
            priority: "HIGH",
            category: "DATA_VERIFICATION",
            suggestedRole: "ADVISOR",
          },
        ],
        explanation: "Academic assessment pending. Insufficient baseline records to compute reliable risk score.",
        source: "RULE_V2_COMPUTED",
        isConsistent: true,
      };
    }

    return {
      studentId: input.studentId,
      riskScore: result.riskScore,
      riskClassification: result.riskLevel,
      riskLevel: result.riskLevel,
      modelVersion: result.modelVersion || "rule-v2.0",
      assessmentId,
      assessedAt: result.assessmentDate.toISOString(),
      confidenceScore: result.confidenceScore,
      completenessPercentage: result.dataCoverage.completenessPercentage,
      isInsufficientData: Boolean(result.dataCoverage.isInsufficientData),
      contributingFactors: result.contributingFactors,
      recommendedActions: result.recommendedActions,
      explanation: result.explanation,
      source: "RULE_V2_COMPUTED",
      isConsistent: true,
    };
  }

  /**
   * Resolves canonical risk for a student record.
   * If the student record contains a valid, internally consistent score and level,
   * validates that the score maps to the exact same classification.
   * If an inconsistency is detected (e.g. score 35 labeled as CRITICAL, or legacy 60
   * diverging from live rule-v2.0 calculation), reconciles to the authoritative result.
   */
  static resolveCanonicalRisk(
    student: any,
    persistedAssessment?: any
  ): CanonicalRiskAssessment {
    if (!student) {
      return {
        studentId: "",
        riskScore: null,
        riskClassification: "INSUFFICIENT_DATA",
        riskLevel: "INSUFFICIENT_DATA",
        modelVersion: "rule-v2.0",
        assessedAt: new Date().toISOString(),
        isInsufficientData: true,
        source: "RULE_V2_COMPUTED",
        isConsistent: true,
      };
    }

    const studentId = (student.studentId || student.id || "").trim().toUpperCase();

    // Check for explicit insufficient data indicator
    const hasCgpa =
      (student.currentCgpa !== null && student.currentCgpa !== undefined) ||
      (student.current_cgpa !== null && student.current_cgpa !== undefined) ||
      (student.currentGpa !== null && student.currentGpa !== undefined) ||
      (student.current_gpa !== null && student.current_gpa !== undefined);
    const hasAtt =
      (student.attendanceRate !== null && student.attendanceRate !== undefined) ||
      (student.attendance_rate !== null && student.attendance_rate !== undefined);

    const isInsufficient = Boolean(
      student.isInsufficientData ||
      student.is_insufficient_data ||
      persistedAssessment?.dataCoverage?.isInsufficientData ||
      persistedAssessment?.isInsufficientData ||
      (!hasCgpa && !hasAtt)
    );

    if (isInsufficient) {
      return {
        studentId,
        riskScore: null,
        riskClassification: "INSUFFICIENT_DATA",
        riskLevel: "INSUFFICIENT_DATA",
        modelVersion: "rule-v2.0",
        assessmentId: persistedAssessment?.id || `risk-${studentId}-pending`,
        assessedAt: persistedAssessment?.assessedAt || new Date().toISOString(),
        confidenceScore: 0.0,
        completenessPercentage: 0,
        isInsufficientData: true,
        contributingFactors: [],
        recommendedActions: [
          {
            id: "act-data-missing",
            title: "Verify Academic Record Completeness",
            description: "Collect or verify missing baseline academic records with department registry.",
            priority: "HIGH",
            category: "DATA_VERIFICATION",
            suggestedRole: "ADVISOR",
          },
        ],
        explanation: "Assessment incomplete: Key baseline academic indicators (CGPA and Attendance) are not yet recorded. No risk classification applied.",
        source: "RULE_V2_COMPUTED",
        isConsistent: true,
      };
    }

    // 1. If explicit latest valid assessment is provided:
    if (persistedAssessment && typeof persistedAssessment.riskScore === "number") {
      const score = Math.round(persistedAssessment.riskScore);
      const expectedLevel = classifyRiskScore(score, false);
      const rawLevel = persistedAssessment.riskLevel || persistedAssessment.riskClassification;
      const isConsistent = rawLevel === expectedLevel;

      return {
        studentId,
        riskScore: score,
        riskClassification: isConsistent ? rawLevel : expectedLevel,
        riskLevel: isConsistent ? rawLevel : expectedLevel,
        modelVersion: persistedAssessment.modelVersion || "rule-v2.0",
        assessmentId: persistedAssessment.id || persistedAssessment._id || `risk-${studentId}`,
        assessedAt: persistedAssessment.assessmentDate
          ? new Date(persistedAssessment.assessmentDate).toISOString()
          : persistedAssessment.assessedAt || new Date().toISOString(),
        confidenceScore: persistedAssessment.confidenceScore,
        completenessPercentage: persistedAssessment.dataCoverage?.completenessPercentage,
        isInsufficientData: false,
        contributingFactors: persistedAssessment.contributingFactors,
        recommendedActions: persistedAssessment.recommendedActions,
        explanation: persistedAssessment.explanation,
        source: "PERSISTED_ASSESSMENT",
        isConsistent,
      };
    }

    // 2. Derive from student's stored risk fields if available, enforcing deterministic consistency
    const hasStoredScore =
      student.currentRiskScore !== undefined &&
      student.currentRiskScore !== null &&
      !isNaN(Number(student.currentRiskScore));
    const hasStoredLevel = Boolean(student.currentRiskLevel);

    if (hasStoredScore && hasStoredLevel) {
      const score = Math.round(Number(student.currentRiskScore));
      const expectedLevel = classifyRiskScore(score, false);
      const storedLevel = String(student.currentRiskLevel).toUpperCase().trim() as RiskLevel;
      const isConsistent = storedLevel === expectedLevel;

      // When stored fields disagree internally (e.g. score 35 stored as CRITICAL),
      // the deterministic rule-v2.0 classifier is authoritative.
      const resolvedLevel = isConsistent ? storedLevel : expectedLevel;

      return {
        studentId,
        riskScore: score,
        riskClassification: resolvedLevel,
        riskLevel: resolvedLevel,
        modelVersion: "rule-v2.0",
        assessedAt: student.lastAssessmentDate
          ? new Date(student.lastAssessmentDate).toISOString()
          : student.updatedAt
          ? new Date(student.updatedAt).toISOString()
          : new Date().toISOString(),
        isInsufficientData: false,
        source: "PERSISTED_ASSESSMENT",
        isConsistent,
      };
    }

    // 3. Fallback: dynamically compute from student metrics using rule-v2.0
    return this.evaluateStudent(student);
  }

  /**
   * Enriches a student DTO/JSON object with standardized canonical risk fields.
   * Ensures that all downstream consumers (Directory, Global Search, Dashboard, Analytics, Export)
   * find matching values in currentRiskScore, currentRiskLevel, riskScore, riskLevel, and riskClassification.
   */
  static enrichStudentWithCanonicalRisk(student: any): any {
    if (!student) return student;

    const canonical = this.resolveCanonicalRisk(student);

    return {
      ...student,
      currentRiskScore: canonical.riskScore,
      currentRiskLevel: canonical.riskClassification,
      riskScore: canonical.riskScore,
      riskLevel: canonical.riskClassification,
      riskClassification: canonical.riskClassification,
      riskModelVersion: canonical.modelVersion,
      lastAssessmentDate: canonical.assessedAt,
      isInsufficientData: canonical.isInsufficientData ?? student.isInsufficientData ?? false,
    };
  }
}
