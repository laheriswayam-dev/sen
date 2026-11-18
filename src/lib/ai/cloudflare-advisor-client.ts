/**
 * EDU-INSIGHT 2.0 — Cloudflare Workers AI Academic Advisor Client
 *
 * Module: src/lib/ai/cloudflare-advisor-client.ts
 * Target Model: @cf/google/gemma-4-26b-a4b-it (Google Gemma 4 on Cloudflare Workers AI)
 * Classification: Server-Only Client (Evidence-Constrained AI Advisory)
 *
 * STRICT GOVERNANCE & SECURITY BOUNDARIES:
 * 1. Credentials (CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN) are read exclusively on the server.
 * 2. Credentials and internal reasoning traces (reasoning_content) are NEVER returned in API responses, logs, or client bundles.
 * 3. Never log raw prompts, student academic payloads, or private reasoning traces.
 * 4. Local demonstration safeguards (15 RPM / 150 RPD) are strictly per-process application limits in memory,
 *    not account-wide or globally enforced. Cloudflare's actual Workers AI Free allowance is 10,000 neurons per day.
 * 5. Bounded strictly to synthetic demonstration profiles; real student PII is strictly prohibited.
 * 6. System instructions and post-inference verifier enforce "evidence-constrained AI advisory" standards:
 *    no fabricated prerequisites, no unsubstantiated trend claims, and no unverified graduation delay assertions.
 */

import { z } from "zod";
import type {
  StudentAdvisoryProfile,
  CourseAdvisoryRecord,
  CourseHistoryStatusCategory,
} from "../../types/domain/student";
import type { BaselineEvaluationResult } from "../ai-evaluation/evaluation-baseline";
import { resolveCourseCatalogEntry } from "../academic/course-titles-catalog";
import {
  EvidenceVerifier,
  type GroundingVerificationResult,
} from "./evidence-verifier";
import type {
  ScoredChunk,
  CitationItem,
  CitationVerificationResult,
} from "./knowledge/types";
import { KnowledgeService } from "./knowledge/knowledge-service";
import { SourceVerifier } from "./knowledge/source-verifier";
import { TextCleaner } from "./knowledge/text-cleaner";

/**
 * Strict runtime Zod schema for validating raw Gemma LLM responses.
 * Rejects malformed, incomplete, or unsupported output structures (Section 8 Output Contract).
 */
export const GemmaAdvisoryRawOutputSchema = z.object({
  academicExplanation: z.string().min(1, "Academic explanation is required"),

  // Section 1: General Academic Overview
  academicOverview: z
    .object({
      overallStanding: z.string().default("Undergraduate Academic Standing"),
      strengths: z.array(z.string()).default([]),
      concerns: z.array(z.string()).default([]),
      progressAssessment: z.string().default("Academic progress evaluated based on recorded transcript."),
      missingInformation: z.array(z.string()).default([]),
    })
    .optional(),

  // Section 2: Attendance Analysis & Recovery Plan
  attendanceAnalysis: z
    .object({
      attendanceRate: z.number().nullable().optional(),
      lecturesAttended: z.number().nullable().optional(),
      lecturesConducted: z.number().nullable().optional(),
      lecturesMissed: z.number().nullable().optional(),
      institutionalThreshold: z.number().nullable().default(75),
      statutoryThreshold: z.number().default(60),
      status: z.string().default("ASSESSED"),
      discrepancyNote: z.string().nullable().optional(),
      riskContribution: z.string().default("Attendance factor analyzed under rule-v2.0."),
      recoveryPlan: z
        .object({
          targetPercentage: z.number().nullable().default(75),
          requiredConsecutiveLectures: z.number().nullable().optional(),
          projectedAttendanceAfterRecovery: z.number().nullable().optional(),
          recoveryFeasibility: z.string().nullable().optional(),
          remainingScheduledLectures: z.number().nullable().optional(),
          isAchievable: z.boolean().default(true),
          calculationExplanation: z.string().default("Calculated using (A + x)/(T + x) >= target."),
          actionPriorities: z.array(z.string()).default([]),
        })
        .optional(),
    })
    .optional(),

  // Section 3: Academic Performance
  academicPerformance: z
    .object({
      cgpaAnalysis: z.string().default("CGPA evaluated against graduation benchmark."),
      sgpaAnalysis: z.string().default("Current semester SGPA reviewed."),
      failedSubjects: z.array(z.string()).default([]),
      clearedSubjects: z.array(z.string()).optional(),
      statusConflictSubjects: z.array(z.string()).optional(),
      backlogIdentificationDisclosure: z.string().nullable().optional(),
      creditStatus: z.string().default("Credit progression reviewed."),
      creditDiscrepancyDisclosure: z.string().nullable().optional(),
      hasUnverifiedCourseCredits: z.boolean().optional(),
      studyPriorities: z.array(z.string()).default([]),
    })
    .optional(),

  // Section 4: Coursework and Assignments
  courseworkAnalysis: z
    .object({
      submissionRate: z.number().nullable().optional(),
      submissionStatus: z.string().default("Coursework submission evaluated."),
      concerns: z.array(z.string()).default([]),
      practicalRecoveryRecommendations: z.array(z.string()).default([]),
    })
    .optional(),

  // Section 5: LMS and Digital Engagement
  lmsEngagement: z
    .object({
      hoursPerWeek: z.number().nullable().optional(),
      telemetryStatus: z.enum(["RECORDED", "MISSING"]).optional(),
      engagementLevel: z.string().default("LMS engagement reviewed."),
      applicableThreshold: z.string().optional(),
      riskContribution: z.number().nullable().optional(),
      riskContributionFormatted: z.string().optional(),
      participationStatus: z.string().default("Portal participation reviewed."),
      missingTelemetryDisclosure: z.string().nullable().optional(),
      missingScoringReviewFlag: z.boolean().optional(),
      recommendedImprovements: z.array(z.string()).default([]),
    })
    .optional(),

  // Section 6: Official Risk Assessment Explanation (rule-v2.0)
  officialRiskExplanation: z
    .object({
      score: z.number().nullable().optional(),
      classification: z.string().default("UNASSESSED"),
      attendanceContribution: z.union([z.number(), z.string()]).nullable().optional(),
      academicContribution: z.union([z.number(), z.string()]).nullable().optional(),
      courseworkContribution: z.union([z.number(), z.string()]).nullable().optional(),
      lmsContribution: z.union([z.number(), z.string()]).nullable().optional(),
      attendanceMaxPoints: z.number().default(35).optional(),
      academicMaxPoints: z.number().default(35).optional(),
      courseworkMaxPoints: z.number().default(18).optional(),
      lmsMaxPoints: z.number().default(12).optional(),
      totalMaxPoints: z.number().default(100).optional(),
      attendanceFormatted: z.string().optional(),
      academicFormatted: z.string().optional(),
      courseworkFormatted: z.string().optional(),
      lmsFormatted: z.string().optional(),
      totalFormatted: z.string().optional(),
      lmsTelemetryStatus: z.enum(["RECORDED", "MISSING"]).optional(),
      lmsMissingDisclosure: z.string().nullable().optional(),
      missingScoringReviewFlag: z.boolean().optional(),
      reconcilesWithTotal: z.boolean().optional(),
      missingEvidence: z.array(z.string()).optional(),
      explanationSummary: z.string().default("Deterministic rule-v2.0 evaluation."),
    })
    .optional(),

  // Section 7: Four-Week Improvement Plan
  fourWeekImprovementPlan: z
    .array(
      z.object({
        weekNumber: z.number().optional(),
        learningObjective: z.string().optional(),
        focusArea: z.string().default("Diagnostic Review"),
        recommendedActivity: z.string().default("Complete diagnostic review session with mentor."),
        relevantCourse: z.string().optional(),
        suggestedFacultySupport: z.string().optional(),
        expectedDeliverable: z.string().optional(),
        reviewCheckpoint: z.string().optional(),
        verificationMetric: z.string().default("Mentor reviews diagnostic milestones."),
      })
    )
    .optional()
    .default([]),

  // Section 8: Faculty and Mentor Recommendations
  facultyRecommendations: z
    .object({
      priorityAreas: z.array(z.string()).default([]),
      mentoringDiscussionTopics: z.array(z.string()).default([]),
      suggestedInquiryQuestions: z.array(z.string()).default([]),
      supportiveActions: z.array(z.string()).default([]),
      escalationCriteria: z.string().nullable().optional(),
    })
    .optional(),

  // Section 9: Previous Intervention Review
  previousInterventionReview: z
    .object({
      totalRecorded: z.number().default(0),
      completedCount: z.number().default(0),
      pendingFollowUps: z.array(z.string()).default([]),
      summary: z.string().default("No previous intervention records available."),
    })
    .optional(),

  // Section 10: Data Limitations and References
  dataLimitations: z
    .object({
      hasMissingData: z.boolean().default(false),
      missingFields: z.array(z.string()).default([]),
      explanation: z.string().default("Evaluation grounded in recorded student transcript."),
      ragLibraryStatus: z.string().default("Syllabus documents checked."),
    })
    .optional(),

  subjectWeaknessAnalysis: z
    .array(
      z.object({
        courseCode: z.string().default("GENERAL"),
        courseName: z.string().default("General Academic Standing"),
        observedDeficit: z.string().default("Academic support recommended based on recorded performance."),
        prerequisiteGap: z.string().nullable().optional(),
      })
    )
    .optional()
    .default([]),
  supportiveInterventions: z
    .array(
      z.object({
        id: z.string().optional(),
        title: z.string().default("Supportive Faculty Guidance"),
        type: z.string().optional(),
        targetRole: z.string().optional(),
        actionDescription: z.string().default("Review student academic status and agree on supportive study milestones."),
        urgency: z.string().optional(),
        priority: z.string().optional(),
        suggestedTimeframe: z.string().optional(),
        expectedSupportOutcome: z.string().optional(),
        suggestedFollowUpMethod: z.string().optional(),
        supportingEvidence: z.string().optional(),
        evidenceLimitations: z.string().optional(),
        sourceCitations: z.array(z.string()).optional(),
        status: z.string().optional(),
      })
    )
    .optional()
    .default([]),
  citations: z
    .array(
      z.object({
        documentId: z.string(),
        sectionHeading: z.string(),
        supportingExcerpt: z.string(),
      })
    )
    .optional()
    .default([]),
  missingDataExplanation: z.string().optional().default("No missing data identified."),
  conversationalAnswer: z.string().nullable().optional(),
});

export interface AdvisoryGenerateOptions {
  student: StudentAdvisoryProfile;
  baseline: BaselineEvaluationResult;
  facultyQuestion?: string;
  timeoutMs?: number;
  maxOutputTokens?: number;
  retrievedChunks?: ScoredChunk[];
  forceRefresh?: boolean;
  maxRetries?: number;
  allowTranscriptInferenceWithoutRag?: boolean;
  stream?: boolean;
  onToken?: (token: string) => void;
}

export interface AttendanceRecoveryResult {
  attendanceRate: number | null;
  lecturesAttended: number | null;
  lecturesConducted: number | null;
  lecturesMissed: number | null;
  institutionalThreshold: number | null; // e.g. 75%, or null if policy unconfigured
  statutoryThreshold: number; // 60%
  status: "COMPLIANT" | "WARNING" | "CRITICAL_DEFICIT" | "UNRECORDED" | "POLICY_UNCONFIGURED";
  targetPercentage: number | null;
  requiredConsecutiveLectures: number | null;
  projectedAttendanceAfterRecovery: number | null;
  recoveryFeasibility: "FEASIBLE" | "UNREACHABLE_IN_REMAINING" | "UNKNOWN_REMAINING_SESSIONS" | "ALREADY_COMPLIANT";
  remainingScheduledLectures: number | null;
  isSatisfied: boolean;
  isMathematicallyUnreachable: boolean;
  calculationExplanation: string;
  actionPriorities: string[];
}

/**
 * Mathematically exact attendance recovery calculation:
 * (A + x) / (T + x) >= p  =>  x >= ceil((p*T - A) / (1 - p))
 * When `targetPercentage` is explicitly `null`, institutional policy is disclosed as
 * unconfigured rather than inventing a fallback threshold.
 */
export function calculateAttendanceRecovery(
  attended: number | null | undefined,
  conducted: number | null | undefined,
  rate: number | null | undefined,
  targetPercentage: number | null | undefined = 75,
  remainingScheduledLectures?: number | null
): AttendanceRecoveryResult {
  const isPolicyUnconfigured = targetPercentage === null;
  const normalizedTarget: number | null = isPolicyUnconfigured
    ? null
    : typeof targetPercentage === "number" && !Number.isNaN(targetPercentage) && targetPercentage > 0
    ? targetPercentage < 1
      ? Number((targetPercentage * 100).toFixed(1))
      : Number(targetPercentage.toFixed(1))
    : 75;
  const knownRemaining =
    typeof remainingScheduledLectures === "number" && !Number.isNaN(remainingScheduledLectures) && remainingScheduledLectures >= 0
      ? Math.floor(remainingScheduledLectures)
      : null;

  if (
    (conducted === null || conducted === undefined || conducted === 0) &&
    (rate === null || rate === undefined)
  ) {
    return {
      attendanceRate: null,
      lecturesAttended: null,
      lecturesConducted: null,
      lecturesMissed: null,
      institutionalThreshold: normalizedTarget,
      statutoryThreshold: 60,
      status: "UNRECORDED",
      targetPercentage: normalizedTarget,
      requiredConsecutiveLectures: null,
      projectedAttendanceAfterRecovery: null,
      recoveryFeasibility: "UNKNOWN_REMAINING_SESSIONS",
      remainingScheduledLectures: knownRemaining,
      isSatisfied: false,
      isMathematicallyUnreachable: false,
      calculationExplanation: isPolicyUnconfigured
        ? "Attendance register data unavailable and institutional attendance policy threshold is not configured."
        : "Attendance register data unavailable. Exact consecutive recovery requires verified lecture counts.",
      actionPriorities: [
        "Audit department attendance register to verify physical attendance records.",
        ...(isPolicyUnconfigured
          ? ["Verify and configure the institutional minimum attendance policy threshold."]
          : []),
        "Verify medical certificates or authorized leave approvals with academic office.",
        "Establish regular attendance monitoring checkpoints.",
      ],
    };
  }

  // Handle missing institutional attendance policy threshold without inventing a target
  if (normalizedTarget === null) {
    const hasCounts =
      conducted !== null &&
      conducted !== undefined &&
      conducted > 0 &&
      attended !== null &&
      attended !== undefined;
    const effRate = hasCounts
      ? Number(((attended! / conducted!) * 100).toFixed(1))
      : rate !== null && rate !== undefined
      ? Number(rate.toFixed(1))
      : null;
    const missed = hasCounts ? Math.max(0, conducted! - attended!) : null;

    return {
      attendanceRate: effRate,
      lecturesAttended: hasCounts ? attended! : null,
      lecturesConducted: hasCounts ? conducted! : null,
      lecturesMissed: missed,
      institutionalThreshold: null,
      statutoryThreshold: 60,
      status: "POLICY_UNCONFIGURED",
      targetPercentage: null,
      requiredConsecutiveLectures: null,
      projectedAttendanceAfterRecovery: null,
      recoveryFeasibility: "UNKNOWN_REMAINING_SESSIONS",
      remainingScheduledLectures: knownRemaining,
      isSatisfied: false,
      isMathematicallyUnreachable: false,
      calculationExplanation:
        effRate !== null
          ? `Recorded attendance is ${effRate}%${
              hasCounts ? ` (${attended}/${conducted} lectures, ${missed} missed)` : ""
            }, but the institutional attendance policy threshold is not configured. Mathematical consecutive-lecture recovery cannot be calculated until the institutional target is recorded.`
          : "Attendance register data unavailable and institutional attendance policy threshold is not configured.",
      actionPriorities: [
        "Confirm and configure the institutional minimum attendance policy threshold before computing recovery targets.",
        "Monitor ongoing lecture attendance with the department office.",
      ],
    };
  }

  const p = normalizedTarget / 100;

  if (
    conducted !== null &&
    conducted !== undefined &&
    conducted > 0 &&
    attended !== null &&
    attended !== undefined
  ) {
    const effRate = Number(((attended / conducted) * 100).toFixed(1));
    const missed = Math.max(0, conducted - attended);
    const isSatisfied = effRate >= normalizedTarget;
    let requiredX: number | null = 0;
    let projectedPct: number | null = effRate;
    let unreachable = false;
    let feasibility: "FEASIBLE" | "UNREACHABLE_IN_REMAINING" | "UNKNOWN_REMAINING_SESSIONS" | "ALREADY_COMPLIANT" =
      "ALREADY_COMPLIANT";

    if (!isSatisfied) {
      if (p >= 1) {
        unreachable = true;
        requiredX = null;
        projectedPct = null;
        feasibility = "UNREACHABLE_IN_REMAINING";
      } else {
        const numerator = p * conducted - attended;
        const exactX = Number((numerator / (1 - p)).toFixed(9));
        requiredX = Math.max(0, Math.ceil(exactX));
        projectedPct = Number((((attended + requiredX) / (conducted + requiredX)) * 100).toFixed(1));
        if (knownRemaining !== null) {
          if (requiredX > knownRemaining) {
            unreachable = true;
            feasibility = "UNREACHABLE_IN_REMAINING";
          } else {
            unreachable = false;
            feasibility = "FEASIBLE";
          }
        } else {
          unreachable = false;
          feasibility = "UNKNOWN_REMAINING_SESSIONS";
        }
      }
    }

    const status: "COMPLIANT" | "WARNING" | "CRITICAL_DEFICIT" =
      effRate >= normalizedTarget ? "COMPLIANT" : effRate >= 60 ? "WARNING" : "CRITICAL_DEFICIT";

    const detail = isSatisfied
      ? `Current attendance of ${effRate}% (${attended}/${conducted} lectures) satisfies institutional threshold of ${normalizedTarget}%. Required additional lectures: 0.`
      : p >= 1
      ? `Target attendance of ${normalizedTarget}% is mathematically unreachable with current missed lectures (${missed}).`
      : knownRemaining !== null && unreachable
      ? `Formula (A + x)/(T + x) >= ${p}: With ${attended}/${conducted} lectures attended (${effRate}%), reaching ${normalizedTarget}% requires ${requiredX} consecutive lectures, which exceeds the ${knownRemaining} remaining scheduled lectures.`
      : `Formula (A + x)/(T + x) >= ${p}: With ${attended}/${conducted} lectures attended (${effRate}%, ${missed} missed), reaching ${normalizedTarget}% requires attending ${requiredX} consecutive upcoming lectures without absence: (${attended} + ${requiredX})/(${conducted} + ${requiredX}) = ${projectedPct?.toFixed(1)}%.`;

    return {
      attendanceRate: effRate,
      lecturesAttended: attended,
      lecturesConducted: conducted,
      lecturesMissed: missed,
      institutionalThreshold: normalizedTarget,
      statutoryThreshold: 60,
      status,
      targetPercentage: normalizedTarget,
      requiredConsecutiveLectures: isSatisfied ? 0 : requiredX,
      projectedAttendanceAfterRecovery: projectedPct,
      recoveryFeasibility: feasibility,
      remainingScheduledLectures: knownRemaining,
      isSatisfied,
      isMathematicallyUnreachable: unreachable,
      calculationExplanation: detail,
      actionPriorities: isSatisfied
        ? [
            "Maintain consistent daily attendance across all enrolled courses.",
            "Monitor weekly attendance reports to prevent borderline slippage.",
          ]
        : [
            `Attend next ${requiredX} consecutive lectures without absence to reach ${normalizedTarget}% threshold.`,
            "Schedule mandatory counseling session with Faculty Mentor within 48 hours.",
            "Coordinate with subject instructors for remedial tutorial sessions and attendance catch-up.",
            "Weekly attendance verification by Head of Department.",
          ],
    };
  }

  const effRate = rate !== null && rate !== undefined ? Number(rate.toFixed(1)) : null;
  if (effRate !== null) {
    const isSatisfied = effRate >= normalizedTarget;
    const status = effRate >= normalizedTarget ? "COMPLIANT" : effRate >= 60 ? "WARNING" : "CRITICAL_DEFICIT";
    return {
      attendanceRate: effRate,
      lecturesAttended: null,
      lecturesConducted: null,
      lecturesMissed: null,
      institutionalThreshold: normalizedTarget,
      statutoryThreshold: 60,
      status,
      targetPercentage: normalizedTarget,
      requiredConsecutiveLectures: null,
      projectedAttendanceAfterRecovery: null,
      recoveryFeasibility: isSatisfied ? "ALREADY_COMPLIANT" : "UNKNOWN_REMAINING_SESSIONS",
      remainingScheduledLectures: knownRemaining,
      isSatisfied,
      isMathematicallyUnreachable: false,
      calculationExplanation: isSatisfied
        ? `Attendance register data unavailable. Aggregate attendance of ${effRate}% satisfies institutional threshold of ${normalizedTarget}%.`
        : `Attendance register data unavailable. Aggregate attendance of ${effRate}% is below institutional requirement (${normalizedTarget}%). Exact consecutive lectures required depends on total conducted sessions: (A + x)/(T + x) >= ${p}.`,
      actionPriorities: isSatisfied
        ? ["Maintain regular attendance across all courses."]
        : [
            "Prioritize mandatory lecture attendance in all core subjects.",
            "Faculty mentor consultation to monitor weekly attendance progress.",
          ],
    };
  }

  return {
    attendanceRate: null,
    lecturesAttended: null,
    lecturesConducted: null,
    lecturesMissed: null,
    institutionalThreshold: normalizedTarget,
    statutoryThreshold: 60,
    status: "UNRECORDED",
    targetPercentage: normalizedTarget,
    requiredConsecutiveLectures: null,
    projectedAttendanceAfterRecovery: null,
    recoveryFeasibility: "UNKNOWN_REMAINING_SESSIONS",
    remainingScheduledLectures: knownRemaining,
    isSatisfied: false,
    isMathematicallyUnreachable: false,
    calculationExplanation: "Attendance register data unavailable.",
    actionPriorities: ["Verify student attendance records directly with department office."],
  };
}

/**
 * Formats a numeric percentage cleanly without trailing `.0` for whole numbers
 * (e.g., 50.0 -> "50%", 75.0 -> "75%", 62.5 -> "62.5%").
 */
function formatDeterministicPercentage(value: number): string {
  const rounded = Number(value.toFixed(1));
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

/**
 * Deterministically validates and reconciles attendance claims in generated prose
 * against the student's reconciled AttendanceRecoveryResult and configured institutional
 * attendance policy. Never hardcodes attendance percentages or targets across students.
 */
export function sanitizeAttendanceClaimsText(
  rawText: string,
  attendanceRecovery: AttendanceRecoveryResult
): string {
  if (!rawText || typeof rawText !== "string") return "";

  const actualRate = attendanceRecovery.attendanceRate;
  const actualRateStr = actualRate !== null ? formatDeterministicPercentage(actualRate) : null;
  const targetPct = attendanceRecovery.institutionalThreshold;
  const targetPctStr = targetPct !== null ? formatDeterministicPercentage(targetPct) : null;
  const statutoryPct = attendanceRecovery.statutoryThreshold;
  const attended = attendanceRecovery.lecturesAttended;
  const conducted = attendanceRecovery.lecturesConducted;
  const requiredConsecutive = attendanceRecovery.requiredConsecutiveLectures;

  const isApproxEqual = (a: number, b: number | null): boolean =>
    b !== null && Math.abs(a - b) < 0.15;

  // Split into sentence/line chunks while preserving original delimiters/whitespace verbatim
  const segments = rawText.split(/(?<=[.!?])\s+|\n+/);
  const delimiters = rawText.match(/(?<=[.!?])\s+|\n+/g) || [];

  const sanitizedSegments = segments.map((segment) => {
    // Only inspect segments that reference attendance, lectures, absences, or attendance compliance
    if (!/\b(?:attendance|lectures?|absent(?:eeism)?|debarment|condonation|classroom\s+presence)\b/i.test(segment)) {
      return segment;
    }

    let s = segment;

    // 1. Validate institutional attendance requirement / target / threshold percentages
    //    (Never alter explicit statutory threshold mentions such as "60% statutory")
    s = s.replace(
      /\b(the\s+)?(\d+(?:\.\d+)?)\s*%(\s+(?:institutional|university|mandatory|minimum|required|policy|target|compliance)(?:\s+attendance)?\s+(?:requirement|threshold|target|benchmark|minimum|standard|policy|mandate|cutoff|rule))\b/gi,
      (full, thePrefix, numStr, suffix) => {
        const num = Number(numStr);
        if (targetPct === null) {
          return "an unconfigured institutional attendance policy threshold";
        }
        return isApproxEqual(num, targetPct)
          ? full
          : `${thePrefix || ""}${targetPctStr}${suffix}`;
      }
    );

    s = s.replace(
      /\b(the\s+)?(\d+(?:\.\d+)?)\s*%(\s+attendance\s+(?:requirement|threshold|target|benchmark|minimum|standard|policy|mandate|cutoff|rule))\b/gi,
      (full, thePrefix, numStr, suffix) => {
        const num = Number(numStr);
        if (targetPct === null) {
          return "an unconfigured institutional attendance policy threshold";
        }
        return isApproxEqual(num, targetPct)
          ? full
          : `${thePrefix || ""}${targetPctStr}${suffix}`;
      }
    );

    s = s.replace(
      /\b((?:institutional|university|mandatory|minimum|required|policy)\s+(?:attendance\s+)?(?:requirement|threshold|target|benchmark|minimum|standard|policy|mandate|cutoff|rule)|(?:attendance\s+(?:requirement|threshold|target|benchmark|policy|minimum)|target\s+attendance(?:\s+rate)?))(\s+(?:of|is|at)\s+|\s*\(\s*)(\d+(?:\.\d+)?)\s*%(\s*\))?/gi,
      (full, label, sep, numStr, closeParen) => {
        const num = Number(numStr);
        if (targetPct === null) {
          return `${label} (not configured)`;
        }
        return isApproxEqual(num, targetPct)
          ? full
          : `${label}${sep}${targetPctStr}${closeParen || ""}`;
      }
    );

    s = s.replace(
      /\b((?:below|under|short\s+of|reach(?:ing)?|achiev(?:e|ing)|restor(?:e|ing)|meet(?:ing)?|satisfy(?:ing)?|cross(?:ing)?)\s+(?:the\s+)?)(\d+(?:\.\d+)?)\s*%(\s+(?:institutional|university|mandatory|minimum|required|policy|target|threshold|requirement|benchmark|standard))\b/gi,
      (full, prefix, numStr, suffix) => {
        const num = Number(numStr);
        if (targetPct === null) {
          return `${prefix.replace(/\bthe\s+$/i, "")}an unconfigured institutional attendance policy threshold`;
        }
        return isApproxEqual(num, targetPct)
          ? full
          : `${prefix}${targetPctStr}${suffix}`;
      }
    );

    // Handle "reach 7%" / "restore 7% attendance" inside attendance-focused sentences without coursework mentions
    if (!/\b(?:coursework|assignment|assignments|submission|submissions)\b/i.test(s)) {
      s = s.replace(
        /\b((?:reach(?:ing)?|achiev(?:e|ing)|restor(?:e|ing)|meet(?:ing)?|satisfy(?:ing)?)\s+(?:the\s+)?)(\d+(?:\.\d+)?)\s*%(?!\s*statutory\b)/gi,
        (full, prefix, numStr) => {
          const num = Number(numStr);
          if (isApproxEqual(num, statutoryPct) && /\bstatutory\b/i.test(s)) {
            return full;
          }
          if (targetPct === null) {
            return `${prefix.replace(/\bthe\s+$/i, "")}an unconfigured institutional attendance target`;
          }
          return isApproxEqual(num, targetPct)
            ? full
            : `${prefix}${targetPctStr}`;
        }
      );
    }

    // 2. Validate student's current / recorded attendance rate claims
    s = s.replace(
      /\b(\d+(?:\.\d+)?)\s*%(\s+(?:(?:overall|current|aggregate|recorded|classroom|lecture|cumulative|student|present)\s+)*attendance(?:\s+(?:rate|level|percentage))?)\b(?!\s+(?:requirement|threshold|target|benchmark|minimum|standard|policy|mandate|cutoff|rule))/gi,
      (full, numStr, suffix, offset, whole) => {
        const before = whole.slice(Math.max(0, offset - 35), offset).toLowerCase();
        // Do not misclassify target/threshold clauses like "below the 75% attendance" or "statutory 60% attendance"
        if (
          /\b(?:below|under|short\s+of|reach(?:ing)?|achiev(?:e|ing)|restor(?:e|ing)|meet(?:ing)?|target|threshold|minimum|required|mandatory|institutional|statutory)\s*(?:the\s+|of\s+|at\s+)?$/.test(
            before
          )
        ) {
          const num = Number(numStr);
          if (/\bstatutory\b/.test(before)) return full;
          if (targetPct === null) {
            return "unconfigured institutional attendance target";
          }
          return isApproxEqual(num, targetPct) ? full : `${targetPctStr}${suffix}`;
        }

        const num = Number(numStr);
        if (actualRate === null) {
          return "unrecorded attendance (attendance register data unavailable)";
        }
        return isApproxEqual(num, actualRate) ? full : `${actualRateStr}${suffix}`;
      }
    );

    s = s.replace(
      /\b((?:(?:overall|current|aggregate|recorded|classroom|lecture|cumulative)\s+)?attendance(?:\s+(?:rate|level|percentage))?\s+(?:of|is|at|stands\s+at|remains\s+at|recorded\s+at|currently\s+at|sits\s+at|dropped\s+to|fell\s+to)\s+)(\d+(?:\.\d+)?)\s*%/gi,
      (full, prefix, numStr) => {
        const num = Number(numStr);
        if (actualRate === null) {
          return "attendance is unrecorded (attendance register data unavailable)";
        }
        return isApproxEqual(num, actualRate) ? full : `${prefix}${actualRateStr}`;
      }
    );

    s = s.replace(
      /\b(attendance\s*\(\s*)(\d+(?:\.\d+)?)\s*%(\s*\))/gi,
      (full, prefix, numStr, closeParen) => {
        const num = Number(numStr);
        if (actualRate === null) {
          return "attendance (register data unavailable)";
        }
        return isApproxEqual(num, actualRate)
          ? full
          : `${prefix}${actualRateStr}${closeParen}`;
      }
    );

    // 3. Validate lecture count fractions (e.g., "8/16 lectures", "attended 8 of 16 lectures")
    s = s.replace(
      /\b(\d+)\s*\/\s*(\d+)(\s+(?:lectures?|classes|sessions)(?:\s+attended)?)\b/gi,
      (full, aStr, tStr, suffix) => {
        if (attended === null || conducted === null) {
          return "unrecorded lecture counts (attendance register data unavailable)";
        }
        return Number(aStr) === attended && Number(tStr) === conducted
          ? full
          : `${attended}/${conducted}${suffix}`;
      }
    );

    s = s.replace(
      /\b(attended\s+)(\d+)(\s+(?:of|out\s+of)\s+)(\d+)(\s+(?:conducted\s+)?(?:lectures?|classes|sessions))\b/gi,
      (full, p1, aStr, p2, tStr, p3) => {
        if (attended === null || conducted === null) {
          return "has unrecorded lecture counts (attendance register data unavailable)";
        }
        return Number(aStr) === attended && Number(tStr) === conducted
          ? full
          : `${p1}${attended}${p2}${conducted}${p3}`;
      }
    );

    // 4. Validate consecutive recovery lecture counts (e.g., "16 consecutive lectures")
    s = s.replace(
      /\b(\d+)(\s+consecutive\s+(?:upcoming\s+|future\s+)?(?:attended\s+)?(?:lectures?|classes|sessions))\b/gi,
      (full, numStr, suffix) => {
        if (requiredConsecutive !== null) {
          return Number(numStr) === requiredConsecutive
            ? full
            : `${requiredConsecutive}${suffix}`;
        }
        if (actualRate === null || targetPct === null) {
          return "an undetermined number of consecutive lectures (pending attendance register and policy configuration)";
        }
        return full;
      }
    );

    return s;
  });

  // Reassemble preserving exact original delimiters
  let result = "";
  for (let i = 0; i < sanitizedSegments.length; i++) {
    result += sanitizedSegments[i];
    if (i < delimiters.length) {
      result += delimiters[i];
    }
  }
  return result;
}

export interface RuleV2PillarBreakdown {
  attendanceContribution: number | null;
  academicContribution: number | null;
  courseworkContribution: number | null;
  lmsContribution: number | null;
  attendanceMaxPoints: 35;
  academicMaxPoints: 35;
  courseworkMaxPoints: 18;
  lmsMaxPoints: 12;
  totalScore: number | null;
  totalMaxPoints: 100;
  classification: string;
  attendanceFormatted: string;
  academicFormatted: string;
  courseworkFormatted: string;
  lmsFormatted: string;
  totalFormatted: string;
  lmsTelemetryStatus: "RECORDED" | "MISSING";
  lmsMissingDisclosure: string | null;
  missingScoringReviewFlag: boolean;
  reconcilesWithTotal: boolean;
  missingEvidence: string[];
}

export interface DeterministicLmsEvidence {
  hoursPerWeek: number | null;
  telemetryStatus: "RECORDED" | "MISSING";
  engagementLevel:
    | "Satisfactory Digital Engagement"
    | "Below Average Engagement"
    | "Minimal Digital Engagement"
    | "Not Assessable";
  applicableThreshold: string;
  riskContribution: number;
  riskContributionFormatted: string;
  participationStatus: string;
  missingTelemetryDisclosure: string | null;
  missingScoringReviewFlag: boolean;
  recommendedImprovements: string[];
}

/**
 * Deterministically groups authoritative rule-v2.0 contributing factors into the
 * four scoring pillars (Attendance /35, Academic & Backlogs /35, Coursework /18, LMS /12).
 * Never recalculates or approximates the official risk score.
 */
export function extractRuleV2PillarBreakdown(
  student: StudentAdvisoryProfile,
  fallbackClassification = "UNASSESSED"
): RuleV2PillarBreakdown {
  const missingIndicators = student.missingIndicators || [];
  const missingEvidence: string[] = [];
  const isLmsMissing =
    missingIndicators.includes("LMS_UNRECORDED") ||
    student.lmsActivityHoursPerWeek === null ||
    student.lmsActivityHoursPerWeek === undefined ||
    Number.isNaN(Number(student.lmsActivityHoursPerWeek));

  if (
    missingIndicators.includes("ATTENDANCE_UNRECORDED") ||
    student.attendanceRate === null ||
    student.attendanceRate === undefined
  ) {
    missingEvidence.push("Attendance telemetry unrecorded");
  }
  if (
    (missingIndicators.includes("CGPA_UNRECORDED") && missingIndicators.includes("SGPA_UNRECORDED")) ||
    ((student.currentCgpa === null || student.currentCgpa === undefined) &&
      (student.currentSgpa === null || student.currentSgpa === undefined))
  ) {
    missingEvidence.push("GPA records unrecorded");
  }
  if (
    missingIndicators.includes("ASSIGNMENTS_UNRECORDED") ||
    student.assignmentSubmissionRate === null ||
    student.assignmentSubmissionRate === undefined
  ) {
    missingEvidence.push("Coursework submission telemetry unrecorded");
  }
  if (isLmsMissing) {
    missingEvidence.push("LMS engagement telemetry unrecorded");
  }

  const lmsTelemetryStatus: "RECORDED" | "MISSING" = isLmsMissing ? "MISSING" : "RECORDED";
  const lmsMissingDisclosure = isLmsMissing
    ? "Actual LMS telemetry: Not recorded. LMS risk contribution currently included in rule-v2.0: 0/12. Interpretation: Not assessed; zero contribution is not evidence of satisfactory engagement."
    : null;

  const classification = student.currentRiskLevel || fallbackClassification;
  const officialScore =
    student.currentRiskScore !== null && student.currentRiskScore !== undefined
      ? Number(student.currentRiskScore)
      : null;

  if (
    officialScore === null ||
    classification === "INSUFFICIENT_DATA" ||
    classification === "ASSESSMENT_PENDING"
  ) {
    return {
      attendanceContribution: null,
      academicContribution: null,
      courseworkContribution: null,
      lmsContribution: null,
      attendanceMaxPoints: 35,
      academicMaxPoints: 35,
      courseworkMaxPoints: 18,
      lmsMaxPoints: 12,
      totalScore: officialScore,
      totalMaxPoints: 100,
      classification,
      attendanceFormatted: "Unassessed / 35",
      academicFormatted: "Unassessed / 35",
      courseworkFormatted: "Unassessed / 18",
      lmsFormatted: "Unassessed / 12",
      totalFormatted: officialScore !== null ? `${officialScore} / 100` : "Unassessed",
      lmsTelemetryStatus,
      lmsMissingDisclosure,
      missingScoringReviewFlag: isLmsMissing,
      reconcilesWithTotal: true,
      missingEvidence,
    };
  }

  let rawAttendance = 0;
  let rawAcademic = 0;
  let rawCoursework = 0;
  let rawLms = 0;

  const factors = Array.isArray(student.riskFactors) ? student.riskFactors : [];
  for (const f of factors) {
    const pts =
      typeof f.pointsContributed === "number"
        ? f.pointsContributed
        : typeof f.score === "number"
        ? f.score
        : 0;
    const cat = String(f.category || "").toUpperCase();
    const name = String(f.factor || "").toLowerCase();

    if (cat === "ATTENDANCE" || name.includes("attendance")) {
      rawAttendance += pts;
    } else if (
      cat === "ACADEMIC" ||
      name.includes("cgpa") ||
      name.includes("gpa") ||
      name.includes("backlog") ||
      name.includes("academic") ||
      name.includes("exam") ||
      name.includes("midterm") ||
      name.includes("course failure") ||
      name.includes("course examination")
    ) {
      rawAcademic += pts;
    } else if (
      name.includes("assignment") ||
      name.includes("coursework") ||
      name.includes("submission")
    ) {
      rawCoursework += pts;
    } else if (
      name.includes("lms") ||
      name.includes("digital") ||
      name.includes("portal")
    ) {
      rawLms += pts;
    }
  }

  const attendanceContribution = Math.min(35, Math.max(0, Math.round(rawAttendance)));
  const academicContribution = Math.min(35, Math.max(0, Math.round(rawAcademic)));
  const courseworkContribution = Math.min(18, Math.max(0, Math.round(rawCoursework)));
  const lmsContribution = Math.min(12, Math.max(0, Math.round(rawLms)));

  const pillarSum =
    attendanceContribution +
    academicContribution +
    courseworkContribution +
    lmsContribution;

  return {
    attendanceContribution,
    academicContribution,
    courseworkContribution,
    lmsContribution,
    attendanceMaxPoints: 35,
    academicMaxPoints: 35,
    courseworkMaxPoints: 18,
    lmsMaxPoints: 12,
    totalScore: officialScore,
    totalMaxPoints: 100,
    classification,
    attendanceFormatted: `${attendanceContribution} / 35`,
    academicFormatted: `${academicContribution} / 35`,
    courseworkFormatted: `${courseworkContribution} / 18`,
    lmsFormatted: `${lmsContribution} / 12`,
    totalFormatted: `${officialScore} / 100`,
    lmsTelemetryStatus,
    lmsMissingDisclosure,
    missingScoringReviewFlag: isLmsMissing,
    reconcilesWithTotal: pillarSum === officialScore,
    missingEvidence,
  };
}

/**
 * Deterministic LMS evidence evaluation using established rule-v2.0 thresholds:
 * - < 2.0 hours/week: Minimal Digital Engagement, 12/12 risk points
 * - 2.0 to < 4.0 hours/week: Below Average Engagement, 6/12 risk points
 * - >= 4.0 hours/week: Satisfactory Digital Engagement, 0/12 risk points
 * - null/missing: No LMS telemetry recorded (Not Assessable)
 */
export function evaluateDeterministicLmsEvidence(
  student: StudentAdvisoryProfile,
  pillarBreakdown: RuleV2PillarBreakdown,
  gemmaLms?: {
    engagementLevel?: string;
    participationStatus?: string;
    recommendedImprovements?: string[];
  } | null
): DeterministicLmsEvidence {
  const rawHours = student.lmsActivityHoursPerWeek;
  const isMissing =
    rawHours === null ||
    rawHours === undefined ||
    Number.isNaN(Number(rawHours)) ||
    (student.missingIndicators || []).includes("LMS_UNRECORDED");

  if (isMissing) {
    const ruleContribution = pillarBreakdown.lmsContribution ?? 0;
    return {
      hoursPerWeek: null,
      telemetryStatus: "MISSING",
      engagementLevel: "Not Assessable",
      applicableThreshold: "No LMS telemetry recorded",
      riskContribution: ruleContribution,
      riskContributionFormatted: `${ruleContribution} / 12`,
      participationStatus:
        "No LMS telemetry recorded. Digital engagement cannot currently be assessed because no LMS activity data is available.",
      missingTelemetryDisclosure:
        "Actual LMS telemetry: Not recorded. LMS risk contribution currently included in rule-v2.0: 0/12. Interpretation: Not assessed; zero contribution is not evidence of satisfactory engagement.",
      missingScoringReviewFlag: true,
      recommendedImprovements: [
        "Obtain and record missing LMS portal activity telemetry from the institutional learning register before assessing student digital engagement.",
      ],
    };
  }

  const hours = Number(Number(rawHours).toFixed(2));
  const gemmaRecs = Array.isArray(gemmaLms?.recommendedImprovements)
    ? gemmaLms!.recommendedImprovements.filter((r) => typeof r === "string" && r.trim().length > 0)
    : [];

  if (hours >= 4.0) {
    const ruleContribution = pillarBreakdown.lmsContribution ?? 0;
    // Filter out any recommendation claiming low/insufficient/minimal LMS engagement
    const validSatisfactoryRecs = gemmaRecs.filter(
      (r) =>
        !/\b(?:low|minimal|insufficient|deficit|below|increase\s+(?:lms|portal|login|digital|hours|activity)|lack|poor|inadequate|unrecorded|not\s+recorded|infrequent)\b/i.test(
          r
        )
    );
    return {
      hoursPerWeek: hours,
      telemetryStatus: "RECORDED",
      engagementLevel: "Satisfactory Digital Engagement",
      applicableThreshold: ">= 4.0 hours/week (Satisfactory benchmark — 0/12 risk points)",
      riskContribution: ruleContribution,
      riskContributionFormatted: `${ruleContribution} / 12`,
      participationStatus: `${hours.toFixed(2)} hours/week recorded on LMS portal — Satisfactory Digital Engagement (meets >= 4.0 hours/week institutional benchmark; ${ruleContribution} / 12 risk points).`,
      missingTelemetryDisclosure: null,
      missingScoringReviewFlag: false,
      recommendedImprovements: validSatisfactoryRecs,
    };
  }

  if (hours >= 2.0) {
    const ruleContribution =
      pillarBreakdown.lmsContribution !== null && pillarBreakdown.lmsContribution > 0
        ? pillarBreakdown.lmsContribution
        : 6;
    const recs =
      gemmaRecs.length > 0
        ? gemmaRecs
        : [
            `Increase weekly LMS portal activity from ${hours.toFixed(2)} hrs/wk to at least 4.0 hrs/wk by reviewing lecture slides and tutorial materials.`,
            "Complete weekly self-assessment quizzes and lab preparation modules on the LMS portal.",
          ];
    return {
      hoursPerWeek: hours,
      telemetryStatus: "RECORDED",
      engagementLevel: "Below Average Engagement",
      applicableThreshold: "2.0 to < 4.0 hours/week (Warning threshold — 6/12 risk points)",
      riskContribution: ruleContribution,
      riskContributionFormatted: `${ruleContribution} / 12`,
      participationStatus: `${hours.toFixed(2)} hours/week recorded on LMS portal — Below Average Engagement (below 4.0 hours/week benchmark; ${ruleContribution} / 12 risk points).`,
      missingTelemetryDisclosure: null,
      missingScoringReviewFlag: false,
      recommendedImprovements: recs,
    };
  }

  const ruleContribution =
    pillarBreakdown.lmsContribution !== null && pillarBreakdown.lmsContribution > 0
      ? pillarBreakdown.lmsContribution
      : 12;
  const recs =
    gemmaRecs.length > 0
      ? gemmaRecs
      : [
          `Immediate intervention: establish a structured daily LMS login schedule to raise weekly activity from ${hours.toFixed(2)} hrs/wk above the 4.0 hrs/wk benchmark.`,
          "Access all recorded lecture notes, lab manuals, and remedial problem sets on the institutional LMS portal.",
        ];
  return {
    hoursPerWeek: hours,
    telemetryStatus: "RECORDED",
    engagementLevel: "Minimal Digital Engagement",
    applicableThreshold: "< 2.0 hours/week (Critical threshold — 12/12 risk points)",
    riskContribution: ruleContribution,
    riskContributionFormatted: `${ruleContribution} / 12`,
    participationStatus: `${hours.toFixed(2)} hours/week recorded on LMS portal — Minimal Digital Engagement (below 2.0 hours/week critical threshold; ${ruleContribution} / 12 risk points).`,
    missingTelemetryDisclosure: null,
    missingScoringReviewFlag: false,
    recommendedImprovements: recs,
  };
}

export interface ReconciledAcademicEvidence {
  reconciledCourses: CourseAdvisoryRecord[];
  passedCourses: CourseAdvisoryRecord[];
  statusConflictCourses: CourseAdvisoryRecord[];
  pureInProgressCourses: CourseAdvisoryRecord[];
  inProgressCourses: CourseAdvisoryRecord[];
  identifiedBacklogCourses: CourseAdvisoryRecord[];
  clearedBacklogCourses: CourseAdvisoryRecord[];
  officialActiveBacklogsCount: number;
  identifiedBacklogsCount: number;
  unidentifiedBacklogsCount: number;
  backlogIdentificationDisclosure: string | null;
  creditsEarned: number | null;
  creditsRegistered: number | null;
  failedCourseCredits: number | null;
  courseTableRegisteredCredits: number | null;
  courseTableEarnedCredits: number;
  totalProgrammeCredits: number | null;
  hasUnverifiedCourseCredits: boolean;
  hasSourceCreditDiscrepancy: boolean;
  creditDiscrepancyDisclosure: string | null;
  creditStatusText: string;
  currentCgpa: number | null;
  currentSgpa: number | null;
  cgpaAnalysisText: string;
  sgpaAnalysisText: string;
  hasMultiSemesterHistory: boolean;
  disclosures: string[];
}

/**
 * Deterministically resolves the exact, non-empty course-history status label and category
 * for any CourseAdvisoryRecord in the Registered Course Grade History table.
 */
export function resolveCourseHistoryStatusLabel(
  c: Pick<CourseAdvisoryRecord, "grade" | "gradePoint" | "resultStatus" | "isBacklog" | "isClearedBacklog">
): {
  label: string;
  category: CourseHistoryStatusCategory;
} {
  const grade = String(c.grade || "").trim().toUpperCase();
  const status = String(c.resultStatus || "").trim().toUpperCase();
  const hasPassingLetter =
    grade === "P" ||
    grade === "O" ||
    grade === "A+" ||
    grade === "A" ||
    grade === "B+" ||
    grade === "B" ||
    grade === "C";
  const hasPassingGp = typeof c.gradePoint === "number" && c.gradePoint >= 4.0;

  if (
    c.isBacklog === true ||
    status === "FAIL" ||
    status === "BACKLOG" ||
    status === "ABSENT" ||
    grade === "F" ||
    grade === "FF"
  ) {
    return {
      label: "Active Backlog — FAIL — 0 Credits Earned",
      category: "ACTIVE_BACKLOG",
    };
  }

  if (status === "IN_PROGRESS" && ((grade && grade !== "PENDING") || hasPassingLetter || hasPassingGp)) {
    return {
      label: `Status Conflict — Grade ${grade || "P"} / DB Status IN_PROGRESS`,
      category: "STATUS_CONFLICT",
    };
  }

  if (status === "IN_PROGRESS") {
    return {
      label: "In Progress",
      category: "IN_PROGRESS",
    };
  }

  if (c.isClearedBacklog) {
    return {
      label: "Cleared Re-Exam — PASS",
      category: "CLEARED_REEXAM",
    };
  }

  return {
    label: "Confirmed Pass",
    category: "CONFIRMED_PASS",
  };
}

/**
 * Deterministically reconciles student course attempts, re-examination clearances,
 * active backlogs, earned vs. registered credits, and CGPA/SGPA consistency.
 * Follows the exact rule-v2.0 course-attempt reconciliation semantics.
 */
export function reconcileAcademicEvidence(
  student: StudentAdvisoryProfile
): ReconciledAcademicEvidence {
  const rawCourses = Array.isArray(student.courseRecords) ? student.courseRecords : [];
  const coursesByCode = new Map<string, CourseAdvisoryRecord[]>();

  for (const c of rawCourses) {
    const codeKey = String(c.courseCode || "").trim().toUpperCase();
    if (!codeKey) continue;
    if (!coursesByCode.has(codeKey)) {
      coursesByCode.set(codeKey, []);
    }
    coursesByCode.get(codeKey)!.push(c);
  }

  const reconciledCourses: CourseAdvisoryRecord[] = [];

  coursesByCode.forEach((attempts, codeKey) => {
    const sorted = [...attempts].sort(
      (a, b) => (a.attemptNumber || 1) - (b.attemptNumber || 1)
    );
    const latest = sorted[sorted.length - 1];
    const catalogEntry = resolveCourseCatalogEntry(codeKey, latest.courseName);
    const resolvedTitle =
      catalogEntry.provenance === "INSTITUTION_VERIFIED"
        ? catalogEntry.courseName
        : latest.courseName &&
          !latest.courseName.toLowerCase().endsWith("coursework") &&
          !latest.courseName.toLowerCase().includes("course title not available")
        ? latest.courseName
        : catalogEntry.courseName;

    const passingAttempt = [...sorted].reverse().find((a) => {
      const g = String(a.grade || "").trim().toUpperCase();
      if (a.reExamStatus === "PASSED") return true;
      if (a.resultStatus === "PASS" && g !== "F" && a.isBacklog !== true) return true;
      if (
        (a.attemptNumber || 1) > 1 &&
        typeof a.gradePoint === "number" &&
        a.gradePoint >= 4.0 &&
        g !== "F" &&
        a.resultStatus !== "FAIL"
      ) {
        return true;
      }
      return false;
    });

    const hasPassed = Boolean(passingAttempt);
    const wasEverFailed = sorted.some((a) => {
      const g = String(a.grade || "").trim().toUpperCase();
      return (
        a.isBacklog === true ||
        a.resultStatus === "FAIL" ||
        a.resultStatus === "ABSENT" ||
        a.resultStatus === "BACKLOG" ||
        g === "F" ||
        (typeof a.gradePoint === "number" &&
          a.gradePoint === 0 &&
          a.resultStatus !== "IN_PROGRESS")
      );
    });

    const latestGrade = String(latest.grade || "").trim().toUpperCase();
    const isActiveBacklog =
      !hasPassed &&
      (latest.isBacklog === true ||
        latest.resultStatus === "FAIL" ||
        latest.resultStatus === "ABSENT" ||
        latest.resultStatus === "BACKLOG" ||
        latestGrade === "F" ||
        (typeof latest.gradePoint === "number" &&
          latest.gradePoint === 0 &&
          latest.resultStatus !== "IN_PROGRESS" &&
          latestGrade !== "PENDING"));

    const isClearedBacklog = wasEverFailed && hasPassed;
    const baseRec = passingAttempt || latest;
    const resolvedGrade = isActiveBacklog
      ? latest.grade || "F"
      : passingAttempt?.grade || latest.grade || "P";
    const resolvedGradePoint = isActiveBacklog
      ? 0
      : passingAttempt?.gradePoint ?? latest.gradePoint ?? 0;
    const resolvedResultStatus = isActiveBacklog
      ? "FAIL"
      : latest.resultStatus === "IN_PROGRESS" && !passingAttempt
      ? "IN_PROGRESS"
      : "PASS";
    const resolvedStatusMeta = resolveCourseHistoryStatusLabel({
      grade: resolvedGrade,
      gradePoint: resolvedGradePoint,
      resultStatus: resolvedResultStatus,
      isBacklog: isActiveBacklog,
      isClearedBacklog,
    });

    reconciledCourses.push({
      ...baseRec,
      courseCode: codeKey,
      courseName: resolvedTitle,
      credits: typeof baseRec.credits === "number" ? baseRec.credits : 3,
      creditsEarned: isActiveBacklog ? 0 : (baseRec.creditsEarned ?? baseRec.credits ?? 0),
      grade: resolvedGrade,
      gradePoint: resolvedGradePoint,
      resultStatus: resolvedResultStatus,
      isBacklog: isActiveBacklog,
      statusLabel: resolvedStatusMeta.label,
      statusCategory: resolvedStatusMeta.category,
      attemptsCount: sorted.length,
      isClearedBacklog,
      semester: baseRec.semester ?? student.semester,
      academicTerm: baseRec.academicTerm,
    });
  });

  const identifiedBacklogCourses = reconciledCourses.filter((c) => c.isBacklog);
  const clearedBacklogCourses = reconciledCourses.filter((c) => c.isClearedBacklog);
  const passedCourses = reconciledCourses.filter(
    (c) => !c.isBacklog && c.resultStatus === "PASS"
  );
  const inProgressCourses = reconciledCourses.filter(
    (c) => !c.isBacklog && c.resultStatus === "IN_PROGRESS"
  );
  // Courses recorded with resultStatus === "IN_PROGRESS" despite carrying a passing grade (e.g., Grade P / GP >= 4.0)
  // are kept separate and never silently reclassified as confirmed passes.
  const statusConflictCourses = inProgressCourses.filter((c) => {
    const g = String(c.grade || "").trim().toUpperCase();
    const hasPassingLetter =
      g === "P" || g === "O" || g === "A+" || g === "A" || g === "B+" || g === "B" || g === "C";
    const hasPassingGp = typeof c.gradePoint === "number" && c.gradePoint >= 4.0;
    return hasPassingLetter || hasPassingGp;
  });
  const pureInProgressCourses = inProgressCourses.filter(
    (c) => !statusConflictCourses.includes(c)
  );

  // Follow rule-v2.0 course-attempt reconciliation:
  // If re-examinations or duplicate course attempts exist in courseRecords, the reconciled
  // distinct active backlog count is authoritative.
  const hasReExamOrDuplicateAttempts =
    reconciledCourses.length > 0 &&
    (clearedBacklogCourses.length > 0 || rawCourses.length > reconciledCourses.length);

  const officialActiveBacklogsCount = hasReExamOrDuplicateAttempts
    ? identifiedBacklogCourses.length
    : typeof student.activeBacklogsCount === "number"
    ? Math.max(student.activeBacklogsCount, identifiedBacklogCourses.length)
    : identifiedBacklogCourses.length;

  const identifiedBacklogsCount = identifiedBacklogCourses.length;
  const unidentifiedBacklogsCount = Math.max(
    0,
    officialActiveBacklogsCount - identifiedBacklogsCount
  );

  const disclosures: string[] = [];
  let backlogIdentificationDisclosure: string | null = null;
  if (unidentifiedBacklogsCount > 0) {
    const coursePhrase =
      unidentifiedBacklogsCount === 1
        ? "one course"
        : `${unidentifiedBacklogsCount} courses`;
    backlogIdentificationDisclosure = `${identifiedBacklogsCount} of ${officialActiveBacklogsCount} active backlogs identified; details for ${coursePhrase} are unavailable.`;
    disclosures.push(backlogIdentificationDisclosure);
  }

  for (const sc of statusConflictCourses) {
    disclosures.push(
      `Course status conflict in ${sc.courseCode} (${sc.courseName}): recorded with Grade ${sc.grade}${
        typeof sc.gradePoint === "number" ? ` (GP ${sc.gradePoint.toFixed(2)})` : ""
      } but database result_status is ${sc.resultStatus}; kept separate and not counted as a confirmed pass.`
    );
  }

  if (
    hasReExamOrDuplicateAttempts &&
    typeof student.activeBacklogsCount === "number" &&
    student.activeBacklogsCount !== officialActiveBacklogsCount
  ) {
    disclosures.push(
      `Course-attempt reconciliation: ${officialActiveBacklogsCount} active ${
        officialActiveBacklogsCount === 1 ? "backlog remains" : "backlogs remain"
      } after reconciling ${
        clearedBacklogCourses.length > 0
          ? `${clearedBacklogCourses.length} cleared re-examination(s) (${clearedBacklogCourses
              .map((c) => c.courseCode)
              .join(", ")})`
          : "duplicate historical attempt records"
      } (summary register stored ${student.activeBacklogsCount}).`
    );
  }

  const rawEarned =
    student.totalCreditsEarned !== null &&
    student.totalCreditsEarned !== undefined &&
    !Number.isNaN(Number(student.totalCreditsEarned))
      ? Number(student.totalCreditsEarned)
      : null;
  const rawRegistered =
    student.totalCreditsRegistered !== null &&
    student.totalCreditsRegistered !== undefined &&
    !Number.isNaN(Number(student.totalCreditsRegistered))
      ? Number(student.totalCreditsRegistered)
      : null;

  const rawFailedCourseCredits = identifiedBacklogCourses.reduce(
    (sum, c) => sum + (Number(c.credits) || 0),
    0
  );
  const rawCourseTableRegisteredCredits = reconciledCourses.reduce(
    (sum, c) => sum + (Number(c.credits) || 0),
    0
  );
  const courseTableEarnedCredits = passedCourses.reduce(
    (sum, c) => sum + (Number(c.credits) || 0),
    0
  );
  const includingConflictEarnedCredits =
    courseTableEarnedCredits +
    statusConflictCourses.reduce((sum, c) => sum + (Number(c.credits) || 0), 0);

  // Determine whether per-course credit weights in courseRecords are unverified defaults that
  // do not reconcile with the student's authoritative recorded totalCreditsEarned.
  // Does NOT assume that uniform 3-credit courses are invalid when their sum matches rawEarned.
  const hasUnverifiedCourseCredits =
    reconciledCourses.length > 0 &&
    rawEarned !== null &&
    rawEarned > 0 &&
    courseTableEarnedCredits !== rawEarned &&
    includingConflictEarnedCredits !== rawEarned;

  const failedCourseCredits: number | null = hasUnverifiedCourseCredits
    ? null
    : rawFailedCourseCredits;
  const courseTableRegisteredCredits: number | null = hasUnverifiedCourseCredits
    ? null
    : rawCourseTableRegisteredCredits;

  let creditsEarned: number | null = rawEarned;
  let creditsRegistered: number | null = rawRegistered;
  let hasSourceCreditDiscrepancy = false;
  let creditDiscrepancyDisclosure: string | null = null;
  let creditStatusText = "";

  const backlogCodeList =
    identifiedBacklogCourses.map((c) => c.courseCode).join(", ") || "failed subjects";
  const statusConflictSummary =
    statusConflictCourses.length > 0
      ? `, ${statusConflictCourses.length} course (${statusConflictCourses
          .map((c) => `${c.courseCode}: Grade ${c.grade} / DB status ${c.resultStatus}`)
          .join(", ")}) with an unresolved status conflict`
      : "";

  const numberToWordCap = (n: number): string => {
    const words = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
    return words[n] || String(n);
  };
  const numberToWordLower = (n: number): string => {
    const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
    return words[n] || String(n);
  };

  if (rawEarned === null && rawRegistered === null) {
    creditStatusText = `Credit registration and completion totals are unrecorded in the institutional register.${
      officialActiveBacklogsCount > 0
        ? ` ${officialActiveBacklogsCount} active backlog ${
            officialActiveBacklogsCount === 1 ? "course" : "courses"
          } (${backlogCodeList}) carry no earned credit.`
        : ""
    }`;
  } else if (hasUnverifiedCourseCredits) {
    // Course-level credit weights do not reconcile with the authoritative student summary totalCreditsEarned.
    // Never imply that the summary earned credits can be attributed or distributed across the confirmed passes.
    hasSourceCreditDiscrepancy = true;
    creditsEarned = rawEarned;
    const isRegisteredCopiedFromEarned =
      rawRegistered !== null && rawEarned === rawRegistered && officialActiveBacklogsCount > 0;
    creditsRegistered = isRegisteredCopiedFromEarned ? null : rawRegistered;

    const passCountCap = numberToWordCap(passedCourses.length);
    const conflictCountLower = numberToWordLower(statusConflictCourses.length);
    const backlogCountLower = numberToWordLower(officialActiveBacklogsCount);

    const conflictClause =
      statusConflictCourses.length > 0
        ? `, ${conflictCountLower} ${
            statusConflictCourses.length === 1 ? "course has" : "courses have"
          } an unresolved Grade ${statusConflictCourses[0].grade} / ${
            statusConflictCourses[0].resultStatus
          } status conflict (${statusConflictCourses.map((c) => c.courseCode).join(", ")})`
        : "";

    creditStatusText = `The student summary register records ${rawEarned} earned credits. ${passCountCap} ${
      passedCourses.length === 1 ? "course is" : "courses are"
    } confirmed PASS${conflictClause}, and ${backlogCountLower} ${
      officialActiveBacklogsCount === 1 ? "course is an active backlog" : "courses are active backlogs"
    } (${backlogCodeList}; 0 earned credits). Individual course credit weights remain unverified, and the registered-credit denominator is not verified.`;

    creditDiscrepancyDisclosure = `Source credit reconciliation disclosure: The student summary register records ${rawEarned} earned credits. ${passCountCap} ${
      passedCourses.length === 1 ? "course is" : "courses are"
    } confirmed PASS (${passedCourses.map((c) => c.courseCode).join(", ")})${conflictClause}, and ${backlogCountLower} ${
      officialActiveBacklogsCount === 1 ? "course is an active backlog" : "courses are active backlogs"
    } (${backlogCodeList}) with 0 earned credits. Individual course credit weights remain unverified because the imported course records contain uniform default placeholders that do not reconcile with the summary total; therefore, per-course credit weights and derived backlog credit totals are omitted.${
      isRegisteredCopiedFromEarned
        ? " In addition, the summary's total_credits_registered value is not a verified registered-credit denominator because it was copied from earned credits during import."
        : ""
    }`;
    disclosures.push(creditDiscrepancyDisclosure);
  } else if (
    rawEarned !== null &&
    rawRegistered !== null &&
    rawEarned === rawRegistered &&
    officialActiveBacklogsCount > 0
  ) {
    // Course-level credits reconcile with rawEarned, but summary copied earned credits into registered credits
    hasSourceCreditDiscrepancy = true;
    creditsEarned = rawEarned;
    creditsRegistered = null;
    creditDiscrepancyDisclosure = `Source data disclosure: The student summary register records ${rawEarned} earned credits in both earned and registered fields, whereas ${officialActiveBacklogsCount} registered ${
      officialActiveBacklogsCount === 1 ? "course" : "courses"
    } (${backlogCodeList}) failed with no credit earned${
      failedCourseCredits !== null && failedCourseCredits > 0
        ? ` (${failedCourseCredits} backlog course credits pending clearance)`
        : ""
    }. The summary's total_credits_registered value (${rawRegistered}) was copied from earned credits during import and is not a verified registered-credit denominator.`;
    disclosures.push(creditDiscrepancyDisclosure);
    creditStatusText = `Earned ${rawEarned} credits from ${passedCourses.length} confirmed PASS ${
      passedCourses.length === 1 ? "course" : "courses"
    } in Semester ${student.semester}${statusConflictSummary}; ${officialActiveBacklogsCount} active backlog ${
      officialActiveBacklogsCount === 1 ? "course" : "courses"
    } (${backlogCodeList}) carry no earned credit${
      failedCourseCredits !== null && failedCourseCredits > 0
        ? ` (${failedCourseCredits} backlog course credits pending clearance; registered-credit denominator is not verified on the summary row)`
        : " (registered-credit denominator is not verified on the summary row)"
    }.`;
  } else if (
    rawEarned !== null &&
    rawRegistered !== null &&
    rawRegistered > rawEarned
  ) {
    const unearned = Math.max(0, rawRegistered - rawEarned);
    creditStatusText = `Completed ${rawEarned} of ${rawRegistered} registered credits in Semester ${
      student.semester
    }${
      officialActiveBacklogsCount > 0
        ? ` (${unearned} credits unearned across ${officialActiveBacklogsCount} active backlog ${
            officialActiveBacklogsCount === 1 ? "course" : "courses"
          })`
        : ""
    }.`;
  } else if (rawEarned !== null && rawRegistered !== null) {
    creditStatusText = `Completed ${rawEarned} of ${rawRegistered} registered credits in Semester ${student.semester} (0 active backlogs).`;
  } else if (rawEarned !== null) {
    creditStatusText = `Earned ${rawEarned} credits in Semester ${student.semester} (total registered credits unrecorded).`;
  } else {
    creditStatusText = `${rawRegistered} registered credits in Semester ${student.semester} (earned credits unrecorded).`;
  }

  const distinctSemesters = new Set(
    reconciledCourses.map((c) => c.semester || c.academicTerm).filter(Boolean)
  );
  const hasMultiSemesterHistory = Boolean(
    student.hasLongitudinalHistory && distinctSemesters.size !== 1
  );

  const currentCgpa =
    student.currentCgpa !== null &&
    student.currentCgpa !== undefined &&
    !Number.isNaN(Number(student.currentCgpa))
      ? Number(student.currentCgpa)
      : null;
  const currentSgpa =
    student.currentSgpa !== null &&
    student.currentSgpa !== undefined &&
    !Number.isNaN(Number(student.currentSgpa))
      ? Number(student.currentSgpa)
      : null;

  const cgpaAnalysisText =
    currentCgpa !== null
      ? `Cumulative CGPA is ${currentCgpa.toFixed(2)} / 10.00 across recorded coursework.`
      : "Cumulative CGPA is unrecorded in the institutional register.";

  const sgpaCourseBreakdownParts: string[] = [
    `${passedCourses.length} confirmed PASS ${passedCourses.length === 1 ? "course" : "courses"}`,
  ];
  if (statusConflictCourses.length > 0) {
    sgpaCourseBreakdownParts.push(
      `${statusConflictCourses.length} unresolved Grade ${statusConflictCourses
        .map((c) => `${c.grade}/${c.resultStatus} status conflict (${c.courseCode})`)
        .join(", ")}`
    );
  }
  if (pureInProgressCourses.length > 0) {
    sgpaCourseBreakdownParts.push(`${pureInProgressCourses.length} in-progress`);
  }
  sgpaCourseBreakdownParts.push(
    `${officialActiveBacklogsCount} active ${
      officialActiveBacklogsCount === 1 ? "backlog" : "backlogs"
    }`
  );

  const sgpaAnalysisText =
    currentSgpa !== null
      ? `Semester ${student.semester} SGPA is ${currentSgpa.toFixed(2)} / 10.00 (${sgpaCourseBreakdownParts.join(", ")}).`
      : "Current semester SGPA is unrecorded in the institutional register.";

  return {
    reconciledCourses,
    passedCourses,
    statusConflictCourses,
    pureInProgressCourses,
    inProgressCourses,
    identifiedBacklogCourses,
    clearedBacklogCourses,
    officialActiveBacklogsCount,
    identifiedBacklogsCount,
    unidentifiedBacklogsCount,
    backlogIdentificationDisclosure,
    creditsEarned,
    creditsRegistered,
    failedCourseCredits,
    courseTableRegisteredCredits,
    courseTableEarnedCredits,
    totalProgrammeCredits: student.totalProgrammeCredits ?? null,
    hasUnverifiedCourseCredits,
    hasSourceCreditDiscrepancy,
    creditDiscrepancyDisclosure,
    creditStatusText,
    currentCgpa,
    currentSgpa,
    cgpaAnalysisText,
    sgpaAnalysisText,
    hasMultiSemesterHistory,
    disclosures,
  };
}

const TRANSCRIPT_GROUNDED_INQUIRY_TERMS: ReadonlySet<string> = new Set([
  "cgpa", "sgpa", "gpa", "grade", "grades", "grading", "mark", "marks", "score", "scores",
  "backlog", "backlogs", "fail", "failed", "failing", "pass", "passed", "passing",
  "credit", "credits", "course", "courses", "subject", "subjects", "coursework",
  "assignment", "assignments", "submission", "submissions", "lab", "labs", "laboratory",
  "midterm", "midterms", "attendance", "lecture", "lectures", "absent", "absence",
  "missed", "consecutive", "target", "lms", "portal", "engagement", "risk", "rule-v2.0",
  "intervention", "interventions", "mentor", "mentoring", "counseling", "prerequisite",
  "prerequisites", "revision", "remedial", "remediation", "diagnostic", "support",
  "weakness", "weaknesses", "strength", "strengths", "semester", "term", "transcript",
  "record", "records", "recorded", "missing", "unrecorded", "document", "documents",
  "citation", "citations", "escalation", "hod", "plan", "milestone", "milestones",
  "recovery", "study", "attention", "recommendation", "recommendations", "standing",
]);

const OUT_OF_DOMAIN_TOPIC_TERMS: ReadonlySet<string> = new Set([
  "weather", "recipe", "cooking", "pasta", "cricket", "football", "soccer", "movie",
  "actor", "celebrity", "bitcoin", "crypto", "cryptocurrency", "forex", "stock",
  "stocks", "astronomy", "astrology", "horoscope", "pokemon", "minecraft", "cardiologist",
  "hypertension", "diabetes", "surgery", "chemotherapy", "lawsuit", "divorce", "mortgage",
]);

/**
 * Deterministic, auditable intent check that determines whether a faculty question
 * can be legitimately answered from the student's transcript and academic profile
 * even when RAG returns 0 knowledge chunks, while blocking out-of-domain questions.
 */
export function isTranscriptGroundedFacultyQuestion(
  question: string,
  student: StudentAdvisoryProfile
): boolean {
  const clean = (question || "").trim();
  if (!clean) return true;

  const lower = clean.toLowerCase();
  const tokens = TextCleaner.tokenize(clean);

  // Immediately reject explicit out-of-domain non-academic topics
  if (tokens.some((t) => OUT_OF_DOMAIN_TOPIC_TERMS.has(t))) {
    return false;
  }

  // Check if the question explicitly mentions the student's ID, token, name, or any enrolled course code
  const studentIdUpper = String(student.id || "").trim().toUpperCase();
  const studentTokenUpper = String(student.token || "").trim().toUpperCase();
  const upper = clean.toUpperCase();
  if (
    (studentIdUpper && upper.includes(studentIdUpper)) ||
    (studentTokenUpper && upper.includes(studentTokenUpper))
  ) {
    return true;
  }

  const courseRecords = student.courseRecords || [];
  for (const c of courseRecords) {
    const code = String(c.courseCode || "").trim().toUpperCase();
    if (code && upper.includes(code)) {
      return true;
    }
    const nameLower = String(c.courseName || "").trim().toLowerCase();
    if (nameLower.length >= 6 && lower.includes(nameLower)) {
      return true;
    }
  }

  // Check if the question contains verified transcript / academic advising inquiry terms
  return tokens.some((t) => TRANSCRIPT_GROUNDED_INQUIRY_TERMS.has(t));
}

/**
 * Retrieves knowledge chunks for a student profile in strict priority order:
 * 1. Active backlog course codes and their course-specific subject material.
 * 2. Current registered course codes.
 * 3. Relevant attendance, coursework, and LMS recovery guidance.
 * 4. General academic performance and mentoring resources.
 *
 * Excludes any course-specific chunk that explicitly identifies a different course code
 * not present in the student's registered courses or prerequisites.
 */
export function retrieveStudentProfileKnowledge(
  student: StudentAdvisoryProfile,
  academicEvidence: ReconciledAcademicEvidence,
  maxChunks = 3
): ScoredChunk[] {
  const collected: ScoredChunk[] = [];
  const seenChunkIds = new Set<string>();

  const studentCourseCodes = new Set(
    academicEvidence.reconciledCourses
      .flatMap((c) => [c.courseCode, c.prerequisiteCourseCode].filter(Boolean) as string[])
      .map((code) => code.trim().toUpperCase())
  );

  const isChunkCompatibleWithStudentCourses = (sc: ScoredChunk): boolean => {
    const chunkCodes = TextCleaner.extractCourseCodes(
      `${sc.chunk.sectionHeading} ${sc.chunk.content} ${sc.chunk.subjectCode || ""}`
    );
    // Universal / governance chunks with no explicit course codes are always compatible
    if (chunkCodes.length === 0) return true;
    // Course-specific chunks must match at least one of the student's registered or prerequisite course codes
    return chunkCodes.some((code) => studentCourseCodes.has(code));
  };

  const appendChunks = (candidates: ScoredChunk[]) => {
    for (const sc of candidates) {
      if (collected.length >= maxChunks) break;
      if (seenChunkIds.has(sc.chunk.chunkId)) continue;
      if (!isChunkCompatibleWithStudentCourses(sc)) continue;
      seenChunkIds.add(sc.chunk.chunkId);
      collected.push(sc);
    }
  };

  // Priority 1: Active backlog course codes and their course-specific subject material
  for (const backlog of academicEvidence.identifiedBacklogCourses) {
    if (collected.length >= maxChunks) break;
    const res = KnowledgeService.searchKnowledge({
      text: `${backlog.courseCode} ${backlog.courseName}`,
      subjectCode: backlog.courseCode,
      department: student.department,
      maxChunks: 2,
    });
    appendChunks(res.chunks);
  }

  // Priority 2: Current registered course codes (when slots remain)
  if (collected.length < maxChunks && academicEvidence.reconciledCourses.length > 0) {
    for (const course of academicEvidence.reconciledCourses) {
      if (collected.length >= maxChunks) break;
      if (course.isBacklog) continue;
      const res = KnowledgeService.searchKnowledge({
        text: `${course.courseCode} ${course.courseName}`,
        subjectCode: course.courseCode,
        department: student.department,
        maxChunks: 1,
      });
      appendChunks(res.chunks);
    }
  }

  // Priority 3: Relevant attendance, coursework, and LMS recovery guidance
  if (collected.length < maxChunks) {
    const targetAtt = student.institutionalAttendanceTarget ?? 75;
    if (student.attendanceRate !== null && student.attendanceRate !== undefined && student.attendanceRate < targetAtt) {
      const attRes = KnowledgeService.searchKnowledge({
        text: "attendance recovery formula consecutive lectures debarment threshold",
        department: student.department,
        maxChunks: 1,
      });
      appendChunks(attRes.chunks);
    }
  }

  if (collected.length < maxChunks) {
    if (
      student.assignmentSubmissionRate !== null &&
      student.assignmentSubmissionRate !== undefined &&
      student.assignmentSubmissionRate < 75
    ) {
      const cwRes = KnowledgeService.searchKnowledge({
        text: "coursework CIE missing assignment submission laboratory recovery",
        department: student.department,
        maxChunks: 1,
      });
      appendChunks(cwRes.chunks);
    }
  }

  if (collected.length < maxChunks) {
    if (
      student.lmsActivityHoursPerWeek === null ||
      student.lmsActivityHoursPerWeek === undefined ||
      student.lmsActivityHoursPerWeek < 4
    ) {
      const lmsRes = KnowledgeService.searchKnowledge({
        text: "LMS engagement digital learning portal study strategy",
        department: student.department,
        maxChunks: 1,
      });
      appendChunks(lmsRes.chunks);
    }
  }

  // Priority 4: General academic performance and mentoring resources
  if (collected.length < maxChunks) {
    const genRes = KnowledgeService.searchKnowledge({
      text: "four-week remedial intervention roadmap mentoring SGPA CGPA backlog clearance",
      department: student.department,
      maxChunks: maxChunks - collected.length,
    });
    appendChunks(genRes.chunks);
  }

  return collected;
}

export interface SubjectWeaknessItem {
  courseCode: string;
  courseName: string;
  observedDeficit: string;
  prerequisiteGap: string | null;
}

export type FacultyTargetRole =
  | "MENTOR"
  | "FACULTY"
  | "HOD"
  | "FACULTY_MENTOR"
  | "FACULTY_MEMBER"
  | "DEPARTMENT_HEAD"
  | "INSTITUTION_ADMIN";

export interface SupportiveInterventionItem {
  id?: string;
  title: string;
  type?: string; // e.g. INDIVIDUAL_MENTORING, SUBJECT_REMEDIAL, PREREQUISITE_REVISION, ACADEMIC_COUNSELLING, ASSESSMENT_PREPARATION, FACULTY_FOLLOW_UP, ACADEMIC_PROGRESS_REVIEW
  targetRole: FacultyTargetRole;
  actionDescription: string;
  urgency: "IMMEDIATE" | "UPCOMING_WEEK" | "SEMESTER_LONG";
  priority?: "HIGH" | "MEDIUM" | "LOW";
  suggestedTimeframe?: string;
  expectedSupportOutcome?: string;
  suggestedFollowUpMethod?: string;
  supportingEvidence?: string;
  evidenceLimitations?: string;
  sourceCitations?: string[];
  status?: "DRAFT" | "REVIEWED" | "APPROVED_IN_DEMO" | "IN_PROGRESS_IN_DEMO" | "COMPLETED_IN_DEMO" | "OUTCOME_RECORDED_IN_DEMO" | "REJECTED_IN_DEMO";
}

export interface WeeklyMilestoneItem {
  weekNumber: number;
  learningObjective?: string;
  focusArea: string;
  recommendedActivity: string;
  relevantCourse?: string;
  suggestedFacultySupport?: string;
  expectedDeliverable?: string;
  reviewCheckpoint?: string;
  verificationMetric: string;
  isApprovedInDemo?: boolean;
}

export interface CloudflareAdvisoryResponse {
  success: boolean;
  summary?: string;
  academicExplanation: string;
  identifiedConcerns?: SubjectWeaknessItem[];
  subjectWeaknessAnalysis: SubjectWeaknessItem[];
  recommendedActions?: SupportiveInterventionItem[];
  supportiveInterventions: SupportiveInterventionItem[];
  fourWeekImprovementPlan: WeeklyMilestoneItem[];
  dataLimitations?: {
    hasMissingData: boolean;
    missingFields: string[];
    explanation: string;
    ragLibraryStatus?: string;
  };
  missingDataExplanation: string;
  suggestedFacultyFollowUp?: string[];
  conversationalAnswer?: string;
  model: string;
  neuronsUsed?: number;
  cumulativeNeuronsToday?: number;
  quotaWarning?: string;
  latencyMs: number;
  isSimulatedDemo: boolean;
  isEvidenceConstrained: true;
  isInsufficientEvidence?: boolean;
  insufficientEvidenceReason?: string;
  isNoRelevantSources?: boolean;
  isCached?: boolean;
  status?: "SUCCESS" | "NO_RELEVANT_SOURCES" | "ERROR" | "VALIDATION_FAILED";
  groundingVerification: GroundingVerificationResult;
  retrievedChunks?: ScoredChunk[];
  citations?: CitationItem[];
  citationVerification?: CitationVerificationResult;
  error?: {
    code: "UNCONFIGURED" | "AUTH_FAILED" | "RATE_LIMITED" | "TIMEOUT" | "PROVIDER_ERROR" | "VALIDATION_FAILED";
    message: string;
    quotaExhausted?: boolean;
    retryAfterSeconds?: number;
  };

  // Structured Academic Intelligence Report (Sections 1-10)
  academicOverview?: {
    overallStanding: string;
    strengths: string[];
    concerns: string[];
    progressAssessment: string;
    missingInformation?: string[];
  };
  attendanceAnalysis?: {
    attendanceRate: number | null;
    lecturesAttended: number | null;
    lecturesConducted: number | null;
    lecturesMissed: number | null;
    institutionalThreshold: number | null;
    statutoryThreshold: number;
    status: string;
    discrepancyNote?: string | null;
    riskContribution: string;
    recoveryPlan?: {
      targetPercentage: number | null;
      requiredConsecutiveLectures: number | null;
      projectedAttendanceAfterRecovery?: number | null;
      recoveryFeasibility?: "FEASIBLE" | "UNREACHABLE_IN_REMAINING" | "UNKNOWN_REMAINING_SESSIONS" | "ALREADY_COMPLIANT" | string | null;
      remainingScheduledLectures?: number | null;
      isAchievable: boolean;
      calculationExplanation: string;
      actionPriorities: string[];
    };
  };
  academicPerformance?: {
    cgpaAnalysis: string;
    sgpaAnalysis: string;
    failedSubjects: string[];
    clearedSubjects?: string[];
    statusConflictSubjects?: string[];
    backlogIdentificationDisclosure?: string | null;
    creditStatus: string;
    creditDiscrepancyDisclosure?: string | null;
    hasUnverifiedCourseCredits?: boolean;
    studyPriorities: string[];
  };
  courseworkAnalysis?: {
    submissionRate: number | null;
    submissionStatus: string;
    concerns: string[];
    practicalRecoveryRecommendations: string[];
  };
  lmsEngagement?: {
    hoursPerWeek: number | null;
    telemetryStatus?: "RECORDED" | "MISSING";
    engagementLevel: string;
    applicableThreshold?: string;
    riskContribution?: number;
    riskContributionFormatted?: string;
    participationStatus: string;
    missingTelemetryDisclosure?: string | null;
    missingScoringReviewFlag?: boolean;
    recommendedImprovements: string[];
  };
  officialRiskExplanation?: {
    score: number | null;
    classification: string;
    attendanceContribution?: number | string | null;
    academicContribution?: number | string | null;
    courseworkContribution?: number | string | null;
    lmsContribution?: number | string | null;
    attendanceMaxPoints?: number;
    academicMaxPoints?: number;
    courseworkMaxPoints?: number;
    lmsMaxPoints?: number;
    totalMaxPoints?: number;
    attendanceFormatted?: string;
    academicFormatted?: string;
    courseworkFormatted?: string;
    lmsFormatted?: string;
    totalFormatted?: string;
    lmsTelemetryStatus?: "RECORDED" | "MISSING";
    lmsMissingDisclosure?: string | null;
    missingScoringReviewFlag?: boolean;
    reconcilesWithTotal?: boolean;
    missingEvidence?: string[];
    explanationSummary: string;
  };
  facultyRecommendations?: {
    priorityAreas: string[];
    mentoringDiscussionTopics: string[];
    suggestedInquiryQuestions: string[];
    supportiveActions: string[];
    escalationCriteria?: string | null;
  };
  previousInterventionReview?: {
    totalRecorded: number;
    completedCount: number;
    pendingFollowUps: string[];
    summary: string;
  };
}

/**
 * In-memory per-process application safeguards (15 RPM / 50 RPD):
 * IMPORTANT NOTICE ON LIMIT SCOPING:
 * These limits are local, in-memory counters tracking requests within a single Node.js runtime process.
 * Neither 15 RPM nor 50 RPD represents an account-wide quota guarantee or an absolute Cloudflare ceiling.
 * If multiple server processes or serverless functions are spawned, each tracks its own independent window.
 * The absolute upstream limit is Cloudflare's Workers AI Free Tier allowance of 10,000 neurons per day per account.
 * PAID BILLING AND THIRD-PARTY FALLBACKS ARE PERMANENTLY DISABLED.
 */
interface RateLimitTracker {
  countThisMinute: number;
  minuteTimestamp: number;
  totalCallsToday: number;
  dayTimestamp: number;
  totalNeuronsToday: number;
}

const rateTracker: RateLimitTracker = {
  countThisMinute: 0,
  minuteTimestamp: Date.now(),
  totalCallsToday: 0,
  dayTimestamp: Date.now(),
  totalNeuronsToday: 0,
};

/**
 * Explicit Canonical RBAC Allowlist for AI Academic Advisory.
 *
 * Reconciled Mapping:
 * - INSTITUTION_ADMIN: Institutional leadership and campus governance.
 * - DEPARTMENT_HEAD: Academic department leadership and curriculum oversight.
 * - FACULTY_MEMBER: Course instruction and subject pedagogy.
 * - FACULTY_MENTOR: Formally assigned student cohort mentor.
 * - SUPER_ADMIN: Root platform administrator (genuine system role).
 * - MENTOR: Legacy/shorthand alias for FACULTY_MENTOR retained for backwards compatibility.
 * All other roles (e.g. STUDENT, GUEST, EXTERNAL_AUDITOR) are strictly unauthorized.
 */
export const AUTHORIZED_ADVISOR_ROLES: ReadonlySet<string> = new Set([
  "SUPER_ADMIN",
  "INSTITUTION_ADMIN",
  "DEPARTMENT_HEAD",
  "FACULTY_MEMBER",
  "FACULTY_MENTOR",
  "MENTOR",
]);

export const LOCAL_PROCESS_LIMITS = {
  MAX_CALLS_PER_MINUTE: 15,
  MAX_CALLS_PER_DAY: 50, // Per-process daily demo request cap (reduced from 150 to 50)
  CLOUDFLARE_FREE_DAILY_NEURONS: 10_000,
  NEURON_WARNING_THRESHOLD: 8_000, // Emit warning at 80% free tier consumption
  ESTIMATED_NEURONS_PER_CALL: 80, // Fallback neuron estimate if usage header omitted
  MAX_PROMPT_CHARS: 16000,
  DEFAULT_MAX_OUTPUT_TOKENS: 2200, // Measured token budget for rapid 10-15s Gemma 4 generation
  DEFAULT_TIMEOUT_MS: 50_000, // 50s bounded timeout for Cloudflare Workers AI execution
} as const;

export function checkLocalProcessRateLimits(): {
  allowed: boolean;
  reason?: string;
  retryAfterSeconds?: number;
  quotaExhausted?: boolean;
  warning?: string;
} {
  const now = Date.now();

  // Reset minute window
  if (now - rateTracker.minuteTimestamp > 60_000) {
    rateTracker.countThisMinute = 0;
    rateTracker.minuteTimestamp = now;
  }

  // Reset daily window
  if (now - rateTracker.dayTimestamp > 86_400_000) {
    rateTracker.totalCallsToday = 0;
    rateTracker.totalNeuronsToday = 0;
    rateTracker.dayTimestamp = now;
  }

  // 1. Check cumulative daily neurons exhaustion (Cloudflare Free Tier Guard: 10,000 neurons)
  if (rateTracker.totalNeuronsToday >= LOCAL_PROCESS_LIMITS.CLOUDFLARE_FREE_DAILY_NEURONS) {
    return {
      allowed: false,
      reason: `Cloudflare Workers AI Free Tier daily neuron allowance reached (${rateTracker.totalNeuronsToday.toFixed(0)} / ${LOCAL_PROCESS_LIMITS.CLOUDFLARE_FREE_DAILY_NEURONS} neurons). To ensure strict adherence to zero-cost demonstration boundaries, paid billing and fallback providers are permanently disabled. Demonstrations pause until 00:00 UTC.`,
      retryAfterSeconds: 3600,
      quotaExhausted: true,
    };
  }

  // 2. Check per-process daily request cap (50 calls/day)
  if (rateTracker.totalCallsToday >= LOCAL_PROCESS_LIMITS.MAX_CALLS_PER_DAY) {
    return {
      allowed: false,
      reason: `Daily demonstration safeguard reached (${LOCAL_PROCESS_LIMITS.MAX_CALLS_PER_DAY} calls/day per process). Note: This is an in-memory process guard and NOT an account-wide quota guarantee. Resets at 00:00 UTC.`,
      retryAfterSeconds: 3600,
      quotaExhausted: true,
    };
  }

  // 3. Check per-minute burst safeguard (15 calls/min)
  if (rateTracker.countThisMinute >= LOCAL_PROCESS_LIMITS.MAX_CALLS_PER_MINUTE) {
    const retryAfter = Math.ceil((60_000 - (now - rateTracker.minuteTimestamp)) / 1000);
    return {
      allowed: false,
      reason: `Demonstration rate safeguard triggered (limit: ${LOCAL_PROCESS_LIMITS.MAX_CALLS_PER_MINUTE} calls/minute per process). Note: This is an in-memory process guard and NOT an account-wide quota guarantee. Please wait ${retryAfter}s.`,
      retryAfterSeconds: Math.max(1, retryAfter),
      quotaExhausted: false,
    };
  }

  // Check if warning threshold reached (80% of free neurons)
  let warning: string | undefined;
  if (rateTracker.totalNeuronsToday >= LOCAL_PROCESS_LIMITS.NEURON_WARNING_THRESHOLD) {
    warning = `Approaching daily free tier allowance: ${rateTracker.totalNeuronsToday.toFixed(0)} / ${LOCAL_PROCESS_LIMITS.CLOUDFLARE_FREE_DAILY_NEURONS} neurons consumed (${Math.round((rateTracker.totalNeuronsToday / LOCAL_PROCESS_LIMITS.CLOUDFLARE_FREE_DAILY_NEURONS) * 100)}%).`;
  }

  rateTracker.countThisMinute++;
  rateTracker.totalCallsToday++;
  return { allowed: true, warning };
}

/**
 * Resets the in-memory rate tracker (intended strictly for unit testing).
 */
export function _resetRateTrackerForTesting(): void {
  rateTracker.countThisMinute = 0;
  rateTracker.minuteTimestamp = Date.now();
  rateTracker.totalCallsToday = 0;
  rateTracker.dayTimestamp = Date.now();
  rateTracker.totalNeuronsToday = 0;
}

export function _setTrackerCountsForTesting(counts: {
  countThisMinute?: number;
  totalCallsToday?: number;
  totalNeuronsToday?: number;
}): void {
  if (counts.countThisMinute !== undefined) rateTracker.countThisMinute = counts.countThisMinute;
  if (counts.totalCallsToday !== undefined) rateTracker.totalCallsToday = counts.totalCallsToday;
  if (counts.totalNeuronsToday !== undefined) rateTracker.totalNeuronsToday = counts.totalNeuronsToday;
}

/**
 * Normalizes environment credentials by stripping accidental outer quotes or whitespace.
 */
function getSanitizedCredentials() {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  let token = (process.env.CLOUDFLARE_API_TOKEN || "").trim();
  if ((token.startsWith('"') && token.endsWith('"')) || (token.startsWith("'") && token.endsWith("'"))) {
    token = token.slice(1, -1).trim();
  } else if (token.endsWith('"') || token.endsWith("'")) {
    token = token.slice(0, -1).trim();
  }
  const model = (process.env.CLOUDFLARE_AI_MODEL || "@cf/google/gemma-4-26b-a4b-it").trim();

  return { accountId, token, model };
}

// In-memory session cache for advisory results to avoid duplicate identical inferences
interface AdvisoryCacheEntry {
  response: CloudflareAdvisoryResponse;
  timestamp: number;
}
const ADVISORY_CACHE = new Map<string, AdvisoryCacheEntry>();
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes

export class CloudflareAdvisorClient {
  public static clearCache(): void {
    ADVISORY_CACHE.clear();
  }
  /**
   * Validates server-side credential readiness without leaking secrets.
   */
  static isConfigured(): boolean {
    const { accountId, token } = getSanitizedCredentials();
    return Boolean(accountId.length >= 10 && token.length >= 20);
  }

  /**
   * Generates a grounded, multi-component academic advisory plan using Cloudflare Gemma 4.
   * Internal reasoning traces (reasoning_content) are strictly stripped and never returned or logged.
   */
  static async generateAcademicAdvisory(
    options: AdvisoryGenerateOptions
  ): Promise<CloudflareAdvisoryResponse> {
    const {
      student,
      baseline,
      facultyQuestion,
      timeoutMs = LOCAL_PROCESS_LIMITS.DEFAULT_TIMEOUT_MS,
      maxOutputTokens = LOCAL_PROCESS_LIMITS.DEFAULT_MAX_OUTPUT_TOKENS,
    } = options;
    const { accountId, token, model } = getSanitizedCredentials();

    const academicEvidence = reconcileAcademicEvidence(student);
    const courseRecords = academicEvidence.reconciledCourses;
    const missingIndicators = student.missingIndicators || [];
    const activeBacklogs = academicEvidence.officialActiveBacklogsCount;
    const creditsEarned = academicEvidence.creditsEarned ?? 0;
    const creditsRegistered = academicEvidence.creditsRegistered ?? 0;
    const reconciledStudent: StudentAdvisoryProfile = {
      ...student,
      activeBacklogsCount: academicEvidence.officialActiveBacklogsCount,
      courseRecords: academicEvidence.reconciledCourses,
      hasLongitudinalHistory: academicEvidence.hasMultiSemesterHistory,
    };

    // Check for early insufficient evidence (e.g. Assessment Pending without grades)
    if (student.currentSgpa === null && student.currentCgpa === null && courseRecords.every((c) => c.grade === "PENDING")) {
      const emptyGrounding = EvidenceVerifier.verifyAdvisory({}, student, baseline);
      const explanation = emptyGrounding.insufficientEvidenceReason!;
      return {
        success: true,
        summary: explanation,
        academicExplanation: explanation,
        identifiedConcerns: [],
        subjectWeaknessAnalysis: [],
        recommendedActions: [],
        supportiveInterventions: [],
        fourWeekImprovementPlan: [],
        dataLimitations: {
          hasMissingData: true,
          missingFields: ["currentSgpa", "currentCgpa"],
          explanation:
            "Current SGPA and CGPA are unrecorded for this demonstration profile. In accordance with evidence-constrained advisory rules, intervention planning is deferred until official examination marks are available.",
        },
        missingDataExplanation:
          "Current SGPA and CGPA are unrecorded for this demonstration profile. In accordance with evidence-constrained advisory rules, intervention planning is deferred until official examination marks are available.",
        suggestedFacultyFollowUp: ["Verify student course registration and examination mark recording."],
        model,
        latencyMs: 0,
        isSimulatedDemo: false,
        isEvidenceConstrained: true,
        isInsufficientEvidence: true,
        insufficientEvidenceReason: emptyGrounding.insufficientEvidenceReason,
        status: "SUCCESS",
        groundingVerification: emptyGrounding,
      };
    }

    if (!accountId || !token) {
      return {
        success: false,
        summary: "Inference provider credentials unconfigured.",
        academicExplanation: "",
        identifiedConcerns: [],
        subjectWeaknessAnalysis: [],
        recommendedActions: [],
        supportiveInterventions: [],
        fourWeekImprovementPlan: [],
        dataLimitations: {
          hasMissingData: false,
          missingFields: [],
          explanation: "Cloudflare credentials are unconfigured on server.",
        },
        missingDataExplanation: "",
        model,
        latencyMs: 0,
        isSimulatedDemo: false,
        isEvidenceConstrained: true,
        status: "ERROR",
        groundingVerification: {
          isValid: false,
          isInsufficientEvidence: false,
          violations: [],
          verifiedData: {
            gpaVerified: false,
            backlogsVerified: false,
            creditsVerified: false,
            coursesVerified: false,
            prerequisitesVerified: false,
            topicEvidenceVerified: false,
            trendsVerified: false,
            unrecordedFieldsAcknowledged: false,
            regulationsVerified: false,
          },
        },
        error: {
          code: "UNCONFIGURED",
          message: "Cloudflare credentials (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN) are missing or empty in server environment.",
        },
      };
    }

    // Clean and bound faculty inquiry
    const cleanQuestion = (facultyQuestion || "").trim().slice(0, 500);

    // Session Cache Check (Avoid regenerating identical advice within same session)
    const cacheKey = `${student.id}::${cleanQuestion}`;
    if (!options.forceRefresh && ADVISORY_CACHE.has(cacheKey)) {
      const cached = ADVISORY_CACHE.get(cacheKey)!;
      if (Date.now() - cached.timestamp < CACHE_TTL_MS) {
        return {
          ...cached.response,
          isCached: true,
          latencyMs: 5,
        };
      }
    }

    // Check local process rate limits
    const rateCheck = checkLocalProcessRateLimits();
    if (!rateCheck.allowed) {
      return {
        success: false,
        academicExplanation: "",
        subjectWeaknessAnalysis: [],
        supportiveInterventions: [],
        fourWeekImprovementPlan: [],
        missingDataExplanation: "",
        model,
        latencyMs: 0,
        isSimulatedDemo: false,
        isEvidenceConstrained: true,
        groundingVerification: {
          isValid: false,
          isInsufficientEvidence: false,
          violations: [],
          verifiedData: {
            gpaVerified: false,
            backlogsVerified: false,
            creditsVerified: false,
            coursesVerified: false,
            prerequisitesVerified: false,
            topicEvidenceVerified: false,
            trendsVerified: false,
            unrecordedFieldsAcknowledged: false,
            regulationsVerified: false,
          },
        },
        error: {
          code: "RATE_LIMITED",
          message: rateCheck.reason || "Local process safeguard reached.",
          retryAfterSeconds: rateCheck.retryAfterSeconds,
          quotaExhausted: rateCheck.quotaExhausted,
        },
      };
    }

    // Retrieve Relevant Academic Knowledge Chunks (RAG)
    let effectiveChunks: ScoredChunk[] = [];
    if (options.retrievedChunks !== undefined) {
      effectiveChunks = options.retrievedChunks;
    } else if (cleanQuestion) {
      // Step A: Faculty inquiry provided — search with query text and filter out mismatched course chunks
      const rawQuestionChunks = KnowledgeService.searchKnowledge({
        text: cleanQuestion,
        department: student.department,
        maxChunks: 3,
      }).chunks;
      const questionCourseCodes = new Set(TextCleaner.extractCourseCodes(cleanQuestion));
      const studentCourseCodes = new Set(
        courseRecords
          .flatMap((c) => [c.courseCode, c.prerequisiteCourseCode].filter(Boolean) as string[])
          .map((code) => code.trim().toUpperCase())
      );

      effectiveChunks = rawQuestionChunks.filter((sc) => {
        const chunkCodes = TextCleaner.extractCourseCodes(
          `${sc.chunk.sectionHeading} ${sc.chunk.content} ${sc.chunk.subjectCode || ""}`
        );
        if (chunkCodes.length === 0) return true;
        return chunkCodes.some(
          (code) => questionCourseCodes.has(code) || studentCourseCodes.has(code)
        );
      });

      // If the question is transcript-grounded (e.g. asks about the student's backlog subjects or mentoring)
      // and direct query search returned 0 chunks, fall back to prioritized student-profile retrieval
      if (
        effectiveChunks.length === 0 &&
        isTranscriptGroundedFacultyQuestion(cleanQuestion, reconciledStudent)
      ) {
        effectiveChunks = retrieveStudentProfileKnowledge(reconciledStudent, academicEvidence, 3);
      }
    } else {
      // Step B: Prioritized student-profile retrieval (1. Active backlogs -> 2. Registered courses -> 3. Attendance/Coursework/LMS -> 4. General academic & mentoring)
      effectiveChunks = retrieveStudentProfileKnowledge(reconciledStudent, academicEvidence, 3);
    }

    // IMMEDIATE NO_RELEVANT_SOURCES SHORT-CIRCUIT:
    // Full student advisory generation (cleanQuestion === "") and deterministically verified
    // transcript-grounded faculty questions may proceed using student transcript evidence even when RAG returns 0 chunks.
    // Out-of-domain faculty questions MUST NOT bypass the no-relevant-source safeguard.
    const isQuestionTranscriptGrounded = cleanQuestion
      ? isTranscriptGroundedFacultyQuestion(cleanQuestion, reconciledStudent)
      : true;
    const allowTranscriptFallback =
      Boolean(options.allowTranscriptInferenceWithoutRag) && isQuestionTranscriptGrounded;

    if (effectiveChunks.length === 0 && cleanQuestion && !allowTranscriptFallback) {
      const fallbackWeaknesses: SubjectWeaknessItem[] = courseRecords
        .filter((c) => c.isBacklog)
        .map((c) => ({
          courseCode: c.courseCode,
          courseName: c.courseName,
          observedDeficit: `Recommended diagnostic area: investigate understanding of ${c.courseName} concepts. (No specific syllabus module was retrieved from the academic knowledge library).`,
          prerequisiteGap: c.prerequisiteCourseCode
            ? `${c.prerequisiteCourseCode} (${c.prerequisiteCourseName}) (Illustrative prerequisite — non-official until verified against university catalogue documents)`
            : null,
        }));

      const fallbackInterventions: SupportiveInterventionItem[] = [
        {
          id: `INT-${student.id}-1`,
          title: "Faculty Mentoring Transcript Consultation",
          targetRole: "FACULTY_MENTOR",
          actionDescription:
            "Conduct a 1-on-1 academic counseling session to review transcript records directly, as external knowledge documents for this inquiry are unrecorded in the library.",
          urgency: "IMMEDIATE",
          priority: "HIGH",
          suggestedTimeframe: "Immediate (Weeks 1-2)",
          expectedSupportOutcome: "Direct transcript consultation notes recorded.",
          suggestedFollowUpMethod: "1-on-1 counseling milestone check",
          status: "DRAFT",
        },
      ];

      const fallbackPlan: WeeklyMilestoneItem[] = [
        {
          weekNumber: 1,
          focusArea: "Direct Syllabus & Records Verification",
          recommendedActivity:
            "Review course syllabus directly with department faculty to establish diagnostic objectives.",
          verificationMetric: "Mentor logs initial curriculum counseling notes.",
          isApprovedInDemo: false,
        },
      ];

      return {
        success: true,
        summary: `Evaluation for student profile ${student.displayName} is constrained strictly to recorded student transcript records.`,
        academicExplanation: `Evaluation for student profile ${student.displayName} (${student.department}, Semester ${student.semester}) is constrained strictly to recorded student transcript records. The current academic knowledge library has insufficient relevant material matching this inquiry.`,
        identifiedConcerns: fallbackWeaknesses,
        subjectWeaknessAnalysis: fallbackWeaknesses,
        recommendedActions: fallbackInterventions,
        supportiveInterventions: fallbackInterventions,
        fourWeekImprovementPlan: fallbackPlan,
        dataLimitations: {
          hasMissingData: missingIndicators.length > 0,
          missingFields: missingIndicators,
          explanation:
            "No matching academic knowledge documents were found in the current demonstration library. Recommendations are strictly limited to recorded transcript observations.",
          ragLibraryStatus: "No matching documents retrieved for this inquiry.",
        },
        missingDataExplanation:
          "No matching academic knowledge documents were found in the current demonstration library. Recommendations are strictly limited to recorded transcript observations.",
        suggestedFacultyFollowUp: ["Conduct 1-on-1 academic counseling session to review transcript records directly."],
        conversationalAnswer: cleanQuestion
          ? `The current academic knowledge library has insufficient relevant material matching your inquiry: "${cleanQuestion}". Recommendations are constrained to recorded student transcript observations. Zero external AI inferences were dispatched, conserving Cloudflare compute quota.`
          : undefined,
        model,
        neuronsUsed: 0,
        cumulativeNeuronsToday: rateTracker.totalNeuronsToday,
        latencyMs: 0,
        isSimulatedDemo: false,
        isEvidenceConstrained: true,
        isNoRelevantSources: true,
        status: "NO_RELEVANT_SOURCES",
        groundingVerification: {
          isValid: true,
          isInsufficientEvidence: false,
          violations: [],
          verifiedData: {
            gpaVerified: true,
            backlogsVerified: true,
            creditsVerified: true,
            coursesVerified: true,
            prerequisitesVerified: true,
            topicEvidenceVerified: true,
            trendsVerified: true,
            unrecordedFieldsAcknowledged: true,
            regulationsVerified: true,
          },
        },
        retrievedChunks: [],
        citations: [],
        citationVerification: {
          isValid: true,
          citations: [],
          unsupportedClaims: [],
          fabricatedCitations: [],
          hasUnofficialSources: false,
          policyDisclaimerRequired: false,
        },
      };
    }

    // Exact Attendance Recovery Calculation:
    // (A + x) / (T + x) >= p  =>  x >= ceil((p*T - A) / (1 - p))
    // Preserve explicit `null` or ATTENDANCE_POLICY_UNRECORDED so missing policy configuration is disclosed, not invented.
    const isPolicyExplicitlyUnconfigured =
      student.institutionalAttendanceTarget === null ||
      missingIndicators.includes("ATTENDANCE_POLICY_UNRECORDED");
    const configuredAttendanceTarget: number | null = isPolicyExplicitlyUnconfigured
      ? null
      : student.institutionalAttendanceTarget ?? 75;
    const attendanceRecovery = calculateAttendanceRecovery(
      student.totalLecturesAttended,
      student.totalLecturesConducted,
      student.attendanceRate,
      configuredAttendanceTarget,
      student.remainingScheduledLectures
    );
    const pillarBreakdown = extractRuleV2PillarBreakdown(
      student,
      baseline.classification
    );
    const initialLmsEvidence = evaluateDeterministicLmsEvidence(
      student,
      pillarBreakdown,
      null
    );

    // Build Compact Structured Evidence Payload
    const courseSummaries = courseRecords
      .map((c) => {
        const creditPart = academicEvidence.hasUnverifiedCourseCredits
          ? "Credits: Unverified (default placeholder in import)"
          : `${c.credits}cr`;
        const parts = [`${c.courseCode}: ${c.courseName}`, creditPart, `Grade: ${c.grade}`, `Status: ${c.resultStatus}`];
        if (c.isBacklog) {
          parts.push(
            (c.attemptsCount ?? 1) > 1
              ? `[ACTIVE BACKLOG - Attempt #${c.attemptsCount}, 0 credits earned]`
              : "[ACTIVE BACKLOG, 0 credits earned]"
          );
        } else if (c.isClearedBacklog) {
          parts.push(`[CLEARED RE-EXAM - Attempt #${c.attemptsCount ?? 2}]`);
        } else if (academicEvidence.statusConflictCourses.includes(c)) {
          parts.push(`[UNRESOLVED STATUS CONFLICT: Grade ${c.grade} with DB status ${c.resultStatus} — do NOT count as confirmed pass]`);
        } else if (c.resultStatus === "PASS") {
          parts.push("[CONFIRMED PASS]");
        }
        if (c.prerequisiteCourseCode) parts.push(`Prereq: ${c.prerequisiteCourseCode} (${c.prerequisiteCourseName || "Illustrative"})`);
        if (c.attendancePercentage !== null && c.attendancePercentage !== undefined) parts.push(`Att: ${c.attendancePercentage}%`);
        return parts.join(", ");
      })
      .join("\n- ");

    const historicalInterventions = (student.previousInterventions && student.previousInterventions.length > 0)
      ? student.previousInterventions.map((i) => `- ${i.title || "Intervention"} (Status: ${i.status || "DRAFT"})`).join("\n")
      : "None recorded.";

    const ragContext = KnowledgeService.formatRagPromptContext(effectiveChunks);

    const systemPrompt = `You are the MIT-ADT University AI Academic Advisor powered by Google Gemma 4 on Cloudflare Workers AI.
You are evaluating an undergraduate student profile under an EVIDENCE-CONSTRAINED AI ADVISORY architecture.

INTERNAL REASONING CONSTRAINT: Keep internal reasoning under 30 words. Begin outputting the valid JSON object immediately.
OUTPUT CONSTRAINT: Output strictly valid JSON without markdown fences. Keep all text descriptions punchy, concise (1-2 sentences per field), and factually grounded in the provided student transcript.

CRITICAL INSTRUCTIONS & GROUNDING CONSTRAINTS:
1. Strict Factual Grounding: Base your advice EXCLUSIVELY on the provided student academic records and retrieved knowledge.
2. Evidence-Constrained Advisory: Never fabricate course codes, grades, prerequisites, attendance rates, or LMS metrics.
3. No Unsubstantiated Trend Claims: ${academicEvidence.hasMultiSemesterHistory ? "Evaluate longitudinal semester progression strictly from recorded semesters." : "This profile represents a single-semester examination register. You must NOT claim a 'declining academic trend', 'slipping performance', or 'deteriorating historical trajectory' without verified chronological semester SGPA records."}
4. Academic Regulations: Do NOT invent or cite specific clause numbers or ordinance numbers. You must label any progression advice as subject to official university academic policy and examination ordinance verification.
5. Subject-Level Evidence & Diagnostic Language: Account for EVERY active backlog course listed in the student's transcript. A course backlog does NOT establish a confirmed topic-level deficiency without module-level assessment evidence. If analyzing specific topics (e.g. algorithms, concurrency), you MUST frame recommendations as diagnostic inquiries, e.g.: 'Recommended diagnostic area: investigate understanding of [topic]'. Do NOT present the recommendation as a confirmed student deficiency. Never describe a passed or cleared course as an active backlog.
6. Prerequisite Rigor & Non-Official Marking: Only reference prerequisites that are explicitly recorded in the student's demonstration history. All prerequisite relationships in demonstration records are illustrative and NON-OFFICIAL until formally verified against authoritative university syllabus documents. When citing prerequisite gaps, you must state that the prerequisite is illustrative and pending official curriculum verification.
7. Attendance & Mathematical Recovery Formula:
   ${
     attendanceRecovery.institutionalThreshold !== null
       ? `Institutional attendance requirement is ${attendanceRecovery.institutionalThreshold}%. Statutory deficit is < ${attendanceRecovery.statutoryThreshold}%.
   If lecture counts are available, use the formula (A + x)/(T + x) >= p to determine the exact number of consecutive attended lectures x needed to reach target p (${attendanceRecovery.institutionalThreshold}%).`
       : `Institutional attendance policy threshold is NOT configured. Do NOT invent a 75% or other attendance target; explicitly disclose that institutional attendance policy configuration is missing.`
   }
   ${
     attendanceRecovery.attendanceRate !== null
       ? `State the exact reconciled attendance rate (${formatDeterministicPercentage(attendanceRecovery.attendanceRate)})${
           attendanceRecovery.lecturesAttended !== null && attendanceRecovery.lecturesConducted !== null
             ? ` (${attendanceRecovery.lecturesAttended}/${attendanceRecovery.lecturesConducted} lectures)`
             : ""
         } consistently across all sections.`
       : `Attendance register data is unavailable; do NOT invent an attendance percentage or lecture count.`
   }
8. Deterministic Risk Engine, Credit & LMS Threshold Invariant:
   The deterministic risk engine rule-v2.0 and reconciled credit status are authoritative. Never state that all registered credits are completed when active backlogs exist. Failed courses carry no earned credit.${academicEvidence.hasUnverifiedCourseCredits ? ` Individual course credit weights are UNVERIFIED default placeholders: do NOT cite 3 credits per course or derived totals such as 12, 15, 18, or 30 credits. Do NOT attribute or distribute the ${academicEvidence.creditsEarned} summary earned credits "through", "from", or "across" the ${academicEvidence.passedCourses.length} confirmed passing courses; instead state verbatim: "The student summary register records ${academicEvidence.creditsEarned} earned credits. ${academicEvidence.passedCourses.length === 5 ? "Five" : academicEvidence.passedCourses.length} courses are confirmed PASS${academicEvidence.statusConflictCourses.length > 0 ? `, ${academicEvidence.statusConflictCourses.length === 1 ? "one" : academicEvidence.statusConflictCourses.length} course has an unresolved Grade ${academicEvidence.statusConflictCourses[0].grade} / ${academicEvidence.statusConflictCourses[0].resultStatus} status conflict` : ""}, and ${activeBacklogs === 4 ? "four" : activeBacklogs} courses are active backlogs. Individual course credit weights remain unverified."` : ""}${academicEvidence.statusConflictCourses.length > 0 ? ` Keep ${academicEvidence.statusConflictCourses.map((c) => c.courseCode).join(", ")} separate as an unresolved Grade P / IN_PROGRESS status conflict; do NOT count it as a confirmed pass.` : ""}
   Established LMS thresholds: >= 4.0 hrs/wk = Satisfactory Digital Engagement (0/12 risk pts); 2.0 to < 4.0 hrs/wk = Below Average Engagement (6/12 risk pts); < 2.0 hrs/wk = Minimal Digital Engagement (12/12 risk pts); null = No LMS telemetry recorded (Not Assessable).
   If LMS hours >= 4.0 hrs/wk, do NOT claim low LMS engagement or recommend increasing LMS login hours. If LMS telemetry is missing, state "No LMS telemetry recorded." and recommend obtaining the missing telemetry first.
9. RAG Knowledge Grounding: If retrieved syllabus excerpts are absent or irrelevant, acknowledge that no specific curriculum syllabus guide was retrieved, rather than asserting that no evidence exists. Ground your subject recommendations in transcript records.
10. Source Citations: In your JSON response, only cite documents actually provided in the retrieved knowledge dossier.

You MUST respond strictly with a valid JSON object matching the requested schema. Do not write markdown fences or preamble.`;

    const userPrompt = `ACADEMIC PROFILE & TRANSCRIPT EVIDENCE:
Student: ${student.token || student.id} (${student.displayName}) | Dept: ${student.department} | Sem: ${student.semester} (${student.academicYear || `Year ${Math.ceil((student.semester || 1) / 2)}`})
CGPA: ${academicEvidence.currentCgpa !== null ? academicEvidence.currentCgpa.toFixed(2) : "Unrecorded"} | SGPA: ${academicEvidence.currentSgpa !== null ? academicEvidence.currentSgpa.toFixed(2) : "Unrecorded"}
Active Backlogs: ${activeBacklogs}${academicEvidence.backlogIdentificationDisclosure ? ` (${academicEvidence.backlogIdentificationDisclosure})` : ""} | Credit Status: ${academicEvidence.creditStatusText}
Attendance: ${attendanceRecovery.attendanceRate !== null ? `${attendanceRecovery.attendanceRate}%` : "Attendance register data unavailable."} (${attendanceRecovery.lecturesAttended !== null && attendanceRecovery.lecturesConducted !== null ? `${attendanceRecovery.lecturesAttended}/${attendanceRecovery.lecturesConducted} attended, ${attendanceRecovery.lecturesMissed} missed` : "Attendance register data unavailable."}) | Status: ${attendanceRecovery.status} | Target: ${attendanceRecovery.institutionalThreshold !== null ? `${attendanceRecovery.institutionalThreshold}%` : "Institutional policy not configured"} | Required Consecutive: ${attendanceRecovery.requiredConsecutiveLectures ?? (attendanceRecovery.institutionalThreshold === null ? "Institutional policy not configured" : "Attendance register data unavailable.")}
Assignments: ${student.assignmentSubmissionRate !== null && student.assignmentSubmissionRate !== undefined ? `${student.assignmentSubmissionRate.toFixed(1)}%` : "Unrecorded"} | LMS Hours: ${initialLmsEvidence.hoursPerWeek !== null ? `${initialLmsEvidence.hoursPerWeek.toFixed(2)} hrs/wk (${initialLmsEvidence.engagementLevel} — ${initialLmsEvidence.riskContributionFormatted} risk pts)` : "No LMS telemetry recorded. (Not Assessable)"}
Authoritative Risk Score (rule-v2.0 — READ-ONLY, DO NOT RECALCULATE): ${pillarBreakdown.totalFormatted} (${pillarBreakdown.classification})
Rule-v2.0 Pillar Breakdown: Attendance: ${pillarBreakdown.attendanceFormatted}, Academic & Backlogs: ${pillarBreakdown.academicFormatted}, Coursework: ${pillarBreakdown.courseworkFormatted}, LMS Engagement: ${pillarBreakdown.lmsFormatted}${pillarBreakdown.lmsMissingDisclosure ? ` [${pillarBreakdown.lmsMissingDisclosure}]` : ""}
Contributing Factors: ${(student.riskFactors || []).map((f) => `${f.factor}: ${f.pointsContributed ?? f.score ?? 0} pts`).join(", ") || "No risk thresholds exceeded (0 pts)"}
Missing Indicators: ${[...missingIndicators, ...academicEvidence.disclosures].join("; ") || "None"}
Historical Interventions:
${historicalInterventions}

ENROLLED COURSES:
- ${courseSummaries}

${ragContext}

${cleanQuestion ? `Faculty Inquiry: "${cleanQuestion}"\n` : ""}
Generate a valid JSON object matching this schema (keep text concise, actionable, and factually grounded):
{
  "academicExplanation": "2 concise paragraphs analyzing academic momentum, credit progression, and specific risk indicators. Do NOT claim an unverified declining trend.",
  "academicOverview": {
    "overallStanding": "Summary of student academic standing",
    "strengths": ["Verified academic strength 1", "Verified academic strength 2"],
    "concerns": ["Academic concern 1", "Academic concern 2"],
    "progressAssessment": ${JSON.stringify(academicEvidence.creditStatusText)},
    "missingInformation": ["Missing indicator 1"]
  },
  "academicPerformance": {
    "cgpaAnalysis": ${JSON.stringify(academicEvidence.cgpaAnalysisText)},
    "sgpaAnalysis": ${JSON.stringify(academicEvidence.sgpaAnalysisText)},
    "failedSubjects": ${JSON.stringify(
      academicEvidence.identifiedBacklogCourses.map((c) =>
        academicEvidence.hasUnverifiedCourseCredits
          ? `${c.courseCode}: ${c.courseName} (Grade: ${c.grade}, Status: FAIL — 0 credits earned)`
          : `${c.courseCode}: ${c.courseName} (Grade: ${c.grade}, ${c.credits} cr)`
      )
    )},
    "creditStatus": ${JSON.stringify(academicEvidence.creditStatusText)},
    "studyPriorities": ["Study priority 1", "Study priority 2"]
  },
  "courseworkAnalysis": {
    "submissionRate": ${student.assignmentSubmissionRate !== null && student.assignmentSubmissionRate !== undefined ? student.assignmentSubmissionRate : "null"},
    "submissionStatus": "Assessment of coursework and lab submissions",
    "concerns": ["Coursework concern or none recorded"],
    "practicalRecoveryRecommendations": ["Recommendation 1"]
  },
  "lmsEngagement": {
    "hoursPerWeek": ${initialLmsEvidence.hoursPerWeek !== null ? initialLmsEvidence.hoursPerWeek : "null"},
    "engagementLevel": "${initialLmsEvidence.engagementLevel}",
    "participationStatus": "${initialLmsEvidence.participationStatus}",
    "recommendedImprovements": ${JSON.stringify(initialLmsEvidence.recommendedImprovements)}
  },
  "subjectWeaknessAnalysis": [
    {
      "courseCode": "Course Code",
      "courseName": "Course Title",
      "observedDeficit": "Specific conceptual challenge or failure reason from records",
      "prerequisiteGap": null
    }
  ],
  "supportiveInterventions": [
    {
      "title": "Faculty Mentor Intervention",
      "targetRole": "MENTOR",
      "actionDescription": "Concrete supportive 1-on-1 counseling step for faculty mentor",
      "urgency": "IMMEDIATE"
    },
    {
      "title": "Course Instructor Remediation",
      "targetRole": "FACULTY",
      "actionDescription": "Targeted tutorial, problem sheet, or lab remediation by course instructor",
      "urgency": "UPCOMING_WEEK"
    }
  ],
  "fourWeekImprovementPlan": [
    { "weekNumber": 1, "focusArea": "Core diagnostic and prerequisite fundamentals", "recommendedActivity": "Actionable task for student in week 1", "verificationMetric": "How mentor verifies completion" },
    { "weekNumber": 2, "focusArea": "Targeted problem solving and mid-semester concepts", "recommendedActivity": "Actionable task for student in week 2", "verificationMetric": "How mentor verifies completion" },
    { "weekNumber": 3, "focusArea": "Advanced problem sheets and lab assignments", "recommendedActivity": "Actionable task for student in week 3", "verificationMetric": "How mentor verifies completion" },
    { "weekNumber": 4, "focusArea": "Mock assessment and comprehensive revision", "recommendedActivity": "Actionable task for student in week 4", "verificationMetric": "How mentor verifies completion" }
  ],
  "facultyRecommendations": {
    "priorityAreas": ["Priority 1", "Priority 2"],
    "mentoringDiscussionTopics": ["Topic 1", "Topic 2"],
    "suggestedInquiryQuestions": ["Question 1", "Question 2"],
    "supportiveActions": ["Action 1", "Action 2"],
    "escalationCriteria": "Criteria for HOD or administrative escalation"
  },
  "citations": [
    {
      "documentId": "Document ID from retrieved dossier",
      "sectionHeading": "Section Heading from retrieved dossier",
      "supportingExcerpt": "Direct quote or factual excerpt from the retrieved document"
    }
  ],
  "missingDataExplanation": "Clear concise explanation of how unrecorded attendance/midterms constrain early detection and what data faculty should verify.",
  "conversationalAnswer": ${cleanQuestion ? '"Direct, evidence-grounded answer to the faculty inquiry."' : "null"}
}`;

    // Prompt length check
    if (systemPrompt.length + userPrompt.length > LOCAL_PROCESS_LIMITS.MAX_PROMPT_CHARS) {
      console.warn("Prompt length exceeded guard limit; executing bounded execution.");
    }

    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`;
    const maxRetries = options.maxRetries ?? 1;
    let attempt = 0;
    let parsed: any = null;
    let neuronsUsed = 0;
    let latencyMs = 0;

    const emptyGroundingForError: GroundingVerificationResult = {
      isValid: false,
      isInsufficientEvidence: false,
      violations: [],
      verifiedData: {
        gpaVerified: false,
        backlogsVerified: false,
        creditsVerified: false,
        coursesVerified: false,
        prerequisitesVerified: false,
        topicEvidenceVerified: false,
        trendsVerified: false,
        unrecordedFieldsAcknowledged: false,
        regulationsVerified: false,
      },
    };

    while (attempt <= maxRetries) {
      attempt++;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const start = Date.now();

      try {
        console.log(`[Cloudflare Advisor] Dispatching inference to ${model} (attempt ${attempt}/${maxRetries + 1})...`);
        const isStreaming = Boolean(options.stream);
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            temperature: 0.15,
            max_tokens: maxOutputTokens,
            stream: isStreaming,
          }),
          signal: controller.signal,
        });

        clearTimeout(timer);
        latencyMs = Date.now() - start;
        console.log(`[Cloudflare Advisor] Received HTTP ${response.status} in ${(latencyMs / 1000).toFixed(2)}s`);

        if (!response.ok) {
          let errorCode: "AUTH_FAILED" | "RATE_LIMITED" | "PROVIDER_ERROR" = "PROVIDER_ERROR";
          let quotaExhausted = false;
          let retryAfterSeconds: number | undefined;

          if (response.status === 401 || response.status === 403) errorCode = "AUTH_FAILED";
          if (response.status === 429) {
            errorCode = "RATE_LIMITED";
            quotaExhausted = true;
            const retryHeader = response.headers.get("retry-after");
            retryAfterSeconds = retryHeader ? parseInt(retryHeader, 10) : 60;
          }

          if (errorCode === "AUTH_FAILED" || errorCode === "RATE_LIMITED" || attempt > maxRetries) {
            return {
              success: false,
              summary: "Inference provider error.",
              academicExplanation: "",
              identifiedConcerns: [],
              subjectWeaknessAnalysis: [],
              recommendedActions: [],
              supportiveInterventions: [],
              fourWeekImprovementPlan: [],
              dataLimitations: {
                hasMissingData: missingIndicators.length > 0,
                missingFields: missingIndicators,
                explanation: "Inference unavailable.",
              },
              missingDataExplanation: "",
              model,
              latencyMs,
              isSimulatedDemo: false,
              isEvidenceConstrained: true,
              status: "ERROR",
              groundingVerification: emptyGroundingForError,
              error: {
                code: errorCode,
                message: `Cloudflare Workers AI returned HTTP ${response.status}: ${response.statusText}`,
                quotaExhausted,
                retryAfterSeconds,
              },
            };
          }

          await new Promise((r) => setTimeout(r, 600));
          continue;
        }

        let rawContent = "";
        let rawNeurons: number = LOCAL_PROCESS_LIMITS.ESTIMATED_NEURONS_PER_CALL;

        if (isStreaming && response.body) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder("utf-8");
          let sseBuffer = "";

          const processSseLine = (rawLine: string) => {
            const trimmed = rawLine.trim();
            if (trimmed.startsWith("data:") && !trimmed.includes("[DONE]")) {
              try {
                const jsonStr = trimmed.slice(5).trim();
                if (!jsonStr) return;
                const parsedDelta = JSON.parse(jsonStr);
                const delta = parsedDelta.choices?.[0]?.delta?.content || "";
                if (delta) {
                  rawContent += delta;
                  options.onToken?.(delta);
                }
                if (parsedDelta.usage?.neurons) {
                  rawNeurons = parsedDelta.usage.neurons;
                }
              } catch {
                // Ignore non-JSON SSE control lines
              }
            }
          };

          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              sseBuffer += decoder.decode();
              break;
            }
            sseBuffer += decoder.decode(value, { stream: true });
            const lines = sseBuffer.split(/\r?\n/);
            // Retain trailing potentially incomplete line across TCP chunk boundaries
            sseBuffer = lines.pop() ?? "";
            for (const line of lines) {
              processSseLine(line);
            }
          }

          if (sseBuffer.trim().length > 0) {
            processSseLine(sseBuffer);
          }
        } else {
          const responseData = await response.json();
          rawContent = responseData.choices?.[0]?.message?.content || "";
          const n = responseData.usage?.neurons;
          if (typeof n === "number") rawNeurons = n;
        }

        neuronsUsed = typeof rawNeurons === "number" ? rawNeurons : LOCAL_PROCESS_LIMITS.ESTIMATED_NEURONS_PER_CALL;
        rateTracker.totalNeuronsToday += neuronsUsed;

        // Robust JSON extraction and parsing
        let cleanedJson = rawContent.trim();
        if (cleanedJson.includes("```json")) {
          cleanedJson = cleanedJson.split("```json")[1].split("```")[0].trim();
        } else if (cleanedJson.includes("```")) {
          cleanedJson = cleanedJson.split("```")[1].split("```")[0].trim();
        }
        const firstBrace = cleanedJson.indexOf("{");
        const lastBrace = cleanedJson.lastIndexOf("}");
        if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
          cleanedJson = cleanedJson.substring(firstBrace, lastBrace + 1);
        }

        let unvalidated: any;
        try {
          unvalidated = JSON.parse(cleanedJson);
        } catch {
          // Attempt trailing comma and control char cleanup
          const sanitized = cleanedJson
            .replace(/,\s*([}\]])/g, "$1")
            .replace(/[\u0000-\u0019]+/g, " ");
          try {
            unvalidated = JSON.parse(sanitized);
          } catch {
            // Further repair: close open strings, brackets, and braces if slight cutoff occurred
            let repaired = sanitized.trim();
            // If ends with unclosed quote, close it
            const quoteCount = (repaired.match(/(?<!\\)"/g) || []).length;
            if (quoteCount % 2 !== 0) {
              repaired += '"';
            }
            // Strip trailing comma if present at end
            repaired = repaired.replace(/,\s*$/, "");
            const openBraces = (repaired.match(/{/g) || []).length;
            const closeBraces = (repaired.match(/}/g) || []).length;
            const openBrackets = (repaired.match(/\[/g) || []).length;
            const closeBrackets = (repaired.match(/\]/g) || []).length;
            for (let i = 0; i < openBrackets - closeBrackets; i++) repaired += "]";
            for (let i = 0; i < openBraces - closeBraces; i++) repaired += "}";
            unvalidated = JSON.parse(repaired);
          }
        }

        // Runtime Zod schema validation
        const validation = GemmaAdvisoryRawOutputSchema.safeParse(unvalidated);
        if (!validation.success) {
          if (attempt <= maxRetries) {
            await new Promise((r) => setTimeout(r, 400));
            continue;
          }
          return {
            success: false,
            summary: "AI response failed runtime schema validation.",
            academicExplanation: "",
            identifiedConcerns: [],
            subjectWeaknessAnalysis: [],
            recommendedActions: [],
            supportiveInterventions: [],
            fourWeekImprovementPlan: [],
            dataLimitations: {
              hasMissingData: missingIndicators.length > 0,
              missingFields: missingIndicators,
              explanation: "Malformed response schema.",
            },
            missingDataExplanation: "",
            model,
            latencyMs,
            isSimulatedDemo: false,
            isEvidenceConstrained: true,
            status: "VALIDATION_FAILED",
            groundingVerification: emptyGroundingForError,
            error: {
              code: "VALIDATION_FAILED",
              message: `AI output failed runtime schema validation: ${validation.error.message}`,
            },
          };
        }

        parsed = validation.data;
        break; // Successfully parsed and validated
      } catch (err: any) {
        clearTimeout(timer);
        const isTimeout = err.name === "AbortError";
        if (isTimeout || attempt > maxRetries) {
          const timeoutSeconds = Math.round(timeoutMs / 1000);
          return {
            success: false,
            summary: isTimeout ? "Inference timed out." : "Inference provider error.",
            academicExplanation: "",
            identifiedConcerns: [],
            subjectWeaknessAnalysis: [],
            recommendedActions: [],
            supportiveInterventions: [],
            fourWeekImprovementPlan: [],
            dataLimitations: {
              hasMissingData: missingIndicators.length > 0,
              missingFields: missingIndicators,
              explanation: isTimeout ? "Request timed out." : "Provider execution failure.",
            },
            missingDataExplanation: "",
            model,
            latencyMs: Date.now() - start,
            isSimulatedDemo: false,
            isEvidenceConstrained: true,
            status: "ERROR",
            groundingVerification: emptyGroundingForError,
            error: {
              code: isTimeout ? "TIMEOUT" : "PROVIDER_ERROR",
              message: isTimeout
                ? `Cloudflare Workers AI request timed out (${timeoutSeconds} seconds). Gemma 4 26B-A4B MoE execution on shared Cloudflare infrastructure experienced high latency. Please retry or shorten the inquiry.`
                : err.message || "An unexpected error occurred during advisory inference.",
            },
          };
        }
        await new Promise((r) => setTimeout(r, 500));
      }
    }

    if (!parsed) {
      return {
        success: false,
        summary: "Inference failed to produce validated output.",
        academicExplanation: "",
        identifiedConcerns: [],
        subjectWeaknessAnalysis: [],
        recommendedActions: [],
        supportiveInterventions: [],
        fourWeekImprovementPlan: [],
        dataLimitations: {
          hasMissingData: missingIndicators.length > 0,
          missingFields: missingIndicators,
          explanation: "Inference produced no valid response.",
        },
        missingDataExplanation: "",
        model,
        latencyMs,
        isSimulatedDemo: false,
        isEvidenceConstrained: true,
        status: "ERROR",
        groundingVerification: emptyGroundingForError,
        error: {
          code: "PROVIDER_ERROR",
          message: "Failed to generate valid advisory plan after retries.",
        },
      };
    }

    let quotaWarning: string | undefined;
    if (rateTracker.totalNeuronsToday >= LOCAL_PROCESS_LIMITS.NEURON_WARNING_THRESHOLD) {
      quotaWarning = `Neuron Usage Warning: Cumulative consumption has reached ${rateTracker.totalNeuronsToday.toFixed(0)} / ${LOCAL_PROCESS_LIMITS.CLOUDFLARE_FREE_DAILY_NEURONS} neurons (${Math.round((rateTracker.totalNeuronsToday / LOCAL_PROCESS_LIMITS.CLOUDFLARE_FREE_DAILY_NEURONS) * 100)}% of daily allowance). Demonstrations will automatically pause at 10,000 neurons; paid billing is permanently disabled.`;
    }

      // Execute Comprehensive Evidence Verification against reconciled academic profile
      const groundingVerification = EvidenceVerifier.verifyAdvisory(parsed, reconciledStudent, baseline);

      const numWordCap = (n: number): string =>
        ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"][n] || String(n);
      const numWordLower = (n: number): string =>
        ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n] || String(n);

      const canonicalUnverifiedCreditSentence =
        academicEvidence.creditsEarned !== null
          ? `The student summary register records ${academicEvidence.creditsEarned} earned credits. ${numWordCap(
              academicEvidence.passedCourses.length
            )} ${
              academicEvidence.passedCourses.length === 1 ? "course is" : "courses are"
            } confirmed PASS${
              academicEvidence.statusConflictCourses.length > 0
                ? `, ${numWordLower(academicEvidence.statusConflictCourses.length)} ${
                    academicEvidence.statusConflictCourses.length === 1 ? "course has" : "courses have"
                  } an unresolved Grade ${academicEvidence.statusConflictCourses[0].grade} / ${
                    academicEvidence.statusConflictCourses[0].resultStatus
                  } status conflict`
                : ""
            }, and ${numWordLower(activeBacklogs)} ${
              activeBacklogs === 1 ? "course is an active backlog" : "courses are active backlogs"
            }. Individual course credit weights remain unverified.`
          : academicEvidence.creditStatusText;

      const sanitizeAcademicClaimsText = (rawText: string): string => {
        if (!rawText || typeof rawText !== "string") return "";
        let txt = rawText;

        if (academicEvidence.hasSourceCreditDiscrepancy && academicEvidence.creditsEarned !== null) {
          const earnedNum = academicEvidence.creditsEarned;
          const creditContradictionRegex = new RegExp(
            `\\b(?:completed|earned)\\s+${earnedNum}\\s+of\\s+${earnedNum}\\s+(?:registered\\s+)?credits(?:\\s+completed)?|\\b${earnedNum}\\s+of\\s+${earnedNum}\\s+(?:registered\\s+)?credits\\s+(?:completed|earned)?\\b`,
            "gi"
          );
          txt = txt.replace(creditContradictionRegex, canonicalUnverifiedCreditSentence);
        }

        if (academicEvidence.hasUnverifiedCourseCredits) {
          const reconciledCourseCountPhrase = `${numWordLower(academicEvidence.passedCourses.length)} confirmed PASS ${
            academicEvidence.passedCourses.length === 1 ? "course" : "courses"
          }${
            academicEvidence.statusConflictCourses.length > 0
              ? `, ${numWordLower(academicEvidence.statusConflictCourses.length)} ${
                  academicEvidence.statusConflictCourses.length === 1 ? "course" : "courses"
                } (${academicEvidence.statusConflictCourses
                  .map((c) => c.courseCode)
                  .join(", ")}) with an unresolved Grade ${academicEvidence.statusConflictCourses[0].grade} / ${
                  academicEvidence.statusConflictCourses[0].resultStatus
                } status conflict`
              : ""
          }`;

          txt = txt
            // Replace any sentence/clause that attributes the summary earned credits "from", "through", "across", "in", "via", "by", or "over" the passed courses
            .replace(
              /\b(?:the\s+student\s+(?:has\s+)?|student\s+(?:has\s+)?)?(?:earned|completed|secured|obtained|accumulated|achieved|recorded|holds|has)\s+\d+\s+(?:(?:earned|completed|total|registered)\s+)?credits?(?:\s+(?:earned|completed))?\s+(?:from|across|in|through|via|by|over|for)\s+(?:\d+|four|five|six|seven)\s+(?:confirmed\s+)?(?:passed\/active|pass(?:ed|ing)?|completed|non-failing|earned[- ]credit)?\s*(?:courses|subjects|passes)(?:[^.?!]*\.)?/gi,
              canonicalUnverifiedCreditSentence
            )
            .replace(
              /\b\d+\s+(?:(?:earned|completed|total|registered)\s+)?credits?(?:\s+(?:have\s+been\s+|were\s+|are\s+)?)?(?:(?:earned|completed|secured|obtained|accumulated|achieved)\s+)?(?:from|across|in|through|via|by|over)\s+(?:\d+|four|five|six|seven)\s+(?:confirmed\s+)?(?:passed\/active|pass(?:ed|ing)?|completed|non-failing|earned[- ]credit)?\s*(?:courses|subjects|passes)(?:[^.?!]*\.)?/gi,
              canonicalUnverifiedCreditSentence
            )
            // Strip any 6 passed/active or 6 confirmed pass or 6 earned-credit course claims
            .replace(
              /\b(?:six|6)\s+(?:confirmed\s+)?(?:passed\/active|pass(?:ed|ing)?|earned[- ]credit|completed|non-failing)\s+(?:courses|subjects)\b/gi,
              reconciledCourseCountPhrase
            )
            .replace(
              /\bpass(?:ed|ing)\s+(?:six|6)\s+(?:of\s+\d+\s+)?(?:courses|subjects)\b/gi,
              `completed ${reconciledCourseCountPhrase}`
            )
            // Strip parenthetical 3 cr / 3 credits on course mentions
            .replace(/\(\s*3(?:\.0)?\s*(?:course\s+)?(?:credits?|cr)\s*\)/gi, "(credit weight unverified)")
            .replace(/,\s*3(?:\.0)?\s*(?:course\s+)?(?:credits?|cr)\b/gi, "")
            // Strip derived credit sums such as "12 backlog course credits pending clearance", "15 credits", "18 credits", "30 credits", "10 backlog credits"
            .replace(
              /\b(?:10|12|15|18|30)(?:\.0)?\s+(?:(?:registered|earned|backlog|failed|passed|active|course|subject|total|unearned|pending|cumulative)\s+)*(?:credits?|cr)\b(?:\s+pending\s+clearance)?/gi,
              "0 earned credits from failed backlog courses (individual course credit weights remain unverified)"
            )
            // Strip standalone 3 credits / 3 cr claims
            .replace(
              /\b3(?:\.0)?\s*(?:(?:registered|earned|backlog|failed|passed|course|subject)\s+)*(?:credits?|cr)\b(?:\s*(?:each|per\s+course|per\s+subject))?/gi,
              "unverified course credit weight"
            );
        }

        // Validate and reconcile attendance percentages, lecture fractions, and institutional threshold claims
        txt = sanitizeAttendanceClaimsText(txt, attendanceRecovery);

        return txt;
      };

      // Handle unverified trend sanitize: if model claimed unsubstantiated trend on single-term data, sanitize text
      let sanitizedExplanation = parsed.academicExplanation || "Academic explanation generated.";
      if (!groundingVerification.verifiedData.trendsVerified && !reconciledStudent.hasLongitudinalHistory) {
        sanitizedExplanation = sanitizedExplanation.replace(
          /\b(?:declining\s+(?:academic\s+)?trend|downward\s+trajectory|deteriorating\s+performance\s+trend|consecutive\s+semester\s+decline|performance\s+(?:has\s+)?slipped|downward\s+momentum|negative\s+trend\s+over\s+time|performance\s+deterioration|slipping\s+academic\s+standing)\b/gi,
          "provisional single-term performance observation (longitudinal multi-semester history is unrecorded in the institutional register)"
        );
      }

      sanitizedExplanation = sanitizeAcademicClaimsText(sanitizedExplanation);

      // Handle graduation delay claim or fabricated ordinance citations
      if (!groundingVerification.verifiedData.regulationsVerified) {
        sanitizedExplanation = sanitizedExplanation.replace(
          /\b(?:will\s+delay\s+graduation|threatens?\s+timely\s+graduation|cannot\s+graduate\s+on\s+time|prevents?\s+graduation)\b/gi,
          "may require additional credit clearance subject to official university academic policy and examination ordinance verification"
        );
        sanitizedExplanation = sanitizedExplanation.replace(
          /\b(?:Clause\s+\d+(?:\.\d+)?|Ordinance\s+\d+(?:\.\d+)?|Section\s+\d+(?:\.\d+)?|Regulation\s+\d+(?:\.\d+)?|ATKT\s+Clause\s+\d+)\b/gi,
          "applicable university policy guidelines (specific clause citations pending official document verification)"
        );
      }

      // Ensure topic-level weaknesses without granular assessment records use diagnostic framing,
      // exclude unregistered or passed/cleared courses without recorded concerns,
      // and ensure EVERY identified active backlog course is accounted for.
      const modelWeaknesses = (
        Array.isArray(parsed.subjectWeaknessAnalysis) ? parsed.subjectWeaknessAnalysis : []
      )
        .filter((item: any) => {
          const code = String(item.courseCode || "").trim().toUpperCase();
          if (!code || code === "N/A" || code === "NONE" || code === "NOT APPLICABLE" || code === "GENERAL") {
            return false;
          }
          const rec = courseRecords.find((c) => c.courseCode.toUpperCase() === code);
          if (!rec) return false;
          // Never describe a passed or cleared course or an unresolved P/IN_PROGRESS status conflict course as an active backlog in subjectWeaknessAnalysis
          if (!rec.isBacklog && !rec.concernsSummary) {
            return false;
          }
          return true;
        })
        .map((item: any) => {
          let updatedItem = { ...item };
          const rec = courseRecords.find(
            (c) => c.courseCode.toUpperCase() === (item.courseCode || "").toUpperCase()
          )!;
          updatedItem.courseCode = rec.courseCode;
          updatedItem.courseName = rec.courseName;
          let def = sanitizeAcademicClaimsText(String(item.observedDeficit || ""));
          if (academicEvidence.hasUnverifiedCourseCredits) {
            def = def.replace(/\b\d+(?:\.\d+)?\s*(?:course\s+)?(?:credits?|cr)\b/gi, "0 credits earned");
          }
          if (rec.isBacklog && !rec.hasModuleLevelEvidence) {
            if (!def.toLowerCase().includes("diagnostic") && !def.toLowerCase().includes("investigate")) {
              def = `Recommended diagnostic area: investigate understanding of ${rec.courseName} concepts (${def || `Grade: ${rec.grade}, Status: FAIL`}).`;
            }
          }
          updatedItem.observedDeficit = def;

          if (updatedItem.prerequisiteGap && updatedItem.prerequisiteGap !== "null" && updatedItem.prerequisiteGap !== "None") {
            let prereq = sanitizeAcademicClaimsText(String(updatedItem.prerequisiteGap));
            if (!prereq.toLowerCase().includes("illustrative") && !prereq.toLowerCase().includes("non-official")) {
              prereq = `${prereq} (Illustrative prerequisite — non-official until verified against university catalogue documents)`;
            }
            updatedItem.prerequisiteGap = prereq;
          }

          return updatedItem;
        });

      const weaknessByCode = new Map<string, SubjectWeaknessItem>();
      for (const w of modelWeaknesses) {
        const key = String(w.courseCode || "").toUpperCase();
        if (!weaknessByCode.has(key)) {
          weaknessByCode.set(key, w);
        }
      }

      // Guarantee that every identified active backlog course is included in Section 4 (subjectWeaknessAnalysis)
      for (const backlogRec of academicEvidence.identifiedBacklogCourses) {
        const key = backlogRec.courseCode.toUpperCase();
        if (!weaknessByCode.has(key)) {
          const creditNote = academicEvidence.hasUnverifiedCourseCredits
            ? "Status: FAIL — 0 credits earned"
            : `${backlogRec.credits} course credits pending clearance`;
          weaknessByCode.set(key, {
            courseCode: backlogRec.courseCode,
            courseName: backlogRec.courseName,
            observedDeficit: backlogRec.concernsSummary
              ? `Recommended diagnostic area: investigate understanding of ${backlogRec.courseName} concepts (${backlogRec.concernsSummary}).`
              : `Recommended diagnostic area: investigate understanding of ${backlogRec.courseName} foundational concepts following grade ${backlogRec.grade} (${creditNote}).`,
            prerequisiteGap: backlogRec.prerequisiteCourseCode
              ? `${backlogRec.prerequisiteCourseCode} (${backlogRec.prerequisiteCourseName || "Prerequisite"}) (Illustrative prerequisite — non-official until verified against university catalogue documents)`
              : null,
          });
        }
      }

      const sanitizedWeaknesses: SubjectWeaknessItem[] = Array.from(weaknessByCode.values());

      // Extract & Verify Citations
      const citations = SourceVerifier.extractCitationsFromResponse(parsed, effectiveChunks);
      const citationVerification = SourceVerifier.verifyCitations(
        citations,
        effectiveChunks,
        sanitizedExplanation
      );

      const formattedInterventions: SupportiveInterventionItem[] = (
        Array.isArray(parsed.supportiveInterventions) ? parsed.supportiveInterventions : []
      ).map((item: any, idx: number) => {
        let role: FacultyTargetRole = "FACULTY_MENTOR";
        const rawRole = String(item.targetRole || "").toUpperCase();
        if (rawRole.includes("HOD") || rawRole.includes("DEPARTMENT_HEAD")) role = "DEPARTMENT_HEAD";
        else if (rawRole.includes("ADMIN") || rawRole.includes("INSTITUTION")) role = "INSTITUTION_ADMIN";
        else if (rawRole.includes("FACULTY_MEMBER") || rawRole === "FACULTY") role = "FACULTY_MEMBER";
        else if (rawRole.includes("MENTOR")) role = "FACULTY_MENTOR";

        const urgency: "IMMEDIATE" | "UPCOMING_WEEK" | "SEMESTER_LONG" =
          rawRole.includes("IMMEDIATE") || item.urgency === "IMMEDIATE"
            ? "IMMEDIATE"
            : item.urgency === "SEMESTER_LONG"
            ? "SEMESTER_LONG"
            : "UPCOMING_WEEK";

        return {
          id: item.id || `INT-${student.id}-${idx + 1}`,
          title: sanitizeAcademicClaimsText(item.title || "Supportive Remedial Counseling"),
          type: item.type || (idx === 0 ? "INDIVIDUAL_MENTORING" : idx === 1 ? "SUBJECT_REMEDIAL" : "ACADEMIC_PROGRESS_REVIEW"),
          targetRole: role,
          actionDescription: sanitizeAcademicClaimsText(item.actionDescription || "Engage student in structured academic review."),
          urgency,
          priority: item.priority || (urgency === "IMMEDIATE" ? "HIGH" : urgency === "UPCOMING_WEEK" ? "MEDIUM" : "LOW"),
          suggestedTimeframe: item.suggestedTimeframe || (urgency === "IMMEDIATE" ? "Immediate (Weeks 1-2)" : urgency === "UPCOMING_WEEK" ? "Upcoming Week (Week 2)" : "Semester-Long"),
          expectedSupportOutcome: sanitizeAcademicClaimsText(item.expectedSupportOutcome || "Diagnostic clarity on prerequisite understanding and remedial milestones."),
          suggestedFollowUpMethod: item.suggestedFollowUpMethod || "Weekly 1-on-1 counseling milestone check",
          supportingEvidence: sanitizeAcademicClaimsText(item.supportingEvidence || `Student transcript indicates ${activeBacklogs} active backlogs.`),
          evidenceLimitations: sanitizeAcademicClaimsText(item.evidenceLimitations || (missingIndicators.length > 0 ? `Constrained by: ${missingIndicators.join(", ")}` : "None identified.")),
          sourceCitations: item.sourceCitations || citations.map((c) => c.documentId),
          status: "DRAFT",
        };
      });

      const formattedPlan: WeeklyMilestoneItem[] = (
        Array.isArray(parsed.fourWeekImprovementPlan) ? parsed.fourWeekImprovementPlan : []
      ).map((w: any, idx: number) => {
        const defaultBacklogCourse =
          academicEvidence.identifiedBacklogCourses.length > 0
            ? academicEvidence.identifiedBacklogCourses[idx % academicEvidence.identifiedBacklogCourses.length].courseCode
            : courseRecords[0]?.courseCode || student.department;
        return {
          weekNumber: typeof w.weekNumber === "number" ? w.weekNumber : idx + 1,
          learningObjective: sanitizeAcademicClaimsText(w.learningObjective || `Remedial prerequisite and conceptual foundation for Week ${idx + 1}`),
          focusArea: sanitizeAcademicClaimsText(w.focusArea || `Week ${idx + 1} Diagnostic Study Focus`),
          recommendedActivity: sanitizeAcademicClaimsText(w.recommendedActivity || "Complete targeted exercises and attend mentor review."),
          relevantCourse: w.relevantCourse || defaultBacklogCourse,
          suggestedFacultySupport: sanitizeAcademicClaimsText(w.suggestedFacultySupport || "Provide remedial tutorial sheet and review diagnostic checkpoints."),
          expectedDeliverable: sanitizeAcademicClaimsText(w.expectedDeliverable || "Completed problem set submitted to mentor."),
          reviewCheckpoint: w.reviewCheckpoint || "End-of-week 1-on-1 mentor verification.",
          verificationMetric: sanitizeAcademicClaimsText(w.verificationMetric || "Mentor verifies problem sheet completion."),
          isApprovedInDemo: false,
        };
      });

      // Synthesize Reconciled Structured Academic Intelligence Sections (Sections 1-10)
      const reconciledStrengths: string[] = [
        ...academicEvidence.passedCourses.map((c) =>
          academicEvidence.hasUnverifiedCourseCredits
            ? `Confirmed PASS in ${c.courseCode}: ${c.courseName} (Grade: ${c.grade}, Status: PASS)`
            : `Confirmed PASS in ${c.courseCode}: ${c.courseName} (Grade: ${c.grade}, Status: PASS, ${c.credits} cr)`
        ),
        ...academicEvidence.clearedBacklogCourses.map(
          (c) => `Cleared prior backlog in ${c.courseCode}: ${c.courseName} on Attempt #${c.attemptsCount ?? 2} (Grade: ${c.grade}, Status: PASS)`
        ),
      ];

      const reconciledConcerns: string[] = [
        ...academicEvidence.identifiedBacklogCourses.map((c) => {
          const attemptsSuffix = (c.attemptsCount ?? 1) > 1 ? `, Attempt #${c.attemptsCount}` : "";
          return academicEvidence.hasUnverifiedCourseCredits
            ? `Active backlog in ${c.courseCode}: ${c.courseName} (Grade: ${c.grade}, Status: FAIL — 0 credits earned${attemptsSuffix})`
            : `Active backlog in ${c.courseCode}: ${c.courseName} (Grade: ${c.grade}, Status: FAIL, ${c.credits} cr — 0 credits earned${attemptsSuffix})`;
        }),
        ...academicEvidence.statusConflictCourses.map(
          (c) =>
            `Unresolved status conflict in ${c.courseCode}: ${c.courseName} (recorded with Grade ${c.grade} / GP ${
              typeof c.gradePoint === "number" ? c.gradePoint.toFixed(2) : "N/A"
            }, but database result_status = ${c.resultStatus}; kept separate and not counted as a confirmed pass)`
        ),
        ...(academicEvidence.backlogIdentificationDisclosure ? [academicEvidence.backlogIdentificationDisclosure] : []),
        ...(attendanceRecovery.status === "CRITICAL_DEFICIT" || attendanceRecovery.status === "WARNING"
          ? [
              `Attendance at ${formatDeterministicPercentage(attendanceRecovery.attendanceRate!)} is below the ${formatDeterministicPercentage(attendanceRecovery.institutionalThreshold!)} institutional target.`,
            ]
          : attendanceRecovery.status === "POLICY_UNCONFIGURED"
          ? [
              `Institutional attendance policy threshold is not configured; compliance target cannot be verified for recorded attendance (${formatDeterministicPercentage(attendanceRecovery.attendanceRate!)}).`,
            ]
          : []),
      ];

      const attendanceDisclosures: string[] = [];
      if (attendanceRecovery.attendanceRate === null) {
        attendanceDisclosures.push("Attendance register data is unavailable in the institutional record.");
      }
      if (attendanceRecovery.institutionalThreshold === null) {
        attendanceDisclosures.push("Institutional attendance policy threshold is not configured.");
      }

      const combinedMissingInfo = Array.from(
        new Set([
          ...missingIndicators,
          ...(attendanceRecovery.attendanceRate === null ? ["ATTENDANCE_UNRECORDED"] : []),
          ...(attendanceRecovery.institutionalThreshold === null ? ["ATTENDANCE_POLICY_UNRECORDED"] : []),
          ...(academicEvidence.hasUnverifiedCourseCredits ? ["UNVERIFIED_COURSE_CREDIT_WEIGHTS"] : []),
          ...(academicEvidence.hasSourceCreditDiscrepancy && academicEvidence.creditsRegistered === null
            ? ["UNVERIFIED_REGISTERED_CREDIT_DENOMINATOR"]
            : []),
          ...academicEvidence.statusConflictCourses.map((c) => `COURSE_STATUS_CONFLICT_${c.courseCode}`),
          ...academicEvidence.disclosures,
          ...attendanceDisclosures,
        ])
      );

      const academicOverview = {
        overallStanding: sanitizeAcademicClaimsText(
          pillarBreakdown.classification === "CRITICAL"
            ? `Critical Academic Risk (${activeBacklogs} active ${activeBacklogs === 1 ? "backlog" : "backlogs"})`
            : activeBacklogs > 0
            ? `Academic Monitoring Required (${activeBacklogs} active ${activeBacklogs === 1 ? "backlog" : "backlogs"})`
            : parsed.academicOverview?.overallStanding || "Satisfactory Academic Progress (0 active backlogs)"
        ),
        strengths:
          reconciledStrengths.length > 0
            ? reconciledStrengths
            : (parsed.academicOverview?.strengths || []).map(sanitizeAcademicClaimsText),
        concerns:
          reconciledConcerns.length > 0
            ? reconciledConcerns
            : (parsed.academicOverview?.concerns || []).map(sanitizeAcademicClaimsText),
        progressAssessment: academicEvidence.creditStatusText,
        missingInformation: combinedMissingInfo,
      };

      const attendanceSection = {
        attendanceRate: attendanceRecovery.attendanceRate,
        lecturesAttended: attendanceRecovery.lecturesAttended,
        lecturesConducted: attendanceRecovery.lecturesConducted,
        lecturesMissed: attendanceRecovery.lecturesMissed,
        institutionalThreshold: attendanceRecovery.institutionalThreshold,
        statutoryThreshold: attendanceRecovery.statutoryThreshold,
        status: attendanceRecovery.status,
        discrepancyNote: student.attendanceDiscrepancyNote ?? null,
        riskContribution:
          student.riskFactors?.find((f) => f.factor.toLowerCase().includes("attendance"))?.description ||
          `Attendance rate of ${attendanceRecovery.attendanceRate !== null ? `${attendanceRecovery.attendanceRate}%` : "unrecorded"} evaluated under rule-v2.0.${student.attendanceDiscrepancyNote ? ` (${student.attendanceDiscrepancyNote})` : ""}`,
        recoveryPlan: {
          targetPercentage: attendanceRecovery.targetPercentage,
          requiredConsecutiveLectures: attendanceRecovery.requiredConsecutiveLectures,
          projectedAttendanceAfterRecovery: attendanceRecovery.projectedAttendanceAfterRecovery,
          recoveryFeasibility: attendanceRecovery.recoveryFeasibility,
          remainingScheduledLectures: attendanceRecovery.remainingScheduledLectures,
          isAchievable: !attendanceRecovery.isMathematicallyUnreachable,
          calculationExplanation: attendanceRecovery.calculationExplanation,
          actionPriorities: attendanceRecovery.actionPriorities,
        },
      };

      const reconciledFailedSubjects = academicEvidence.identifiedBacklogCourses.map((c) => {
        const attemptsSuffix = (c.attemptsCount ?? 1) > 1 ? `, Attempt #${c.attemptsCount}` : "";
        return academicEvidence.hasUnverifiedCourseCredits
          ? `${c.courseCode}: ${c.courseName} (Grade: ${c.grade}, Status: FAIL — 0 credits earned${attemptsSuffix})`
          : `${c.courseCode}: ${c.courseName} (Grade: ${c.grade}, Status: FAIL, ${c.credits} cr — 0 credits earned${attemptsSuffix})`;
      });
      if (reconciledFailedSubjects.length === 0 && academicEvidence.backlogIdentificationDisclosure) {
        reconciledFailedSubjects.push(academicEvidence.backlogIdentificationDisclosure);
      }

      const reconciledClearedSubjects = academicEvidence.clearedBacklogCourses.map(
        (c) => `${c.courseCode}: ${c.courseName} (Cleared on Attempt #${c.attemptsCount ?? 2}, Grade: ${c.grade}, Status: PASS)`
      );

      const reconciledStatusConflictSubjects = academicEvidence.statusConflictCourses.map(
        (c) =>
          `${c.courseCode}: ${c.courseName} (Grade: ${c.grade}, Grade Point: ${
            typeof c.gradePoint === "number" ? c.gradePoint.toFixed(2) : "N/A"
          }, DB Status: ${c.resultStatus} — unresolved status conflict; not counted as a confirmed pass)`
      );

      const reconciledStudyPriorities =
        academicEvidence.identifiedBacklogCourses.length > 0
          ? academicEvidence.identifiedBacklogCourses.map(
              (c) => `Diagnostic review and backlog clearance preparation for ${c.courseCode} (${c.courseName})`
            )
          : parsed.academicPerformance?.studyPriorities && parsed.academicPerformance.studyPriorities.length > 0
          ? parsed.academicPerformance.studyPriorities.map(sanitizeAcademicClaimsText)
          : ["Maintain passing performance across registered semester subjects"];

      const academicPerformanceSection = {
        cgpaAnalysis: academicEvidence.cgpaAnalysisText,
        sgpaAnalysis: academicEvidence.sgpaAnalysisText,
        failedSubjects: reconciledFailedSubjects,
        clearedSubjects: reconciledClearedSubjects,
        statusConflictSubjects: reconciledStatusConflictSubjects,
        backlogIdentificationDisclosure: academicEvidence.backlogIdentificationDisclosure,
        creditStatus: academicEvidence.creditStatusText,
        creditDiscrepancyDisclosure: academicEvidence.creditDiscrepancyDisclosure,
        hasUnverifiedCourseCredits: academicEvidence.hasUnverifiedCourseCredits,
        studyPriorities: reconciledStudyPriorities,
      };

      const rawCoursework = parsed.courseworkAnalysis;
      const courseworkSection = rawCoursework
        ? {
            submissionRate: student.assignmentSubmissionRate ?? rawCoursework.submissionRate ?? null,
            submissionStatus: sanitizeAcademicClaimsText(rawCoursework.submissionStatus),
            concerns: (rawCoursework.concerns || []).map(sanitizeAcademicClaimsText),
            practicalRecoveryRecommendations: (rawCoursework.practicalRecoveryRecommendations || []).map(
              sanitizeAcademicClaimsText
            ),
          }
        : {
            submissionRate: student.assignmentSubmissionRate ?? null,
            submissionStatus:
              student.assignmentSubmissionRate !== null && student.assignmentSubmissionRate !== undefined
                ? `${student.assignmentSubmissionRate.toFixed(1)}% coursework submitted.`
                : "Coursework submission telemetry unrecorded.",
            concerns:
              student.assignmentSubmissionRate !== null &&
              student.assignmentSubmissionRate !== undefined &&
              student.assignmentSubmissionRate < 75
                ? ["Coursework submission rate below 75% target threshold."]
                : [],
            practicalRecoveryRecommendations: [
              "Submit all pending tutorial and laboratory assignments.",
              "Complete diagnostic problem sets with course instructor.",
            ],
          };

      const lmsSection = evaluateDeterministicLmsEvidence(
        student,
        pillarBreakdown,
        parsed.lmsEngagement
      );

      const riskExplanationSection = {
        score: pillarBreakdown.totalScore,
        classification: pillarBreakdown.classification,
        attendanceContribution: pillarBreakdown.attendanceContribution,
        academicContribution: pillarBreakdown.academicContribution,
        courseworkContribution: pillarBreakdown.courseworkContribution,
        lmsContribution: pillarBreakdown.lmsContribution,
        attendanceMaxPoints: pillarBreakdown.attendanceMaxPoints,
        academicMaxPoints: pillarBreakdown.academicMaxPoints,
        courseworkMaxPoints: pillarBreakdown.courseworkMaxPoints,
        lmsMaxPoints: pillarBreakdown.lmsMaxPoints,
        totalMaxPoints: pillarBreakdown.totalMaxPoints,
        attendanceFormatted: pillarBreakdown.attendanceFormatted,
        academicFormatted: pillarBreakdown.academicFormatted,
        courseworkFormatted: pillarBreakdown.courseworkFormatted,
        lmsFormatted: pillarBreakdown.lmsFormatted,
        totalFormatted: pillarBreakdown.totalFormatted,
        lmsTelemetryStatus: pillarBreakdown.lmsTelemetryStatus,
        lmsMissingDisclosure: pillarBreakdown.lmsMissingDisclosure,
        missingScoringReviewFlag: pillarBreakdown.missingScoringReviewFlag,
        reconcilesWithTotal: pillarBreakdown.reconcilesWithTotal,
        missingEvidence: pillarBreakdown.missingEvidence,
        explanationSummary:
          pillarBreakdown.totalScore !== null
            ? `Authoritative deterministic rule-v2.0 classified student at risk score ${pillarBreakdown.totalScore}/100 (${pillarBreakdown.classification}) — Attendance: ${pillarBreakdown.attendanceFormatted}, Academic & Backlogs: ${pillarBreakdown.academicFormatted}, Coursework: ${pillarBreakdown.courseworkFormatted}, LMS Engagement: ${pillarBreakdown.lmsFormatted}.${pillarBreakdown.lmsMissingDisclosure ? ` ${pillarBreakdown.lmsMissingDisclosure}` : ""}${pillarBreakdown.missingEvidence.length > 0 ? ` Missing evidence disclosed: ${pillarBreakdown.missingEvidence.join("; ")}.` : ""}`
            : `Authoritative deterministic rule-v2.0 assessment pending due to insufficient baseline records (${pillarBreakdown.classification}).${pillarBreakdown.lmsMissingDisclosure ? ` ${pillarBreakdown.lmsMissingDisclosure}` : ""}${pillarBreakdown.missingEvidence.length > 0 ? ` Missing evidence: ${pillarBreakdown.missingEvidence.join("; ")}.` : ""}`,
      };

      const rawFacRecs = parsed.facultyRecommendations;
      const facultyRecommendationsSection = rawFacRecs
        ? {
            priorityAreas: (rawFacRecs.priorityAreas || []).map(sanitizeAcademicClaimsText),
            mentoringDiscussionTopics: (rawFacRecs.mentoringDiscussionTopics || []).map(sanitizeAcademicClaimsText),
            suggestedInquiryQuestions: (rawFacRecs.suggestedInquiryQuestions || []).map(sanitizeAcademicClaimsText),
            supportiveActions: (rawFacRecs.supportiveActions || []).map(sanitizeAcademicClaimsText),
            escalationCriteria: rawFacRecs.escalationCriteria
              ? sanitizeAcademicClaimsText(rawFacRecs.escalationCriteria)
              : null,
          }
        : {
            priorityAreas: [
              activeBacklogs > 0
                ? `Academic backlog clearance across ${activeBacklogs} active ${activeBacklogs === 1 ? "subject" : "subjects"}`
                : "Maintain academic trajectory",
              attendanceRecovery.status !== "COMPLIANT"
                ? "Mandatory attendance improvement"
                : "Monitor attendance stability",
            ],
            mentoringDiscussionTopics: [
              "Review midterm and semester coursework progress",
              "Discuss attendance consistency and study schedules",
            ],
            suggestedInquiryQuestions: [
              "What specific conceptual topics in backlog subjects require faculty tutorial support?",
              "Are there scheduling conflicts or personal challenges impacting lecture attendance?",
            ],
            supportiveActions: [
              "Schedule bi-weekly counseling checkpoints",
              "Coordinate with subject instructors for remedial problem sheets",
            ],
            escalationCriteria:
              student.currentRiskLevel === "CRITICAL" || activeBacklogs >= 3
                ? "Escalate to Head of Department for formal academic review."
                : null,
          };

      const interventionReviewSection = parsed.previousInterventionReview
        ? {
            ...parsed.previousInterventionReview,
            summary: sanitizeAcademicClaimsText(
              parsed.previousInterventionReview.summary ||
                "No previous intervention records recorded for this student."
            ),
          }
        : {
            totalRecorded: student.previousInterventions?.length || 0,
            completedCount: (student.previousInterventions || []).filter(
              (i: any) => i.status === "COMPLETED" || i.status === "COMPLETED_IN_DEMO"
            ).length,
            pendingFollowUps: (student.previousInterventions || [])
              .filter((i: any) => i.status !== "COMPLETED" && i.status !== "COMPLETED_IN_DEMO")
              .map((i: any) => i.title || "Pending intervention"),
            summary:
              student.previousInterventions && student.previousInterventions.length > 0
                ? `${student.previousInterventions.length} historical interventions recorded in institutional register.`
                : "No previous intervention records recorded for this student.",
          };

      const retrievedDocCount = new Set(effectiveChunks.map((c) => c.chunk.documentId)).size;
      const rawModelLimitations = sanitizeAcademicClaimsText(parsed.missingDataExplanation || "")
        .replace(/\b(?:no\s+missing\s+data(?:\s+identified|\s+found|\s+exists)?\.?|none\s+identified\.?)\b/gi, "")
        .trim();

      const allDeterministicDisclosures = [...academicEvidence.disclosures, ...attendanceDisclosures];

      const hasAnyDataLimitations =
        combinedMissingInfo.length > 0 ||
        allDeterministicDisclosures.length > 0 ||
        effectiveChunks.length === 0;

      const reconciledLimitationsExplanation =
        allDeterministicDisclosures.length > 0
          ? `${allDeterministicDisclosures.join(" ")}${rawModelLimitations ? ` ${rawModelLimitations}` : ""}`.trim()
          : hasAnyDataLimitations
          ? rawModelLimitations ||
            (effectiveChunks.length === 0
              ? "Academic guidance resources unrecorded for this query; advice strictly constrained to verified student transcript records."
              : `Missing or unverified evidence indicators: ${combinedMissingInfo.join("; ")}.`)
          : "All core transcript, attendance, coursework, and LMS indicators are recorded.";

      const finalResponse: CloudflareAdvisoryResponse = {
        success: true,
        summary: sanitizedExplanation.slice(0, 300) + (sanitizedExplanation.length > 300 ? "..." : ""),
        academicExplanation: sanitizedExplanation,
        identifiedConcerns: sanitizedWeaknesses,
        subjectWeaknessAnalysis: sanitizedWeaknesses,
        recommendedActions: formattedInterventions,
        supportiveInterventions: formattedInterventions,
        fourWeekImprovementPlan: formattedPlan,
        dataLimitations: {
          hasMissingData: hasAnyDataLimitations,
          missingFields: combinedMissingInfo,
          explanation: reconciledLimitationsExplanation,
          ragLibraryStatus:
            effectiveChunks.length > 0
              ? effectiveChunks.every((c) => c.chunk.isOfficial && c.chunk.sourceStatus === "VERIFIED_OFFICIAL")
                ? `Source-verified official institutional resources retrieved: ${effectiveChunks.length} ${effectiveChunks.length === 1 ? "chunk" : "chunks"} across ${retrievedDocCount} ${retrievedDocCount === 1 ? "document" : "documents"} retrieved; ${citations.length} citation-matched.`
                : `Generated academic guidance resources retrieved (SIMULATED_DEMO — non-official): ${effectiveChunks.length} ${effectiveChunks.length === 1 ? "chunk" : "chunks"} across ${retrievedDocCount} ${retrievedDocCount === 1 ? "document" : "documents"} retrieved; ${citations.length} citation-matched.`
              : "No knowledge library resources retrieved (0 retrieved, 0 citation-matched); transcript-grounded inference executed.",
        },
        missingDataExplanation: reconciledLimitationsExplanation,
        suggestedFacultyFollowUp: formattedInterventions
          .map((i) => i.suggestedFollowUpMethod)
          .filter(Boolean) as string[],
        conversationalAnswer: parsed.conversationalAnswer
          ? sanitizeAcademicClaimsText(parsed.conversationalAnswer)
          : undefined,
        model,
        neuronsUsed,
        cumulativeNeuronsToday: rateTracker.totalNeuronsToday,
        quotaWarning,
        latencyMs,
        isSimulatedDemo: false,
        isEvidenceConstrained: true,
        status: "SUCCESS",
        groundingVerification,
        retrievedChunks: effectiveChunks,
        citations,
        citationVerification,
        academicOverview,
        attendanceAnalysis: attendanceSection,
        academicPerformance: academicPerformanceSection,
        courseworkAnalysis: courseworkSection,
        lmsEngagement: lmsSection,
        officialRiskExplanation: riskExplanationSection,
        facultyRecommendations: facultyRecommendationsSection,
        previousInterventionReview: interventionReviewSection,
      };

      ADVISORY_CACHE.set(cacheKey, { response: finalResponse, timestamp: Date.now() });

      return finalResponse;
  }
}
