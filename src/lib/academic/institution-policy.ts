/**
 * EDU-INSIGHT — Configurable Institutional Academic Policy Domain
 *
 * Implements configurable, evidence-grounded academic policies for Indian universities.
 * Explicitly separates verified rules from unverified assumptions and allows
 * institutional administrators to configure grading scales, attendance thresholds,
 * debarment rules, and backlog limits per tenant.
 */

import { MIT_ADT_CBCS_GRADE_SCHEME, type IGradingScheme } from "./grade-scheme.ts";

export interface IAssessmentComponentWeights {
  internal?: number; // e.g. 30
  practical?: number; // e.g. 20
  endSem?: number; // e.g. 50
  midterm?: number;
}

export interface IGradingPolicy {
  schemeId: string;
  schemeName: string;
  version: string;
  maxGradePoint: number;
  minPassingGradePoint: number;
  passingMarksThreshold: number;
  includeFailInGpa: boolean;
  isDemoScheme: boolean;
  verified: boolean;
  verificationNotes: string;
  assessmentWeights?: IAssessmentComponentWeights;
}

export interface IAttendancePolicy {
  minAttendanceRate: number; // e.g. 75.0% standard minimum
  criticalAttendanceRate: number; // e.g. 70.0% critical alert
  attendanceWatchRate: number; // e.g. 80.0% watch threshold
  debarmentThreshold: number; // e.g. 75.0% below which NS (debarred) grade is assigned
  condonationAllowed: boolean; // whether medical/exceptional condonation is permitted
  condonationMinRate: number; // minimum rate eligible for condonation (e.g. 65.0%)
}

export type ReExamGradePolicy = "LATEST_ATTEMPT" | "HIGHEST_GRADE" | "CAPPED_PASSING_GRADE";

export interface IBacklogPolicy {
  maxActiveBacklogsWarning: number; // e.g. 1 active backlog triggers warning
  maxActiveBacklogsProbation: number; // e.g. 3 active backlogs trigger academic probation
  maxReExamAttempts: number; // e.g. 4 attempts allowed before course repetition required
  backlogStandingRule: "ANY_BACKLOG_WARNING" | "THRESHOLD_BASED";
  reExamGradePolicy?: ReExamGradePolicy; // configurable re-exam grade evaluation rule
  cgpaWarningThreshold?: number; // e.g. 6.25 standard First Class cutoff
  cgpaProbationThreshold?: number; // e.g. 5.00 standard Minimum Passing cutoff
  isProvisionalThresholds?: boolean; // explicitly labels thresholds as provisional until verified by university ordinances
}

export interface IInstitutionPolicy {
  institutionId: string;
  institutionName: string;
  gradingPolicy: IGradingPolicy;
  attendancePolicy: IAttendancePolicy;
  backlogPolicy: IBacklogPolicy;
  updatedAt?: string | Date;
  updatedBy?: string;
}

/**
 * Default Baseline Institutional Policy (MIT-ADT Demo CBCS 10-Point Pattern)
 *
 * NOTE: The grading scale and thresholds are based on UGC/AICTE CBCS guidelines
 * and are labelled as an unverified demo scheme until verified against official
 * MIT-ADT University B.Tech examination ordinances. Assessment weights are unconfigured
 * in this baseline to prevent assuming unverified 30/20/50 splits.
 */
export const DEFAULT_INSTITUTION_POLICY: IInstitutionPolicy = {
  institutionId: "inst-mitadt-pune",
  institutionName: "MIT-ADT University Pune",
  gradingPolicy: {
    schemeId: "mit-adt-demo-cbcs-v1",
    schemeName: "MIT-ADT Demo CBCS 10-Point Grading Scheme (AICTE/UGC Pattern)",
    version: "2026-demo-v1.0",
    maxGradePoint: 10.0,
    minPassingGradePoint: 4.0,
    passingMarksThreshold: 40.0,
    includeFailInGpa: true,
    isDemoScheme: true,
    verified: false,
    verificationNotes:
      "Unverified baseline. Labelled as demo scheme pending official MIT-ADT examination ordinance audit. Authorized administrators can adjust boundaries via Institutional Policy API.",
  },
  attendancePolicy: {
    minAttendanceRate: 75.0,
    criticalAttendanceRate: 70.0,
    attendanceWatchRate: 80.0,
    debarmentThreshold: 75.0,
    condonationAllowed: true,
    condonationMinRate: 65.0,
  },
  backlogPolicy: {
    maxActiveBacklogsWarning: 1,
    maxActiveBacklogsProbation: 3,
    maxReExamAttempts: 4,
    backlogStandingRule: "ANY_BACKLOG_WARNING",
    reExamGradePolicy: "LATEST_ATTEMPT",
    cgpaWarningThreshold: 6.25,
    cgpaProbationThreshold: 5.0,
    isProvisionalThresholds: true,
  },
};

/**
 * Deep clones an institutional policy to prevent accidental mutation of defaults.
 */
export function clonePolicy(policy: IInstitutionPolicy): IInstitutionPolicy {
  return JSON.parse(JSON.stringify(policy));
}

export interface AssessmentProvenanceResult {
  weightsApplied: boolean;
  weightsConfigured: boolean;
  isProvisional: boolean;
  notes: string;
}

/**
 * Validates course input and checks bounds without treating missing data as 0.
 * Handles zero lectures conducted safely (returns null attendance rate without division by zero).
 * Strictly validates assessment components and applies component weights ONLY when
 * explicitly defined in the configured institutional policy.
 */
export function validateCourseRecordInput(
  input: {
    courseCode?: string;
    credits?: number;
    attendancePercentage?: number | null;
    lecturesAttended?: number | null;
    lecturesConducted?: number | null;
    midtermScore?: number | null;
    endSemScore?: number | null;
    internalScore?: number | null;
    practicalScore?: number | null;
    totalMarks?: number | null;
  },
  policy: IInstitutionPolicy = DEFAULT_INSTITUTION_POLICY
): {
  isValid: boolean;
  errors: string[];
  derivedAttendancePercentage: number | null;
  derivedTotalMarks: number | null;
  assessmentProvenance: AssessmentProvenanceResult;
} {
  const errors: string[] = [];
  let derivedAttendancePercentage: number | null = null;

  // Direct attendance percentage bounds check
  if (input.attendancePercentage !== undefined && input.attendancePercentage !== null) {
    if (input.attendancePercentage < 0) {
      errors.push("Attendance percentage cannot be negative.");
    } else if (input.attendancePercentage > 100) {
      errors.push("Attendance percentage cannot exceed 100%.");
    } else {
      derivedAttendancePercentage = input.attendancePercentage;
    }
  }

  // Validate lectures attended vs conducted
  if (
    input.lecturesAttended !== undefined &&
    input.lecturesAttended !== null &&
    input.lecturesConducted !== undefined &&
    input.lecturesConducted !== null
  ) {
    if (input.lecturesAttended < 0) {
      errors.push("Lectures attended cannot be negative.");
    }
    if (input.lecturesConducted < 0) {
      errors.push("Lectures conducted cannot be negative.");
    }
    if (input.lecturesAttended > input.lecturesConducted) {
      errors.push(
        `Lectures attended (${input.lecturesAttended}) cannot exceed lectures conducted (${input.lecturesConducted}).`
      );
    } else if (input.lecturesConducted === 0) {
      // Zero lectures conducted: avoid division by zero, attendance is unrecorded/unknown
      derivedAttendancePercentage = null;
    } else if (input.lecturesConducted > 0 && input.lecturesAttended >= 0) {
      // Calculate derived attendance with 2 decimal precision
      derivedAttendancePercentage =
        Math.round((input.lecturesAttended / input.lecturesConducted) * 10000) / 100;
    }
  }

  // Validate individual mark components
  const componentList = [
    { name: "Midterm score", val: input.midtermScore },
    { name: "End semester score", val: input.endSemScore },
    { name: "Internal score", val: input.internalScore },
    { name: "Practical score", val: input.practicalScore },
  ];

  for (const c of componentList) {
    if (c.val !== undefined && c.val !== null) {
      if (c.val < 0) {
        errors.push(`${c.name} cannot be negative.`);
      } else if (c.val > 100) {
        errors.push(`${c.name} cannot exceed 100.`);
      }
    }
  }

  // Validate totalMarks if provided directly
  if (input.totalMarks !== undefined && input.totalMarks !== null) {
    if (input.totalMarks < 0) {
      errors.push("Total marks cannot be negative.");
    } else if (input.totalMarks > 100) {
      errors.push("Total marks cannot exceed 100.");
    }
  }

  // Assessment Component Weighting & Total Marks Derivation
  let derivedTotalMarks = input.totalMarks ?? null;
  const isProvisionalScheme = policy.gradingPolicy.isDemoScheme || !policy.gradingPolicy.verified;

  let assessmentProvenance: AssessmentProvenanceResult = {
    weightsApplied: false,
    weightsConfigured: Boolean(policy.gradingPolicy.assessmentWeights),
    isProvisional: isProvisionalScheme,
    notes: derivedTotalMarks !== null
      ? "Direct total marks recorded from source record."
      : "No total marks recorded.",
  };

  if (derivedTotalMarks === null) {
    const weights = policy.gradingPolicy.assessmentWeights;
    const hasConfiguredWeights =
      Boolean(weights) &&
      ((weights?.internal ?? 0) > 0 || (weights?.practical ?? 0) > 0 || (weights?.endSem ?? 0) > 0);

    if (hasConfiguredWeights && weights) {
      // Check required components per configured policy
      const requiredComponentsMissing: string[] = [];
      if ((weights.internal ?? 0) > 0 && (input.internalScore === undefined || input.internalScore === null)) {
        requiredComponentsMissing.push("internalScore");
      }
      if ((weights.practical ?? 0) > 0 && (input.practicalScore === undefined || input.practicalScore === null)) {
        requiredComponentsMissing.push("practicalScore");
      }
      if ((weights.endSem ?? 0) > 0 && (input.endSemScore === undefined || input.endSemScore === null)) {
        requiredComponentsMissing.push("endSemScore");
      }

      if (requiredComponentsMissing.length > 0) {
        // Preserve unreleased values: do NOT coerce missing components to zero!
        derivedTotalMarks = null;
        assessmentProvenance = {
          weightsApplied: false,
          weightsConfigured: true,
          isProvisional: isProvisionalScheme,
          notes: `Partial assessment components; missing ${requiredComponentsMissing.join(", ")}. Total marks preserved as unreleased pending complete components.`,
        };
      } else {
        // All configured weighted components are present
        const totalWeight =
          (weights.internal ?? 0) + (weights.practical ?? 0) + (weights.endSem ?? 0);
        if (totalWeight > 0) {
          const weightedSum =
            ((input.internalScore ?? 0) * (weights.internal ?? 0) +
              (input.practicalScore ?? 0) * (weights.practical ?? 0) +
              (input.endSemScore ?? 0) * (weights.endSem ?? 0)) /
            totalWeight;

          derivedTotalMarks = Math.round(weightedSum * 100) / 100;
          assessmentProvenance = {
            weightsApplied: true,
            weightsConfigured: true,
            isProvisional: isProvisionalScheme,
            notes: `Total marks calculated using configured institutional policy weights (Internal: ${weights.internal ?? 0}%, Practical: ${weights.practical ?? 0}%, EndSem: ${weights.endSem ?? 0}%).`,
          };
        }
      }
    } else {
      // No weights configured in policy — DO NOT guess or assume 30/20/50!
      // Preserve missing/unreleased values as null
      derivedTotalMarks = null;
      assessmentProvenance = {
        weightsApplied: false,
        weightsConfigured: false,
        isProvisional: isProvisionalScheme,
        notes:
          "Assessment component weights are unconfigured in the active policy. Preserving total marks as unreleased rather than applying assumed weightings.",
      };
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    derivedAttendancePercentage,
    derivedTotalMarks,
    assessmentProvenance,
  };
}

/**
 * Derives academic standing based on configurable institutional backlog and CGPA policy.
 *
 * Precedence Order:
 * 1. Insufficient / Missing Data -> NOT_EVALUATED
 * 2. Academic Probation (CGPA < probationThreshold [default 5.0] OR activeBacklogs >= maxProbationBacklogs [default 3])
 * 3. Academic Warning (CGPA < warningThreshold [default 6.25] OR activeBacklogs >= maxWarningBacklogs [default 1])
 * 4. Good Standing (CGPA >= warningThreshold with 0 active backlogs)
 */
export function deriveConfigurableAcademicStanding(
  cgpa: number | null | undefined,
  backlogCount: number = 0,
  policy: IInstitutionPolicy = DEFAULT_INSTITUTION_POLICY
): "GOOD_STANDING" | "ACADEMIC_WARNING" | "ACADEMIC_PROBATION" | "NOT_EVALUATED" {
  if (cgpa === null || cgpa === undefined || isNaN(cgpa)) {
    return "NOT_EVALUATED";
  }

  const probationThreshold = policy.backlogPolicy.cgpaProbationThreshold ?? 5.0;
  const warningThreshold = policy.backlogPolicy.cgpaWarningThreshold ?? 6.25;
  const maxProbationBacklogs = policy.backlogPolicy.maxActiveBacklogsProbation ?? 3;
  const maxWarningBacklogs = policy.backlogPolicy.maxActiveBacklogsWarning ?? 1;

  // High active backlogs or critically low CGPA escalates to Academic Probation
  if (cgpa < probationThreshold || backlogCount >= maxProbationBacklogs) {
    return "ACADEMIC_PROBATION";
  }

  // Deficit in First Class cutoff (< 6.25) or presence of 1-2 active backlogs triggers Academic Warning
  if (
    cgpa < warningThreshold ||
    (policy.backlogPolicy.backlogStandingRule === "ANY_BACKLOG_WARNING" && backlogCount > 0) ||
    backlogCount >= maxWarningBacklogs
  ) {
    return "ACADEMIC_WARNING";
  }

  return "GOOD_STANDING";
}
