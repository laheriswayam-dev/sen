/**
 * EDU-INSIGHT — Centralized Indian Academic Grade Scheme Configuration
 *
 * Implements the standard UGC / AICTE Choice Based Credit System (CBCS) 10-point scale
 * for MIT Art, Design and Technology University, Pune, and provides an extensible
 * interface for multi-college ERP integrations.
 */

export interface GradeDefinition {
  letterGrade: string;
  gradePoint: number | null; // null for non-numeric/uncalculated grades (e.g. Incomplete, Audit)
  minMarks?: number; // Minimum marks threshold (inclusive) where known
  maxMarks?: number; // Maximum marks threshold (inclusive) where known
  isPassing: boolean;
  earnsCredit: boolean;
  includedInGpa: boolean; // Whether the course credits count in SGPA/CGPA denominator
  description: string;
}

export interface IGradingScheme {
  schemeId: string;
  institutionId: string;
  schemeName: string;
  version: string;
  maxGradePoint: number;
  minPassingGradePoint: number;
  passingMarksThreshold: number;
  grades: Record<string, GradeDefinition>;
  isDemoScheme?: boolean;
}

/**
 * MIT-ADT Demo CBCS 10-Point Grading Scheme (AICTE/UGC Pattern)
 *
 * NOTE: Labelled as a Demo Grading Scheme until verified against official
 * MIT-ADT University B.Tech examination ordinances and notifications.
 */
export const MIT_ADT_CBCS_GRADE_SCHEME: IGradingScheme = {
  schemeId: "mit-adt-demo-cbcs-v1",
  institutionId: "inst-mitadt-pune",
  schemeName: "MIT-ADT Demo CBCS 10-Point Grading Scheme (AICTE/UGC Pattern)",
  version: "2026-demo-v1.0",
  maxGradePoint: 10.0,
  minPassingGradePoint: 4.0,
  passingMarksThreshold: 40.0,
  isDemoScheme: true,
  grades: {
    O: {
      letterGrade: "O",
      gradePoint: 10.0,
      minMarks: 90,
      maxMarks: 100,
      isPassing: true,
      earnsCredit: true,
      includedInGpa: true,
      description: "Outstanding",
    },
    "A+": {
      letterGrade: "A+",
      gradePoint: 9.0,
      minMarks: 80,
      maxMarks: 89.99,
      isPassing: true,
      earnsCredit: true,
      includedInGpa: true,
      description: "Excellent",
    },
    A: {
      letterGrade: "A",
      gradePoint: 8.0,
      minMarks: 70,
      maxMarks: 79.99,
      isPassing: true,
      earnsCredit: true,
      includedInGpa: true,
      description: "Very Good",
    },
    "B+": {
      letterGrade: "B+",
      gradePoint: 7.0,
      minMarks: 60,
      maxMarks: 69.99,
      isPassing: true,
      earnsCredit: true,
      includedInGpa: true,
      description: "Good",
    },
    B: {
      letterGrade: "B",
      gradePoint: 6.0,
      minMarks: 55,
      maxMarks: 59.99,
      isPassing: true,
      earnsCredit: true,
      includedInGpa: true,
      description: "Above Average",
    },
    C: {
      letterGrade: "C",
      gradePoint: 5.0,
      minMarks: 50,
      maxMarks: 54.99,
      isPassing: true,
      earnsCredit: true,
      includedInGpa: true,
      description: "Average",
    },
    P: {
      letterGrade: "P",
      gradePoint: 4.0,
      minMarks: 40,
      maxMarks: 49.99,
      isPassing: true,
      earnsCredit: true,
      includedInGpa: true,
      description: "Pass",
    },
    F: {
      letterGrade: "F",
      gradePoint: 0.0,
      minMarks: 0,
      maxMarks: 39.99,
      isPassing: false,
      earnsCredit: false,
      includedInGpa: true, // Counts in credit denominator, contributing 0 points
      description: "Fail",
    },
    Ab: {
      letterGrade: "Ab",
      gradePoint: 0.0,
      minMarks: 0,
      maxMarks: 0,
      isPassing: false,
      earnsCredit: false,
      includedInGpa: true,
      description: "Absent",
    },
    AB: {
      letterGrade: "AB",
      gradePoint: 0.0,
      minMarks: 0,
      maxMarks: 0,
      isPassing: false,
      earnsCredit: false,
      includedInGpa: true,
      description: "Absent",
    },
    I: {
      letterGrade: "I",
      gradePoint: null,
      isPassing: false,
      earnsCredit: false,
      includedInGpa: false, // Incomplete course results do not affect GPA numerator or denominator
      description: "Incomplete",
    },
    AU: {
      letterGrade: "AU",
      gradePoint: null,
      isPassing: true,
      earnsCredit: false, // Audit courses do not earn academic degree credits
      includedInGpa: false,
      description: "Audit Course Completed",
    },
    W: {
      letterGrade: "W",
      gradePoint: null,
      isPassing: false,
      earnsCredit: false,
      includedInGpa: false,
      description: "Withdrawn Course",
    },
    NS: {
      letterGrade: "NS",
      gradePoint: 0.0,
      isPassing: false,
      earnsCredit: false,
      includedInGpa: true,
      description: "Shortage of Attendance (Debarred)",
    },
  },
};

/**
 * Looks up a grade definition from the given or default grading scheme.
 */
export function lookupGradeDefinition(
  letterGrade: string | null | undefined,
  scheme: IGradingScheme = MIT_ADT_CBCS_GRADE_SCHEME
): GradeDefinition | null {
  if (!letterGrade) return null;
  const normalized = letterGrade.trim().toUpperCase();

  // Match case-insensitively or via exact keys
  if (scheme.grades[letterGrade]) return scheme.grades[letterGrade];
  if (scheme.grades[normalized]) return scheme.grades[normalized];

  const foundKey = Object.keys(scheme.grades).find(
    (k) => k.toUpperCase() === normalized
  );
  return foundKey ? scheme.grades[foundKey] : null;
}

/**
 * Derives the letter grade from marks out of 100 according to scheme rules.
 */
export function deriveGradeFromMarks(
  marks: number | null | undefined,
  scheme: IGradingScheme = MIT_ADT_CBCS_GRADE_SCHEME
): GradeDefinition | null {
  if (marks === null || marks === undefined || typeof marks !== "number" || isNaN(marks)) {
    return null;
  }

  const clampedMarks = Math.max(0, Math.min(100, marks));

  for (const grade of Object.values(scheme.grades)) {
    if (
      grade.minMarks !== undefined &&
      grade.maxMarks !== undefined &&
      clampedMarks >= grade.minMarks &&
      clampedMarks <= grade.maxMarks
    ) {
      return grade;
    }
  }

  // Fallback if marks < passing threshold
  return scheme.grades["F"] || null;
}

/**
 * Checks whether a letter grade is valid in the scheme.
 */
export function isValidGrade(
  letterGrade: string | null | undefined,
  scheme: IGradingScheme = MIT_ADT_CBCS_GRADE_SCHEME
): boolean {
  return lookupGradeDefinition(letterGrade, scheme) !== null;
}

/**
 * Derives academic standing based on cumulative CGPA and backlogs.
 * Supports configurable institutional policy injection with standard CBCS fallback.
 */
export function deriveAcademicStanding(
  cgpa: number | null | undefined,
  backlogCount: number = 0,
  policy?: any
): "GOOD_STANDING" | "ACADEMIC_WARNING" | "ACADEMIC_PROBATION" | "NOT_EVALUATED" {
  if (cgpa === null || cgpa === undefined || isNaN(cgpa)) {
    return "NOT_EVALUATED";
  }
  if (policy && typeof policy === "object" && policy.backlogPolicy) {
    const probationThreshold = policy.backlogPolicy.cgpaProbationThreshold ?? 5.0;
    const warningThreshold = policy.backlogPolicy.cgpaWarningThreshold ?? 6.25;
    const maxProbationBacklogs = policy.backlogPolicy.maxActiveBacklogsProbation ?? 3;
    const maxWarningBacklogs = policy.backlogPolicy.maxActiveBacklogsWarning ?? 1;

    if (cgpa < probationThreshold || backlogCount >= maxProbationBacklogs) {
      return "ACADEMIC_PROBATION";
    }
    if (
      cgpa < warningThreshold ||
      (policy.backlogPolicy.backlogStandingRule === "ANY_BACKLOG_WARNING" && backlogCount > 0) ||
      backlogCount >= maxWarningBacklogs
    ) {
      return "ACADEMIC_WARNING";
    }
    return "GOOD_STANDING";
  }

  // Standard CBCS baseline evaluation
  if (cgpa < 5.0) {
    return "ACADEMIC_PROBATION";
  }
  if (cgpa < 6.25 || backlogCount > 0) {
    return "ACADEMIC_WARNING";
  }
  return "GOOD_STANDING";
}
