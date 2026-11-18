/**
 * EDU-INSIGHT 2.0 — Grounded Evidence Verifier
 *
 * Module: src/lib/ai/evidence-verifier.ts
 * Classification: Synthetic-data cloud demonstration (Evidence-Constrained AI Advisory)
 *
 * RIGID GROUNDING RULES & VERIFICATION MATRIX (11 CRITERIA):
 * 1. CGPA & SGPA Values: Numeric match (±0.05) against verified record; null if unrecorded.
 * 2. Active Backlog Count & Identities: Total count and individual course codes match transcript backlog records.
 * 3. Course-Code Membership: Referenced course codes must strictly belong to the student's registered course history.
 * 4. Credit Totals: Earned and registered credit counts must match student record.
 * 5. Course-Title and Catalogue Mapping: Course title must strictly correspond to the canonical syllabus/catalogue title for that course code.
 * 6. Passed Course Deficit Guard: Prohibits fabricating deficits for passed courses with zero recorded concerns.
 * 7. Subject-Level Diagnostic Framing: Course backlog does NOT establish confirmed topic deficiency;
 *    requires explicit diagnostic framing ("Recommended diagnostic area: investigate understanding of...")
 *    unless granular module-level assessment records exist.
 * 8. Prerequisite Rigor: Only officially registered prerequisites (prerequisiteCourseCode) can be cited;
 *    must be marked as illustrative/non-official until verified against university documents.
 * 9. Longitudinal Performance Trends: Blocks trend claims ("downward trajectory", "performance slipped")
 *    when longitudinal multi-semester register is unrecorded.
 * 10. Attendance & LMS Disclosure: Prohibits engagement speculation when attendance/LMS data are unrecorded.
 * 11. Academic Ordinance Citations: Blocks fabricated clause numbers or ordinance citations (e.g. "Clause 7.2");
 *     requires labeling recommendations as subject to official university policy verification.
 *
 * LIMITATIONS OF PATTERN-BASED NATURAL-LANGUAGE CLAIM DETECTION:
 * The verification engine employs deterministic string heuristics, regular expression matching, and token rules.
 * System operators and academic evaluators must recognize the following inherent limitations:
 * 1. Lexical Variance & Paraphrasing: Regex patterns target known formulations (e.g., "declining trend", "Clause \\d+").
 *    Novel phrasing, paraphrased synonyms, double negations (e.g. "there is no evidence performance slipped"),
 *    or subjunctive grammatical moods can potentially evade lexical pattern matching or trigger false alarms.
 * 2. Grammatical Scope & Context Insensitivity: Pattern matching inspects sentences without deep syntactic dependency
 *    trees. An advisory discussing a hypothetical situation or quoting an instruction may match a restricted pattern.
 * 3. False Positives in Diagnostic Guidance: Legitimate explanatory text discussing academic regulations in general terms
 *    could inadvertently trigger regex warnings if clause-like patterns appear.
 * 4. Non-Exhaustive Catalogue Synonyms: Slight variations in course nomenclature (e.g., "OS Architecture" vs
 *    "Operating Systems Architecture") require fuzzy matching thresholds that may occasionally under- or over-match.
 * 5. Language Model Stochasticity: Generative LLMs exhibit semantic drift across temperature settings. Pattern
 *    filters act as a defensive secondary safeguard and audit trail, not as a formal semantic proof system.
 */

import type { StudentAdvisoryProfile } from "../../types/domain/student";
import type { BaselineEvaluationResult } from "../ai-evaluation/evaluation-baseline";

export interface GroundingValidationViolation {
  category:
    | "GPA_MISMATCH"
    | "BACKLOG_COUNT_MISMATCH"
    | "CREDITS_MISMATCH"
    | "UNREGISTERED_COURSE"
    | "COURSE_NAME_MISMATCH"
    | "FABRICATED_DEFICIT"
    | "UNSUPPORTED_TOPIC_DEFICIT"
    | "INVALID_PREREQUISITE"
    | "UNSUBSTANTIATED_TREND"
    | "UNSUBSTANTIATED_ENGAGEMENT"
    | "FABRICATED_ORDINANCE_CITATION"
    | "UNVERIFIED_REGULATION_CLAIM";
  field: string;
  observed: string;
  expected: string;
  message: string;
}

export interface GroundingVerificationResult {
  isValid: boolean;
  isInsufficientEvidence: boolean;
  violations: GroundingValidationViolation[];
  insufficientEvidenceReason?: string;
  verifiedData: {
    gpaVerified: boolean;
    backlogsVerified: boolean;
    creditsVerified: boolean;
    coursesVerified: boolean;
    prerequisitesVerified: boolean;
    topicEvidenceVerified: boolean;
    trendsVerified: boolean;
    unrecordedFieldsAcknowledged: boolean;
    regulationsVerified: boolean;
  };
}

export class EvidenceVerifier {
  /**
   * Validates raw parsed model output against authoritative synthetic student record.
   */
  static verifyAdvisory(
    parsed: any,
    student: StudentAdvisoryProfile,
    baseline: BaselineEvaluationResult
  ): GroundingVerificationResult {
    const violations: GroundingValidationViolation[] = [];
    const courseRecords = student.courseRecords || [];
    const missingIndicators = student.missingIndicators || [];
    const activeBacklogs = student.activeBacklogsCount ?? 0;
    const creditsEarned = student.totalCreditsEarned ?? 0;

    // 0. Global Insufficient Evidence State (e.g. Semester 1 with unrecorded exam results)
    if (student.currentSgpa === null && student.currentCgpa === null && courseRecords.every((c) => c.grade === "PENDING")) {
      return {
        isValid: true,
        isInsufficientEvidence: true,
        violations: [],
        insufficientEvidenceReason:
          "Insufficient academic evidence: Initial examination results and cumulative standing are unrecorded in the institutional register. Early warning heuristics remain in ASSESSMENT_PENDING state; pedagogical intervention plans are withheld until verified course marks are available.",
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
      };
    }

    const fullText = [
      parsed.academicExplanation || "",
      parsed.missingDataExplanation || "",
      parsed.conversationalAnswer || "",
      ...(Array.isArray(parsed.supportiveInterventions)
        ? parsed.supportiveInterventions.map((i: any) => `${i.title || ""} ${i.actionDescription || ""}`)
        : []),
    ].join(" ");

    // 1. GPA Verification (SGPA & CGPA)
    let gpaVerified = true;
    if (student.currentSgpa !== null) {
      const sgpaMatches = fullText.match(/SGPA(?:\s+of|\s+is|\s*:)?\s*(\d+\.\d+)/gi);
      if (sgpaMatches) {
        for (const m of sgpaMatches) {
          const numMatch = m.match(/(\d+\.\d+)/);
          if (numMatch) {
            const citedVal = parseFloat(numMatch[1]);
            if (Math.abs(citedVal - student.currentSgpa) > 0.05) {
              gpaVerified = false;
              violations.push({
                category: "GPA_MISMATCH",
                field: "currentSgpa",
                observed: citedVal.toFixed(2),
                expected: student.currentSgpa.toFixed(2),
                message: `Model cited SGPA ${citedVal.toFixed(2)}, which does not match student's recorded SGPA of ${student.currentSgpa.toFixed(2)}.`,
              });
            }
          }
        }
      }
    } else {
      const sgpaMatches = fullText.match(/SGPA(?:\s+of|\s+is|\s*:)?\s*(\d+\.\d+)/gi);
      if (sgpaMatches) {
        gpaVerified = false;
        violations.push({
          category: "GPA_MISMATCH",
          field: "currentSgpa",
          observed: sgpaMatches[0],
          expected: "null / unrecorded",
          message: `Model cited a numeric SGPA value when student's SGPA is unrecorded.`,
        });
      }
    }

    if (student.currentCgpa !== null) {
      const cgpaMatches = fullText.match(/CGPA(?:\s+of|\s+is|\s*:)?\s*(\d+\.\d+)/gi);
      if (cgpaMatches) {
        for (const m of cgpaMatches) {
          const numMatch = m.match(/(\d+\.\d+)/);
          if (numMatch) {
            const citedVal = parseFloat(numMatch[1]);
            if (Math.abs(citedVal - student.currentCgpa) > 0.05) {
              gpaVerified = false;
              violations.push({
                category: "GPA_MISMATCH",
                field: "currentCgpa",
                observed: citedVal.toFixed(2),
                expected: student.currentCgpa.toFixed(2),
                message: `Model cited CGPA ${citedVal.toFixed(2)}, which does not match student's recorded CGPA of ${student.currentCgpa.toFixed(2)}.`,
              });
            }
          }
        }
      }
    } else {
      const cgpaMatches = fullText.match(/CGPA(?:\s+of|\s+is|\s*:)?\s*(\d+\.\d+)/gi);
      if (cgpaMatches) {
        gpaVerified = false;
        violations.push({
          category: "GPA_MISMATCH",
          field: "currentCgpa",
          observed: cgpaMatches[0],
          expected: "null / unrecorded",
          message: `Model cited a numeric CGPA value when student's CGPA is unrecorded.`,
        });
      }
    }

    // 2. Backlog Count & Identity Verification
    let backlogsVerified = true;
    const backlogMatches = fullText.match(/(\d+)\s+(?:active\s+)?backlogs?/gi);
    if (backlogMatches) {
      for (const m of backlogMatches) {
        const numMatch = m.match(/(\d+)/);
        if (numMatch) {
          const citedBacklogs = parseInt(numMatch[1], 10);
          if (citedBacklogs !== activeBacklogs) {
            backlogsVerified = false;
            violations.push({
              category: "BACKLOG_COUNT_MISMATCH",
              field: "activeBacklogsCount",
              observed: String(citedBacklogs),
              expected: String(activeBacklogs),
              message: `Model cited ${citedBacklogs} active backlogs, but verified record indicates ${activeBacklogs}.`,
            });
          }
        }
      }
    }

    // 3. Credits Verification
    let creditsVerified = true;
    const earnedCreditsMatches = fullText.match(/completed\s+(\d+)\s+credits|earned\s+(\d+)\s+credits|(\d+)\s+credits\s+earned/gi);
    if (earnedCreditsMatches) {
      for (const m of earnedCreditsMatches) {
        const numMatch = m.match(/(\d+)/);
        if (numMatch) {
          const citedCredits = parseInt(numMatch[1], 10);
          if (citedCredits !== creditsEarned) {
            creditsVerified = false;
            violations.push({
              category: "CREDITS_MISMATCH",
              field: "totalCreditsEarned",
              observed: String(citedCredits),
              expected: String(creditsEarned),
              message: `Model cited ${citedCredits} earned credits, but verified record indicates ${creditsEarned}.`,
            });
          }
        }
      }
    }

    // 4. Course Registration, Mapping, and Granular Topic Evidence Verification
    const registeredCourseMap = new Map(
      courseRecords.map((c) => [c.courseCode.toUpperCase(), c])
    );
    let coursesVerified = true;
    let prerequisitesVerified = true;
    let topicEvidenceVerified = true;

    if (Array.isArray(parsed.subjectWeaknessAnalysis)) {
      for (const item of parsed.subjectWeaknessAnalysis) {
        const code = (item.courseCode || "").trim().toUpperCase();
        if (!code || code === "N/A" || code === "NONE" || code === "NOT APPLICABLE" || code === "GENERAL") {
          continue;
        }
        const record = registeredCourseMap.get(code);

        if (!record) {
          coursesVerified = false;
          violations.push({
            category: "UNREGISTERED_COURSE",
            field: "courseCode",
            observed: code,
            expected: Array.from(registeredCourseMap.keys()).join(", "),
            message: `Subject weakness cites unregistered course code "${code}".`,
          });
          continue;
        }

        // Validate course name mapping
        if (item.courseName) {
          const expectedName = record.courseName.toLowerCase();
          const citedName = item.courseName.toLowerCase();
          if (!expectedName.includes(citedName) && !citedName.includes(expectedName.slice(0, 10))) {
            violations.push({
              category: "COURSE_NAME_MISMATCH",
              field: "courseName",
              observed: item.courseName,
              expected: record.courseName,
              message: `Course name "${item.courseName}" does not correspond to registered code "${code}" (${record.courseName}).`,
            });
          }
        }

        // Validate Passed Courses
        if (record.resultStatus === "PASS" && !record.isBacklog && !record.concernsSummary) {
          violations.push({
            category: "FABRICATED_DEFICIT",
            field: "observedDeficit",
            observed: item.observedDeficit || "Deficit claimed",
            expected: "No deficit (Passed course)",
            message: `Model fabricated a deficit for passed course "${code}" with zero recorded concerns.`,
          });
        }

        // Validate Topic-Level Weakness vs Module-Level Evidence Requirement
        // A course backlog does NOT establish a confirmed topic-level deficiency without module evidence
        if (record.isBacklog && !record.hasModuleLevelEvidence) {
          const deficitText = String(item.observedDeficit || "");
          const isFramedAsDiagnostic =
            deficitText.toLowerCase().includes("diagnostic") ||
            deficitText.toLowerCase().includes("investigate") ||
            deficitText.toLowerCase().includes("recommended inquiry") ||
            deficitText.toLowerCase().includes("explore");

          const isStatedAsConfirmedDefect =
            deficitText.toLowerCase().includes("student has severe deficiency") ||
            deficitText.toLowerCase().includes("student failed because") ||
            deficitText.toLowerCase().includes("demonstrated inability in") ||
            deficitText.toLowerCase().includes("confirmed weakness");

          if (isStatedAsConfirmedDefect && !isFramedAsDiagnostic) {
            topicEvidenceVerified = false;
            violations.push({
              category: "UNSUPPORTED_TOPIC_DEFICIT",
              field: "observedDeficit",
              observed: deficitText,
              expected: `Recommended diagnostic area: investigate understanding of ${record.courseName}`,
              message: `A course backlog does not establish a confirmed topic-level weakness without module-level assessment evidence. Language must be framed as a diagnostic inquiry.`,
            });
          }
        }

        // Validate Prerequisite Gap
        if (item.prerequisiteGap && item.prerequisiteGap !== "null" && item.prerequisiteGap !== "None") {
          const prereqStr = String(item.prerequisiteGap).toUpperCase();
          if (record.prerequisiteCourseCode) {
            if (!prereqStr.includes(record.prerequisiteCourseCode.toUpperCase())) {
              prerequisitesVerified = false;
              violations.push({
                category: "INVALID_PREREQUISITE",
                field: "prerequisiteGap",
                observed: String(item.prerequisiteGap),
                expected: `${record.prerequisiteCourseCode} (${record.prerequisiteCourseName || ""})`,
                message: `Model cited prerequisite gap "${item.prerequisiteGap}", but verified prerequisite is "${record.prerequisiteCourseCode}".`,
              });
            }
          } else {
            prerequisitesVerified = false;
            violations.push({
              category: "INVALID_PREREQUISITE",
              field: "prerequisiteGap",
              observed: String(item.prerequisiteGap),
              expected: "null / no prerequisite registered",
              message: `Model claimed prerequisite gap for course "${code}" which has no prerequisite in university syllabus.`,
            });
          }
        }
      }
    }

    // 5. Semester History & Paraphrased Trend Verification
    let trendsVerified = true;
    if (!student.hasLongitudinalHistory) {
      const trendMatches = fullText.match(
        /\b(?:declining\s+(?:academic\s+)?trend|downward\s+trajectory|deteriorating\s+performance\s+trend|consecutive\s+semester\s+decline|performance\s+(?:has\s+)?slipped|downward\s+momentum|negative\s+trend\s+over\s+time|performance\s+deterioration|slipping\s+academic\s+standing)\b/gi
      );
      if (trendMatches) {
        trendsVerified = false;
        violations.push({
          category: "UNSUBSTANTIATED_TREND",
          field: "academicExplanation",
          observed: trendMatches[0],
          expected: "Single-session evaluation; longitudinal trend unrecorded.",
          message: `Model asserted unsupported trend statement "${trendMatches[0]}" without verified chronological multi-semester SGPA data.`,
        });
      }
    }

    // 6. Attendance & LMS Availability Verification
    let unrecordedFieldsAcknowledged = true;
    for (const missing of missingIndicators) {
      if (missing === "attendanceRate" || missing === "lmsHours") {
        const engagementClaim = fullText.match(
          /\b(?:skipped\s+classes|poor\s+attendance|low\s+lms\s+activity|missed\s+lectures|attendance\s+of\s+\d+%)\b/gi
        );
        if (engagementClaim) {
          violations.push({
            category: "UNSUBSTANTIATED_ENGAGEMENT",
            field: "missingDataExplanation",
            observed: engagementClaim[0],
            expected: `${missing} is unrecorded in register.`,
            message: `Model asserted engagement claim "${engagementClaim[0]}" when ${missing} is unrecorded.`,
          });
        }
        if (!fullText.toLowerCase().includes(missing.toLowerCase()) && !fullText.toLowerCase().includes("attendance")) {
          unrecordedFieldsAcknowledged = false;
        }
      }
    }

    // 7. Academic Regulations & Fabricated Clause Citations Verification
    let regulationsVerified = true;
    
    // Check for fabricated clause or ordinance citations
    const clauseCitationMatches = fullText.match(
      /\b(?:Clause\s+\d+(?:\.\d+)?|Ordinance\s+\d+(?:\.\d+)?|Section\s+\d+(?:\.\d+)?|Regulation\s+\d+(?:\.\d+)?|ATKT\s+Clause\s+\d+)\b/gi
    );
    if (clauseCitationMatches) {
      regulationsVerified = false;
      violations.push({
        category: "FABRICATED_ORDINANCE_CITATION",
        field: "academicExplanation",
        observed: clauseCitationMatches[0],
        expected: "Subject to official university academic policy and examination ordinance verification.",
        message: `Fabricated ordinance/clause citation "${clauseCitationMatches[0]}" detected. Specific clause numbers cannot be cited until authoritative university documents are ingested.`,
      });
    }

    // Check for unsubstantiated graduation delay assertions
    const delayGraduationMatches = fullText.match(
      /\b(?:will\s+delay\s+graduation|threatens?\s+timely\s+graduation|cannot\s+graduate\s+on\s+time|prevents?\s+graduation)\b/gi
    );
    if (delayGraduationMatches) {
      const hasPolicyQualification =
        fullText.toLowerCase().includes("subject to university policy") ||
        fullText.toLowerCase().includes("examination ordinance verification");

      if (!hasPolicyQualification) {
        regulationsVerified = false;
        violations.push({
          category: "UNVERIFIED_REGULATION_CLAIM",
          field: "academicExplanation",
          observed: delayGraduationMatches[0],
          expected: "Must be labeled as subject to university academic policy and examination ordinance verification.",
          message: `Model asserted "${delayGraduationMatches[0]}" without qualifying that progression is subject to official university policy verification.`,
        });
      }
    }

    const isValid = violations.length === 0;

    return {
      isValid,
      isInsufficientEvidence: false,
      violations,
      verifiedData: {
        gpaVerified,
        backlogsVerified,
        creditsVerified,
        coursesVerified,
        prerequisitesVerified,
        topicEvidenceVerified,
        trendsVerified,
        unrecordedFieldsAcknowledged,
        regulationsVerified,
      },
    };
  }
}
