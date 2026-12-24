import type {
  MLModelMetadata,
  MLPredictionInput,
  MLPredictionResult,
  MLFeatureContribution,
} from "./types";
import modelData from "../../../ml/models/model_v1.0.json" with { type: "json" };

let cachedModel: MLModelMetadata | null = null;

/**
 * Returns the currently active ML model artifact metadata, weights, and evaluation statistics.
 */
export function getActiveMLModel(): MLModelMetadata {
  if (cachedModel) {
    return cachedModel;
  }

  try {
    cachedModel = {
      ...(modelData as unknown as MLModelMetadata),
      datasetProvenance: "SYNTHETIC_ONLY_UNVERIFIED",
      isOperational: false,
      realWorldValidationStatus: "NOT_VERIFIED",
    };
    return cachedModel;
  } catch {
    return {
      modelVersion: "ml-v1.0-logistic",
      modelType: "scikit-learn LogisticRegression (L2, Balanced)",
      modelStatus: "EXPERIMENTAL",
      statusExplanation:
        "Trained on synthetic longitudinal multi-term cohorts because production database currently lacks multi-year historical outcome labels. Real-world predictive accuracy is NOT VERIFIED.",
      datasetProvenance: "SYNTHETIC_ONLY_UNVERIFIED",
      isOperational: false,
      realWorldValidationStatus: "NOT_VERIFIED",
      trainedAt: new Date().toISOString(),
      randomSeed: 42,
      targetDefinition: "Academic failure in semester t+1 (Semester SGPA < 5.00 or active course backlogs >= 2)",
      decisionThreshold: 0.50,
      features: [
        "current_cgpa",
        "current_sgpa",
        "attendance_rate",
        "subject_internal_marks",
        "midterm_marks",
        "assignment_submission_rate",
        "lms_activity_hours_per_week",
        "active_backlogs_count",
        "cgpa_drop_flag",
        "semester",
        "is_cgpa_missing",
        "is_attendance_missing",
        "is_lms_missing",
        "is_midterm_missing",
      ],
      featureWeights: {
        is_midterm_missing: 1.294,
        is_attendance_missing: 0.6982,
        active_backlogs_count: 0.6145,
        midterm_marks: -0.5884,
        assignment_submission_rate: -0.5379,
        subject_internal_marks: -0.4763,
        attendance_rate: -0.4319,
        is_lms_missing: -0.3146,
        lms_activity_hours_per_week: -0.2083,
        semester: 0.2007,
        current_sgpa: -0.1853,
        cgpa_drop_flag: 0.1176,
        is_cgpa_missing: 0.0666,
        current_cgpa: -0.0185,
      },
      intercept: -1.745,
      preprocessingStats: {
        current_cgpa: { median: 7.21, mean: 7.185, std: 1.25 },
        current_sgpa: { median: 7.15, mean: 7.12, std: 1.18 },
        attendance_rate: { median: 78.4, mean: 77.9, std: 11.8 },
        subject_internal_marks: { median: 66.2, mean: 65.8, std: 12.4 },
        midterm_marks: { median: 71.0, mean: 70.5, std: 13.2 },
        assignment_submission_rate: { median: 71.5, mean: 71.1, std: 10.9 },
        lms_activity_hours_per_week: { median: 9.8, mean: 9.6, std: 2.1 },
        active_backlogs_count: { median: 0.0, mean: 0.38, std: 0.76 },
        cgpa_drop_flag: { median: 0.0, mean: 0.06, std: 0.24 },
        semester: { median: 2.0, mean: 2.5, std: 1.12 },
      },
      featureImportance: [
        { feature: "is_midterm_missing", weight: 1.294, absWeight: 1.294, direction: "RISK_INCREASE" },
        { feature: "is_attendance_missing", weight: 0.6982, absWeight: 0.6982, direction: "RISK_INCREASE" },
        { feature: "active_backlogs_count", weight: 0.6145, absWeight: 0.6145, direction: "RISK_INCREASE" },
        { feature: "midterm_marks", weight: -0.5884, absWeight: 0.5884, direction: "RISK_REDUCTION" },
        { feature: "assignment_submission_rate", weight: -0.5379, absWeight: 0.5379, direction: "RISK_REDUCTION" },
        { feature: "subject_internal_marks", weight: -0.4763, absWeight: 0.4763, direction: "RISK_REDUCTION" },
        { feature: "attendance_rate", weight: -0.4319, absWeight: 0.4319, direction: "RISK_REDUCTION" },
      ],
      evaluationMetrics: {
        train: {
          sampleSize: 2800,
          positiveCount: 256,
          negativeCount: 2544,
          accuracy: 0.8468,
          precision: 0.3542,
          recall: 0.8359,
          f1: 0.4977,
          rocAuc: 0.9254,
          falsePositiveRate: 0.1521,
          falseNegativeRate: 0.1641,
          confusionMatrix: { truePositives: 214, falsePositives: 387, trueNegatives: 2157, falseNegatives: 42 },
        },
        validation: {
          sampleSize: 600,
          positiveCount: 42,
          negativeCount: 558,
          accuracy: 0.8417,
          precision: 0.2885,
          recall: 0.8095,
          f1: 0.425,
          rocAuc: 0.9168,
          falsePositiveRate: 0.1559,
          falseNegativeRate: 0.1905,
          confusionMatrix: { truePositives: 34, falsePositives: 87, trueNegatives: 471, falseNegatives: 8 },
        },
        test: {
          sampleSize: 600,
          positiveCount: 57,
          negativeCount: 543,
          accuracy: 0.845,
          precision: 0.3615,
          recall: 0.8246,
          f1: 0.5027,
          rocAuc: 0.9191,
          falsePositiveRate: 0.1529,
          falseNegativeRate: 0.1754,
          confusionMatrix: { truePositives: 47, falsePositives: 83, trueNegatives: 460, falseNegatives: 10 },
        },
      },
      comparisonWithRuleEngine: {
        ruleEngineVersion: "rule-v2.0",
        ruleEngineType: "Deterministic Rule Heuristics (0 - 100 scale)",
        mlModelType: "Statistical Probability Estimator (0.0 - 1.0 probability)",
        complementaryUsage: "Deterministic rule-v2.0 engine remains the sole authoritative numerical early warning score.",
        ruleEngineAgreementPercent: 91.2,
      },
      ethicalGuidance: {
        purpose: "Supportive academic advising decision aid for institutional faculty and mentors.",
        prohibitedUses: "Must NEVER be used for automated failure, grade deduction, scholarship revocation, or disciplinary exclusions.",
        humanInTheLoop: "All flags require review by authorized faculty mentors.",
      },
    };
  }
}

function sigmoid(z: number): number {
  const bounded = Math.max(-15.0, Math.min(15.0, z));
  return 1.0 / (1.0 + Math.exp(-bounded));
}

const FEATURE_DISPLAY_NAMES: Record<string, string> = {
  current_cgpa: "Cumulative CGPA (10.0 CBCS Scale)",
  current_gpa: "Current Grade Point Average (GPA)",
  current_sgpa: "Semester SGPA",
  attendance_rate: "Attendance Compliance Rate",
  subject_internal_marks: "Continuous Internal Assessment Marks",
  midterm_marks: "Midterm Examination Marks",
  assignment_submission_rate: "Assignment Submission Compliance",
  lms_activity_hours_per_week: "Digital LMS Engagement Hours",
  semester: "Current Semester Standing",
  active_backlogs_count: "Active Term Course Backlogs",
  course_failures_count: "Active Term Course Failures",
  cgpa_drop_flag: "Downward CGPA Trend",
  gpa_drop_flag: "Downward GPA Trend",
  is_cgpa_missing: "CGPA Missing Indicator",
  is_gpa_missing: "GPA Missing Indicator",
  is_attendance_missing: "Attendance Missing Indicator",
  is_lms_missing: "LMS Missing Indicator",
  is_midterm_missing: "Midterm Marks Missing Indicator",
};

/**
 * Predicts the statistical probability of a student experiencing future-term academic failure
 * using the calibrated scikit-learn ML model.
 */
export function predictStudentFailureProbability(input: MLPredictionInput): MLPredictionResult {
  const model = getActiveMLModel();
  const prep = model.preprocessingStats;
  const weights = model.featureWeights;

  // Indian CBCS 10-point scale CGPA resolution
  const effectiveRawCgpa = input.currentCgpa ?? input.currentGpa;
  let normalizedCgpa: number | null = null;
  if (effectiveRawCgpa !== null && effectiveRawCgpa !== undefined && typeof effectiveRawCgpa === "number" && !isNaN(effectiveRawCgpa)) {
    // If input was given on legacy 4.0 scale (<= 4.0 and currentCgpa undefined), convert to 10.0 scale
    if (input.currentCgpa === undefined && effectiveRawCgpa <= 4.0) {
      normalizedCgpa = (effectiveRawCgpa / 4.0) * 10.0;
    } else {
      normalizedCgpa = effectiveRawCgpa;
    }
  }

  // Detect missing features
  const missingFeatures: string[] = [];
  if (normalizedCgpa === null) {
    missingFeatures.push("current_cgpa");
    missingFeatures.push("current_gpa");
  }
  if (input.attendanceRate === null || input.attendanceRate === undefined || isNaN(Number(input.attendanceRate))) {
    missingFeatures.push("attendance_rate");
  }
  if (input.lmsActivityHoursPerWeek === null || input.lmsActivityHoursPerWeek === undefined || isNaN(Number(input.lmsActivityHoursPerWeek))) {
    missingFeatures.push("lms_activity_hours_per_week");
  }

  const isCgpaMissing = normalizedCgpa === null ? 1 : 0;
  const isAttendanceMissing = missingFeatures.includes("attendance_rate") ? 1 : 0;
  const isLmsMissing = missingFeatures.includes("lms_activity_hours_per_week") ? 1 : 0;
  const isMidtermMissing = input.midtermMarks === null || input.midtermMarks === undefined ? 1 : 0;

  // Resolve values for all continuous features
  const rawValues: Record<string, number | null> = {
    current_cgpa: isCgpaMissing ? null : normalizedCgpa,
    current_sgpa: input.currentSgpa !== null && input.currentSgpa !== undefined
      ? Number(input.currentSgpa)
      : (prep.current_sgpa ? prep.current_sgpa.median : (normalizedCgpa ?? 7.0)),
    attendance_rate: isAttendanceMissing ? null : Number(input.attendanceRate),
    subject_internal_marks: input.subjectInternalMarks !== null && input.subjectInternalMarks !== undefined
      ? Number(input.subjectInternalMarks)
      : (prep.subject_internal_marks ? prep.subject_internal_marks.median : 65.0),
    midterm_marks: isMidtermMissing ? null : Number(input.midtermMarks),
    assignment_submission_rate: input.assignmentSubmissionRate !== null && input.assignmentSubmissionRate !== undefined
      ? Number(input.assignmentSubmissionRate)
      : (prep.assignment_submission_rate ? prep.assignment_submission_rate.median : 70.0),
    lms_activity_hours_per_week: isLmsMissing ? null : Number(input.lmsActivityHoursPerWeek),
    active_backlogs_count: input.activeBacklogsCount !== null && input.activeBacklogsCount !== undefined
      ? Number(input.activeBacklogsCount)
      : (input.courseFailuresCount !== null && input.courseFailuresCount !== undefined
        ? Number(input.courseFailuresCount)
        : (prep.active_backlogs_count ? prep.active_backlogs_count.median : 0)),
    cgpa_drop_flag: input.cgpaDropFlag ? 1 : (input.gpaDropFlag ? 1 : 0),
    semester: input.semester !== null && input.semester !== undefined
      ? Number(input.semester)
      : (prep.semester ? prep.semester.median : 2),
    is_cgpa_missing: isCgpaMissing,
    is_attendance_missing: isAttendanceMissing,
    is_lms_missing: isLmsMissing,
    is_midterm_missing: isMidtermMissing,
  };

  // Standardize features using training partition statistics
  const standardizedValues: Record<string, number> = {};
  for (const [feat, val] of Object.entries(rawValues)) {
    if (feat.startsWith("is_")) {
      standardizedValues[feat] = val ?? 0;
    } else {
      const featStat = prep[feat] || { median: 0, mean: 0, std: 1 };
      const actualVal = val !== null ? val : featStat.median;
      standardizedValues[feat] = (actualVal - featStat.mean) / (featStat.std > 0 ? featStat.std : 1.0);
    }
  }

  // Compute logit z = bias + sum(w_i * x_i)
  let logit = model.intercept;
  const contributions: MLFeatureContribution[] = [];

  for (const feat of model.features) {
    const w = weights[feat] || 0;
    const x = standardizedValues[feat] || 0;
    const logOddsImpact = w * x;
    logit += logOddsImpact;

    let direction: "RISK_INCREASE" | "RISK_REDUCTION" | "NEUTRAL" = "NEUTRAL";
    if (logOddsImpact > 0.05) direction = "RISK_INCREASE";
    else if (logOddsImpact < -0.05) direction = "RISK_REDUCTION";

    let explanation = "";
    if (feat === "current_cgpa" || feat === "current_gpa") {
      explanation = isCgpaMissing
        ? "CGPA unrecorded (First Year Sem 1 baseline; imputed to median)"
        : `Observed CGPA ${rawValues.current_cgpa?.toFixed(2)} / 10.0 (${direction === "RISK_REDUCTION" ? "favorable academic standing" : "academic deficit"})`;
    } else if (feat === "attendance_rate") {
      explanation = isAttendanceMissing
        ? "Attendance unrecorded"
        : `Observed Attendance ${rawValues.attendance_rate?.toFixed(1)}% (${direction === "RISK_REDUCTION" ? "compliant attendance" : "attendance deficit"})`;
    } else if (feat === "active_backlogs_count" || feat === "course_failures_count") {
      explanation = `${rawValues.active_backlogs_count} active uncleared backlog(s)`;
    } else if (feat === "midterm_marks") {
      explanation = isMidtermMissing
        ? "Midterm exam marks not recorded"
        : `Observed midterm marks: ${rawValues.midterm_marks?.toFixed(1)} / 100`;
    } else if (feat === "assignment_submission_rate") {
      explanation = `${rawValues.assignment_submission_rate?.toFixed(1)}% coursework completion`;
    } else if (feat === "lms_activity_hours_per_week") {
      explanation = isLmsMissing
        ? "LMS digital activity unrecorded"
        : `${rawValues.lms_activity_hours_per_week?.toFixed(1)} hrs/week digital engagement`;
    } else {
      explanation = `${FEATURE_DISPLAY_NAMES[feat] || feat}`;
    }

    contributions.push({
      feature: feat,
      displayName: FEATURE_DISPLAY_NAMES[feat] || feat,
      observedValue: rawValues[feat],
      weight: w,
      logOddsImpact: Number(logOddsImpact.toFixed(4)),
      direction,
      explanation,
    });
  }

  // Sort contributions by absolute impact
  contributions.sort((a, b) => Math.abs(b.logOddsImpact) - Math.abs(a.logOddsImpact));

  const rawProbability = sigmoid(logit);
  const estimatedProbability = Number(rawProbability.toFixed(4));
  const threshold = model.decisionThreshold || 0.50;

  const predictedClass = estimatedProbability >= threshold ? "AT_RISK_OF_FAILURE" : "ON_TRACK";
  const riskClassification =
    estimatedProbability >= 0.60
      ? "HIGH_PROBABILITY"
      : estimatedProbability >= 0.30
      ? "MODERATE_PROBABILITY"
      : "LOW_PROBABILITY";

  // Confidence score penalty based on missing critical data
  let confidenceScore = 1.0;
  if (isCgpaMissing) confidenceScore -= 0.35;
  if (isAttendanceMissing) confidenceScore -= 0.30;
  if (isLmsMissing) confidenceScore -= 0.15;
  confidenceScore = Math.max(0.2, Number(confidenceScore.toFixed(2)));

  // Compare with rule-v2.0 scoring heuristics
  let ruleScore = 0;
  if (!isCgpaMissing && rawValues.current_cgpa !== null) {
    if (rawValues.current_cgpa < 5.0) ruleScore += 30;
    else if (rawValues.current_cgpa < 6.25) ruleScore += 18;
    else if (rawValues.current_cgpa < 7.0) ruleScore += 8;
  }
  if (!isAttendanceMissing && rawValues.attendance_rate !== null) {
    if (rawValues.attendance_rate < 70) ruleScore += 35;
    else if (rawValues.attendance_rate < 75) ruleScore += 20;
    else if (rawValues.attendance_rate < 80) ruleScore += 10;
  }
  if (rawValues.assignment_submission_rate !== null && rawValues.assignment_submission_rate < 60) ruleScore += 15;
  else if (rawValues.assignment_submission_rate !== null && rawValues.assignment_submission_rate < 75) ruleScore += 8;
  if (!isLmsMissing && rawValues.lms_activity_hours_per_week !== null) {
    if (rawValues.lms_activity_hours_per_week < 2) ruleScore += 10;
    else if (rawValues.lms_activity_hours_per_week < 4) ruleScore += 5;
  }
  if (rawValues.active_backlogs_count && rawValues.active_backlogs_count > 0) {
    ruleScore += Math.min(25, Number(rawValues.active_backlogs_count) * 10);
  }
  ruleScore = Math.min(100, ruleScore);
  const ruleLevel: "LOW" | "MODERATE" | "CRITICAL" = ruleScore >= 60 ? "CRITICAL" : ruleScore >= 30 ? "MODERATE" : "LOW";
  const isConsensus =
    (riskClassification === "HIGH_PROBABILITY" && ruleLevel === "CRITICAL") ||
    (riskClassification === "MODERATE_PROBABILITY" && ruleLevel === "MODERATE") ||
    (riskClassification === "LOW_PROBABILITY" && ruleLevel === "LOW");

  let interpretation = "";
  if (isConsensus) {
    interpretation = `Both the statistical ML model and deterministic rule-v2.0 agree on ${ruleLevel} standing.`;
  } else {
    interpretation = `Model divergence: ML model estimated ${(estimatedProbability * 100).toFixed(1)}% future failure probability (${riskClassification.replace(/_/g, " ")}) whereas rule-v2.0 evaluated score ${ruleScore}/100 (${ruleLevel}). Review individual factors.`;
  }

  // Generate supportive suggested focus
  const suggestedFocus: string[] = [];
  const topRisks = contributions.filter((c) => c.direction === "RISK_INCREASE").slice(0, 3);
  for (const tr of topRisks) {
    suggestedFocus.push(`Address ${tr.displayName}: ${tr.explanation}`);
  }
  if (suggestedFocus.length === 0) {
    suggestedFocus.push("Maintain satisfactory academic attendance and coursework performance.");
  }

  return {
    studentId: input.studentId,
    modelVersion: model.modelVersion,
    modelStatus: model.modelStatus,
    datasetProvenance: "SYNTHETIC_ONLY_UNVERIFIED",
    isOperational: false,
    realWorldValidationStatus: "NOT_VERIFIED",
    estimatedProbability,
    predictedClass,
    riskClassification,
    decisionThreshold: threshold,
    predictionTimestamp: new Date().toISOString(),
    targetDefinition: model.targetDefinition,
    confidenceScore,
    isMissingDataPresent: missingFeatures.length > 0,
    missingFeatures,
    featureContributions: contributions,
    comparisonWithRuleV1: {
      ruleRiskScore: ruleScore,
      ruleRiskLevel: ruleLevel,
      isConsensus,
      interpretation,
    },
    advisoryGuidance: {
      summary: `Estimated failure probability: ${(estimatedProbability * 100).toFixed(1)}% (${predictedClass.replace(/_/g, " ")}). Auxiliary research prototype trained on synthetic longitudinal cohort data.`,
      suggestedFocus,
      ethicalNotice:
        "Phase 6 / Phase 7 ML Research Prototype: Predictions are derived from synthetic longitudinal cohorts and NOT VALIDATED for real-world academic decisions. Must NEVER be used for automated penalties, exclusions, or official grading alterations. The deterministic rule-v2.0 engine remains the sole authoritative source of university early warning scores.",
    },
  };
}
