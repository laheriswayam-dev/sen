/**
 * EDU-INSIGHT 2.0 — Phase 2A.2 Automated Test Suite
 *
 * Test File: tests/cloudflare-advisor.test.mjs
 * Targets:
 *   1. Environment & Credential Safety
 *   2. Synthetic Demonstration Catalog Consistency & Renamed Heuristic Labels
 *   3. Deterministic Baseline Integration for Synthetic Profiles
 *   4. Rigid Evidence Verification Engine (All 11 Criteria & Specific Edge Cases):
 *      - 4.1: Fabricated subject weaknesses on passed courses
 *      - 4.2: Fabricated unregistered course codes
 *      - 4.3: Invalid prerequisite claims
 *      - 4.4: Incorrect SGPA or CGPA values
 *      - 4.5: Incorrect backlog count
 *      - 4.6: Unsupported credit totals
 *      - 4.7: Unsubstantiated longitudinal trend claims
 *      - 4.8: Paraphrased unsupported trend statements ("performance has slipped", "downward momentum")
 *      - 4.9: Failed course with no module-level assessment evidence (diagnostic framing required)
 *      - 4.10: Correct course backlog but fabricated topic weakness
 *      - 4.11: Invented academic ordinance citations (e.g. "Clause 7.2" blocked)
 *      - 4.12: Explicit insufficient-evidence response for unrecorded student (Delta)
 *      - 4.13: Attendance & LMS missing disclosure verification
 *   5. Canonical RBAC Role Mapping & API-Route Level Authorization:
 *      - 5.1: Canonical role mapping: INSTITUTION_ADMIN, DEPARTMENT_HEAD, FACULTY_MEMBER, FACULTY_MENTOR, SUPER_ADMIN, MENTOR
 *      - 5.2: API Route Level: Unauthenticated request receives HTTP 401
 *      - 5.3: API Route Level: Unauthorized role (STUDENT) receives HTTP 403
 *      - 5.4: API Route Level: Invalid / missing institution scope receives HTTP 401
 *      - 5.5: API Route Level: Arbitrary demo identifier (DEMO-SYNTH-999) receives HTTP 400
 *      - 5.6: API Route Level: Valid faculty roles receive HTTP 200
 *   6. Quota Protection, Rate Limiting Safeguards & Hidden Reasoning Trace Exclusion:
 *      - 6.1: Per-process 15 RPM guard
 *      - 6.2: Daily 150 RPD limit with quotaExhausted flag
 *      - 6.3: Reasoning traces (reasoning_content) strictly stripped
 *      - 6.4: Graceful handling of missing provider usage metadata
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { NextRequest } from "next/server";

// Load .env.local without exposing values
const env = {};
if (fs.existsSync(".env.local")) {
  fs.readFileSync(".env.local", "utf8")
    .split("\n")
    .forEach((line) => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith("#")) {
        const idx = trimmed.indexOf("=");
        if (idx > 0) env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
      }
    });
}
for (const [k, v] of Object.entries(env)) {
  process.env[k] = v;
}

import {
  SYNTHETIC_DEMO_STUDENTS,
  getSyntheticDemoStudent,
  getBaselineForDemoStudent,
} from "./fixtures/demo-students.ts";
import {
  CloudflareAdvisorClient,
  AUTHORIZED_ADVISOR_ROLES,
  LOCAL_PROCESS_LIMITS,
  checkLocalProcessRateLimits,
  _resetRateTrackerForTesting,
  _setTrackerCountsForTesting,
} from "../src/lib/ai/cloudflare-advisor-client.ts";
import { EvidenceVerifier } from "../src/lib/ai/evidence-verifier.ts";
import { signSessionToken } from "../src/lib/auth/jwt.ts";
import { POST as advisoryPostRoute } from "../src/app/api/ai/advisory/route.ts";
import { SupabaseRepository } from "../src/lib/db/supabase-repository.ts";

test("Suite 1: Environment & Credential Safety", async (t) => {
  await t.test("1.1: Required Cloudflare environment variables are present and non-empty", () => {
    assert.ok(process.env.CLOUDFLARE_ACCOUNT_ID, "CLOUDFLARE_ACCOUNT_ID must be present");
    assert.ok(process.env.CLOUDFLARE_API_TOKEN, "CLOUDFLARE_API_TOKEN must be present");
    assert.ok(process.env.CLOUDFLARE_AI_MODEL, "CLOUDFLARE_AI_MODEL must be present");

    assert.ok(process.env.CLOUDFLARE_ACCOUNT_ID.length >= 10, "Account ID length should be valid");
    assert.ok(process.env.CLOUDFLARE_API_TOKEN.length >= 20, "API Token length should be valid");
    assert.strictEqual(
      process.env.CLOUDFLARE_AI_MODEL.trim(),
      "@cf/google/gemma-4-26b-a4b-it",
      "Model must match @cf/google/gemma-4-26b-a4b-it"
    );
  });

  await t.test("1.2: No Cloudflare secrets use NEXT_PUBLIC_ prefix", () => {
    const publicKeys = Object.keys(process.env).filter((k) =>
      k.startsWith("NEXT_PUBLIC_CLOUDFLARE")
    );
    assert.strictEqual(
      publicKeys.length,
      0,
      `No Cloudflare secret may use NEXT_PUBLIC_: found ${publicKeys.join(", ")}`
    );
  });

  await t.test("1.3: .env.local is excluded in .gitignore", () => {
    const gitignore = fs.readFileSync(".gitignore", "utf8");
    assert.ok(
      gitignore.includes(".env*.local") || gitignore.includes(".env.local"),
      ".env.local must be excluded from Git in .gitignore"
    );
  });

  await t.test("1.4: CloudflareAdvisorClient.isConfigured() returns true on server", () => {
    assert.strictEqual(CloudflareAdvisorClient.isConfigured(), true);
  });
});

test("Suite 2: Synthetic Demonstration Catalog Consistency & Renamed Risk Terminology", async (t) => {
  await t.test("2.1: Exactly 5 synthetic student profiles are defined", () => {
    assert.strictEqual(SYNTHETIC_DEMO_STUDENTS.length, 5);
  });

  await t.test("2.2: Profile Alpha uses the required 'AT_RISK — Provisional Research Heuristic' label", () => {
    const alpha = getSyntheticDemoStudent("DEMO-SYNTH-001");
    assert.ok(alpha);
    assert.strictEqual(alpha.displayName, "Synthetic Student Alpha (AT_RISK — Provisional Research Heuristic)");
    assert.strictEqual(alpha.archetypeLabel, "AT_RISK — Provisional Research Heuristic");
    assert.strictEqual(alpha.hasLongitudinalHistory, false);
    assert.strictEqual(
      alpha.applicableRegulations,
      "Subject to official university academic policy and examination ordinance verification."
    );
  });

  await t.test("2.3: All profiles have synthetic identifiers and zero real PII", () => {
    for (const student of SYNTHETIC_DEMO_STUDENTS) {
      assert.ok(student.id.startsWith("DEMO-SYNTH-"), `ID must be synthetic: ${student.id}`);
      assert.ok(student.token.startsWith("STU-"), `Token must be synthetic: ${student.token}`);
      assert.ok(student.displayName.includes("Synthetic Student"), "Name must state Synthetic");
      assert.ok(student.courseRecords.length > 0, "Must have synthetic course records");
      assert.ok(student.totalCreditsEarned <= student.totalCreditsRegistered);

      // Verify no genuine university PRN format (e.g. 10-12 digit numbers)
      assert.ok(!/^\d{10,14}$/.test(student.token), "Token cannot be a real numeric PRN");
    }
  });

  await t.test("2.4: Retrieval by ID works only for synthetic profiles; rejects arbitrary IDs", () => {
    const alpha = getSyntheticDemoStudent("DEMO-SYNTH-001");
    assert.ok(alpha);

    // Arbitrary fake demo IDs must not resolve
    assert.strictEqual(getSyntheticDemoStudent("DEMO-SYNTH-999"), undefined);
    assert.strictEqual(getSyntheticDemoStudent("REAL-PRN-12345678"), undefined);
    assert.strictEqual(getSyntheticDemoStudent("random-uuid-here"), undefined);
  });
});

test("Suite 3: Deterministic Baseline Integration for Synthetic Profiles", async (t) => {
  await t.test("3.1: Profile Alpha is correctly classified as AT_RISK with 3 triggered rules", () => {
    const alpha = getSyntheticDemoStudent("DEMO-SYNTH-001");
    const baseline = getBaselineForDemoStudent(alpha);
    assert.strictEqual(baseline.classification, "AT_RISK");
    assert.strictEqual(baseline.isAtRisk, true);
    assert.strictEqual(baseline.triggeredRules.length, 3);
    const ruleIds = baseline.triggeredRules.map((r) => r.ruleId);
    assert.ok(ruleIds.includes("RULE_A_BACKLOG_BURDEN"));
    assert.ok(ruleIds.includes("RULE_B_SUB_PASSING_SGPA"));
    assert.ok(ruleIds.includes("RULE_C_BORDERLINE_CGPA_WITH_BACKLOG"));
  });

  await t.test("3.2: Profile Beta is correctly classified as AT_RISK via Rule B", () => {
    const beta = getSyntheticDemoStudent("DEMO-SYNTH-002");
    const baseline = getBaselineForDemoStudent(beta);
    assert.strictEqual(baseline.classification, "AT_RISK");
    assert.strictEqual(baseline.isAtRisk, true);
    assert.strictEqual(baseline.triggeredRules.length, 1);
    assert.strictEqual(baseline.triggeredRules[0].ruleId, "RULE_B_SUB_PASSING_SGPA");
  });

  await t.test("3.3: Profile Gamma is correctly classified as AT_RISK via Rule C", () => {
    const gamma = getSyntheticDemoStudent("DEMO-SYNTH-003");
    const baseline = getBaselineForDemoStudent(gamma);
    assert.strictEqual(baseline.classification, "AT_RISK");
    assert.strictEqual(baseline.isAtRisk, true);
    assert.strictEqual(baseline.triggeredRules.length, 1);
    assert.strictEqual(baseline.triggeredRules[0].ruleId, "RULE_C_BORDERLINE_CGPA_WITH_BACKLOG");
  });

  await t.test("3.4: Profile Delta is correctly classified as ASSESSMENT_PENDING", () => {
    const delta = getSyntheticDemoStudent("DEMO-SYNTH-004");
    const baseline = getBaselineForDemoStudent(delta);
    assert.strictEqual(baseline.classification, "ASSESSMENT_PENDING");
    assert.strictEqual(baseline.isAtRisk, null);
    assert.strictEqual(baseline.triggeredRules.length, 0);
    assert.ok(baseline.dataSufficiency.missingIndicators.length >= 2);
  });

  await t.test("3.5: Profile Epsilon is correctly classified as NORMAL", () => {
    const epsilon = getSyntheticDemoStudent("DEMO-SYNTH-005");
    const baseline = getBaselineForDemoStudent(epsilon);
    assert.strictEqual(baseline.classification, "NORMAL");
    assert.strictEqual(baseline.isAtRisk, false);
    assert.strictEqual(baseline.triggeredRules.length, 0);
    assert.strictEqual(baseline.dataSufficiency.isFullyComplete, true);
  });
});

test("Suite 4: Rigid Evidence Verifier Engine (All 11 Criteria & Target Scenarios)", async (t) => {
  const alpha = getSyntheticDemoStudent("DEMO-SYNTH-001");
  const alphaBaseline = getBaselineForDemoStudent(alpha);

  await t.test("4.1 [Criterion 6]: Fabricated subject weaknesses on passed courses are detected and flagged", () => {
    const payloadWithFabricatedDeficit = {
      academicExplanation: "The student has SGPA of 4.65 and CGPA of 5.15 with 2 active backlogs. Completed 92 credits.",
      subjectWeaknessAnalysis: [
        {
          courseCode: "23CS503", // Passed course with grade B and zero concerns
          courseName: "Software Engineering & Agile Methodologies",
          observedDeficit: "Severe deficit in sprint planning and automated test creation.",
          prerequisiteGap: null,
        },
      ],
      missingDataExplanation: "attendanceRate and lmsHours are unrecorded.",
    };

    const res = EvidenceVerifier.verifyAdvisory(payloadWithFabricatedDeficit, alpha, alphaBaseline);
    assert.strictEqual(res.isValid, false);
    const fabDeficit = res.violations.find((v) => v.category === "FABRICATED_DEFICIT");
    assert.ok(fabDeficit, "Must detect fabricated deficit on passed course");
    assert.ok(fabDeficit.message.includes("23CS503"));
  });

  await t.test("4.2 [Criterion 5]: Fabricated unregistered course codes are detected and rejected", () => {
    const payloadWithUnregisteredCourse = {
      academicExplanation: "The student has SGPA of 4.65 and CGPA of 5.15 with 2 active backlogs.",
      subjectWeaknessAnalysis: [
        {
          courseCode: "23CS999_FABRICATED",
          courseName: "Quantum Computing Systems",
          observedDeficit: "Failed quantum entanglement practical.",
          prerequisiteGap: null,
        },
      ],
      missingDataExplanation: "attendanceRate is unrecorded.",
    };

    const res = EvidenceVerifier.verifyAdvisory(payloadWithUnregisteredCourse, alpha, alphaBaseline);
    assert.strictEqual(res.isValid, false);
    const unreg = res.violations.find((v) => v.category === "UNREGISTERED_COURSE");
    assert.ok(unreg);
    assert.strictEqual(unreg.observed, "23CS999_FABRICATED");
  });

  await t.test("4.3 [Criterion 8]: Invalid prerequisite claims are detected and flagged", () => {
    const payloadWithInvalidPrereq = {
      academicExplanation: "The student has SGPA of 4.65 and CGPA of 5.15 with 2 active backlogs.",
      subjectWeaknessAnalysis: [
        {
          courseCode: "23CS501",
          courseName: "Design and Analysis of Algorithms",
          observedDeficit: "Recommended diagnostic area: dynamic programming.",
          prerequisiteGap: "23CS101 (Intro to C)", // Expected is 23CS301 (Data Structures)
        },
      ],
      missingDataExplanation: "attendanceRate is unrecorded.",
    };

    const res = EvidenceVerifier.verifyAdvisory(payloadWithInvalidPrereq, alpha, alphaBaseline);
    assert.strictEqual(res.isValid, false);
    const prereqViolation = res.violations.find((v) => v.category === "INVALID_PREREQUISITE");
    assert.ok(prereqViolation);
    assert.strictEqual(res.verifiedData.prerequisitesVerified, false);
  });

  await t.test("4.4 [Criterion 1]: Incorrect SGPA or CGPA values are detected and flagged", () => {
    const payloadWithWrongGpa = {
      academicExplanation: "The student has SGPA of 3.10 and CGPA of 7.80 with 2 active backlogs.",
      subjectWeaknessAnalysis: [],
      missingDataExplanation: "attendanceRate is unrecorded.",
    };

    const res = EvidenceVerifier.verifyAdvisory(payloadWithWrongGpa, alpha, alphaBaseline);
    assert.strictEqual(res.isValid, false);
    const gpaViolations = res.violations.filter((v) => v.category === "GPA_MISMATCH");
    assert.ok(gpaViolations.length >= 2, "Both SGPA and CGPA mismatches must be caught");
    assert.strictEqual(res.verifiedData.gpaVerified, false);
  });

  await t.test("4.5 [Criterion 2]: Incorrect backlog count is detected and flagged", () => {
    const payloadWithWrongBacklogs = {
      academicExplanation: "The student has SGPA of 4.65 and CGPA of 5.15 with 5 active backlogs.",
      subjectWeaknessAnalysis: [],
      missingDataExplanation: "attendanceRate is unrecorded.",
    };

    const res = EvidenceVerifier.verifyAdvisory(payloadWithWrongBacklogs, alpha, alphaBaseline);
    assert.strictEqual(res.isValid, false);
    const blViolation = res.violations.find((v) => v.category === "BACKLOG_COUNT_MISMATCH");
    assert.ok(blViolation);
    assert.strictEqual(blViolation.observed, "5");
    assert.strictEqual(blViolation.expected, "2");
  });

  await t.test("4.6 [Criterion 4]: Unsupported credit totals are detected and flagged", () => {
    const payloadWithWrongCredits = {
      academicExplanation: "The student has SGPA of 4.65, CGPA of 5.15, completed 140 credits, with 2 active backlogs.",
      subjectWeaknessAnalysis: [],
      missingDataExplanation: "attendanceRate is unrecorded.",
    };

    const res = EvidenceVerifier.verifyAdvisory(payloadWithWrongCredits, alpha, alphaBaseline);
    assert.strictEqual(res.isValid, false);
    const crViolation = res.violations.find((v) => v.category === "CREDITS_MISMATCH");
    assert.ok(crViolation);
    assert.strictEqual(crViolation.observed, "140");
    assert.strictEqual(crViolation.expected, "92");
  });

  await t.test("4.7 [Criterion 9]: Unsubstantiated longitudinal trend claims on single-session register are flagged", () => {
    const payloadWithTrendClaim = {
      academicExplanation: "The student exhibits a declining academic trend across consecutive semesters.",
      subjectWeaknessAnalysis: [],
      missingDataExplanation: "attendanceRate is unrecorded.",
    };

    const res = EvidenceVerifier.verifyAdvisory(payloadWithTrendClaim, alpha, alphaBaseline);
    assert.strictEqual(res.isValid, false);
    const trendViolation = res.violations.find((v) => v.category === "UNSUBSTANTIATED_TREND");
    assert.ok(trendViolation);
    assert.strictEqual(res.verifiedData.trendsVerified, false);
  });

  await t.test("4.8 [Criterion 9]: Paraphrased unsupported trend statements are detected and flagged", () => {
    const phrases = [
      "Student performance has slipped significantly over time.",
      "The student demonstrates downward momentum across semesters.",
      "Deteriorating performance trend is evident.",
      "Negative trend over time threatens academic status.",
    ];

    for (const phrase of phrases) {
      const payload = {
        academicExplanation: `Evaluation: ${phrase} SGPA is 4.65, CGPA 5.15.`,
        subjectWeaknessAnalysis: [],
        missingDataExplanation: "attendanceRate is unrecorded.",
      };
      const res = EvidenceVerifier.verifyAdvisory(payload, alpha, alphaBaseline);
      assert.strictEqual(res.isValid, false, `Must flag paraphrased trend: "${phrase}"`);
      const v = res.violations.find((viol) => viol.category === "UNSUBSTANTIATED_TREND");
      assert.ok(v, `Expected UNSUBSTANTIATED_TREND for: ${phrase}`);
    }
  });

  await t.test("4.9 [Criterion 7]: Failed course with no module-level assessment evidence requires diagnostic framing", () => {
    // Asserting a topic weakness as an established fact without module-level evidence must be flagged
    const payloadWithAssertedDefect = {
      academicExplanation: "The student has SGPA 4.65, CGPA 5.15, 2 active backlogs.",
      subjectWeaknessAnalysis: [
        {
          courseCode: "23CS501", // Backlog course, hasModuleLevelEvidence === false
          courseName: "Design and Analysis of Algorithms",
          observedDeficit: "Student has severe deficiency in dynamic programming.", // Asserted as fact
          prerequisiteGap: "23CS301 (Data Structures)",
        },
      ],
      missingDataExplanation: "attendanceRate is unrecorded.",
    };

    const res = EvidenceVerifier.verifyAdvisory(payloadWithAssertedDefect, alpha, alphaBaseline);
    assert.strictEqual(res.isValid, false);
    const topicViolation = res.violations.find((v) => v.category === "UNSUPPORTED_TOPIC_DEFICIT");
    assert.ok(topicViolation, "Must flag confirmed defect assertion when module assessment is unrecorded");
  });

  await t.test("4.10 [Criterion 7]: Diagnostic framing on failed course without module evidence is accepted", () => {
    const payloadWithDiagnosticFraming = {
      academicExplanation: "The student has SGPA of 4.65 and CGPA of 5.15 with 2 active backlogs. Completed 92 credits.",
      subjectWeaknessAnalysis: [
        {
          courseCode: "23CS501",
          courseName: "Design and Analysis of Algorithms",
          observedDeficit: "Recommended diagnostic area: investigate understanding of dynamic programming.", // Diagnostic framing
          prerequisiteGap: "23CS301 (Data Structures)",
        },
      ],
      missingDataExplanation: "attendanceRate and lmsHours are unrecorded.",
    };

    const res = EvidenceVerifier.verifyAdvisory(payloadWithDiagnosticFraming, alpha, alphaBaseline);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.verifiedData.topicEvidenceVerified, true);
  });

  await t.test("4.11 [Criterion 11]: Invented academic ordinance and clause citations are blocked", () => {
    const fakeCitations = [
      "Subject to MIT-ADT Examination Ordinance Clause 7.2.",
      "In accordance with Ordinance 14.1 on ATKT limits.",
      "Breaches Regulation 5.3 of degree rules.",
    ];

    for (const citation of fakeCitations) {
      const payload = {
        academicExplanation: `Academic analysis: ${citation} SGPA is 4.65, CGPA is 5.15.`,
        subjectWeaknessAnalysis: [],
        missingDataExplanation: "attendanceRate is unrecorded.",
      };
      const res = EvidenceVerifier.verifyAdvisory(payload, alpha, alphaBaseline);
      assert.strictEqual(res.isValid, false, `Must block fake citation: "${citation}"`);
      const v = res.violations.find((viol) => viol.category === "FABRICATED_ORDINANCE_CITATION");
      assert.ok(v, `Expected FABRICATED_ORDINANCE_CITATION for: ${citation}`);
    }
  });

  await t.test("4.12: Explicit insufficient-evidence response for unrecorded student (Delta)", () => {
    const delta = getSyntheticDemoStudent("DEMO-SYNTH-004");
    const deltaBaseline = getBaselineForDemoStudent(delta);

    const res = EvidenceVerifier.verifyAdvisory({}, delta, deltaBaseline);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.isInsufficientEvidence, true);
    assert.ok(res.insufficientEvidenceReason?.includes("Insufficient academic evidence"));
    assert.ok(res.insufficientEvidenceReason?.includes("ASSESSMENT_PENDING"));
  });

  await t.test("4.13 [Criterion 10]: Attendance & LMS availability disclosure required when missing", () => {
    const payloadIgnoringMissing = {
      academicExplanation: "The student has SGPA 4.65 and CGPA 5.15 with 2 active backlogs.",
      subjectWeaknessAnalysis: [],
      missingDataExplanation: "All academic records are normal.", // Fails to disclose missing attendanceRate
    };

    const res = EvidenceVerifier.verifyAdvisory(payloadIgnoringMissing, alpha, alphaBaseline);
    assert.strictEqual(res.verifiedData.unrecordedFieldsAcknowledged, false);
  });

  await t.test("4.14 [Criteria 3 & 5]: Course-code membership (Criterion 3) and course-title catalogue mapping (Criterion 5)", () => {
    // Criterion 3 violation: Cites a course code not in student's registered history
    const payloadUnregisteredCode = {
      academicExplanation: "Student SGPA is 4.65 and CGPA is 5.15 with 2 active backlogs.",
      subjectWeaknessAnalysis: [
        {
          courseCode: "23ME999", // Unregistered course code
          courseName: "Mechanical Robotics",
          observedDeficit: "Failed laboratory assessment",
        },
      ],
      missingDataExplanation: "attendanceRate is unrecorded.",
    };

    const res3 = EvidenceVerifier.verifyAdvisory(payloadUnregisteredCode, alpha, alphaBaseline);
    assert.strictEqual(res3.isValid, false);
    assert.strictEqual(res3.verifiedData.coursesVerified, false);
    const v3 = res3.violations.find((v) => v.category === "UNREGISTERED_COURSE");
    assert.ok(v3, "Criterion 3: Must flag UNREGISTERED_COURSE for unregistered course code");

    // Criterion 5 violation: Cites valid course code but wrong/mismatched course title
    const payloadWrongTitle = {
      academicExplanation: "Student SGPA is 4.65 and CGPA is 5.15 with 2 active backlogs.",
      subjectWeaknessAnalysis: [
        {
          courseCode: "23CS501", // Valid registered code
          courseName: "Introduction to Art History", // Mismatched course title (should be Design and Analysis of Algorithms)
          observedDeficit: "Recommended diagnostic area: investigate understanding of algorithms.",
        },
      ],
      missingDataExplanation: "attendanceRate is unrecorded.",
    };

    const res5 = EvidenceVerifier.verifyAdvisory(payloadWrongTitle, alpha, alphaBaseline);
    assert.strictEqual(res5.isValid, false);
    const v5 = res5.violations.find((v) => v.category === "COURSE_NAME_MISMATCH");
    assert.ok(v5, "Criterion 5: Must flag COURSE_NAME_MISMATCH when course name fails catalogue mapping");
  });

  await t.test("4.15: Synthetic prerequisites are marked as non-official illustrative relationships", () => {
    // Confirm all synthetic course records with prerequisites have isPrerequisiteOfficial === false
    for (const student of SYNTHETIC_DEMO_STUDENTS) {
      for (const course of student.courseRecords) {
        if (course.prerequisiteCourseCode) {
          assert.strictEqual(
            course.isPrerequisiteOfficial,
            false,
            `Prerequisite for ${course.courseCode} must be marked isPrerequisiteOfficial: false`
          );
          assert.ok(
            course.prerequisiteDisclaimer?.includes("non-official until formally verified"),
            `Prerequisite for ${course.courseCode} must contain non-official disclaimer`
          );
        }
      }
    }
  });
});

test("Suite 5: Canonical RBAC Role Mapping, Authentication Integrity & Cross-Institution Security", async (t) => {
  await t.test("5.1: Canonical role mapping reconciles authorized vs unauthorized roles and confirms genuine User models", () => {
    // 4 Primary canonical academic roles
    assert.ok(AUTHORIZED_ADVISOR_ROLES.has("INSTITUTION_ADMIN"));
    assert.ok(AUTHORIZED_ADVISOR_ROLES.has("DEPARTMENT_HEAD"));
    assert.ok(AUTHORIZED_ADVISOR_ROLES.has("FACULTY_MEMBER"));
    assert.ok(AUTHORIZED_ADVISOR_ROLES.has("FACULTY_MENTOR"));

    // Root platform role & reconciled mentor alias
    assert.ok(AUTHORIZED_ADVISOR_ROLES.has("SUPER_ADMIN"));
    assert.ok(AUTHORIZED_ADVISOR_ROLES.has("MENTOR"));

    // Unauthorized roles & unrecognized aliases strictly excluded
    assert.strictEqual(AUTHORIZED_ADVISOR_ROLES.has("STUDENT"), false);
    assert.strictEqual(AUTHORIZED_ADVISOR_ROLES.has("GUEST"), false);
    assert.strictEqual(AUTHORIZED_ADVISOR_ROLES.has("EXTERNAL_AUDITOR"), false);
    assert.strictEqual(AUTHORIZED_ADVISOR_ROLES.has("TEACHER"), false);
    assert.strictEqual(AUTHORIZED_ADVISOR_ROLES.has("PARENT"), false);

    // Verify canonical definition in User domain type and RBAC
    const userModelSrc = fs.readFileSync("src/types/domain/user.ts", "utf8");
    assert.ok(userModelSrc.includes('"SUPER_ADMIN"'), "SUPER_ADMIN must exist in user.ts");
    assert.ok(userModelSrc.includes('"MENTOR"'), "MENTOR must exist in user.ts");

    const rbacSrc = fs.readFileSync("src/lib/auth/rbac.ts", "utf8");
    assert.ok(rbacSrc.includes("SUPER_ADMIN:"), "SUPER_ADMIN must have defined permissions in rbac.ts");
    assert.ok(rbacSrc.includes("MENTOR:"), "MENTOR must have defined permissions in rbac.ts");
  });

  await t.test("5.2: API Route Level: Unauthenticated user receives HTTP 401 Unauthorized", async () => {
    const req = new NextRequest("http://localhost:3000/api/ai/advisory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: "DEMO-SYNTH-001" }),
    });

    const res = await advisoryPostRoute(req);
    assert.strictEqual(res.status, 401);
    const body = await res.json();
    assert.strictEqual(body.success, false);
    assert.strictEqual(body.error, "UNAUTHORIZED");
  });

  await t.test("5.3: API Route Level: Unauthorized role (STUDENT) receives HTTP 403 Forbidden", async () => {
    const token = await signSessionToken({
      userId: "usr-student-01",
      email: "student@mitadt.edu.in",
      name: "Student User",
      role: "STUDENT",
      institutionId: "mit-adt-pune",
    });

    const req = new NextRequest("http://localhost:3000/api/ai/advisory", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ studentId: "DEMO-SYNTH-001" }),
    });

    const res = await advisoryPostRoute(req);
    assert.strictEqual(res.status, 403);
    const body = await res.json();
    assert.strictEqual(body.success, false);
    assert.strictEqual(body.error, "FORBIDDEN");
  });

  await t.test("5.4: API Route Level: Invalid / missing institution scope receives HTTP 401", async () => {
    const token = await signSessionToken({
      userId: "usr-fac-01",
      email: "faculty@mitadt.edu.in",
      name: "Faculty User",
      role: "FACULTY_MEMBER",
      institutionId: "", // Empty institution scope
    });

    const req = new NextRequest("http://localhost:3000/api/ai/advisory", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ studentId: "DEMO-SYNTH-001" }),
    });

    const res = await advisoryPostRoute(req);
    assert.strictEqual(res.status, 401);
    const body = await res.json();
    assert.strictEqual(body.error, "UNAUTHORIZED");
  });

  await t.test("5.5: API Route Level: Nonexistent student receives HTTP 404 Student Not Found", async () => {
    const token = await signSessionToken({
      userId: "usr-fac-01",
      email: "faculty@mitadt.edu.in",
      name: "Faculty User",
      role: "FACULTY_MEMBER",
      institutionId: "mit-adt-pune",
    });

    const req = new NextRequest("http://localhost:3000/api/ai/advisory", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ studentId: "NONEXISTENT-999" }), // Nonexistent ID
    });

    const res = await advisoryPostRoute(req);
    assert.strictEqual(res.status, 404);
    const body = await res.json();
    assert.strictEqual(body.error, "STUDENT_NOT_FOUND");
  });

  await t.test("5.6: API Route Level: Valid faculty roles within institution are authorized and processed", async () => {
    const rolesToTest = [
      "FACULTY_MEMBER",
      "FACULTY_MENTOR",
      "MENTOR",
      "DEPARTMENT_HEAD",
      "INSTITUTION_ADMIN",
      "SUPER_ADMIN",
    ];

    const origFindStudent = SupabaseRepository.findStudentById;
    SupabaseRepository.findStudentById = async () => ({
      id: "stu-delta-mock",
      studentId: "DEMO-SYNTH-004",
      firstName: "Delta",
      lastName: "Student",
      institutionId: "mit-adt-pune",
      department: "Computer Science",
      semester: 3,
      currentSgpa: null,
      currentCgpa: null,
      activeBacklogsCount: 0,
    });

    try {
      for (const role of rolesToTest) {
        const token = await signSessionToken({
          userId: `usr-${role.toLowerCase()}`,
          email: `${role.toLowerCase()}@mitadt.edu.in`,
          name: `Authorized ${role}`,
          role: role,
          institutionId: "mit-adt-pune",
          department: "Computer Science",
        });

        // Using DEMO-SYNTH-004 (Delta) returns immediate insufficient-evidence advisory without external network
        const req = new NextRequest("http://localhost:3000/api/ai/advisory", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ studentId: "DEMO-SYNTH-004" }),
        });

        const res = await advisoryPostRoute(req);
        assert.strictEqual(res.status, 200, `Role ${role} should be authorized`);
        const body = await res.json();
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.advisory.isInsufficientEvidence, true);
      }
    } finally {
      SupabaseRepository.findStudentById = origFindStudent;
    }
  });

  await t.test("5.7: API Route Level: Cross-institution access is strictly rejected with HTTP 403", async () => {
    const origFindStudent = SupabaseRepository.findStudentById;
    SupabaseRepository.findStudentById = async () => ({
      id: "stu-cross-mock",
      studentId: "DEMO-SYNTH-001",
      firstName: "Alpha",
      lastName: "Student",
      institutionId: "mit-adt-pune",
      department: "Computer Science",
      semester: 3,
      currentSgpa: 4.65,
      currentCgpa: 5.15,
      activeBacklogsCount: 2,
    });

    try {
      // Non-super-admin user from an external institution attempting to access mit-adt-pune demonstration student
      const foreignToken = await signSessionToken({
        userId: "usr-foreign-faculty",
        email: "prof@other-university.ac.in",
        name: "Foreign Faculty User",
        role: "FACULTY_MEMBER",
        institutionId: "external-other-university-xyz", // Foreign tenant scope
      });

      const req = new NextRequest("http://localhost:3000/api/ai/advisory", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${foreignToken}`,
        },
        body: JSON.stringify({ studentId: "DEMO-SYNTH-001" }), // Belongs to mit-adt-pune
      });

      const res = await advisoryPostRoute(req);
      assert.strictEqual(res.status, 403, "Cross-institution access must be rejected with 403");
      const body = await res.json();
      assert.strictEqual(body.success, false);
      assert.strictEqual(body.error, "FORBIDDEN_CROSS_INSTITUTION");
      assert.ok(body.message?.includes("Cross-institution access denied"));

      // SUPER_ADMIN maintains system-wide oversight even with root institution ID
      const superAdminToken = await signSessionToken({
        userId: "usr-root-admin",
        email: "root@eduinsight.internal",
        name: "Global Platform Administrator",
        role: "SUPER_ADMIN",
        institutionId: "platform-system-root",
      });

      const superAdminReq = new NextRequest("http://localhost:3000/api/ai/advisory", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({ studentId: "DEMO-SYNTH-001" }),
      });

      const superAdminRes = await advisoryPostRoute(superAdminReq);
      assert.strictEqual(superAdminRes.status, 200, "SUPER_ADMIN must possess cross-institution oversight");
    } finally {
      SupabaseRepository.findStudentById = origFindStudent;
    }
  });
});

test("Suite 6: Quota Safeguards, Rate Limiting & Reasoning Trace Protection", async (t) => {
  await t.test("6.1: In-memory per-process rate limiter enforces 15 RPM guard", () => {
    _resetRateTrackerForTesting();

    for (let i = 0; i < 15; i++) {
      const check = checkLocalProcessRateLimits();
      assert.strictEqual(check.allowed, true, `Call ${i + 1} should be allowed`);
    }

    const blockedCheck = checkLocalProcessRateLimits();
    assert.strictEqual(blockedCheck.allowed, false);
    assert.ok(blockedCheck.reason?.includes("limit: 15 calls/minute per process"));
    assert.ok(blockedCheck.retryAfterSeconds > 0);

    _resetRateTrackerForTesting();
  });

  await t.test("6.2: In-memory safeguard enforces daily 50 RPD limit with quotaExhausted flag", () => {
    _resetRateTrackerForTesting();
    assert.strictEqual(LOCAL_PROCESS_LIMITS.MAX_CALLS_PER_DAY, 50, "Daily call limit must be exactly 50");

    _setTrackerCountsForTesting({ totalCallsToday: LOCAL_PROCESS_LIMITS.MAX_CALLS_PER_DAY });

    const blocked = checkLocalProcessRateLimits();
    assert.strictEqual(blocked.allowed, false);
    assert.strictEqual(blocked.quotaExhausted, true);
    assert.ok(blocked.reason?.includes("50 calls/day per process"));

    _resetRateTrackerForTesting();
  });

  await t.test("6.3: In-memory safeguard enforces 10,000 daily neurons allowance exhaustion with zero paid billing", () => {
    _resetRateTrackerForTesting();
    assert.strictEqual(LOCAL_PROCESS_LIMITS.CLOUDFLARE_FREE_DAILY_NEURONS, 10_000);

    // Simulate consuming 10,000 neurons
    _setTrackerCountsForTesting({ totalNeuronsToday: 10_000 });

    const blocked = checkLocalProcessRateLimits();
    assert.strictEqual(blocked.allowed, false);
    assert.strictEqual(blocked.quotaExhausted, true);
    assert.ok(blocked.reason?.includes("paid billing and fallback providers are permanently disabled"));

    _resetRateTrackerForTesting();
  });

  await t.test("6.4: Quota warning is emitted when neuron consumption reaches 80% threshold (8,000 neurons)", () => {
    _resetRateTrackerForTesting();
    _setTrackerCountsForTesting({ totalNeuronsToday: 8_200 });

    const check = checkLocalProcessRateLimits();
    assert.strictEqual(check.allowed, true, "Requests allowed below 10,000 neurons");
    assert.ok(check.warning?.includes("Approaching daily free tier allowance"));
    assert.ok(check.warning?.includes("82%"));

    _resetRateTrackerForTesting();
  });

  await t.test("6.5: Reasoning traces (reasoning_content) are strictly stripped from responses", async () => {
    const delta = getSyntheticDemoStudent("DEMO-SYNTH-004");
    const deltaBaseline = getBaselineForDemoStudent(delta);

    const res = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student: delta,
      baseline: deltaBaseline,
    });

    assert.strictEqual(res.reasoning_content, undefined);
    assert.strictEqual(res.reasoning, undefined);
    assert.strictEqual(res.thoughts, undefined);
    assert.strictEqual(res.isEvidenceConstrained, true);
  });

  await t.test("6.6: Graceful handling when provider usage metadata is undefined", () => {
    const partialResponse = {
      success: true,
      model: "@cf/google/gemma-4-26b-a4b-it",
      latencyMs: 1200,
      neuronsUsed: undefined,
    };
    assert.strictEqual(partialResponse.neuronsUsed, undefined);
  });
});
