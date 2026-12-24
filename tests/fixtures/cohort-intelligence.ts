/**
 * EDU-INSIGHT 2.0 — Synthetic Cohort Intelligence Engine
 *
 * Module: src/lib/ai/cohort-intelligence.ts
 * Classification: Deterministic Calculation Engine (Zero Database Queries)
 * Target Cohort: Exactly the 5 Fixed Synthetic Demonstration Students
 *
 * MANDATORY GOVERNANCE INVARIANT:
 * "SYNTHETIC DEMONSTRATION COHORT — N=5. NOT REPRESENTATIVE OF THE MIT-ADT STUDENT POPULATION."
 * All numeric statistics MUST be calculated deterministically in application code;
 * AI models are strictly prohibited from calculating or inventing aggregate numbers.
 */

import {
  SYNTHETIC_DEMO_STUDENTS,
  type SyntheticDemoStudent,
  getBaselineForDemoStudent,
} from "./demo-students";

export interface CohortDistributionItem {
  label: string;
  count: number;
  percentage: number;
  studentIds: string[];
}

export interface MetricSummary {
  recordedCount: number;
  missingCount: number;
  coveragePercentage: number;
  min: number | null;
  max: number | null;
  mean: number | null;
}

export interface SyntheticCohortSummary {
  cohortSize: number;
  disclaimer: string;
  classificationBreakdown: {
    atRisk: CohortDistributionItem;
    normal: CohortDistributionItem;
    assessmentPending: CohortDistributionItem;
  };
  backlogDistribution: {
    totalActiveBacklogs: number;
    zeroBacklogs: CohortDistributionItem;
    oneBacklog: CohortDistributionItem;
    twoPlusBacklogs: CohortDistributionItem;
    maxBacklogs: number;
    minBacklogs: number;
    averageBacklogs: number;
  };
  gpaMetrics: {
    sgpa: MetricSummary;
    cgpa: MetricSummary;
  };
  missingDataCoverage: {
    attendanceCoveragePercentage: number;
    lmsCoveragePercentage: number;
    gpaCoveragePercentage: number;
    multiSemesterHistoryCoveragePercentage: number;
    summaryNotes: string[];
  };
  studentsList: Array<{
    id: string;
    token: string;
    displayName: string;
    archetypeLabel: string;
    department: string;
    semester: number;
    currentSgpa: number | null;
    currentCgpa: number | null;
    activeBacklogsCount: number;
    classification: "AT_RISK" | "NORMAL" | "ASSESSMENT_PENDING";
    missingIndicators: string[];
  }>;
}

export class CohortIntelligenceEngine {
  public static readonly DISCLAIMER =
    "SYNTHETIC DEMONSTRATION COHORT — N=5. NOT REPRESENTATIVE OF THE MIT-ADT STUDENT POPULATION.";

  /**
   * Deterministically computes all cohort analytics over the 5 fixed synthetic students.
   * Pure in-memory calculation; zero database calls; zero AI inference.
   */
  public static computeCohortSummary(
    students: SyntheticDemoStudent[] = SYNTHETIC_DEMO_STUDENTS
  ): SyntheticCohortSummary {
    const N = students.length;

    // 1. Classification Breakdown
    const atRiskIds: string[] = [];
    const normalIds: string[] = [];
    const pendingIds: string[] = [];

    const studentsList = students.map((s) => {
      const baseline = getBaselineForDemoStudent(s);
      if (baseline.classification === "AT_RISK") atRiskIds.push(s.id);
      else if (baseline.classification === "NORMAL") normalIds.push(s.id);
      else pendingIds.push(s.id);

      return {
        id: s.id,
        token: s.token,
        displayName: s.displayName,
        archetypeLabel: s.archetypeLabel,
        department: s.department,
        semester: s.semester,
        currentSgpa: s.currentSgpa,
        currentCgpa: s.currentCgpa,
        activeBacklogsCount: s.activeBacklogsCount,
        classification: baseline.classification,
        missingIndicators: s.missingIndicators,
      };
    });

    const classificationBreakdown = {
      atRisk: {
        label: "AT_RISK (Provisional Research Heuristic)",
        count: atRiskIds.length,
        percentage: Math.round((atRiskIds.length / N) * 100),
        studentIds: atRiskIds,
      },
      normal: {
        label: "NORMAL (Satisfies Benchmark)",
        count: normalIds.length,
        percentage: Math.round((normalIds.length / N) * 100),
        studentIds: normalIds,
      },
      assessmentPending: {
        label: "ASSESSMENT_PENDING (Missing Mandatory Data)",
        count: pendingIds.length,
        percentage: Math.round((pendingIds.length / N) * 100),
        studentIds: pendingIds,
      },
    };

    // 2. Backlog Metrics
    const zeroBacklogIds: string[] = [];
    const oneBacklogIds: string[] = [];
    const twoPlusBacklogIds: string[] = [];
    let totalActiveBacklogs = 0;
    let minBacklogs = Infinity;
    let maxBacklogs = -Infinity;

    for (const s of students) {
      const count = s.activeBacklogsCount;
      totalActiveBacklogs += count;
      if (count < minBacklogs) minBacklogs = count;
      if (count > maxBacklogs) maxBacklogs = count;

      if (count === 0) zeroBacklogIds.push(s.id);
      else if (count === 1) oneBacklogIds.push(s.id);
      else twoPlusBacklogIds.push(s.id);
    }

    const backlogDistribution = {
      totalActiveBacklogs,
      zeroBacklogs: {
        label: "0 Active Backlogs",
        count: zeroBacklogIds.length,
        percentage: Math.round((zeroBacklogIds.length / N) * 100),
        studentIds: zeroBacklogIds,
      },
      oneBacklog: {
        label: "1 Active Backlog",
        count: oneBacklogIds.length,
        percentage: Math.round((oneBacklogIds.length / N) * 100),
        studentIds: oneBacklogIds,
      },
      twoPlusBacklogs: {
        label: "2+ Active Backlogs",
        count: twoPlusBacklogIds.length,
        percentage: Math.round((twoPlusBacklogIds.length / N) * 100),
        studentIds: twoPlusBacklogIds,
      },
      minBacklogs: minBacklogs === Infinity ? 0 : minBacklogs,
      maxBacklogs: maxBacklogs === -Infinity ? 0 : maxBacklogs,
      averageBacklogs: Number((totalActiveBacklogs / N).toFixed(2)),
    };

    // 3. GPA Metrics (SGPA and CGPA)
    const validSgpas: number[] = [];
    const validCgpas: number[] = [];

    for (const s of students) {
      if (typeof s.currentSgpa === "number" && !isNaN(s.currentSgpa)) {
        validSgpas.push(s.currentSgpa);
      }
      if (typeof s.currentCgpa === "number" && !isNaN(s.currentCgpa)) {
        validCgpas.push(s.currentCgpa);
      }
    }

    const calcMetric = (values: number[]): MetricSummary => {
      const recorded = values.length;
      const missing = N - recorded;
      const coverage = Math.round((recorded / N) * 100);
      if (recorded === 0) {
        return {
          recordedCount: 0,
          missingCount: missing,
          coveragePercentage: 0,
          min: null,
          max: null,
          mean: null,
        };
      }
      const min = Math.min(...values);
      const max = Math.max(...values);
      const sum = values.reduce((a, b) => a + b, 0);
      const mean = Number((sum / recorded).toFixed(2));
      return {
        recordedCount: recorded,
        missingCount: missing,
        coveragePercentage: coverage,
        min,
        max,
        mean,
      };
    };

    const gpaMetrics = {
      sgpa: calcMetric(validSgpas),
      cgpa: calcMetric(validCgpas),
    };

    // 4. Missing Data Coverage Analysis
    // In this demonstration catalog, attendance and LMS metrics are deliberately unrecorded across all synthetic profiles
    const attendanceRecorded = 0;
    const lmsRecorded = 0;
    const multiSemesterRecorded = students.filter((s) => s.hasLongitudinalHistory).length;

    const missingDataCoverage = {
      attendanceCoveragePercentage: 0,
      lmsCoveragePercentage: 0,
      gpaCoveragePercentage: gpaMetrics.sgpa.coveragePercentage,
      multiSemesterHistoryCoveragePercentage: Math.round((multiSemesterRecorded / N) * 100),
      summaryNotes: [
        `Attendance records: ${attendanceRecorded}/${N} profiles recorded (0% coverage — unrecorded in register).`,
        `LMS engagement metrics: ${lmsRecorded}/${N} profiles recorded (0% coverage — unrecorded in register).`,
        `Longitudinal semester trends: ${multiSemesterRecorded}/${N} profiles recorded (${Math.round((multiSemesterRecorded / N) * 100)}% coverage — single term only).`,
        `GPA completeness: ${gpaMetrics.sgpa.recordedCount}/${N} profiles with valid SGPA (${gpaMetrics.sgpa.coveragePercentage}% coverage).`,
      ],
    };

    return {
      cohortSize: N,
      disclaimer: this.DISCLAIMER,
      classificationBreakdown,
      backlogDistribution,
      gpaMetrics,
      missingDataCoverage,
      studentsList,
    };
  }
}
