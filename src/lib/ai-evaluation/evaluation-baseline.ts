/**
 * EDU-INSIGHT 2.0 — Research Evaluation Baseline Engine
 *
 * Module: src/lib/ai-evaluation/evaluation-baseline.ts
 * Classification: Offline Research-Only Module (Provisional Research Heuristic)
 *
 * GOVERNANCE & INTEGRITY BOUNDARIES:
 * 1. This module implements a transparent, deterministic heuristic baseline strictly for
 *    offline research evaluation and comparative benchmarking against future AI models.
 * 2. THESE THRESHOLDS ARE PROVISIONAL RESEARCH HEURISTICS, NOT OFFICIALLY VALIDATED MIT-ADT
 *    ACADEMIC RULES AND NOT A PRODUCTION RISK MODEL.
 * 3. This module is STRICTLY ISOLATED from production workflows. It MUST NEVER be imported by
 *    production APIs, dashboards, student directories, student profiles, scheduled jobs,
 *    or canonical risk assessment workflows.
 * 4. Production risk classification remains exclusively governed by the canonical risk service
 *    in src/lib/risk-engine/canonical-risk-service.ts.
 *
 * INDEPENDENT RULE EVALUATION SPECIFICATION:
 * - Rule A can be evaluated whenever active backlog count is valid.
 * - Rule B can be evaluated whenever SGPA is valid.
 * - Rule C can be evaluated whenever both CGPA and active backlog count are valid.
 * - Missing or invalid data for one rule does NOT suppress another independently evaluable rule.
 *
 * HEURISTIC EVALUATION CRITERIA:
 *   - Rule A: activeBacklogsCount >= 2 ("Multiple Active Backlogs")
 *   - Rule B: currentSgpa < 5.00 ("Sub-Passing Term SGPA" - provisional research threshold)
 *   - Rule C: currentCgpa < 5.50 AND activeBacklogsCount >= 1 ("Borderline Cumulative Standing with Backlog")
 *
 * ASSESSMENT COMPLETENESS & PENDING-STATE SEMANTICS:
 *   - AT_RISK: isAtRisk = true. At least one independently evaluated rule is triggered by valid evidence.
 *     Missing and invalid evidence indicators are reported alongside triggered rules.
 *   - NORMAL: isAtRisk = false. All three baseline inputs are valid (SGPA, CGPA, backlogs) and no rule is triggered.
 *   - ASSESSMENT_PENDING: isAtRisk = null. No rule is triggered, but available evidence is insufficient to
 *     establish NORMAL (i.e. at least one required indicator is missing or invalid).
 *   - Missing values (null/undefined) are tracked separately in missingIndicators.
 *   - Out-of-range, fractional, negative or non-numeric values are tracked in invalidIndicators.
 *   - Under no circumstances are missing/invalid values converted to zero or incomplete assessments
 *     represented as confirmed NORMAL results.
 */

export type BaselineRiskClassification = "AT_RISK" | "NORMAL" | "ASSESSMENT_PENDING";

export type BaselineRuleId =
  | "RULE_A_BACKLOG_BURDEN"
  | "RULE_B_SUB_PASSING_SGPA"
  | "RULE_C_BORDERLINE_CGPA_WITH_BACKLOG";

export interface BaselineEvaluationInput {
  /** Synthetic identifier or research token (strictly NO real PRNs in fixtures) */
  studentRef: string;
  /** Current semester grade point average (10-point scale), null/undefined if unrecorded */
  currentSgpa?: number | null;
  /** Cumulative grade point average (10-point scale), null/undefined if unrecorded */
  currentCgpa?: number | null;
  /** Total count of active course backlogs, null/undefined if unrecorded */
  activeBacklogsCount?: number | null;
  /** Optional research metadata (purely for stratified evaluation, not part of rule logic) */
  department?: string;
  semester?: number;
  academicYear?: string;
}

export interface BaselineTriggeredRule {
  ruleId: BaselineRuleId;
  ruleName: string;
  description: string;
  thresholdCondition: string;
  observedValue: string;
}

export interface BaselineDataSufficiency {
  hasValidSgpa: boolean;
  hasValidCgpa: boolean;
  hasValidBacklogs: boolean;
  isFullyComplete: boolean;
  missingIndicators: string[];
  invalidIndicators: string[];
  evaluableRules: BaselineRuleId[];
}

export interface BaselineEvaluationResult {
  studentRef: string;
  classification: BaselineRiskClassification;
  isAtRisk: boolean | null; // true for AT_RISK, false for NORMAL, null for ASSESSMENT_PENDING
  triggeredRules: BaselineTriggeredRule[];
  evaluationTimestamp: string;
  heuristicVersion: "research-baseline-v1.0";
  dataSufficiency: BaselineDataSufficiency;
  rationale: string;
}

export interface BaselineBatchSummary {
  totalEvaluated: number;
  atRiskCount: number;
  normalCount: number;
  pendingCount: number;
  ruleBreakdown: {
    ruleAOnlyCount: number;
    ruleBOnlyCount: number;
    ruleCOnlyCount: number;
    multiRuleCount: number;
  };
  executionDurationMs: number;
  averageTimePerRecordMicroseconds: number;
}

/**
 * Validates whether an active backlogs count is a valid non-negative integer.
 */
export function isValidBacklogs(val: unknown): val is number {
  return typeof val === "number" && !isNaN(val) && isFinite(val) && Number.isInteger(val) && val >= 0;
}

/**
 * Validates whether a GPA (SGPA or CGPA) is a valid number on the 10-point scale [0.0, 10.0].
 */
export function isValidGpa(val: unknown): val is number {
  return typeof val === "number" && !isNaN(val) && isFinite(val) && val >= 0.0 && val <= 10.0;
}

/**
 * Evaluates a single student record against the provisional research heuristic baseline.
 * Enforces independent rule evaluation without premature data-sufficiency short-circuits.
 * Strictly distinguishes missing indicators from invalid indicators.
 * Pure deterministic function with zero side effects.
 */
export function evaluateStudentBaseline(
  input: BaselineEvaluationInput,
  evaluationTimestamp?: string
): BaselineEvaluationResult {
  const timestamp = evaluationTimestamp || new Date().toISOString();
  const triggeredRules: BaselineTriggeredRule[] = [];
  const evaluableRules: BaselineRuleId[] = [];
  const missingIndicators: string[] = [];
  const invalidIndicators: string[] = [];

  // 1. Audit Individual Evidence Indicators: Disentangle Missing vs Invalid
  // Backlogs
  let hasValidBacklogs = false;
  if (input.activeBacklogsCount === null || input.activeBacklogsCount === undefined) {
    missingIndicators.push("activeBacklogsCount");
  } else if (!isValidBacklogs(input.activeBacklogsCount)) {
    invalidIndicators.push("activeBacklogsCount");
  } else {
    hasValidBacklogs = true;
  }

  // SGPA
  let hasValidSgpa = false;
  if (input.currentSgpa === null || input.currentSgpa === undefined) {
    missingIndicators.push("currentSgpa");
  } else if (!isValidGpa(input.currentSgpa)) {
    invalidIndicators.push("currentSgpa");
  } else {
    hasValidSgpa = true;
  }

  // CGPA
  let hasValidCgpa = false;
  if (input.currentCgpa === null || input.currentCgpa === undefined) {
    missingIndicators.push("currentCgpa");
  } else if (!isValidGpa(input.currentCgpa)) {
    invalidIndicators.push("currentCgpa");
  } else {
    hasValidCgpa = true;
  }

  const isFullyComplete = hasValidBacklogs && hasValidSgpa && hasValidCgpa;

  // 2. Independently Evaluate Rule A: Multiple Active Backlogs (activeBacklogsCount >= 2)
  if (hasValidBacklogs) {
    evaluableRules.push("RULE_A_BACKLOG_BURDEN");
    const backlogs = input.activeBacklogsCount as number;
    if (backlogs >= 2) {
      triggeredRules.push({
        ruleId: "RULE_A_BACKLOG_BURDEN",
        ruleName: "Multiple Active Backlogs",
        description: "Student is carrying two or more active course backlogs.",
        thresholdCondition: "activeBacklogsCount >= 2",
        observedValue: `activeBacklogsCount = ${backlogs}`,
      });
    }
  }

  // 3. Independently Evaluate Rule B: Sub-Passing Term SGPA (currentSgpa < 5.00)
  if (hasValidSgpa) {
    evaluableRules.push("RULE_B_SUB_PASSING_SGPA");
    const sgpa = input.currentSgpa as number;
    if (sgpa < 5.0) {
      triggeredRules.push({
        ruleId: "RULE_B_SUB_PASSING_SGPA",
        ruleName: "Sub-Passing Term SGPA",
        description: "Current semester SGPA is below the provisional research threshold of 5.00.",
        thresholdCondition: "currentSgpa < 5.00",
        observedValue: `currentSgpa = ${sgpa.toFixed(2)}`,
      });
    }
  }

  // 4. Independently Evaluate Rule C: Borderline Cumulative Standing with Backlog (currentCgpa < 5.50 && activeBacklogsCount >= 1)
  if (hasValidCgpa && hasValidBacklogs) {
    evaluableRules.push("RULE_C_BORDERLINE_CGPA_WITH_BACKLOG");
    const cgpa = input.currentCgpa as number;
    const backlogs = input.activeBacklogsCount as number;
    if (cgpa < 5.5 && backlogs >= 1) {
      triggeredRules.push({
        ruleId: "RULE_C_BORDERLINE_CGPA_WITH_BACKLOG",
        ruleName: "Borderline Cumulative Standing with Backlog",
        description:
          "Cumulative CGPA is below 5.50 while carrying one or more active course backlogs.",
        thresholdCondition: "currentCgpa < 5.50 && activeBacklogsCount >= 1",
        observedValue: `currentCgpa = ${cgpa.toFixed(2)}, activeBacklogsCount = ${backlogs}`,
      });
    }
  }

  // 5. Synthesize Classification Based on Assessment Completeness Semantics
  let classification: BaselineRiskClassification;
  let isAtRisk: boolean | null;
  let rationale: string;

  if (triggeredRules.length > 0) {
    // AT_RISK: isAtRisk = true. At least one independently evaluated rule is triggered by valid evidence.
    classification = "AT_RISK";
    isAtRisk = true;
    const ruleNames = triggeredRules.map((r) => r.ruleName).join("; ");
    const notes: string[] = [];
    if (missingIndicators.length > 0) {
      notes.push(`missing: ${missingIndicators.join(", ")}`);
    }
    if (invalidIndicators.length > 0) {
      notes.push(`invalid: ${invalidIndicators.join(", ")}`);
    }

    if (notes.length > 0) {
      rationale = `Classified as AT_RISK under research heuristic. Triggered conditions: ${ruleNames}. Note: Incomplete evidence (${notes.join(
        "; "
      )}).`;
    } else {
      rationale = `Classified as AT_RISK under research heuristic. Triggered conditions: ${ruleNames}.`;
    }
  } else if (isFullyComplete) {
    // NORMAL: isAtRisk = false. All three baseline inputs are valid and no rule is triggered.
    classification = "NORMAL";
    isAtRisk = false;
    rationale =
      "Classified as NORMAL under research heuristic. Complete evidence verified (backlogs < 2, SGPA >= 5.00, CGPA >= 5.50).";
  } else {
    // ASSESSMENT_PENDING: isAtRisk = null. No rule is triggered, but available evidence is insufficient to establish NORMAL.
    classification = "ASSESSMENT_PENDING";
    isAtRisk = null;
    const deficiencies: string[] = [];
    if (missingIndicators.length > 0) {
      deficiencies.push(`missing: ${missingIndicators.join(", ")}`);
    }
    if (invalidIndicators.length > 0) {
      deficiencies.push(`invalid: ${invalidIndicators.join(", ")}`);
    }
    rationale = `Assessment pending: no risk conditions triggered, but available evidence is insufficient to establish normal standing (${deficiencies.join(
      "; "
    )}).`;
  }

  return {
    studentRef: input.studentRef,
    classification,
    isAtRisk,
    triggeredRules,
    evaluationTimestamp: timestamp,
    heuristicVersion: "research-baseline-v1.0",
    dataSufficiency: {
      hasValidSgpa,
      hasValidCgpa,
      hasValidBacklogs,
      isFullyComplete,
      missingIndicators,
      invalidIndicators,
      evaluableRules,
    },
    rationale,
  };
}

/**
 * Batch evaluates an array of student inputs against the provisional heuristic baseline.
 * Tracks execution time and rule distribution for research benchmarking.
 */
export function evaluateBaselineCohort(
  cohort: BaselineEvaluationInput[],
  evaluationTimestamp?: string
): { results: BaselineEvaluationResult[]; summary: BaselineBatchSummary } {
  const startHr = process.hrtime.bigint();
  const timestamp = evaluationTimestamp || new Date().toISOString();

  let atRiskCount = 0;
  let normalCount = 0;
  let pendingCount = 0;
  let ruleAOnlyCount = 0;
  let ruleBOnlyCount = 0;
  let ruleCOnlyCount = 0;
  let multiRuleCount = 0;

  const results: BaselineEvaluationResult[] = new Array(cohort.length);

  for (let i = 0; i < cohort.length; i++) {
    const res = evaluateStudentBaseline(cohort[i], timestamp);
    results[i] = res;

    if (res.classification === "AT_RISK") {
      atRiskCount++;
      const ruleCount = res.triggeredRules.length;
      if (ruleCount > 1) {
        multiRuleCount++;
      } else if (ruleCount === 1) {
        const id = res.triggeredRules[0].ruleId;
        if (id === "RULE_A_BACKLOG_BURDEN") ruleAOnlyCount++;
        else if (id === "RULE_B_SUB_PASSING_SGPA") ruleBOnlyCount++;
        else if (id === "RULE_C_BORDERLINE_CGPA_WITH_BACKLOG") ruleCOnlyCount++;
      }
    } else if (res.classification === "NORMAL") {
      normalCount++;
    } else {
      pendingCount++;
    }
  }

  const endHr = process.hrtime.bigint();
  const elapsedNanos = Number(endHr - startHr);
  const executionDurationMs = elapsedNanos / 1_000_000;
  const averageTimePerRecordMicroseconds =
    cohort.length > 0 ? elapsedNanos / cohort.length / 1000 : 0;

  return {
    results,
    summary: {
      totalEvaluated: cohort.length,
      atRiskCount,
      normalCount,
      pendingCount,
      ruleBreakdown: {
        ruleAOnlyCount,
        ruleBOnlyCount,
        ruleCOnlyCount,
        multiRuleCount,
      },
      executionDurationMs,
      averageTimePerRecordMicroseconds,
    },
  };
}
