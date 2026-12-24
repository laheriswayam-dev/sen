/**
 * EDU-INSIGHT — Deterministic SGPA & CGPA Calculation Engine
 *
 * Implements standard Indian University credit-weighted semester and cumulative
 * grade point average formulas with decimal-safe precision and transparent audit breakdowns.
 */

import type { IGradingScheme } from "./grade-scheme.ts";
import {
  MIT_ADT_CBCS_GRADE_SCHEME,
  lookupGradeDefinition,
  deriveGradeFromMarks,
} from "./grade-scheme.ts";
import type { IInstitutionPolicy } from "./institution-policy.ts";
import {
  DEFAULT_INSTITUTION_POLICY,
  deriveConfigurableAcademicStanding,
} from "./institution-policy.ts";

export interface CourseGradeInput {
  courseCode: string;
  courseName?: string;
  credits: number;
  letterGrade?: string | null;
  gradePoint?: number | null;
  marksObtained?: number | null;
  midtermScore?: number | null;
  isAudit?: boolean;
  isWithdrawn?: boolean;
  attemptNumber?: number;
  isBacklog?: boolean;
  reExamStatus?: string;
  isCurrentTerm?: boolean;
  resultStatus?: "PASS" | "FAIL" | "INCOMPLETE" | "AUDIT" | "ABSENT" | "WITHDRAWN" | "IN_PROGRESS";
}

export interface EvaluatedCourseItem {
  courseCode: string;
  courseName?: string;
  credits: number;
  letterGrade: string | null;
  gradePoint: number | null;
  creditsEarned: number;
  creditPoints: number; // credits * gradePoint
  isIncludedInGpa: boolean;
  resultStatus: "PASS" | "FAIL" | "INCOMPLETE" | "AUDIT" | "ABSENT" | "WITHDRAWN" | "IN_PROGRESS";
  attemptNumber?: number;
  isBacklog?: boolean;
  reExamStatus?: string;
}

export interface SgpaResult {
  sgpa: number | null; // null if no eligible graded credits
  totalCreditsRegistered: number;
  totalCreditsEarned: number;
  includedCredits: number;
  totalGradePoints: number;
  isComplete: boolean;
  failedCoursesCount: number;
  hasIncompleteCourses: boolean;
  coursesBreakdown: EvaluatedCourseItem[];
}

export interface SemesterRecordInput {
  academicTerm: string;
  semester: number;
  courses: CourseGradeInput[];
  isCompleted?: boolean;
}

export interface EffectiveCourseSummary {
  courseCode: string;
  courseName?: string;
  credits: number;
  effectiveLetterGrade: string | null;
  effectiveGradePoint: number | null;
  creditsEarned: number;
  attemptsCount: number;
  isCleared: boolean;
  isActiveBacklog: boolean;
  lastAttemptTerm: string;
}

export interface CgpaResult {
  cgpa: number | null;
  currentSgpa: number | null;
  currentSemester: number;
  cumulativeCreditsEarned: number;
  cumulativeCreditsRegistered: number;
  includedCumulativeCredits: number;
  totalCumulativeGradePoints: number;
  completedSemestersCount: number;
  academicStanding: "GOOD_STANDING" | "ACADEMIC_WARNING" | "ACADEMIC_PROBATION" | "NOT_EVALUATED";
  activeBacklogsCount: number;
  historicalFailedCoursesCount: number;
  clearedBacklogsCount: number;
  semesterHistory: Array<{
    academicTerm: string;
    semester: number;
    sgpa: number | null;
    creditsEarned: number;
    creditsRegistered: number;
    isComplete: boolean;
  }>;
  effectiveCoursesBreakdown?: EffectiveCourseSummary[];
}

/**
 * Decimal-safe half-up rounding to 2 decimal places.
 */
function roundTwoDecimals(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates Semester Grade Point Average (SGPA) for a set of course records.
 *
 * Formula:
 * SGPA = sum(course_credits * grade_points) / sum(included_credits)
 */
export function calculateSemesterSgpa(
  courses: CourseGradeInput[],
  scheme: IGradingScheme = MIT_ADT_CBCS_GRADE_SCHEME
): SgpaResult {
  if (!courses || courses.length === 0) {
    return {
      sgpa: null,
      totalCreditsRegistered: 0,
      totalCreditsEarned: 0,
      includedCredits: 0,
      totalGradePoints: 0,
      isComplete: false,
      failedCoursesCount: 0,
      hasIncompleteCourses: false,
      coursesBreakdown: [],
    };
  }

  let totalCreditsRegistered = 0;
  let totalCreditsEarned = 0;
  let includedCredits = 0;
  let totalGradePoints = 0;
  let failedCoursesCount = 0;
  let hasIncompleteCourses = false;

  const coursesBreakdown: EvaluatedCourseItem[] = [];

  for (const course of courses) {
    const credits = Math.max(0, Number(course.credits) || 0);
    totalCreditsRegistered += credits;

    // Resolve grade definition
    let gradeDef = lookupGradeDefinition(course.letterGrade, scheme);

    // If letterGrade is missing but marks are supplied, derive grade
    if (!gradeDef && course.marksObtained !== undefined && course.marksObtained !== null) {
      gradeDef = deriveGradeFromMarks(course.marksObtained, scheme);
    }

    // Determine numeric grade point
    let effectiveGradePoint: number | null = null;
    if (gradeDef) {
      effectiveGradePoint = gradeDef.gradePoint;
    } else if (typeof course.gradePoint === "number" && !isNaN(course.gradePoint)) {
      effectiveGradePoint = Math.max(0, Math.min(scheme.maxGradePoint, course.gradePoint));
    }

    // Determine result status and earned credits
    let resultStatus: EvaluatedCourseItem["resultStatus"] = "IN_PROGRESS";
    let earnedCredits = 0;
    let isIncluded = false;
    let creditPoints = 0;

    if (course.isWithdrawn || course.letterGrade?.toUpperCase() === "W") {
      resultStatus = "WITHDRAWN";
    } else if (course.isAudit || course.letterGrade?.toUpperCase() === "AU") {
      resultStatus = "AUDIT";
    } else if (gradeDef) {
      if (gradeDef.letterGrade === "I") {
        resultStatus = "INCOMPLETE";
        hasIncompleteCourses = true;
      } else if (gradeDef.isPassing) {
        resultStatus = "PASS";
        earnedCredits = credits;
        totalCreditsEarned += credits;
      } else {
        resultStatus = gradeDef.letterGrade === "AB" || gradeDef.letterGrade === "Ab" ? "ABSENT" : "FAIL";
        failedCoursesCount++;
      }

      isIncluded = gradeDef.includedInGpa && effectiveGradePoint !== null;
    } else if (effectiveGradePoint !== null) {
      // Direct numeric grade point provided without letter grade
      const isPassing = effectiveGradePoint >= scheme.minPassingGradePoint;
      if (isPassing) {
        resultStatus = "PASS";
        earnedCredits = credits;
        totalCreditsEarned += credits;
      } else {
        resultStatus = "FAIL";
        failedCoursesCount++;
      }
      isIncluded = true;
    } else {
      // Incomplete / in-progress course (e.g. only midterm marks recorded so far)
      resultStatus = "IN_PROGRESS";
      hasIncompleteCourses = true;
    }

    if (isIncluded && effectiveGradePoint !== null) {
      creditPoints = credits * effectiveGradePoint;
      totalGradePoints += creditPoints;
      includedCredits += credits;
    }

    coursesBreakdown.push({
      courseCode: course.courseCode,
      courseName: course.courseName,
      credits,
      letterGrade: gradeDef ? gradeDef.letterGrade : course.letterGrade || null,
      gradePoint: effectiveGradePoint,
      creditsEarned: earnedCredits,
      creditPoints,
      isIncludedInGpa: isIncluded,
      resultStatus,
    });
  }

  const isComplete = !hasIncompleteCourses && coursesBreakdown.length > 0 && includedCredits > 0;
  const sgpa = includedCredits > 0 ? roundTwoDecimals(totalGradePoints / includedCredits) : null;

  return {
    sgpa,
    totalCreditsRegistered,
    totalCreditsEarned,
    includedCredits,
    totalGradePoints: roundTwoDecimals(totalGradePoints),
    isComplete,
    failedCoursesCount,
    hasIncompleteCourses,
    coursesBreakdown,
  };
}

/**
 * Calculates Cumulative Grade Point Average (CGPA) across a student's full semester history.
 *
 * Implements:
 * 1. Attempt de-duplication across semesters so degree credits are not double-counted.
 * 2. Configurable re-examination grade replacement policies (LATEST_ATTEMPT, HIGHEST_GRADE, CAPPED_PASSING_GRADE).
 * 3. Historical attempt preservation in semester breakdowns and audit trail.
 * 4. Active vs. cleared backlog tracking.
 * 5. Isolation of in-progress or unreleased semesters from finalized completed-term CGPA.
 * 6. Deterministic institutional policy standing evaluation.
 */
export function calculateCumulativeCgpa(
  semesterHistory: SemesterRecordInput[],
  scheme: IGradingScheme = MIT_ADT_CBCS_GRADE_SCHEME,
  policy?: IInstitutionPolicy,
  options?: {
    includeInProgressSemesters?: boolean;
  }
): CgpaResult {
  if (!semesterHistory || semesterHistory.length === 0) {
    return {
      cgpa: null,
      currentSgpa: null,
      currentSemester: 1,
      cumulativeCreditsEarned: 0,
      cumulativeCreditsRegistered: 0,
      includedCumulativeCredits: 0,
      totalCumulativeGradePoints: 0,
      completedSemestersCount: 0,
      academicStanding: "NOT_EVALUATED",
      activeBacklogsCount: 0,
      historicalFailedCoursesCount: 0,
      clearedBacklogsCount: 0,
      semesterHistory: [],
      effectiveCoursesBreakdown: [],
    };
  }

  // Sort semesters chronologically
  const sortedSemesters = [...semesterHistory].sort((a, b) => a.semester - b.semester);

  const historySummaries = [];
  let latestCompletedSgpa: number | null = null;
  let maxSem = 1;

  // Track all courses across semesters for de-duplication
  interface CourseAttemptItem {
    term: string;
    semester: number;
    course: CourseGradeInput;
    evaluated: EvaluatedCourseItem;
  }
  const courseAttemptsMap = new Map<string, CourseAttemptItem[]>();

  let completedSemestersCount = 0;

  for (const sem of sortedSemesters) {
    if (sem.semester > maxSem) maxSem = sem.semester;

    const semResult = calculateSemesterSgpa(sem.courses, scheme);

    // A semester is considered completed if not explicitly marked false,
    // not all courses are in-progress, and it contains evaluated courses
    const isInProgressSem =
      sem.isCompleted === false ||
      (sem.courses.length > 0 &&
        sem.courses.every((c) => c.isCurrentTerm === true || c.resultStatus === "IN_PROGRESS"));

    const isComplete = !isInProgressSem && semResult.isComplete;

    if (isComplete) {
      completedSemestersCount++;
      if (semResult.sgpa !== null) {
        latestCompletedSgpa = semResult.sgpa;
      }
    }

    historySummaries.push({
      academicTerm: sem.academicTerm,
      semester: sem.semester,
      sgpa: semResult.sgpa,
      creditsEarned: semResult.totalCreditsEarned,
      creditsRegistered: semResult.totalCreditsRegistered,
      isComplete,
    });

    // Only include completed semester courses in official cumulative CGPA
    // unless includeInProgressSemesters option is explicitly enabled
    const includeInCumulative = isComplete || options?.includeInProgressSemesters === true;

    if (includeInCumulative) {
      for (let i = 0; i < sem.courses.length; i++) {
        const c = sem.courses[i];
        const evalItem = semResult.coursesBreakdown[i];
        if (!c.courseCode || !evalItem) continue;

        const codeKey = c.courseCode.trim().toUpperCase();
        if (!courseAttemptsMap.has(codeKey)) {
          courseAttemptsMap.set(codeKey, []);
        }
        courseAttemptsMap.get(codeKey)!.push({
          term: sem.academicTerm,
          semester: sem.semester,
          course: c,
          evaluated: evalItem,
        });
      }
    }
  }

  // Course De-duplication and Re-examination Reconciliation
  const reExamPolicy = policy?.backlogPolicy?.reExamGradePolicy || "LATEST_ATTEMPT";

  let cumulativeCreditsRegistered = 0;
  let cumulativeCreditsEarned = 0;
  let includedCumulativeCredits = 0;
  let totalCumulativeGradePoints = 0;
  let activeBacklogsCount = 0;
  let historicalFailedCoursesCount = 0;
  let clearedBacklogsCount = 0;

  const effectiveCoursesBreakdown: EffectiveCourseSummary[] = [];

  for (const [codeKey, attempts] of Array.from(courseAttemptsMap.entries())) {
    // Count historical failures across all attempts
    const failureAttempts = attempts.filter(
      (a) => a.evaluated.resultStatus === "FAIL" || a.evaluated.resultStatus === "ABSENT"
    );
    historicalFailedCoursesCount += failureAttempts.length;

    // Resolve the effective attempt based on configured policy
    let effectiveAttemptItem = attempts[attempts.length - 1]; // Default to latest attempt

    if (reExamPolicy === "HIGHEST_GRADE" && attempts.length > 1) {
      // Find attempt with highest gradePoint
      let maxPoints = -1;
      for (const att of attempts) {
        const gp = att.evaluated.gradePoint ?? -1;
        if (gp > maxPoints) {
          maxPoints = gp;
          effectiveAttemptItem = att;
        }
      }
    }

    const { course, evaluated: effectiveEval, term: lastAttemptTerm } = effectiveAttemptItem;
    const credits = Math.max(0, Number(course.credits) || 0);

    let effectiveGradePoint = effectiveEval.gradePoint;
    let effectiveLetterGrade = effectiveEval.letterGrade;

    // Apply Capped Passing Grade rule if configured and this was a repeat attempt
    if (
      reExamPolicy === "CAPPED_PASSING_GRADE" &&
      attempts.length > 1 &&
      effectiveEval.resultStatus === "PASS"
    ) {
      const minPassGp = scheme.minPassingGradePoint;
      if (effectiveGradePoint !== null && effectiveGradePoint > minPassGp) {
        effectiveGradePoint = minPassGp;
        effectiveLetterGrade = "P";
      }
    }

    const isPassing = effectiveEval.resultStatus === "PASS";
    const hadPriorFailure = failureAttempts.length > 0;
    const isCleared = hadPriorFailure && isPassing;
    const isActiveBacklog =
      effectiveEval.resultStatus === "FAIL" ||
      effectiveEval.resultStatus === "ABSENT" ||
      (course.isBacklog === true && !isPassing);

    if (isActiveBacklog) {
      activeBacklogsCount++;
    } else if (isCleared) {
      clearedBacklogsCount++;
    }

    // Credits are registered ONCE per course code in degree totals (preventing double counting)
    cumulativeCreditsRegistered += credits;

    let earnedCredits = 0;
    if (isPassing) {
      earnedCredits = credits;
      cumulativeCreditsEarned += credits;
    }

    if (effectiveEval.isIncludedInGpa && effectiveGradePoint !== null) {
      totalCumulativeGradePoints += credits * effectiveGradePoint;
      includedCumulativeCredits += credits;
    }

    effectiveCoursesBreakdown.push({
      courseCode: codeKey,
      courseName: course.courseName,
      credits,
      effectiveLetterGrade,
      effectiveGradePoint,
      creditsEarned: earnedCredits,
      attemptsCount: attempts.length,
      isCleared,
      isActiveBacklog,
      lastAttemptTerm,
    });
  }

  const cgpa =
    includedCumulativeCredits > 0
      ? roundTwoDecimals(totalCumulativeGradePoints / includedCumulativeCredits)
      : null;

  // Determine Academic Standing
  let academicStanding: CgpaResult["academicStanding"] = "NOT_EVALUATED";
  if (cgpa !== null) {
    if (policy) {
      academicStanding = deriveConfigurableAcademicStanding(cgpa, activeBacklogsCount, policy);
    } else {
      // Baseline CBCS fallback when policy object is omitted
      if (cgpa >= 6.25) {
        academicStanding = "GOOD_STANDING";
      } else if (cgpa >= 5.0) {
        academicStanding = "ACADEMIC_WARNING";
      } else {
        academicStanding = "ACADEMIC_PROBATION";
      }
    }
  }

  return {
    cgpa,
    currentSgpa: latestCompletedSgpa,
    currentSemester: maxSem,
    cumulativeCreditsEarned,
    cumulativeCreditsRegistered,
    includedCumulativeCredits,
    totalCumulativeGradePoints: roundTwoDecimals(totalCumulativeGradePoints),
    completedSemestersCount,
    academicStanding,
    activeBacklogsCount,
    historicalFailedCoursesCount,
    clearedBacklogsCount,
    semesterHistory: historySummaries,
    effectiveCoursesBreakdown,
  };
}
