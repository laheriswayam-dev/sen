import type { MLModelMetadata } from "./types.ts";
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
    // Embedded safe fallback matching scikit-learn training specs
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
