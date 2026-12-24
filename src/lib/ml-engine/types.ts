export type MLModelStatus =
  | "NOT_TRAINED"
  | "INSUFFICIENT_DATA"
  | "EXPERIMENTAL"
  | "VALIDATED"
  | "DEPRECATED_SCALE_MISMATCH"
  | "DEPRECATED";

export interface MLFeatureContribution {
  feature: string;
  displayName: string;
  observedValue: number | string | null;
  weight: number;
  logOddsImpact: number;
  direction: "RISK_INCREASE" | "RISK_REDUCTION" | "NEUTRAL";
  explanation: string;
}

export interface MLConfusionMatrix {
  truePositives: number;
  falsePositives: number;
  trueNegatives: number;
  falseNegatives: number;
}

export interface MLEvaluationSplitMetrics {
  sampleSize: number;
  positiveCount: number;
  negativeCount: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  rocAuc: number;
  falsePositiveRate: number;
  falseNegativeRate: number;
  confusionMatrix: MLConfusionMatrix;
}

export interface MLEvaluationMetrics {
  train: MLEvaluationSplitMetrics;
  validation: MLEvaluationSplitMetrics;
  test: MLEvaluationSplitMetrics;
}

export interface MLModelMetadata {
  modelVersion: string;
  modelType: string;
  modelStatus: MLModelStatus;
  statusExplanation: string;
  datasetProvenance: "SYNTHETIC_ONLY_UNVERIFIED" | "INSTITUTIONAL_VERIFIED";
  isOperational: boolean;
  realWorldValidationStatus: "NOT_VERIFIED" | "VALIDATED";
  trainedAt: string;
  randomSeed: number;
  targetDefinition: string;
  decisionThreshold: number;
  features: string[];
  featureWeights: Record<string, number>;
  intercept: number;
  preprocessingStats: Record<string, { median: number; mean: number; std: number }>;
  featureImportance: Array<{
    feature: string;
    weight: number;
    absWeight: number;
    direction: "RISK_INCREASE" | "RISK_REDUCTION";
  }>;
  evaluationMetrics: MLEvaluationMetrics;
  comparisonWithRuleEngine: {
    ruleEngineVersion: string;
    ruleEngineType: string;
    mlModelType: string;
    complementaryUsage: string;
    ruleEngineAgreementPercent: number;
  };
  ethicalGuidance: {
    purpose: string;
    prohibitedUses: string;
    humanInTheLoop: string;
  };
}

export interface MLPredictionInput {
  studentId: string;
  currentCgpa?: number | null;
  /** @deprecated Use currentCgpa */
  currentGpa?: number | null;
  currentSgpa?: number | null;
  attendanceRate?: number | null;
  subjectInternalMarks?: number | null;
  midtermMarks?: number | null;
  assignmentSubmissionRate?: number | null;
  lmsActivityHoursPerWeek?: number | null;
  semester?: number | null;
  activeBacklogsCount?: number | null;
  courseFailuresCount?: number | null;
  cgpaDropFlag?: number | boolean | null;
  gpaDropFlag?: number | boolean | null;
}

export interface MLPredictionResult {
  studentId: string;
  modelVersion: string;
  modelStatus: MLModelStatus;
  datasetProvenance: "SYNTHETIC_ONLY_UNVERIFIED" | "INSTITUTIONAL_VERIFIED";
  isOperational: boolean;
  realWorldValidationStatus: "NOT_VERIFIED" | "VALIDATED";
  estimatedProbability: number; // 0.0 to 1.0
  predictedClass: "AT_RISK_OF_FAILURE" | "ON_TRACK";
  riskClassification: "HIGH_PROBABILITY" | "MODERATE_PROBABILITY" | "LOW_PROBABILITY";
  decisionThreshold: number;
  predictionTimestamp: string;
  targetDefinition: string;
  confidenceScore: number; // 0.0 to 1.0 (penalized for missing data)
  isMissingDataPresent: boolean;
  missingFeatures: string[];
  featureContributions: MLFeatureContribution[];
  comparisonWithRuleV1: {
    ruleRiskScore: number;
    ruleRiskLevel: string;
    isConsensus: boolean;
    interpretation: string;
  };
  advisoryGuidance: {
    summary: string;
    suggestedFocus: string[];
    ethicalNotice: string;
  };
}
