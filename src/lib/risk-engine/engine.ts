import type {
  RiskAssessmentInput,
  RiskAssessmentResult,
  RiskEngineConfig,
  ContributingFactor,
  RecommendedAction,
  DataCoverage,
  PolicyContextResult,
  CourseRecordSummary,
  RiskLevel,
} from "./types.ts";
import type { IInstitutionPolicy } from "../academic/institution-policy.ts";

export const DEFAULT_RISK_CONFIG: RiskEngineConfig = {
  version: "rule-v1.0",
  thresholds: {
    attendance: {
      critical: 70.0,
      warning: 75.0,
      watch: 80.0,
    },
    cgpa: {
      critical: 5.00,
      warning: 6.25,
      watch: 7.00,
    },
    gpa: {
      critical: 5.00,
      warning: 6.25,
      watch: 7.00,
    },
    courseMidterm: {
      critical: 50.0,
      warning: 60.0,
    },
    assignments: {
      critical: 60.0,
      warning: 75.0,
      watch: 85.0,
    },
    lmsActivity: {
      critical: 2.0,
      warning: 4.0,
    },
  },
  weights: {
    attendanceMaxPoints: 35,
    academicCgpaMaxPoints: 35,
    academicGpaMaxPoints: 35,
    assignmentsMaxPoints: 18,
    lmsEngagementMaxPoints: 12,
  },
  criticalScoreThreshold: 60,
  moderateScoreThreshold: 30,
};

export const DEFAULT_RISK_CONFIG_V2: RiskEngineConfig = {
  ...DEFAULT_RISK_CONFIG,
  version: "rule-v2.0",
};

export interface CustomRiskThresholdParams {
  minAttendanceRate?: number;
  criticalAttendanceRate?: number;
  attendanceWatchRate?: number;
  midtermPassMark?: number;
  minAssignmentCompletionRate?: number;
  criticalAssignmentCompletionRate?: number;
  assignmentWatchRate?: number;
  minCgpaWarning?: number;
  criticalCgpa?: number;
  cgpaWatch?: number;
}

/**
 * Builds a dynamic RiskEngineConfig by overriding default thresholds with custom institutional parameters.
 */
export function buildRiskEngineConfig(
  customThresholds?: CustomRiskThresholdParams | null,
  version: "rule-v1.0" | "rule-v2.0" = "rule-v1.0"
): RiskEngineConfig {
  const baseConfig = version === "rule-v2.0" ? DEFAULT_RISK_CONFIG_V2 : DEFAULT_RISK_CONFIG;
  if (!customThresholds) return baseConfig;

  const critAtt = customThresholds.criticalAttendanceRate ?? baseConfig.thresholds.attendance.critical;
  const warnAtt = customThresholds.minAttendanceRate ?? baseConfig.thresholds.attendance.warning;
  const watchAtt = customThresholds.attendanceWatchRate ?? baseConfig.thresholds.attendance.watch;

  const critCgpa = customThresholds.criticalCgpa ?? baseConfig.thresholds.cgpa.critical;
  const warnCgpa = customThresholds.minCgpaWarning ?? baseConfig.thresholds.cgpa.warning;
  const watchCgpa = customThresholds.cgpaWatch ?? baseConfig.thresholds.cgpa.watch;

  const critMidterm = customThresholds.midtermPassMark ?? baseConfig.thresholds.courseMidterm.critical;

  const critAsgn = customThresholds.criticalAssignmentCompletionRate ?? baseConfig.thresholds.assignments.critical;
  const warnAsgn = customThresholds.minAssignmentCompletionRate ?? baseConfig.thresholds.assignments.warning;
  const watchAsgn = customThresholds.assignmentWatchRate ?? baseConfig.thresholds.assignments.watch;

  return {
    version,
    thresholds: {
      attendance: {
        critical: critAtt,
        warning: warnAtt,
        watch: watchAtt,
      },
      cgpa: {
        critical: critCgpa,
        warning: warnCgpa,
        watch: watchCgpa,
      },
      gpa: {
        critical: critCgpa,
        warning: warnCgpa,
        watch: watchCgpa,
      },
      courseMidterm: {
        critical: critMidterm,
        warning: Math.min(100, critMidterm + 10),
      },
      assignments: {
        critical: critAsgn,
        warning: warnAsgn,
        watch: watchAsgn,
      },
      lmsActivity: {
        critical: DEFAULT_RISK_CONFIG.thresholds.lmsActivity.critical,
        warning: DEFAULT_RISK_CONFIG.thresholds.lmsActivity.warning,
      },
    },
    weights: DEFAULT_RISK_CONFIG.weights,
    criticalScoreThreshold: DEFAULT_RISK_CONFIG.criticalScoreThreshold,
    moderateScoreThreshold: DEFAULT_RISK_CONFIG.moderateScoreThreshold,
  };
}

/**
 * Validates data coverage and identifies missing fields without treating missing values as zero.
 */
export function evaluateDataCoverage(input: RiskAssessmentInput): DataCoverage {
  const missingFields: string[] = [];

  const rawCgpa = input.currentCgpa ?? input.currentGpa;
  const hasCgpa = typeof rawCgpa === "number" && !isNaN(rawCgpa);
  if (!hasCgpa) {
    missingFields.push("currentCgpa");
    missingFields.push("currentGpa");
  }

  const hasAttendance = typeof input.attendanceRate === "number" && !isNaN(input.attendanceRate);
  if (!hasAttendance) missingFields.push("attendanceRate");

  const hasAssignmentData =
    typeof input.assignmentSubmissionRate === "number" && !isNaN(input.assignmentSubmissionRate);
  if (!hasAssignmentData) missingFields.push("assignmentSubmissionRate");

  const hasLmsActivity =
    typeof input.lmsActivityHoursPerWeek === "number" && !isNaN(input.lmsActivityHoursPerWeek);
  if (!hasLmsActivity) missingFields.push("lmsActivityHoursPerWeek");

  const hasCourseMarks = Boolean(
    input.courses &&
      input.courses.length > 0 &&
      input.courses.some(
        (c) =>
          typeof c.midtermScore === "number" ||
          typeof c.totalMarks === "number" ||
          typeof c.gradePoint === "number"
      )
  );
  if (!hasCourseMarks && (!input.courses || input.courses.length === 0)) {
    missingFields.push("courseRecords");
  }

  // Calculate completeness based on 4 primary metrics + course data
  const totalCoreMetrics = 5;
  let presentMetrics = 0;
  if (hasCgpa) presentMetrics++;
  if (hasAttendance) presentMetrics++;
  if (hasAssignmentData) presentMetrics++;
  if (hasLmsActivity) presentMetrics++;
  if (hasCourseMarks) presentMetrics++;

  const completenessPercentage = Math.round((presentMetrics / totalCoreMetrics) * 100);

  // Insufficient data condition: Missing BOTH CGPA and Attendance, or explicitly marked
  const isExplicitlyInsufficient = Boolean(input.isInsufficientData || input.is_insufficient_data);
  const isInsufficientData = isExplicitlyInsufficient || (!hasCgpa && !hasAttendance);

  let warningMessage: string | undefined;
  if (isInsufficientData) {
    warningMessage = "Insufficient academic baseline data (both CGPA and Attendance are unrecorded).";
  } else if (missingFields.length > 0) {
    warningMessage = `Assessment computed with partial data. Missing: ${missingFields.join(", ")}.`;
  }

  return {
    hasCgpa,
    hasGpa: hasCgpa,
    hasAttendance,
    hasCourseMarks,
    hasAssignmentData,
    hasLmsActivity,
    completenessPercentage,
    missingFields,
    isInsufficientData,
    warningMessage,
  };
}

/**
 * Evaluates student risk deterministically using transparent, versioned heuristic rules.
 * Supports rule-v1.0 (baseline) and rule-v2.0 (institutional policy integration).
 */
export function calculateStudentRisk(
  input: RiskAssessmentInput,
  config: RiskEngineConfig = DEFAULT_RISK_CONFIG,
  policy?: IInstitutionPolicy
): RiskAssessmentResult {
  const effectivePolicy = policy || input.institutionPolicy;
  const isV2 = config.version === "rule-v2.0" || Boolean(effectivePolicy);
  const effectiveVersion = isV2 ? "rule-v2.0" : config.version;

  const isProvisional =
    !effectivePolicy ||
    effectivePolicy?.gradingPolicy?.isDemoScheme === true ||
    effectivePolicy?.gradingPolicy?.verified === false ||
    effectivePolicy?.backlogPolicy?.isProvisionalThresholds === true;

  const dataCoverage = evaluateDataCoverage(input);
  const contributingFactors: ContributingFactor[] = [];
  let recommendedActions: RecommendedAction[] = [];

  let attendancePoints = 0;
  let academicPoints = 0;
  let assignmentPoints = 0;
  let engagementPoints = 0;

  // 1. ATTENDANCE PILLAR (Max 35 points)
  if (dataCoverage.hasAttendance && input.attendanceRate !== null && input.attendanceRate !== undefined) {
    const rate = Number(input.attendanceRate);
    if (rate < config.thresholds.attendance.critical) {
      attendancePoints = config.weights.attendanceMaxPoints;
      contributingFactors.push({
        factor: "Critical Attendance Deficit",
        category: "ATTENDANCE",
        impact: "HIGH",
        details: isProvisional
          ? `Overall attendance rate (${rate.toFixed(1)}%) is below the provisional critical simulation threshold (${config.thresholds.attendance.critical}%).`
          : `Overall attendance rate (${rate.toFixed(1)}%) has fallen below the critical threshold (${config.thresholds.attendance.critical}%).`,
        thresholdValue: `< ${config.thresholds.attendance.critical}%`,
        studentValue: `${rate.toFixed(1)}%`,
        pointsContributed: attendancePoints,
      });

      recommendedActions.push({
        id: "act-att-critical",
        title: "Supportive Attendance Consultation",
        description: "Schedule a one-on-one advising session to identify underlying attendance barriers (health, commute, family commitments) and discuss an attendance recovery plan.",
        priority: "HIGH",
        category: "ATTENDANCE_CHECK",
        suggestedRole: "MENTOR",
      });
    } else if (rate < config.thresholds.attendance.warning) {
      attendancePoints = 20;
      contributingFactors.push({
        factor: "Attendance Warning",
        category: "ATTENDANCE",
        impact: "MEDIUM",
        details: isProvisional
          ? `Attendance (${rate.toFixed(1)}%) is below provisional simulation benchmark (${config.thresholds.attendance.warning}%).`
          : `Attendance (${rate.toFixed(1)}%) is below institutional standard (${config.thresholds.attendance.warning}%).`,
        thresholdValue: `< ${config.thresholds.attendance.warning}%`,
        studentValue: `${rate.toFixed(1)}%`,
        pointsContributed: attendancePoints,
      });

      recommendedActions.push({
        id: "act-att-warning",
        title: "Attendance Check-In",
        description: "Send a supportive attendance reminder and check in regarding recent missed classes.",
        priority: "MEDIUM",
        category: "ATTENDANCE_CHECK",
        suggestedRole: "MENTOR",
      });
    } else if (rate < config.thresholds.attendance.watch) {
      attendancePoints = 10;
      contributingFactors.push({
        factor: "Attendance Watch",
        category: "ATTENDANCE",
        impact: "LOW",
        details: isProvisional
          ? `Attendance (${rate.toFixed(1)}%) is in the provisional simulation watch range (< ${config.thresholds.attendance.watch}%).`
          : `Attendance (${rate.toFixed(1)}%) is in the advisory watch range (< ${config.thresholds.attendance.watch}%).`,
        thresholdValue: `< ${config.thresholds.attendance.watch}%`,
        studentValue: `${rate.toFixed(1)}%`,
        pointsContributed: attendancePoints,
      });
    }

    // rule-v2.0: Institutional Attendance Debarment Check
    const rawDebarThreshold = effectivePolicy?.attendancePolicy?.debarmentThreshold;
    const hasDebarmentThreshold = typeof rawDebarThreshold === "number" && !isNaN(rawDebarThreshold);
    if (isV2 && hasDebarmentThreshold) {
      const debarThreshold = rawDebarThreshold;
      if (rate < debarThreshold) {
        const condonationAllowed = Boolean(effectivePolicy?.attendancePolicy?.condonationAllowed);
        const condonationMin = effectivePolicy?.attendancePolicy?.condonationMinRate ?? 65.0;
        const isCondonable = condonationAllowed && rate >= condonationMin;

        contributingFactors.push({
          factor: "Institutional Attendance Debarment Risk",
          category: "ATTENDANCE",
          impact: rate < config.thresholds.attendance.critical ? "HIGH" : "MEDIUM",
          details: isProvisional
            ? `Attendance (${rate.toFixed(1)}%) is below the provisional simulation benchmark (${debarThreshold}%). Modeled for advisory review pending official university examination ordinance audit.${isCondonable ? ` Eligible for condonation review (cutoff: ${condonationMin}%).` : ""}`
            : `Attendance (${rate.toFixed(1)}%) is below institutional debarment cutoff (${debarThreshold}%). Subject to examination debarment review unless condonation is granted.${isCondonable ? ` Eligible for condonation review (cutoff: ${condonationMin}%).` : ""}`,
          thresholdValue: `< ${debarThreshold}%`,
          studentValue: `${rate.toFixed(1)}%`,
          pointsContributed: 0,
        });

        recommendedActions.push({
          id: "act-att-debarment",
          title: isProvisional
            ? (isCondonable ? "Provisional Attendance Condonation Review" : "Provisional Attendance Benchmark Review")
            : (isCondonable ? "Institutional Attendance Condonation Review" : "Institutional Attendance Debarment Review"),
          description: isProvisional
            ? `Initiate supportive attendance review with faculty mentor to evaluate attendance deficit against provisional ${debarThreshold}% benchmark.${isCondonable ? ` Student is eligible for condonation review (cutoff: ${condonationMin}%).` : ""}`
            : (isCondonable
              ? `Initiate attendance condonation application with department academic committee before final examination (student attendance ${rate.toFixed(1)}% >= condonation cutoff ${condonationMin}%).`
              : `Initiate attendance condonation / advisory review with department academic committee before final examination.`),
          priority: "HIGH",
          category: "ATTENDANCE_CHECK",
          suggestedRole: "ADVISOR",
        });
      }
    }
  }

  // 2. ACADEMIC PERFORMANCE PILLAR (Max 35 points total)
  const cgpaThresholds = config.thresholds.cgpa || config.thresholds.gpa || { critical: 5.0, warning: 6.25, watch: 7.0 };
  const rawCgpa = input.currentCgpa ?? input.currentGpa;

  if (dataCoverage.hasCgpa && rawCgpa !== null && rawCgpa !== undefined) {
    let cgpa = Number(rawCgpa);
    // Auto-detect legacy 4.0 GPA scale input and normalize to 10.0 scale for uniform evaluation
    const gpaVal = input.currentGpa;
    const isLegacy4Scale = input.currentCgpa === undefined && typeof gpaVal === "number" && gpaVal <= 4.0;
    if (isLegacy4Scale && typeof gpaVal === "number") {
      cgpa = (gpaVal / 4.0) * 10.0;
    }

    if (cgpa < cgpaThresholds.critical) {
      const gpaScore = 30;
      academicPoints += gpaScore;
      contributingFactors.push({
        factor: "Critical CGPA Deficit",
        category: "ACADEMIC",
        impact: "HIGH",
        details: `Current CGPA (${cgpa.toFixed(2)} / 10) is below the academic good standing threshold (${cgpaThresholds.critical.toFixed(2)} / 10).`,
        thresholdValue: `< ${cgpaThresholds.critical.toFixed(2)}`,
        studentValue: `${cgpa.toFixed(2)} / 10`,
        pointsContributed: gpaScore,
      });

      recommendedActions.push({
        id: "act-acad-cgpa-critical",
        title: "Academic Intervention & Tutoring Placement",
        description: "Connect student with department learning center for targeted peer tutoring and review academic course load.",
        priority: "HIGH",
        category: "ACADEMIC_SUPPORT",
        suggestedRole: "FACULTY",
      });
    } else if (cgpa <= cgpaThresholds.warning) {
      const gpaScore = 18;
      academicPoints += gpaScore;
      contributingFactors.push({
        factor: "CGPA Warning",
        category: "ACADEMIC",
        impact: "MEDIUM",
        details: `Current CGPA (${cgpa.toFixed(2)} / 10) indicates academic struggle and is below satisfactory range (${cgpaThresholds.warning.toFixed(2)} / 10).`,
        thresholdValue: `< ${cgpaThresholds.warning.toFixed(2)}`,
        studentValue: `${cgpa.toFixed(2)} / 10`,
        pointsContributed: gpaScore,
      });

      recommendedActions.push({
        id: "act-acad-cgpa-warning",
        title: "Academic Review & Study Skills Advising",
        description: "Review study strategies and connect with faculty office hours for difficult course concepts.",
        priority: "MEDIUM",
        category: "ACADEMIC_SUPPORT",
        suggestedRole: "ADVISOR",
      });
    } else if (cgpa < cgpaThresholds.watch) {
      const gpaScore = 8;
      academicPoints += gpaScore;
      contributingFactors.push({
        factor: "CGPA Advisory Watch",
        category: "ACADEMIC",
        impact: "LOW",
        details: `Current CGPA (${cgpa.toFixed(2)} / 10) is in the advisory watch band (< ${cgpaThresholds.watch.toFixed(2)} / 10).`,
        thresholdValue: `< ${cgpaThresholds.watch.toFixed(2)}`,
        studentValue: `${cgpa.toFixed(2)} / 10`,
        pointsContributed: gpaScore,
      });
    }
  }

  // Course-level examination checks (contributes to Academic Pillar, capped at academicCgpaMaxPoints)
  const maxAcademicPoints = config.weights.academicCgpaMaxPoints || config.weights.academicGpaMaxPoints || 35;

  if (input.courses && input.courses.length > 0) {
    // Reconcile multiple course attempts: a course is not actively failing if a re-exam or subsequent attempt passed
    const coursesByCode = new Map<string, CourseRecordSummary[]>();
    for (const c of input.courses) {
      const code = (c.courseCode || "").trim().toUpperCase();
      if (!coursesByCode.has(code)) coursesByCode.set(code, []);
      coursesByCode.get(code)!.push(c);
    }

    const failingCourses: CourseRecordSummary[] = [];
    coursesByCode.forEach((attempts) => {
      attempts.sort((a, b) => (a.attemptNumber || 1) - (b.attemptNumber || 1));
      const latest = attempts[attempts.length - 1];
      const hasPassed = attempts.some(
        (a) =>
          a.resultStatus === "PASS" ||
          (typeof a.gradePoint === "number" && a.gradePoint >= 4.0) ||
          a.reExamStatus === "PASSED"
      );
      if (!hasPassed) {
        const isMidtermFail =
          typeof latest.midtermScore === "number" &&
          latest.midtermScore < config.thresholds.courseMidterm.critical;
        const isFinalGradeFail =
          latest.resultStatus === "FAIL" ||
          latest.resultStatus === "ABSENT" ||
          (typeof latest.gradePoint === "number" && latest.gradePoint === 0);
        if (isMidtermFail || isFinalGradeFail) {
          failingCourses.push(latest);
        }
      }
    });

    if (failingCourses.length > 0) {
      const pointsPerCourse = 10;
      const additionalPoints = Math.min(
        failingCourses.length * pointsPerCourse,
        maxAcademicPoints - academicPoints
      );

      if (additionalPoints > 0) {
        academicPoints += additionalPoints;
      }

      const hasMidtermFailures = failingCourses.some(
        (c) =>
          typeof c.midtermScore === "number" &&
          c.midtermScore < config.thresholds.courseMidterm.critical
      );
      const factorTitle = hasMidtermFailures
        ? "Midterm Exam Failures"
        : "Course Examination Failures";
      const courseNames = failingCourses
        .map((c) => `${c.courseCode}${c.midtermScore ? ` (${c.midtermScore}%)` : ""}`)
        .join(", ");
      contributingFactors.push({
        factor: factorTitle,
        category: "ACADEMIC",
        impact: "HIGH",
        details: `Failing performance flagged in ${failingCourses.length} course assessment(s): ${courseNames}.`,
        thresholdValue: `< ${config.thresholds.courseMidterm.critical}% / Grade F`,
        studentValue: `${failingCourses.length} Failing Course(s)`,
        pointsContributed: additionalPoints,
      });

      recommendedActions.push({
        id: "act-acad-failing-course",
        title: "Course Subject Remediation",
        description: `Arrange faculty office consultation for failing coursework: ${courseNames}.`,
        priority: "HIGH",
        category: "ACADEMIC_SUPPORT",
        suggestedRole: "FACULTY",
      });
    }
  }

  // rule-v2.0: Active Backlog & Academic Probation Evaluation (Capped within Academic Pillar)
  let activeBacklogs = 0;
  if (typeof input.backlogCount === "number") {
    activeBacklogs = input.backlogCount;
  } else if (input.courses && input.courses.length > 0) {
    const coursesByCode = new Map<string, CourseRecordSummary[]>();
    for (const c of input.courses) {
      const code = (c.courseCode || "").trim().toUpperCase();
      if (!coursesByCode.has(code)) coursesByCode.set(code, []);
      coursesByCode.get(code)!.push(c);
    }

    coursesByCode.forEach((attempts) => {
      attempts.sort((a, b) => (a.attemptNumber || 1) - (b.attemptNumber || 1));
      const latest = attempts[attempts.length - 1];
      const hasPassed = attempts.some(
        (a) =>
          a.resultStatus === "PASS" ||
          (typeof a.gradePoint === "number" && a.gradePoint >= 4.0) ||
          a.reExamStatus === "PASSED"
      );
      if (
        !hasPassed &&
        (latest.isBacklog === true ||
          latest.resultStatus === "FAIL" ||
          latest.gradePoint === 0)
      ) {
        activeBacklogs++;
      }
    });
  }

  if (isV2 && activeBacklogs > 0) {
    const maxWarning = effectivePolicy?.backlogPolicy?.maxActiveBacklogsWarning ?? 1;
    const maxProbation = effectivePolicy?.backlogPolicy?.maxActiveBacklogsProbation ?? 3;

    if (activeBacklogs >= maxProbation) {
      const backlogPoints = Math.min(15, maxAcademicPoints - academicPoints);
      if (backlogPoints > 0) {
        academicPoints += backlogPoints;
      }
      contributingFactors.push({
        factor: "Active Backlog Probation Threshold Exceeded",
        category: "ACADEMIC",
        impact: "HIGH",
        details: isProvisional
          ? `Student has ${activeBacklogs} active backlog(s), which meets or exceeds the provisional simulation limit (${maxProbation}).`
          : `Student has ${activeBacklogs} active backlog(s), which meets or exceeds the institutional academic probation limit (${maxProbation}).`,
        thresholdValue: `>= ${maxProbation} backlogs`,
        studentValue: `${activeBacklogs} active backlog(s)`,
        pointsContributed: backlogPoints,
      });

      recommendedActions.push({
        id: "act-backlog-probation",
        title: "Academic Probation & Backlog Clearance Plan",
        description: "Conduct mandatory academic counseling to formulate a backlog clearance and re-examination registration schedule.",
        priority: "HIGH",
        category: "ACADEMIC_SUPPORT",
        suggestedRole: "MENTOR",
      });
    } else if (activeBacklogs >= maxWarning) {
      const backlogPoints = Math.min(8, maxAcademicPoints - academicPoints);
      if (backlogPoints > 0) {
        academicPoints += backlogPoints;
      }
      contributingFactors.push({
        factor: "Active Backlog Warning",
        category: "ACADEMIC",
        impact: "MEDIUM",
        details: isProvisional
          ? `Student has ${activeBacklogs} active backlog(s), exceeding the provisional warning benchmark (${maxWarning}).`
          : `Student has ${activeBacklogs} active backlog(s), exceeding the institutional warning threshold (${maxWarning}).`,
        thresholdValue: `>= ${maxWarning} backlog(s)`,
        studentValue: `${activeBacklogs} active backlog(s)`,
        pointsContributed: backlogPoints,
      });

      recommendedActions.push({
        id: "act-backlog-warning",
        title: "Backlog Remediation Consultation",
        description: "Advise student on re-exam registration and remedial learning sessions for outstanding subjects.",
        priority: "MEDIUM",
        category: "ACADEMIC_SUPPORT",
        suggestedRole: "FACULTY",
      });
    }
  }

  // 3. COURSEWORK SUBMISSION PILLAR (Max 18 points)
  if (
    dataCoverage.hasAssignmentData &&
    input.assignmentSubmissionRate !== null &&
    input.assignmentSubmissionRate !== undefined
  ) {
    const rate = Number(input.assignmentSubmissionRate);
    if (rate < config.thresholds.assignments.critical) {
      assignmentPoints = config.weights.assignmentsMaxPoints;
      contributingFactors.push({
        factor: "Critical Assignment Non-Submission",
        category: "ENGAGEMENT",
        impact: "HIGH",
        details: `Coursework submission rate (${rate.toFixed(1)}%) is severely behind schedule (< ${config.thresholds.assignments.critical}%).`,
        thresholdValue: `< ${config.thresholds.assignments.critical}%`,
        studentValue: `${rate.toFixed(1)}%`,
        pointsContributed: assignmentPoints,
      });

      recommendedActions.push({
        id: "act-asgn-critical",
        title: "Coursework Backlog Intervention",
        description: "Review assignment submission blockers with student and establish a staged submission schedule.",
        priority: "MEDIUM",
        category: "ACADEMIC_SUPPORT",
        suggestedRole: "MENTOR",
      });
    } else if (rate < config.thresholds.assignments.warning) {
      assignmentPoints = 10;
      contributingFactors.push({
        factor: "Assignment Submission Warning",
        category: "ENGAGEMENT",
        impact: "MEDIUM",
        details: `Coursework submission rate (${rate.toFixed(1)}%) indicates moderate assignment backlog (< ${config.thresholds.assignments.warning}%).`,
        thresholdValue: `< ${config.thresholds.assignments.warning}%`,
        studentValue: `${rate.toFixed(1)}%`,
        pointsContributed: assignmentPoints,
      });
    } else if (rate < config.thresholds.assignments.watch) {
      assignmentPoints = 5;
      contributingFactors.push({
        factor: "Assignment Submission Watch",
        category: "ENGAGEMENT",
        impact: "LOW",
        details: `Assignment submission rate (${rate.toFixed(1)}%) has slight drop-off (< ${config.thresholds.assignments.watch}%).`,
        thresholdValue: `< ${config.thresholds.assignments.watch}%`,
        studentValue: `${rate.toFixed(1)}%`,
        pointsContributed: assignmentPoints,
      });
    }
  }

  // 4. DIGITAL LMS ENGAGEMENT PILLAR (Max 12 points)
  if (
    dataCoverage.hasLmsActivity &&
    input.lmsActivityHoursPerWeek !== null &&
    input.lmsActivityHoursPerWeek !== undefined
  ) {
    const hours = Number(input.lmsActivityHoursPerWeek);
    if (hours < config.thresholds.lmsActivity.critical) {
      engagementPoints = config.weights.lmsEngagementMaxPoints;
      contributingFactors.push({
        factor: "Minimal Digital LMS Activity",
        category: "ENGAGEMENT",
        impact: "MEDIUM",
        details: `Weekly LMS engagement (${hours.toFixed(1)} hrs/wk) is critically low (< ${config.thresholds.lmsActivity.critical} hrs/wk).`,
        thresholdValue: `< ${config.thresholds.lmsActivity.critical} hrs/wk`,
        studentValue: `${hours.toFixed(1)} hrs/wk`,
        pointsContributed: engagementPoints,
      });
    } else if (hours < config.thresholds.lmsActivity.warning) {
      engagementPoints = 6;
      contributingFactors.push({
        factor: "Below Average LMS Engagement",
        category: "ENGAGEMENT",
        impact: "LOW",
        details: `Weekly LMS engagement (${hours.toFixed(1)} hrs/wk) is below peer benchmark (< ${config.thresholds.lmsActivity.warning} hrs/wk).`,
        thresholdValue: `< ${config.thresholds.lmsActivity.warning} hrs/wk`,
        studentValue: `${hours.toFixed(1)} hrs/wk`,
        pointsContributed: engagementPoints,
      });
    }
  }

  // 5. MISSING DATA RECOMMENDATIONS
  if (dataCoverage.isInsufficientData) {
    recommendedActions = [
      {
        id: "act-data-missing",
        title: "Verify Academic Record Completeness",
        description: `Collect or verify missing student records (${dataCoverage.missingFields.join(", ")}) with department registry rather than assuming student status.`,
        priority: "HIGH",
        category: "DATA_VERIFICATION",
        suggestedRole: "ADVISOR",
      },
    ];
  } else if (dataCoverage.missingFields.length > 0) {
    recommendedActions.push({
      id: "act-data-missing",
      title: "Verify Academic Record Completeness",
      description: `Collect or verify missing student records (${dataCoverage.missingFields.join(", ")}) with department registry rather than assuming student status.`,
      priority: "LOW",
      category: "DATA_VERIFICATION",
      suggestedRole: "ADVISOR",
    });
  }

  // 6. TOTAL SCORE CALCULATION & RISK LEVEL ASSIGNMENT
  let totalScore = attendancePoints + academicPoints + assignmentPoints + engagementPoints;
  totalScore = Math.min(100, Math.max(0, Math.round(totalScore)));

  // Risk Level Classification
  let riskLevel: RiskLevel;
  if (dataCoverage.isInsufficientData) {
    riskLevel = "INSUFFICIENT_DATA";
    totalScore = 0;
  } else if (totalScore >= config.criticalScoreThreshold) {
    riskLevel = "CRITICAL";
  } else if (totalScore >= config.moderateScoreThreshold) {
    riskLevel = "MODERATE";
  } else {
    riskLevel = "LOW";
  }

  // Confidence score calculation (0.0 to 1.0)
  const confidenceScore = Number((dataCoverage.completenessPercentage / 100).toFixed(2));

  // 7. PLAIN-LANGUAGE EXPLANATION GENERATOR
  let explanation = "";
  if (dataCoverage.isInsufficientData) {
    explanation = "Assessment incomplete: Key baseline academic indicators (CGPA and Attendance) are not yet recorded. No risk classification applied.";
  } else if (contributingFactors.length === 0) {
    explanation = "Student is meeting or exceeding all institutional performance thresholds across attendance, CGPA, coursework submissions, and digital engagement.";
  } else {
    const highImpactCount = contributingFactors.filter((f) => f.impact === "HIGH").length;
    const factorSummaries = contributingFactors.map((f) => f.factor).slice(0, 3).join(", ");

    if (riskLevel === "CRITICAL") {
      explanation = `Student flagged for critical early warning due to ${highImpactCount} severe indicator(s), primarily: ${factorSummaries}. Immediate supportive outreach is advised.`;
    } else if (riskLevel === "MODERATE") {
      explanation = `Student exhibits moderate early warning indicators (${factorSummaries}). Proactive check-in recommended to prevent further drift.`;
    } else {
      explanation = `Student exhibits minor advisory notes (${factorSummaries}) but maintains overall satisfactory standing.`;
    }
  }

  const actionRecommended = recommendedActions.length > 0 ? recommendedActions[0].title : undefined;

  let policyContext: PolicyContextResult | undefined;
  if (isV2) {
    const rawDebarThreshold = effectivePolicy?.attendancePolicy?.debarmentThreshold;
    const hasDebarmentThreshold = typeof rawDebarThreshold === "number" && !isNaN(rawDebarThreshold);
    const debarThreshold = hasDebarmentThreshold ? rawDebarThreshold : undefined;
    const currentRate = input.attendanceRate !== null && input.attendanceRate !== undefined ? Number(input.attendanceRate) : undefined;
    const condonationAllowed = Boolean(effectivePolicy?.attendancePolicy?.condonationAllowed);
    const condonationMin = effectivePolicy?.attendancePolicy?.condonationMinRate ?? 65.0;
    const isDebar = hasDebarmentThreshold && currentRate !== undefined && !isNaN(currentRate) ? currentRate < debarThreshold! : false;
    const isCondonable = isDebar && condonationAllowed && currentRate !== undefined && currentRate >= condonationMin;

    policyContext = {
      institutionalAttendanceTarget: effectivePolicy?.attendancePolicy?.minAttendanceRate,
      debarmentThreshold: debarThreshold,
      backlogProbationLimit: effectivePolicy?.backlogPolicy?.maxActiveBacklogsProbation ?? 3,
      isDebarmentRisk: isDebar,
      isPolicyAvailable: hasDebarmentThreshold,
      activeBacklogsCount: activeBacklogs,
      isCondonationEligible: isCondonable,
      condonationThreshold: condonationAllowed ? condonationMin : undefined,
      isProvisionalPolicy: isProvisional,
    };
  }

  return {
    studentId: input.studentId,
    riskScore: totalScore,
    riskLevel,
    riskClassification: riskLevel,
    engineType: "RULE_BASED",
    modelVersion: effectiveVersion,
    assessmentDate: new Date(),
    explanation,
    contributingFactors,
    recommendedActions,
    dataCoverage,
    confidenceScore,
    actionRecommended,
    ...(policyContext ? { policyContext } : {}),
  };
}
