/**
 * EDU-INSIGHT — FIX 4 OF 17 COMPREHENSIVE VERIFICATION SUITE
 *
 * Validates:
 * 1. Complete transcript with matching RAG sources
 * 2. Complete transcript with NO relevant RAG sources (RAG no-result does NOT block inference)
 * 3. Attendance below institutional threshold (75%) & statutory threshold (60%)
 * 4. Active backlogs & subject diagnostic framing
 * 5. Missing LMS data disclosure
 * 6. Missing assignment metrics disclosure
 * 7. Multiple academic concerns handling
 * 8. Insufficient academic evidence (Semester 1 unrecorded grades) safely deferred
 * 9. Exact attendance recovery formula calculation (A + x)/(T + x) >= p
 * 10. Risk score immutability (rule-v2.0 score is never modified)
 * 11. No fabricated subject weaknesses or citations (EvidenceVerifier criteria)
 * 12. Valid structured Gemma 10-section response contract
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// Load .env.local
if (fs.existsSync(".env.local")) {
  fs.readFileSync(".env.local", "utf8")
    .split("\n")
    .forEach((line) => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith("#")) {
        const idx = trimmed.indexOf("=");
        if (idx !== -1) {
          const key = trimmed.slice(0, idx).trim();
          const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
          if (!process.env[key]) process.env[key] = val;
        }
      }
    });
}

import {
  CloudflareAdvisorClient,
  calculateAttendanceRecovery,
  sanitizeAttendanceClaimsText,
  reconcileAcademicEvidence,
  resolveCourseHistoryStatusLabel,
  retrieveStudentProfileKnowledge,
  isTranscriptGroundedFacultyQuestion,
  GemmaAdvisoryRawOutputSchema,
  _resetRateTrackerForTesting,
  _setTrackerCountsForTesting,
  checkLocalProcessRateLimits,
} from "../src/lib/ai/cloudflare-advisor-client.ts";
import { EvidenceVerifier } from "../src/lib/ai/evidence-verifier.ts";
import { evaluateStudentBaseline } from "../src/lib/ai-evaluation/evaluation-baseline.ts";
import { KnowledgeService } from "../src/lib/ai/knowledge/knowledge-service.ts";
import { SourceVerifier } from "../src/lib/ai/knowledge/source-verifier.ts";
import { TextCleaner } from "../src/lib/ai/knowledge/text-cleaner.ts";
import { ACADEMIC_KNOWLEDGE_DOCUMENTS } from "../src/lib/ai/knowledge/academic-knowledge-base.ts";

test("Fix 4.1: Attendance Recovery Formula (A + x)/(T + x) >= p Calculation", () => {
  // Scenario A: T = 60 conducted, A = 36 attended (60.0% attendance), target p = 0.75 (75%)
  // x >= (0.75 * 60 - 36) / (1 - 0.75) = (45 - 36) / 0.25 = 9 / 0.25 = 36
  const resA = calculateAttendanceRecovery(36, 60, null, 75);
  assert.equal(resA.attendanceRate, 60.0);
  assert.equal(resA.lecturesAttended, 36);
  assert.equal(resA.lecturesConducted, 60);
  assert.equal(resA.lecturesMissed, 24);
  assert.equal(resA.requiredConsecutiveLectures, 36);
  assert.equal(resA.isSatisfied, false);
  assert.equal(resA.isMathematicallyUnreachable, false);
  assert.equal(resA.status, "WARNING");
  // Verification: (36 + 36) / (60 + 36) = 72 / 96 = 0.75 (75%)
  assert.equal((36 + 36) / (60 + 36), 0.75);

  // Scenario B: Already compliant (A = 80, T = 100 => 80% >= 75%)
  const resB = calculateAttendanceRecovery(80, 100, null, 75);
  assert.equal(resB.attendanceRate, 80.0);
  assert.equal(resB.requiredConsecutiveLectures, 0);
  assert.equal(resB.isSatisfied, true);
  assert.equal(resB.status, "COMPLIANT");

  // Scenario C: Critical deficit (A = 20, T = 50 => 40% < 60%)
  // x >= (0.75 * 50 - 20) / (1 - 0.75) = (37.5 - 20) / 0.25 = 17.5 / 0.25 = 70
  const resC = calculateAttendanceRecovery(20, 50, null, 75);
  assert.equal(resC.attendanceRate, 40.0);
  assert.equal(resC.requiredConsecutiveLectures, 70);
  assert.equal(resC.status, "CRITICAL_DEFICIT");

  // Scenario D: Unrecorded attendance counts
  const resD = calculateAttendanceRecovery(null, null, null, 75);
  assert.equal(resD.status, "UNRECORDED");
  assert.equal(resD.requiredConsecutiveLectures, null);
});

test("Fix 4.2: Structured Output Schema validates all 10 academic intelligence sections", () => {
  const sampleAdvisory = {
    academicExplanation: "Student demonstrates strong performance in Data Structures but requires attendance monitoring.",
    academicOverview: {
      overallStanding: "Satisfactory Academic Progress",
      strengths: ["Passed 23CS301 with grade A"],
      concerns: ["Attendance rate below 75%"],
      progressAssessment: "Completed 60 of 60 registered credits",
      missingInformation: [],
    },
    attendanceAnalysis: {
      attendanceRate: 68.5,
      lecturesAttended: 48,
      lecturesConducted: 70,
      lecturesMissed: 22,
      institutionalThreshold: 75,
      statutoryThreshold: 60,
      status: "WARNING",
      riskContribution: "Attendance contribution of 25.0 points under rule-v2.0",
      recoveryPlan: {
        targetPercentage: 75,
        requiredConsecutiveLectures: 18,
        isAchievable: true,
        calculationExplanation: "(48 + 18) / (70 + 18) = 66 / 88 = 75.0%",
        actionPriorities: ["Attend next 18 consecutive lectures"],
      },
    },
    academicPerformance: {
      cgpaAnalysis: "Cumulative CGPA is 7.20.",
      sgpaAnalysis: "Current Term SGPA is 6.80.",
      failedSubjects: [],
      creditStatus: "Completed 60 of 60 credits",
      studyPriorities: ["Review algorithms practice problems"],
    },
    courseworkAnalysis: {
      submissionRate: 85.0,
      submissionStatus: "85.0% coursework submitted.",
      concerns: [],
      practicalRecoveryRecommendations: ["Submit pending lab assignment"],
    },
    lmsEngagement: {
      hoursPerWeek: 4.5,
      engagementLevel: "Satisfactory Digital Engagement",
      participationStatus: "4.5 hours/week recorded on LMS portal.",
      recommendedImprovements: ["Access LMS lecture notes"],
    },
    officialRiskExplanation: {
      score: 35,
      classification: "MODERATE",
      attendanceContribution: 25,
      academicContribution: 10,
      courseworkContribution: 0,
      lmsContribution: 0,
      explanationSummary: "Moderate risk driven primarily by attendance deficit.",
    },
    fourWeekImprovementPlan: [
      {
        weekNumber: 1,
        focusArea: "Attendance Stabilization",
        recommendedActivity: "Attend all 15 scheduled lectures",
        verificationMetric: "Biometric attendance record check",
      },
    ],
    facultyRecommendations: {
      priorityAreas: ["Attendance improvement"],
      mentoringDiscussionTopics: ["Attendance consistency"],
      suggestedInquiryQuestions: ["Are there commute or health factors affecting morning lectures?"],
      supportiveActions: ["Bi-weekly mentor check-in"],
      escalationCriteria: null,
    },
    previousInterventionReview: {
      totalRecorded: 1,
      completedCount: 1,
      pendingFollowUps: [],
      summary: "1 completed mentor session recorded.",
    },
    dataLimitations: {
      hasMissingData: false,
      missingFields: [],
      explanation: "Full transcript and attendance records available.",
      ragLibraryStatus: "Verified institutional syllabus.",
    },
    subjectWeaknessAnalysis: [],
    supportiveInterventions: [],
    citations: [],
  };

  const parsed = GemmaAdvisoryRawOutputSchema.safeParse(sampleAdvisory);
  assert.equal(parsed.success, true);
});

test("Fix 4.3: Zero RAG chunks does NOT block transcript-grounded inference when allowTranscriptInferenceWithoutRag is true", async () => {
  const student = {
    id: "stu-test-norag",
    token: "STU-NORAG-01",
    displayName: "Transcript Student",
    department: "Computer Science",
    semester: 3,
    currentSgpa: 6.5,
    currentCgpa: 6.8,
    activeBacklogsCount: 1,
    totalCreditsEarned: 40,
    totalCreditsRegistered: 60,
    attendanceRate: 65.0,
    totalLecturesAttended: 39,
    totalLecturesConducted: 60,
    assignmentSubmissionRate: 80.0,
    lmsActivityHoursPerWeek: 3.5,
    currentRiskScore: 45,
    currentRiskLevel: "MODERATE",
    courseRecords: [
      {
        courseCode: "23CS301",
        courseName: "Data Structures",
        credits: 4,
        grade: "F",
        gradePoint: 0,
        resultStatus: "FAIL",
        isBacklog: true,
      },
      {
        courseCode: "23CS302",
        courseName: "Discrete Mathematics",
        credits: 4,
        grade: "B",
        gradePoint: 7,
        resultStatus: "PASS",
        isBacklog: false,
      },
    ],
    missingIndicators: [],
    hasLongitudinalHistory: true,
  };

  const baseline = evaluateStudentBaseline({
    studentRef: student.token,
    currentSgpa: student.currentSgpa,
    currentCgpa: student.currentCgpa,
    activeBacklogsCount: student.activeBacklogsCount,
    department: student.department,
    semester: student.semester,
  });

  // Call with empty retrievedChunks ([]) and allowTranscriptInferenceWithoutRag: true
  // Mock global fetch to return a structured response without network dependency
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              academicExplanation: "Student requires academic support in 23CS301 and attendance catch-up.",
              academicOverview: {
                overallStanding: "Academic Monitoring Required",
                strengths: ["Competence in 23CS302"],
                concerns: ["Backlog in 23CS301"],
                progressAssessment: "Completed 40 of 60 credits",
                missingInformation: [],
              },
              attendanceAnalysis: {
                attendanceRate: 65.0,
                lecturesAttended: 39,
                lecturesConducted: 60,
                lecturesMissed: 21,
                institutionalThreshold: 75,
                statutoryThreshold: 60,
                status: "WARNING",
                riskContribution: "Evaluated under rule-v2.0",
                recoveryPlan: {
                  targetPercentage: 75,
                  requiredConsecutiveLectures: 24,
                  isAchievable: true,
                  calculationExplanation: "Formula (A+x)/(T+x) >= 0.75 requires 24 lectures.",
                  actionPriorities: ["Prioritize upcoming sessions"],
                },
              },
              academicPerformance: {
                cgpaAnalysis: "CGPA is 6.80",
                sgpaAnalysis: "SGPA is 6.50",
                failedSubjects: ["23CS301: Data Structures"],
                creditStatus: "40 of 60 credits",
                studyPriorities: ["Data Structures"],
              },
              officialRiskExplanation: {
                score: 45,
                classification: "MODERATE",
                explanationSummary: "Moderate risk due to 1 backlog and 65% attendance.",
              },
              subjectWeaknessAnalysis: [
                {
                  courseCode: "23CS301",
                  courseName: "Data Structures",
                  observedDeficit: "Recommended diagnostic area: investigate understanding of Data Structures concepts.",
                  prerequisiteGap: null,
                },
              ],
              supportiveInterventions: [],
              fourWeekImprovementPlan: [],
              citations: [],
            }),
          },
        },
      ],
      usage: { neurons: 85 },
    }),
  });

  try {
    const advisory = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student,
      baseline,
      retrievedChunks: [], // Exactly zero RAG chunks
      allowTranscriptInferenceWithoutRag: true,
      forceRefresh: true,
    });

    if (!advisory.success) {
      console.log("ADVISORY ERROR:", advisory.error);
    }
    assert.equal(advisory.success, true);
    assert.equal(advisory.status, "SUCCESS");
    assert.equal(advisory.neuronsUsed, 85);
    assert.ok(advisory.latencyMs >= 0);
    assert.ok(advisory.academicExplanation.includes("23CS301"));
    assert.equal(advisory.attendanceAnalysis?.recoveryPlan?.requiredConsecutiveLectures, 24);
    assert.equal(advisory.officialRiskExplanation?.score, 45);
    assert.equal(advisory.officialRiskExplanation?.classification, "MODERATE");
    if (!advisory.groundingVerification.isValid) {
      console.log("TEST 4.3 VIOLATIONS:", JSON.stringify(advisory.groundingVerification.violations, null, 2));
    }
    assert.equal(advisory.groundingVerification.isValid, true);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Fix 4.4: Insufficient academic evidence (Semester 1 pending) returns deferred response without inference", async () => {
  const pendingStudent = {
    id: "stu-pending-01",
    displayName: "Pending Student",
    department: "Computer Science",
    semester: 1,
    currentSgpa: null,
    currentCgpa: null,
    activeBacklogsCount: 0,
    totalCreditsEarned: 0,
    totalCreditsRegistered: 20,
    courseRecords: [
      {
        courseCode: "23CS101",
        courseName: "Intro to Programming",
        credits: 4,
        grade: "PENDING",
        gradePoint: 0,
        resultStatus: "PASS",
        isBacklog: false,
      },
    ],
    missingIndicators: ["SGPA_UNRECORDED", "CGPA_UNRECORDED"],
  };

  const baseline = evaluateStudentBaseline({
    studentRef: pendingStudent.id,
    currentSgpa: null,
    currentCgpa: null,
    activeBacklogsCount: 0,
    department: pendingStudent.department,
    semester: pendingStudent.semester,
  });

  let fetchCalled = false;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    fetchCalled = true;
    return origFetch();
  };

  try {
    const res = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student: pendingStudent,
      baseline,
      forceRefresh: true,
    });

    assert.equal(fetchCalled, false, "Must not call Cloudflare when evidence is insufficient");
    assert.equal(res.isInsufficientEvidence, true);
    assert.equal(res.status, "SUCCESS");
    assert.ok(
      res.academicExplanation.toLowerCase().includes("withheld") ||
      res.academicExplanation.toLowerCase().includes("deferred") ||
      res.academicExplanation.toLowerCase().includes("insufficient")
    );
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Fix 4.5: EvidenceVerifier enforces 11 criteria strictly", () => {
  const student = {
    id: "stu-ev-01",
    displayName: "Test Student",
    department: "Computer Science",
    semester: 3,
    currentSgpa: 7.5,
    currentCgpa: 7.8,
    activeBacklogsCount: 1,
    totalCreditsEarned: 50,
    totalCreditsRegistered: 60,
    courseRecords: [
      {
        courseCode: "23CS301",
        courseName: "Data Structures",
        credits: 4,
        grade: "F",
        gradePoint: 0,
        resultStatus: "FAIL",
        isBacklog: true,
      },
    ],
    hasLongitudinalHistory: false, // Single-term register
  };

  const baseline = evaluateStudentBaseline({
    studentRef: student.id,
    currentSgpa: 7.5,
    currentCgpa: 7.8,
    activeBacklogsCount: 1,
    department: student.department,
    semester: student.semester,
  });

  // Valid response with diagnostic framing
  const validOutput = {
    academicExplanation: "Student has achieved an SGPA of 7.50 and CGPA of 7.80 with 1 active backlog.",
    subjectWeaknessAnalysis: [
      {
        courseCode: "23CS301",
        courseName: "Data Structures",
        observedDeficit: "Recommended diagnostic area: investigate understanding of Data Structures concepts.",
        prerequisiteGap: null,
      },
    ],
    supportiveInterventions: [],
  };

  const verifyValid = EvidenceVerifier.verifyAdvisory(validOutput, student, baseline);
  assert.equal(verifyValid.isValid, true);
  assert.equal(verifyValid.violations.length, 0);

  // Invalid response claiming fabricated GPA and unregistered course
  const invalidOutput = {
    academicExplanation: "Student has achieved an SGPA of 9.20 and CGPA of 9.50.",
    subjectWeaknessAnalysis: [
      {
        courseCode: "23CS999", // Unregistered
        courseName: "Quantum AI",
        observedDeficit: "Severe confirmed weakness",
        prerequisiteGap: null,
      },
    ],
    supportiveInterventions: [],
  };

  const verifyInvalid = EvidenceVerifier.verifyAdvisory(invalidOutput, student, baseline);
  assert.equal(verifyInvalid.isValid, false);
  assert.ok(verifyInvalid.violations.some((v) => v.category === "GPA_MISMATCH"));
  assert.ok(verifyInvalid.violations.some((v) => v.category === "UNREGISTERED_COURSE"));
});

test("Fix 4.6: Risk score immutability — rule-v2.0 score and classification are never modified by advisor", async () => {
  const student = {
    id: "stu-risk-immutable",
    displayName: "Risk Invariant Student",
    department: "Information Technology",
    semester: 4,
    currentSgpa: 5.5,
    currentCgpa: 5.8,
    activeBacklogsCount: 2,
    totalCreditsEarned: 50,
    totalCreditsRegistered: 80,
    attendanceRate: 58.0,
    currentRiskScore: 68,
    currentRiskLevel: "CRITICAL",
    riskFactors: [
      { factor: "Attendance", score: 35, description: "Attendance 58% is below statutory 60%" },
      { factor: "Academic", score: 25, description: "2 active backlogs" },
      { factor: "Coursework", score: 8, description: "Missing 2 assignments" },
    ],
    courseRecords: [
      {
        courseCode: "23IT401",
        courseName: "Operating Systems",
        credits: 4,
        grade: "F",
        gradePoint: 0,
        resultStatus: "FAIL",
        isBacklog: true,
      },
    ],
  };

  const baseline = evaluateStudentBaseline({
    studentRef: student.id,
    currentSgpa: student.currentSgpa,
    currentCgpa: student.currentCgpa,
    activeBacklogsCount: student.activeBacklogsCount,
    department: student.department,
    semester: student.semester,
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              academicExplanation: "Student is currently at critical risk under rule-v2.0 due to backlogs and low attendance.",
              academicOverview: {
                overallStanding: "Critical Academic Risk",
                strengths: [],
                concerns: ["Attendance below statutory 60%"],
                progressAssessment: "Completed 50 of 80 credits",
              },
              officialRiskExplanation: {
                score: 68,
                classification: "CRITICAL",
                attendanceContribution: 35,
                academicContribution: 25,
                courseworkContribution: 8,
                lmsContribution: 0,
                explanationSummary: "Rule-v2.0 deterministic assessment evaluated score 68/100 (CRITICAL).",
              },
              subjectWeaknessAnalysis: [
                {
                  courseCode: "23IT401",
                  courseName: "Operating Systems",
                  observedDeficit: "Recommended diagnostic area: investigate understanding of Operating Systems concepts.",
                  prerequisiteGap: null,
                },
              ],
              supportiveInterventions: [],
              fourWeekImprovementPlan: [],
              citations: [],
            }),
          },
        },
      ],
      usage: { neurons: 90 },
    }),
  });

  try {
    const res = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student,
      baseline,
      retrievedChunks: [],
      allowTranscriptInferenceWithoutRag: true,
      forceRefresh: true,
    });

    assert.equal(res.officialRiskExplanation?.score, 68);
    assert.equal(res.officialRiskExplanation?.classification, "CRITICAL");
    assert.equal(res.officialRiskExplanation?.attendanceContribution, 35);
    assert.equal(res.officialRiskExplanation?.academicContribution, 25);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Fix 4.7: Missing LMS and assignment metrics explicitly represented with no fabricated telemetry", async () => {
  const student = {
    id: "stu-missing-telemetry",
    displayName: "Missing Telemetry Student",
    department: "Computer Science",
    semester: 2,
    currentSgpa: 7.2,
    currentCgpa: 7.0,
    activeBacklogsCount: 0,
    totalCreditsEarned: 40,
    totalCreditsRegistered: 40,
    attendanceRate: null,
    assignmentSubmissionRate: null,
    lmsActivityHoursPerWeek: null,
    missingIndicators: ["ATTENDANCE_UNRECORDED", "ASSIGNMENTS_UNRECORDED", "LMS_UNRECORDED"],
    courseRecords: [
      {
        courseCode: "23CS201",
        courseName: "Data Structures",
        credits: 4,
        grade: "B+",
        gradePoint: 8,
        resultStatus: "PASS",
        isBacklog: false,
      },
    ],
  };

  const baseline = evaluateStudentBaseline({
    studentRef: student.id,
    currentSgpa: student.currentSgpa,
    currentCgpa: student.currentCgpa,
    activeBacklogsCount: student.activeBacklogsCount,
    department: student.department,
    semester: student.semester,
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              academicExplanation: "Student exhibits satisfactory academic standing with 0 active backlogs. Attendance, assignments, and LMS hours are unrecorded in register.",
              attendanceAnalysis: {
                attendanceRate: null,
                status: "UNRECORDED",
                riskContribution: "Attendance unrecorded",
              },
              courseworkAnalysis: {
                submissionRate: null,
                submissionStatus: "Coursework submission telemetry unrecorded.",
                concerns: [],
                practicalRecoveryRecommendations: [],
              },
              lmsEngagement: {
                hoursPerWeek: null,
                engagementLevel: "Unrecorded",
                participationStatus: "LMS engagement telemetry unrecorded.",
                recommendedImprovements: [],
              },
              dataLimitations: {
                hasMissingData: true,
                missingFields: ["ATTENDANCE_UNRECORDED", "ASSIGNMENTS_UNRECORDED", "LMS_UNRECORDED"],
                explanation: "Attendance, LMS, and assignment metrics are unrecorded in institutional register.",
              },
              missingDataExplanation: "Attendance, LMS, and assignment metrics are unrecorded in institutional register.",
              subjectWeaknessAnalysis: [],
              supportiveInterventions: [],
              fourWeekImprovementPlan: [],
              citations: [],
            }),
          },
        },
      ],
      usage: { neurons: 70 },
    }),
  });

  try {
    const res = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student,
      baseline,
      retrievedChunks: [],
      allowTranscriptInferenceWithoutRag: true,
      forceRefresh: true,
    });

    assert.equal(res.attendanceAnalysis?.status, "UNRECORDED");
    assert.equal(res.attendanceAnalysis?.attendanceRate, null);
    assert.equal(res.courseworkAnalysis?.submissionRate, null);
    assert.equal(res.lmsEngagement?.hoursPerWeek, null);
    assert.equal(res.dataLimitations?.hasMissingData, true);
    assert.ok(res.dataLimitations?.missingFields.includes("ATTENDANCE_UNRECORDED"));
    assert.equal(res.groundingVerification.isValid, true);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Fix 4.8: SourceVerifier validates citations against retrieved chunks and rejects fabricated document IDs", () => {
  KnowledgeService.ensureInitialized();
  const search = KnowledgeService.searchKnowledge({ text: "23CS501 dynamic programming algorithms" });
  assert.ok(search.chunks.length > 0);

  // Claim with real retrieved chunk
  const validClaims = [
    {
      documentId: search.chunks[0].chunk.documentId,
      documentTitle: search.chunks[0].chunk.documentTitle,
      supportingExcerpt: "Dynamic Programming: Students struggle with identifying overlapping subproblems",
    },
  ];
  const validRes = SourceVerifier.verifyCitations(validClaims, search.chunks, "Explanation referencing algorithms");
  assert.equal(validRes.isValid, true);
  assert.equal(validRes.citations.length, 1);
  assert.equal(validRes.fabricatedCitations.length, 0);

  // Claim with fabricated document ID
  const fabricatedClaims = [
    {
      documentId: "DOC-FAKE-NONEXISTENT-999",
      documentTitle: "Invented Syllabus Document",
      supportingExcerpt: "Fabricated excerpt",
    },
  ];
  const fabRes = SourceVerifier.verifyCitations(fabricatedClaims, search.chunks, "Explanation referencing fake doc");
  assert.equal(fabRes.isValid, false);
  assert.equal(fabRes.fabricatedCitations.length, 1);
  assert.ok(fabRes.fabricatedCitations[0].includes("DOC-FAKE-NONEXISTENT-999"));
});

test("Fix 4.9: Department curriculum retrieval for CSE, IT, and BBA", () => {
  KnowledgeService.ensureInitialized();

  // CSE Retrieval
  const cseRes = KnowledgeService.searchKnowledge({
    text: "23CS501 asymptotic complexity dynamic programming",
    department: "Computer Science",
  });
  assert.ok(cseRes.chunks.length > 0);
  assert.equal(cseRes.chunks[0].chunk.documentId, "DOC-SYNTH-CS-CURR-01");

  // IT Retrieval
  const itRes = KnowledgeService.searchKnowledge({
    text: "IT301 cloud virtualization storage infrastructure",
    department: "Information Technology",
  });
  assert.ok(itRes.chunks.length > 0);
  assert.ok(itRes.chunks.some((c) => c.chunk.documentId === "DOC-IT-CLOUD" || c.chunk.department === "Information Technology"));

  // BBA Retrieval
  const bbaRes = KnowledgeService.searchKnowledge({
    text: "BBA103 financial accounting balance sheet journal ledger",
    department: "Business Administration",
  });
  assert.ok(bbaRes.chunks.length > 0);
  assert.ok(bbaRes.chunks.some((c) => c.chunk.documentId === "DOC-BBA-MARKETING-FINANCE" || c.chunk.department === "School of Management"));
});

test("Fix 4.10: Universal institutional documents retrieved across all departments", () => {
  KnowledgeService.ensureInitialized();

  // Attendance regulations retrieved even when querying within CSE department
  const attRes = KnowledgeService.searchKnowledge({
    text: "attendance regulations 75 percent minimum statutory threshold debarment recovery",
    department: "Computer Science",
  });
  assert.ok(attRes.chunks.length > 0);
  assert.ok(attRes.chunks.some((c) => c.chunk.documentId === "DOC-ATTENDANCE-REGULATION"));

  // Mentoring framework retrieved when querying within IT department
  const mentorRes = KnowledgeService.searchKnowledge({
    text: "faculty mentor counseling 1-on-1 bi-weekly milestone check",
    department: "Information Technology",
  });
  assert.ok(mentorRes.chunks.length > 0);
  assert.ok(mentorRes.chunks.some((c) => c.chunk.documentId === "DOC-MENTORING-FRAMEWORK"));
});

test("Fix 4.11: Idempotent initialization of KnowledgeService", () => {
  KnowledgeService.ensureInitialized();
  const count1 = KnowledgeService.getAllDocuments().length;
  KnowledgeService.ensureInitialized();
  const count2 = KnowledgeService.getAllDocuments().length;
  assert.equal(count1, count2);
  assert.ok(count1 >= 16, `Expected at least 16 academic documents, got ${count1}`);
});

test("Fix 4.12: Non-official disclaimer on generated resources (GENERATED_ACADEMIC_RESOURCE)", () => {
  for (const doc of ACADEMIC_KNOWLEDGE_DOCUMENTS) {
    assert.equal(doc.classification, "GENERATED_ACADEMIC_RESOURCE");
    assert.equal(doc.sourceStatus, "SIMULATED_DEMO");
    assert.ok(doc.disclaimer.includes("NOT AN OFFICIAL"));
  }
});

test("Fix 4.13: Diagnostic framing on backlog topics (no fabricated topic deficiency claims)", () => {
  const student = {
    id: "stu-backlog-diag",
    displayName: "Diagnostic Test Student",
    department: "Computer Science",
    semester: 5,
    currentSgpa: 5.5,
    currentCgpa: 5.8,
    activeBacklogsCount: 1,
    courseRecords: [
      {
        courseCode: "23CS501",
        courseName: "Design and Analysis of Algorithms",
        credits: 4,
        grade: "F",
        gradePoint: 0,
        resultStatus: "FAIL",
        isBacklog: true,
        hasModuleLevelEvidence: false,
      },
    ],
  };

  const baseline = evaluateStudentBaseline({
    studentRef: student.id,
    currentSgpa: 5.5,
    currentCgpa: 5.8,
    activeBacklogsCount: 1,
    department: student.department,
    semester: student.semester,
  });

  const rawOutput = {
    academicExplanation: "Student requires academic support in 23CS501.",
    subjectWeaknessAnalysis: [
      {
        courseCode: "23CS501",
        courseName: "Design and Analysis of Algorithms",
        observedDeficit: "Failed course assessment.",
        prerequisiteGap: null,
      },
    ],
  };

  const verify = EvidenceVerifier.verifyAdvisory(rawOutput, student, baseline);
  assert.equal(verify.isValid, true);
  // Post-processing in CloudflareAdvisorClient automatically applies diagnostic framing
});

test("Fix 4.14: Single-semester profile never triggers unsubstantiated longitudinal trend claim", async () => {
  const student = {
    id: "stu-trend-check",
    displayName: "Single Term Student",
    department: "Computer Science",
    semester: 3,
    currentSgpa: 5.2,
    currentCgpa: 5.5,
    activeBacklogsCount: 1,
    totalCreditsEarned: 40,
    totalCreditsRegistered: 60,
    hasLongitudinalHistory: false, // Single-term register
    courseRecords: [
      {
        courseCode: "23CS301",
        courseName: "Data Structures",
        credits: 4,
        grade: "F",
        gradePoint: 0,
        resultStatus: "FAIL",
        isBacklog: true,
      },
    ],
  };

  const baseline = evaluateStudentBaseline({
    studentRef: student.id,
    currentSgpa: 5.2,
    currentCgpa: 5.5,
    activeBacklogsCount: 1,
    department: student.department,
    semester: student.semester,
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              academicExplanation: "The student shows a declining academic trend and deteriorating performance trend over time.",
              academicOverview: {
                overallStanding: "Academic Monitoring",
                strengths: [],
                concerns: ["Backlog"],
                progressAssessment: "Credit progression checked",
              },
              subjectWeaknessAnalysis: [],
              supportiveInterventions: [],
              fourWeekImprovementPlan: [],
              citations: [],
            }),
          },
        },
      ],
      usage: { neurons: 80 },
    }),
  });

  try {
    const res = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student,
      baseline,
      retrievedChunks: [],
      allowTranscriptInferenceWithoutRag: true,
      forceRefresh: true,
    });

    assert.ok(
      !res.academicExplanation.toLowerCase().includes("declining academic trend"),
      "Must sanitize unsubstantiated longitudinal trend claims"
    );
    assert.ok(res.academicExplanation.includes("provisional single-term performance observation"));
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Fix 4.15: Illustrative prerequisite labeling (never asserted as official requirement)", async () => {
  const student = {
    id: "stu-prereq-check",
    displayName: "Prereq Student",
    department: "Computer Science",
    semester: 5,
    currentSgpa: 6.0,
    currentCgpa: 6.2,
    activeBacklogsCount: 1,
    totalCreditsEarned: 70,
    totalCreditsRegistered: 80,
    courseRecords: [
      {
        courseCode: "23CS501",
        courseName: "Design & Analysis of Algorithms",
        credits: 4,
        grade: "F",
        gradePoint: 0,
        resultStatus: "FAIL",
        isBacklog: true,
        prerequisiteCourseCode: "23CS301",
        prerequisiteCourseName: "Data Structures",
      },
    ],
  };

  const baseline = evaluateStudentBaseline({
    studentRef: student.id,
    currentSgpa: 6.0,
    currentCgpa: 6.2,
    activeBacklogsCount: 1,
    department: student.department,
    semester: student.semester,
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              academicExplanation: "Student backlog in 23CS501 requires prerequisite review.",
              subjectWeaknessAnalysis: [
                {
                  courseCode: "23CS501",
                  courseName: "Design & Analysis of Algorithms",
                  observedDeficit: "Recommended diagnostic area: investigate understanding of algorithms",
                  prerequisiteGap: "23CS301 (Data Structures)",
                },
              ],
              supportiveInterventions: [],
              fourWeekImprovementPlan: [],
              citations: [],
            }),
          },
        },
      ],
      usage: { neurons: 80 },
    }),
  });

  try {
    const res = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student,
      baseline,
      retrievedChunks: [],
      allowTranscriptInferenceWithoutRag: true,
      forceRefresh: true,
    });

    const prereqGap = res.subjectWeaknessAnalysis[0].prerequisiteGap;
    assert.ok(prereqGap?.includes("Illustrative prerequisite — non-official"));
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Fix 4.16: In-memory demo rate limits: 15 calls/min and 50 calls/day per-process guards", () => {
  _resetRateTrackerForTesting();

  // Test normal state
  const initial = checkLocalProcessRateLimits();
  assert.equal(initial.allowed, true);

  // Trigger burst limit (15 calls/min)
  _setTrackerCountsForTesting({ countThisMinute: 15 });
  const burstCheck = checkLocalProcessRateLimits();
  assert.equal(burstCheck.allowed, false);
  assert.equal(burstCheck.quotaExhausted, false);
  assert.ok((burstCheck.retryAfterSeconds || 0) > 0);

  // Reset and test daily limit (50 calls/day)
  _resetRateTrackerForTesting();
  _setTrackerCountsForTesting({ totalCallsToday: 50 });
  const dayCheck = checkLocalProcessRateLimits();
  assert.equal(dayCheck.allowed, false);
  assert.equal(dayCheck.quotaExhausted, true);

  // Clean up
  _resetRateTrackerForTesting();
});

test("Fix 4.17: Attendance deficit where recovery is mathematically unreachable in remaining lectures", () => {
  // Target 100% when lectures are already missed:
  // p = 1.0 (100%), conducted = 40, attended = 30 (missed = 10)
  // Reaching 100% is mathematically impossible because missed > 0.
  const unreachable = calculateAttendanceRecovery(30, 40, null, 100);
  assert.equal(unreachable.isMathematicallyUnreachable, true);
  assert.equal(unreachable.requiredConsecutiveLectures, null);
  assert.equal(unreachable.isSatisfied, false);
});

test("Fix 4.18: Network timeout recovery: aborts cleanly and returns structured error", async () => {
  const student = {
    id: "stu-timeout-test",
    displayName: "Timeout Test Student",
    department: "Computer Science",
    semester: 3,
    currentSgpa: 6.0,
    currentCgpa: 6.0,
    activeBacklogsCount: 0,
    courseRecords: [],
  };

  const baseline = evaluateStudentBaseline({
    studentRef: student.id,
    currentSgpa: 6.0,
    currentCgpa: 6.0,
    activeBacklogsCount: 0,
    department: student.department,
    semester: student.semester,
  });

  const origFetch = globalThis.fetch;
  // Mock fetch that hangs until aborted
  globalThis.fetch = async (_url, options) => {
    return new Promise((_, reject) => {
      if (options?.signal) {
        options.signal.addEventListener("abort", () => {
          const err = new Error("This operation was aborted");
          err.name = "AbortError";
          reject(err);
        });
      }
    });
  };

  try {
    const res = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student,
      baseline,
      timeoutMs: 50, // 50ms timeout
      retrievedChunks: [],
      allowTranscriptInferenceWithoutRag: true,
      forceRefresh: true,
      maxRetries: 0,
    });

    assert.equal(res.success, false);
    assert.equal(res.status, "ERROR");
    assert.equal(res.error?.code, "TIMEOUT");
    assert.ok(res.error?.message.includes("timed out"));
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Fix 4.19: Four-week improvement plan has concrete, actionable weekly progression milestones", async () => {
  const student = {
    id: "stu-plan-test",
    displayName: "Plan Student",
    department: "Computer Science",
    semester: 4,
    currentSgpa: 5.0,
    currentCgpa: 5.2,
    activeBacklogsCount: 1,
    totalCreditsEarned: 50,
    totalCreditsRegistered: 70,
    courseRecords: [
      {
        courseCode: "23CS401",
        courseName: "Database Engineering",
        credits: 4,
        grade: "F",
        gradePoint: 0,
        resultStatus: "FAIL",
        isBacklog: true,
      },
    ],
  };

  const baseline = evaluateStudentBaseline({
    studentRef: student.id,
    currentSgpa: 5.0,
    currentCgpa: 5.2,
    activeBacklogsCount: 1,
    department: student.department,
    semester: student.semester,
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              academicExplanation: "Student requires 4-week recovery in Database Engineering.",
              fourWeekImprovementPlan: [
                {
                  weekNumber: 1,
                  focusArea: "Entity-Relationship Modeling & Normalization",
                  recommendedActivity: "Complete 5 schema normalization exercises up to BCNF",
                  verificationMetric: "Mentor reviews normalization worksheets",
                },
                {
                  weekNumber: 2,
                  focusArea: "Relational Algebra & SQL Query Optimization",
                  recommendedActivity: "Write and optimize complex JOIN queries in PostgreSQL",
                  verificationMetric: "Course instructor checks lab workbench submissions",
                },
                {
                  weekNumber: 3,
                  focusArea: "Transaction Management & ACID properties",
                  recommendedActivity: "Solve concurrency and deadlock recovery scenarios",
                  verificationMetric: "Diagnostic quiz score verified by mentor",
                },
                {
                  weekNumber: 4,
                  focusArea: "Mock Examination & Comprehensive Revision",
                  recommendedActivity: "Complete 2-hour timed diagnostic mock paper",
                  verificationMetric: "Mock score logged and compared against passing benchmark",
                },
              ],
              subjectWeaknessAnalysis: [],
              supportiveInterventions: [],
              citations: [],
            }),
          },
        },
      ],
      usage: { neurons: 80 },
    }),
  });

  try {
    const res = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student,
      baseline,
      retrievedChunks: [],
      allowTranscriptInferenceWithoutRag: true,
      forceRefresh: true,
    });

    assert.equal(res.fourWeekImprovementPlan.length, 4);
    assert.equal(res.fourWeekImprovementPlan[0].weekNumber, 1);
    assert.equal(res.fourWeekImprovementPlan[0].focusArea, "Entity-Relationship Modeling & Normalization");
    assert.ok(res.fourWeekImprovementPlan[0].verificationMetric.length > 0);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Fix 4.20: Complete end-to-end integration produces all 10 structured academic sections", async () => {
  const student = {
    id: "stu-e2e-10sec",
    displayName: "Complete 10-Section Student",
    department: "Computer Science",
    semester: 4,
    currentSgpa: 5.8,
    currentCgpa: 6.1,
    activeBacklogsCount: 1,
    totalCreditsEarned: 60,
    totalCreditsRegistered: 80,
    attendanceRate: 64.0,
    totalLecturesAttended: 32,
    totalLecturesConducted: 50,
    assignmentSubmissionRate: 75.0,
    lmsActivityHoursPerWeek: 3.0,
    currentRiskScore: 52,
    currentRiskLevel: "MODERATE",
    riskFactors: [
      { factor: "Attendance", score: 25, description: "Attendance below 75%" },
      { factor: "Backlog", score: 20, description: "1 active backlog" },
    ],
    previousInterventions: [
      {
        id: "INT-PREV-01",
        title: "Academic Milestone Review",
        targetRole: "FACULTY_MENTOR",
        status: "COMPLETED",
      },
    ],
    courseRecords: [
      {
        courseCode: "23CS401",
        courseName: "Database Engineering",
        credits: 4,
        grade: "F",
        gradePoint: 0,
        resultStatus: "FAIL",
        isBacklog: true,
      },
    ],
  };

  const baseline = evaluateStudentBaseline({
    studentRef: student.id,
    currentSgpa: 5.8,
    currentCgpa: 6.1,
    activeBacklogsCount: 1,
    department: student.department,
    semester: student.semester,
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              academicExplanation: "Comprehensive student analysis for 23CS401 and attendance catch-up.",
              academicOverview: {
                overallStanding: "Academic Monitoring Required",
                strengths: ["Regular midterm attendance"],
                concerns: ["Database backlog"],
                progressAssessment: "Completed 60 of 80 credits",
                missingInformation: [],
              },
              academicPerformance: {
                cgpaAnalysis: "Cumulative CGPA is 6.10",
                sgpaAnalysis: "Current Term SGPA is 5.80",
                failedSubjects: ["23CS401 - Database Engineering"],
                creditStatus: "Completed 60 of 80 credits",
                studyPriorities: ["Database Normalization"],
              },
              courseworkAnalysis: {
                submissionRate: 75.0,
                submissionStatus: "75.0% coursework submitted",
                concerns: [],
                practicalRecoveryRecommendations: ["Submit pending queries"],
              },
              lmsEngagement: {
                hoursPerWeek: 3.0,
                engagementLevel: "Moderate",
                participationStatus: "3.0 hrs/wk",
                recommendedImprovements: ["Access database slides"],
              },
              subjectWeaknessAnalysis: [
                {
                  courseCode: "23CS401",
                  courseName: "Database Engineering",
                  observedDeficit: "Recommended diagnostic area: investigate understanding of Database Engineering concepts.",
                  prerequisiteGap: null,
                },
              ],
              supportiveInterventions: [],
              fourWeekImprovementPlan: [
                {
                  weekNumber: 1,
                  focusArea: "Schema Design",
                  recommendedActivity: "ER diagrams",
                  verificationMetric: "Mentor checks diagrams",
                },
              ],
              facultyRecommendations: {
                priorityAreas: ["Database backlog"],
                mentoringDiscussionTopics: ["Study routine"],
                suggestedInquiryQuestions: ["Do you understand SQL joins?"],
                supportiveActions: ["Assign peer tutor"],
                escalationCriteria: null,
              },
              citations: [],
            }),
          },
        },
      ],
      usage: { neurons: 85 },
    }),
  });

  try {
    const res = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student,
      baseline,
      retrievedChunks: [],
      allowTranscriptInferenceWithoutRag: true,
      forceRefresh: true,
    });

    assert.equal(res.success, true);
    assert.ok(res.academicOverview);
    assert.ok(res.attendanceAnalysis);
    assert.ok(res.academicPerformance);
    assert.ok(res.courseworkAnalysis);
    assert.ok(res.lmsEngagement);
    assert.ok(res.officialRiskExplanation);
    assert.ok(res.fourWeekImprovementPlan);
    assert.ok(res.facultyRecommendations);
    assert.ok(res.previousInterventionReview);
    assert.ok(res.dataLimitations);
    assert.equal(res.previousInterventionReview.totalRecorded, 1);
    assert.equal(res.previousInterventionReview.completedCount, 1);
    assert.equal(res.officialRiskExplanation.score, 52);
    assert.equal(res.officialRiskExplanation.classification, "MODERATE");
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Fix 4.17 (Task 4): Academic Data Consistency — Unverified Course Credits, P/IN_PROGRESS Conflict & Full Section Reconciliation", async () => {
  // 1. Actual ADT25SOCB0072 profile from Supabase:
  //    - 10 course records in Semester 1 (AY2024_25_ODD), all carrying uniform credits = 3.0 placeholder default
  //    - 5 confirmed PASS courses: 23SHD1005 (A), 23SHD1146 (A), 25CSE1108 (B+), 23ASH1108 (B), 25SVS1002 (B) -> 15 default credits
  //    - 1 unresolved status conflict: 23ASH1103 (Grade P, GP 4.00, DB result_status = IN_PROGRESS)
  //    - 4 active failed backlogs: 23ASH1105 (F), 23CSE1101 (F), 23CSE1102R (F), 23CSE1104 (F) -> 0 earned credits
  //    - Student summary: total_credits_earned = 11, total_credits_registered = 11, SGPA = 3.24, CGPA = 3.24
  const adtStudent = {
    id: "stu-adt25socb0072",
    token: "ADT25SOCB0072",
    displayName: "Dhage Aditya Shesherao",
    department: "Computer Science and Engineering",
    semester: 1,
    academicYear: "FY",
    currentSgpa: 3.24,
    currentCgpa: 3.24,
    activeBacklogsCount: 4,
    totalCreditsEarned: 11,
    totalCreditsRegistered: 11,
    attendanceRate: 50.0,
    totalLecturesAttended: 1,
    totalLecturesConducted: 2,
    totalLecturesMissed: 1,
    institutionalAttendanceTarget: 75,
    assignmentSubmissionRate: 30.8,
    lmsActivityHoursPerWeek: 5.8,
    currentRiskScore: 82.8,
    currentRiskLevel: "CRITICAL",
    courseRecords: [
      { courseCode: "23ASH1103", courseName: "23ASH1103 Coursework", credits: 3, creditsEarned: 3, grade: "P", gradePoint: 4.0, resultStatus: "IN_PROGRESS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23ASH1105", courseName: "23ASH1105 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23ASH1108", courseName: "23ASH1108 Coursework", credits: 3, creditsEarned: 3, grade: "B", gradePoint: 6.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1101", courseName: "23CSE1101 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1102R", courseName: "23CSE1102R Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1104", courseName: "23CSE1104 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23SHD1005", courseName: "23SHD1005 Coursework", credits: 3, creditsEarned: 3, grade: "A", gradePoint: 8.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23SHD1146", courseName: "23SHD1146 Coursework", credits: 3, creditsEarned: 3, grade: "A", gradePoint: 8.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "25CSE1108", courseName: "25CSE1108 Coursework", credits: 3, creditsEarned: 3, grade: "B+", gradePoint: 7.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "25SVS1002", courseName: "25SVS1002 Coursework", credits: 3, creditsEarned: 3, grade: "B", gradePoint: 6.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
    ],
    hasLongitudinalHistory: false,
  };

  const recAdt = reconcileAcademicEvidence(adtStudent);
  assert.equal(recAdt.hasUnverifiedCourseCredits, true, "Must detect 15/18 vs 11 earned credit mismatch");
  assert.equal(recAdt.creditsEarned, 11, "Must preserve authoritative 11 earned credits from student summary");
  assert.equal(recAdt.creditsRegistered, null, "Copied registered credit denominator must not be treated as verified");
  assert.equal(recAdt.failedCourseCredits, null, "Must not report derived backlog credit total (12)");
  assert.equal(recAdt.passedCourses.length, 5, "Must identify exactly 5 confirmed PASS courses");
  assert.equal(recAdt.statusConflictCourses.length, 1, "Must keep 23ASH1103 separate as an unresolved status conflict");
  assert.equal(recAdt.statusConflictCourses[0].courseCode, "23ASH1103");
  assert.equal(recAdt.officialActiveBacklogsCount, 4, "Must identify 4 active backlogs");
  assert.equal(recAdt.identifiedBacklogCourses.length, 4);
  assert.ok(!recAdt.creditStatusText.includes("11 of 11"));
  assert.ok(!recAdt.creditStatusText.includes("6 passed"));
  assert.ok(!recAdt.creditStatusText.includes("12 backlog"));
  assert.ok(recAdt.creditStatusText.includes("The student summary register records 11 earned credits. Five courses are confirmed PASS"));
  assert.ok(recAdt.creditStatusText.includes("one course has an unresolved Grade P / IN_PROGRESS status conflict (23ASH1103)"));
  assert.ok(recAdt.sgpaAnalysisText.includes("5 confirmed PASS courses"));
  assert.ok(recAdt.sgpaAnalysisText.includes("1 unresolved Grade P/IN_PROGRESS status conflict (23ASH1103)"));
  assert.ok(recAdt.sgpaAnalysisText.includes("4 active backlogs"));

  // End-to-end advisory generation check for ADT25SOCB0072 ensuring Gemma cannot reintroduce 3 cr / 12 cr / 15 cr / 6 passes
  const baseline = evaluateStudentBaseline({
    studentRef: adtStudent.token,
    currentSgpa: adtStudent.currentSgpa,
    currentCgpa: adtStudent.currentCgpa,
    activeBacklogsCount: adtStudent.activeBacklogsCount,
    department: adtStudent.department,
    semester: adtStudent.semester,
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("cloudflare.com")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  academicExplanation:
                    "Student has 6 confirmed passing courses totaling 18 credits and 4 active backlogs totaling 12 credits (3 credits each).",
                  academicOverview: {
                    overallStanding: "Critical Risk",
                    strengths: ["Passed 6 courses"],
                    concerns: ["12 backlog credits"],
                    progressAssessment: "Completed 11 of 11 credits",
                    missingInformation: [],
                  },
                  academicPerformance: {
                    cgpaAnalysis: "CGPA is 3.24",
                    sgpaAnalysis: "SGPA is 3.24",
                    failedSubjects: ["23CSE1101 (3 cr)"],
                    creditStatus: "Completed 11 of 11 credits",
                    studyPriorities: ["Clear backlogs"],
                  },
                  subjectWeaknessAnalysis: [],
                  supportiveInterventions: [],
                  fourWeekImprovementPlan: [
                    {
                      weekNumber: 1,
                      focusArea: "Clear 12 backlog credits",
                      recommendedActivity: "Study 3 credits per course",
                      verificationMetric: "Mentor check",
                    },
                  ],
                  citations: [],
                }),
              },
            },
          ],
          usage: { neurons: 75 },
        }),
      };
    }
    return origFetch(url, init);
  };

  try {
    _resetRateTrackerForTesting();
    const advisory = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student: adtStudent,
      baseline,
      retrievedChunks: [],
      allowTranscriptInferenceWithoutRag: true,
      forceRefresh: true,
    });

    assert.equal(advisory.success, true);
    assert.equal(advisory.academicOverview.strengths.length, 5, "Only the 5 confirmed PASS courses in strengths");
    assert.ok(advisory.academicOverview.strengths.every((s) => !s.includes("3 cr")), "No unverified 3 cr in strengths");
    assert.ok(
      advisory.academicOverview.concerns.some((c) => c.includes("Unresolved status conflict in 23ASH1103")),
      "23ASH1103 status conflict must be explicitly listed in concerns"
    );
    assert.equal(advisory.academicPerformance.failedSubjects.length, 4, "All 4 active backlogs in failedSubjects");
    assert.ok(
      advisory.academicPerformance.failedSubjects.every((s) => !s.includes("3 cr") && s.includes("0 credits earned")),
      "No unverified 3 cr in failedSubjects"
    );
    assert.equal(advisory.academicPerformance.statusConflictSubjects.length, 1);
    assert.ok(advisory.academicPerformance.statusConflictSubjects[0].includes("23ASH1103"));
    assert.equal(advisory.academicPerformance.hasUnverifiedCourseCredits, true);
    assert.ok(!advisory.academicExplanation.includes("12 credits"));
    assert.ok(!advisory.academicExplanation.includes("18 credits"));
    assert.ok(!advisory.academicExplanation.includes("6 confirmed passing courses"));
    assert.ok(!advisory.fourWeekImprovementPlan[0].focusArea.includes("12 backlog credits"));
  } finally {
    globalThis.fetch = origFetch;
  }

  // 2. Valid reconciled-credit case: uniform 3-credit courses that genuinely sum to totalCreditsEarned (4 * 3 = 12)
  const validUniformThreeCreditStudent = reconcileAcademicEvidence({
    id: "stu-valid-3cr",
    displayName: "Valid Uniform 3Cr Student",
    department: "CSE",
    semester: 2,
    currentSgpa: 7.5,
    currentCgpa: 7.5,
    activeBacklogsCount: 1,
    totalCreditsEarned: 12,
    totalCreditsRegistered: 15,
    courseRecords: [
      { courseCode: "23CSE2003", courseName: "Software Engineering", credits: 3, grade: "A", gradePoint: 8, resultStatus: "PASS", isBacklog: false },
      { courseCode: "23CSE2009", courseName: "Principles of Programming Languages", credits: 3, grade: "B+", gradePoint: 7, resultStatus: "PASS", isBacklog: false },
      { courseCode: "23CSE1007", courseName: "Computer Organization & Architecture", credits: 3, grade: "A", gradePoint: 8, resultStatus: "PASS", isBacklog: false },
      { courseCode: "23CSE1010", courseName: "Discrete Mathematical Structures", credits: 3, grade: "B+", gradePoint: 7, resultStatus: "PASS", isBacklog: false },
      { courseCode: "23CSE1011", courseName: "Digital Logic Design & Microprocessors", credits: 3, grade: "F", gradePoint: 0, resultStatus: "FAIL", isBacklog: true },
    ],
  });
  assert.equal(
    validUniformThreeCreditStudent.hasUnverifiedCourseCredits,
    false,
    "Uniform 3-credit courses whose PASS sum matches totalCreditsEarned (12 === 12) must be treated as verified"
  );
  assert.equal(validUniformThreeCreditStudent.failedCourseCredits, 3);
  assert.ok(validUniformThreeCreditStudent.creditStatusText.includes("Completed 12 of 15 registered credits"));

  // 3. Partial backlog course identification (3 of 4 identified)
  const partialBacklog = reconcileAcademicEvidence({
    ...adtStudent,
    courseRecords: adtStudent.courseRecords.filter((c) => c.courseCode !== "23CSE1102R"),
  });
  assert.equal(
    partialBacklog.backlogIdentificationDisclosure,
    "3 of 4 active backlogs identified; details for one course are unavailable."
  );

  // 4. Passed re-examination (cleared backlog)
  const clearedReExam = reconcileAcademicEvidence({
    id: "stu-cleared",
    displayName: "Cleared ReExam",
    department: "CSE",
    semester: 2,
    currentSgpa: 7.2,
    currentCgpa: 6.9,
    activeBacklogsCount: 1,
    totalCreditsEarned: 2,
    totalCreditsRegistered: 2,
    courseRecords: [
      { courseCode: "23CSE1101", courseName: "Computational Thinking", credits: 2, grade: "F", gradePoint: 0, resultStatus: "FAIL", isBacklog: true, attemptNumber: 1 },
      { courseCode: "23CSE1101", courseName: "Computational Thinking", credits: 2, grade: "B", gradePoint: 7, resultStatus: "PASS", isBacklog: false, attemptNumber: 2, reExamStatus: "PASSED" },
    ],
  });
  assert.equal(clearedReExam.officialActiveBacklogsCount, 0);
  assert.equal(clearedReExam.clearedBacklogCourses.length, 1);

  // 5. Repeated failed attempts for the same course
  const repeatedFail = reconcileAcademicEvidence({
    id: "stu-repeat",
    displayName: "Repeated Fail",
    department: "CSE",
    semester: 2,
    currentSgpa: 5.0,
    currentCgpa: 5.0,
    activeBacklogsCount: 2,
    totalCreditsEarned: 0,
    totalCreditsRegistered: 3,
    courseRecords: [
      { courseCode: "23ASH1105", courseName: "Engineering Physics", credits: 3, grade: "F", gradePoint: 0, resultStatus: "FAIL", isBacklog: true, attemptNumber: 1 },
      { courseCode: "23ASH1105", courseName: "Engineering Physics", credits: 3, grade: "F", gradePoint: 0, resultStatus: "FAIL", isBacklog: true, attemptNumber: 2 },
    ],
  });
  assert.equal(repeatedFail.officialActiveBacklogsCount, 1);
  assert.equal(repeatedFail.identifiedBacklogCourses[0].attemptsCount, 2);

  // 6. Missing credit information
  const missingCredits = reconcileAcademicEvidence({
    id: "stu-no-credits",
    displayName: "Missing Credits",
    department: "CSE",
    semester: 1,
    currentSgpa: null,
    currentCgpa: 6.4,
    activeBacklogsCount: 0,
    totalCreditsEarned: null,
    totalCreditsRegistered: null,
    courseRecords: [],
  });
  assert.equal(missingCredits.creditsEarned, null);
  assert.equal(missingCredits.creditsRegistered, null);
  assert.ok(missingCredits.creditStatusText.includes("unrecorded in the institutional register"));
});

test("Fix 4.21 (Task 5): Knowledge Library, Course-Code Extraction, Retrieval Accuracy & Citation Integrity", async () => {
  // 1. Course-code extraction supports all EDU-INSIGHT formats and rejects invalid near-matches
  const validCodesText =
    "Courses: 23CSE1101, 23CSE1102R, 23ASH1103, 25MBDM2701, 25MBHR2701, 23CSE2007, CS301, IT301, BBA101.";
  const extractedValid = TextCleaner.extractCourseCodes(validCodesText);
  assert.deepEqual(extractedValid, [
    "23CSE1101",
    "23CSE1102R",
    "23ASH1103",
    "25MBDM2701",
    "25MBHR2701",
    "23CSE2007",
    "CS301",
    "IT301",
    "BBA101",
  ]);

  const invalidNearMatches =
    "Student ADT25SOCB0072 Doc DOC-CS301 Hash SHA256 Status HTTP200 RFC2616 TooLong 23CSE11019 TooShort 23CSE11 BadSuffix 23CSE1102X";
  assert.deepEqual(
    TextCleaner.extractCourseCodes(invalidNearMatches),
    [],
    "Must reject student IDs, hyphenated document IDs, and malformed course codes"
  );

  // 2 & 3. First-year CSE & Engineering retrieval for 23CSE1101, 23CSE1102R, 25CSE1108, 23ASH1103, 23ASH1105, 23CSE1104
  const ctRes = KnowledgeService.searchKnowledge({
    text: "23CSE1101 Computational Thinking flowchart pseudocode",
    department: "Computer Science & Engineering",
  });
  assert.ok(ctRes.chunks.length > 0);
  assert.equal(ctRes.chunks[0].chunk.chunkId, "DOC-CSE-FY-PROGRAMMING-C1");

  const cProgRes = KnowledgeService.searchKnowledge({
    text: "23CSE1102R C Programming pointers arrays malloc struct",
    department: "Computer Science & Engineering",
  });
  assert.ok(cProgRes.chunks.length > 0);
  assert.equal(cProgRes.chunks[0].chunk.chunkId, "DOC-CSE-FY-PROGRAMMING-C2");

  // 5. No retrieval of unrelated Semester 5 Algorithms (23CS501) for First-Year C Programming query
  assert.ok(
    cProgRes.chunks.every((c) => c.chunk.documentId !== "DOC-SYNTH-CS-CURR-01"),
    "First-year C Programming query must NEVER retrieve Semester 5 Algorithms (23CS501)"
  );
  const cProgNoCodeRes = KnowledgeService.searchKnowledge({
    text: "C programming pointers arrays malloc functions",
    department: "Computer Science & Engineering",
  });
  assert.equal(cProgNoCodeRes.chunks[0].chunk.chunkId, "DOC-CSE-FY-PROGRAMMING-C2");
  assert.ok(
    cProgNoCodeRes.chunks.every((c) => c.chunk.chunkId !== "DOC-SYNTH-CS-CURR-01-C1"),
    "Unqualified C programming query must not retrieve Dynamic Programming (23CS501)"
  );

  const mathRes = KnowledgeService.searchKnowledge({
    text: "23ASH1103 Mathematical Foundations matrices eigenvalues linear algebra",
    department: "Computer Science & Engineering",
  });
  assert.equal(mathRes.chunks[0].chunk.chunkId, "DOC-FY-ENGINEERING-SCIENCES-C1");

  const physRes = KnowledgeService.searchKnowledge({
    text: "23ASH1105 Engineering Physics optics quantum mechanics semiconductor",
    department: "Computer Science & Engineering",
  });
  assert.equal(physRes.chunks[0].chunk.chunkId, "DOC-FY-ENGINEERING-SCIENCES-C2");

  const eeeRes = KnowledgeService.searchKnowledge({
    text: "23CSE1104 Electrical and Electronics Engineering Kirchhoff Thevenin AC circuits",
    department: "Computer Science & Engineering",
  });
  assert.equal(eeeRes.chunks[0].chunk.chunkId, "DOC-FY-ENGINEERING-SCIENCES-C3");

  // 4. IT Web Technologies (21BTIT502 / 23IT3001), Software Engineering (23IT2003), and Networking (23IT2111)
  const itWebRes = KnowledgeService.searchKnowledge({
    text: "21BTIT502 23IT3001 web technologies HTML CSS JavaScript React REST API fullstack",
    department: "Information Technology",
  });
  assert.ok(itWebRes.chunks.length > 0);
  assert.equal(itWebRes.chunks[0].chunk.chunkId, "DOC-IT-WEB-FULLSTACK-C1");

  const itSeRes = KnowledgeService.searchKnowledge({
    text: "23IT2003 software engineering agile scrum database normalization",
    department: "Information Technology",
  });
  assert.ok(itSeRes.chunks.length > 0);
  assert.equal(itSeRes.chunks[0].chunk.chunkId, "DOC-IT-WEB-FULLSTACK-C2");

  const itNetRes = KnowledgeService.searchKnowledge({
    text: "23IT2111 computer communication networks subnetting VLSM OSPF TCP",
    department: "Information Technology",
  });
  assert.ok(itNetRes.chunks.length > 0);
  assert.equal(itNetRes.chunks[0].chunk.chunkId, "DOC-IT-FUNDAMENTALS-C3");

  // Ensure CSE content is not exposed to BBA / School of Management
  const bbaFilterCheck = KnowledgeService.searchKnowledge({
    text: "23CSE1102R C programming pointers malloc",
    department: "School of Management",
  });
  assert.equal(bbaFilterCheck.chunks.length, 0, "CSE course guide must not leak to BBA department");

  // 6. Backlog-first retrieval priority for student profile (ADT25SOCB0072)
  const adtStudent = {
    id: "stu-adt25socb0072",
    token: "ADT25SOCB0072",
    displayName: "Dhage Aditya Shesherao",
    department: "Computer Science and Engineering",
    semester: 1,
    currentSgpa: 3.24,
    currentCgpa: 3.24,
    activeBacklogsCount: 4,
    totalCreditsEarned: 11,
    totalCreditsRegistered: 11,
    attendanceRate: 50.0,
    assignmentSubmissionRate: 30.8,
    lmsActivityHoursPerWeek: 5.8,
    courseRecords: [
      { courseCode: "25CSE1108", courseName: "Object-Oriented Programming with Java", credits: 3, grade: "B+", gradePoint: 7, resultStatus: "PASS", isBacklog: false, semester: 1 },
      { courseCode: "23CSE1101", courseName: "Computational Thinking", credits: 3, grade: "F", gradePoint: 0, resultStatus: "FAIL", isBacklog: true, semester: 1 },
      { courseCode: "23CSE1102R", courseName: "C Programming", credits: 3, grade: "F", gradePoint: 0, resultStatus: "FAIL", isBacklog: true, semester: 1 },
      { courseCode: "23ASH1105", courseName: "Engineering Physics", credits: 3, grade: "F", gradePoint: 0, resultStatus: "FAIL", isBacklog: true, semester: 1 },
      { courseCode: "23CSE1104", courseName: "Electrical and Electronics Engineering", credits: 3, grade: "F", gradePoint: 0, resultStatus: "FAIL", isBacklog: true, semester: 1 },
    ],
  };
  const adtEv = reconcileAcademicEvidence(adtStudent);
  const profileChunks = retrieveStudentProfileKnowledge(adtStudent, adtEv, 4);
  assert.equal(profileChunks.length, 4);
  const retrievedChunkIds = profileChunks.map((c) => c.chunk.chunkId);
  assert.ok(retrievedChunkIds.includes("DOC-CSE-FY-PROGRAMMING-C1"), "Must retrieve 23CSE1101 backlog chunk");
  assert.ok(retrievedChunkIds.includes("DOC-CSE-FY-PROGRAMMING-C2"), "Must retrieve 23CSE1102R backlog chunk");
  assert.ok(retrievedChunkIds.includes("DOC-FY-ENGINEERING-SCIENCES-C2"), "Must retrieve 23ASH1105 backlog chunk");
  assert.ok(retrievedChunkIds.includes("DOC-FY-ENGINEERING-SCIENCES-C3"), "Must retrieve 23CSE1104 backlog chunk");
  assert.ok(
    !retrievedChunkIds.includes("DOC-SYNTH-CS-CURR-01-C1"),
    "Must never include Semester 5 Algorithms (23CS501) in Semester 1 student profile retrieval"
  );

  // 7, 8, 9 & 10. Citation integrity: multi-chunk preservation, deduplication, no forced fallback when empty, and rejection of unresolved headings
  const multiChunks = profileChunks.slice(0, 2); // DOC-CSE-FY-PROGRAMMING-C1 and DOC-CSE-FY-PROGRAMMING-C2 (same documentId!)
  assert.equal(multiChunks[0].chunk.documentId, "DOC-CSE-FY-PROGRAMMING");
  assert.equal(multiChunks[1].chunk.documentId, "DOC-CSE-FY-PROGRAMMING");
  assert.notEqual(multiChunks[0].chunk.chunkId, multiChunks[1].chunk.chunkId);

  const extractedBoth = SourceVerifier.extractCitationsFromResponse(
    {
      citations: [
        {
          documentId: "DOC-CSE-FY-PROGRAMMING",
          sectionHeading: "Computational Thinking & Algorithmic Problem Decomposition (23CSE1101)",
          supportingExcerpt: "Break complex requirements into modular sub-tasks.",
        },
        {
          documentId: "DOC-CSE-FY-PROGRAMMING",
          sectionHeading: "Structured C Programming & Memory Management Foundations (23CSE1102R)",
          supportingExcerpt: "Master pointer arithmetic and dynamic memory allocation.",
        },
        // Duplicate of C1 to test deduplication
        {
          documentId: "DOC-CSE-FY-PROGRAMMING",
          sectionHeading: "Computational Thinking & Algorithmic Problem Decomposition (23CSE1101)",
          supportingExcerpt: "Duplicate citation entry.",
        },
      ],
    },
    multiChunks
  );
  assert.equal(extractedBoth.length, 2, "Must preserve both chunks of the same document and deduplicate the 3rd");
  assert.equal(extractedBoth[0].chunkId, "DOC-CSE-FY-PROGRAMMING-C1");
  assert.equal(extractedBoth[1].chunkId, "DOC-CSE-FY-PROGRAMMING-C2");
  assert.equal(extractedBoth[0].classification, "GENERATED_ACADEMIC_RESOURCE");
  assert.equal(extractedBoth[0].sourceStatus, "SIMULATED_DEMO");
  assert.equal(extractedBoth[0].isVerifiedOfficial, false);

  // 8. No fallback citations when Gemma returns none
  const emptyExtracted = SourceVerifier.extractCitationsFromResponse({ citations: [] }, multiChunks);
  assert.equal(emptyExtracted.length, 0, "Must return 0 citations when Gemma returns no citations (no forced top-2 fallback)");

  // 9. Reject unresolved section heading on a retrieved documentId
  const unresolvedVerify = SourceVerifier.verifyCitations(
    [
      {
        documentId: "DOC-CSE-FY-PROGRAMMING",
        sectionHeading: "Nonexistent Quantum Compiler Section 999",
        supportingExcerpt: "Completely fabricated section content",
      },
    ],
    multiChunks,
    "Sample explanation"
  );
  assert.equal(unresolvedVerify.isValid, false, "Must reject citation whose sectionHeading does not match any retrieved chunk");
  assert.equal(unresolvedVerify.citations.length, 0);
  assert.equal(unresolvedVerify.fabricatedCitations.length, 1);

  // 11 & 12. Out-of-domain faculty question short-circuits even when allowTranscriptInferenceWithoutRag is true, while transcript-grounded question proceeds
  assert.equal(
    isTranscriptGroundedFacultyQuestion("Explain the difference between this student's SGPA and CGPA.", adtStudent),
    true
  );
  assert.equal(
    isTranscriptGroundedFacultyQuestion("Which recorded subjects require attention?", adtStudent),
    true
  );
  assert.equal(
    isTranscriptGroundedFacultyQuestion("What is the weather forecast and stock price of Bitcoin?", adtStudent),
    false
  );

  const baseline = evaluateStudentBaseline({
    studentRef: adtStudent.token,
    currentSgpa: adtStudent.currentSgpa,
    currentCgpa: adtStudent.currentCgpa,
    activeBacklogsCount: adtStudent.activeBacklogsCount,
    department: adtStudent.department,
    semester: adtStudent.semester,
  });

  let fetchInvoked = false;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("cloudflare.com")) {
      fetchInvoked = true;
    }
    return origFetch(url, init);
  };

  try {
    const outOfDomainRes = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student: adtStudent,
      baseline,
      facultyQuestion: "What is the weather forecast and stock price of Bitcoin?",
      allowTranscriptInferenceWithoutRag: true,
      forceRefresh: true,
    });
    assert.equal(fetchInvoked, false, "Out-of-domain faculty question must NOT invoke Cloudflare Gemma 4");
    assert.equal(outOfDomainRes.status, "NO_RELEVANT_SOURCES");
    assert.equal(outOfDomainRes.isNoRelevantSources, true);
    assert.equal(outOfDomainRes.neuronsUsed, 0);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Fix 4.22 (Task 5.1): Regression Repair — Zero 6-Pass / 3-Cr / 12-Backlog-Credit Leaks & Separate Retrieved vs Citation Counts", async () => {
  const adtStudent = {
    id: "stu-adt25socb0072",
    token: "ADT25SOCB0072",
    displayName: "Dhage Aditya Shesherao",
    department: "Computer Science and Engineering",
    semester: 1,
    academicYear: "FY",
    currentSgpa: 3.24,
    currentCgpa: 3.24,
    activeBacklogsCount: 4,
    totalCreditsEarned: 11,
    totalCreditsRegistered: 11,
    attendanceRate: 50.0,
    totalLecturesAttended: 1,
    totalLecturesConducted: 2,
    totalLecturesMissed: 1,
    institutionalAttendanceTarget: 75,
    assignmentSubmissionRate: 30.8,
    lmsActivityHoursPerWeek: 5.8,
    currentRiskScore: 82.8,
    currentRiskLevel: "CRITICAL",
    riskFactors: [
      { factor: "Attendance Deficit (50.0%)", score: 35, pointsContributed: 35, description: "Attendance 50%" },
      { factor: "Academic & Backlogs (SGPA 3.24, 4 Backlogs)", score: 35, pointsContributed: 35, description: "4 active backlogs" },
      { factor: "Coursework Completion (30.8%)", score: 12.8, pointsContributed: 12.8, description: "30.8% submitted" },
      { factor: "LMS Engagement (5.80 hrs/wk)", score: 0, pointsContributed: 0, description: "Satisfactory LMS engagement" },
    ],
    courseRecords: [
      { courseCode: "23ASH1103", courseName: "23ASH1103 Coursework", credits: 3, creditsEarned: 3, grade: "P", gradePoint: 4.0, resultStatus: "IN_PROGRESS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23ASH1105", courseName: "23ASH1105 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23ASH1108", courseName: "23ASH1108 Coursework", credits: 3, creditsEarned: 3, grade: "B", gradePoint: 6.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1101", courseName: "23CSE1101 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1102R", courseName: "23CSE1102R Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1104", courseName: "23CSE1104 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23SHD1005", courseName: "23SHD1005 Coursework", credits: 3, creditsEarned: 3, grade: "A", gradePoint: 8.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23SHD1146", courseName: "23SHD1146 Coursework", credits: 3, creditsEarned: 3, grade: "A", gradePoint: 8.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "25CSE1108", courseName: "25CSE1108 Coursework", credits: 3, creditsEarned: 3, grade: "B+", gradePoint: 7.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "25SVS1002", courseName: "25SVS1002 Coursework", credits: 3, creditsEarned: 3, grade: "B", gradePoint: 6.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
    ],
    hasLongitudinalHistory: false,
  };

  const baseline = evaluateStudentBaseline({
    studentRef: adtStudent.token,
    currentSgpa: adtStudent.currentSgpa,
    currentCgpa: adtStudent.currentCgpa,
    activeBacklogsCount: adtStudent.activeBacklogsCount,
    department: adtStudent.department,
    semester: adtStudent.semester,
  });

  // Simulate Gemma outputting the exact failed strings reported in the manual audit
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("cloudflare.com")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  academicExplanation:
                    "Student has earned 11 credits from 5 confirmed passing courses. Student has 6 passed/active courses (3 cr each) and 4 active backlogs with 12 backlog course credits pending clearance (3 credits per course).",
                  academicOverview: {
                    overallStanding: "Critical Risk",
                    strengths: ["Demonstrated passing competence in 23SHD1005 (Grade: A, 3 cr)"],
                    concerns: ["Active backlog in 23CSE1101 (Grade: F, 3 cr — 12 backlog credits)"],
                    progressAssessment: "Earned 11 credits from 6 passed/active courses; 12 backlog course credits pending clearance.",
                    missingInformation: [],
                  },
                  academicPerformance: {
                    cgpaAnalysis: "CGPA is 3.24",
                    sgpaAnalysis: "SGPA is 3.24 (6 passed, 4 backlogs)",
                    failedSubjects: ["23CSE1101: Computational Thinking (Grade: F, 3 cr — unearned)"],
                    creditStatus: "Earned 11 credits from 6 passed/active courses; 12 backlog course credits pending clearance.",
                    studyPriorities: ["Clear 12 backlog credits"],
                  },
                  subjectWeaknessAnalysis: [
                    {
                      courseCode: "23CSE1101",
                      courseName: "Computational Thinking",
                      observedDeficit: "Failed 3 cr course.",
                      prerequisiteGap: null,
                    },
                  ],
                  supportiveInterventions: [
                    {
                      title: "Clear 12 backlog course credits",
                      targetRole: "MENTOR",
                      actionDescription: "Review 6 passed courses and 4 failed courses (3 cr each).",
                      urgency: "IMMEDIATE",
                    },
                  ],
                  fourWeekImprovementPlan: [
                    {
                      weekNumber: 1,
                      focusArea: "Recover 12 backlog course credits pending clearance",
                      recommendedActivity: "Focus on 23CSE1101 (3 cr) and 23CSE1102R (3 credits)",
                      verificationMetric: "Verify 12 backlog credits recovery",
                    },
                  ],
                  missingDataExplanation: "No missing data identified.",
                  citations: [
                    {
                      documentId: "DOC-CSE-FY-PROGRAMMING",
                      sectionHeading: "Computational Thinking & Algorithmic Problem Decomposition (23CSE1101)",
                      supportingExcerpt: "Break complex real-world requirements into modular sub-tasks.",
                    },
                  ],
                }),
              },
            },
          ],
          usage: { neurons: 78 },
        }),
      };
    }
    return origFetch(url, init);
  };

  try {
    _resetRateTrackerForTesting();
    const res = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student: adtStudent,
      baseline,
      allowTranscriptInferenceWithoutRag: true,
      forceRefresh: true,
    });

    assert.equal(res.success, true);

    const serializedSections = JSON.stringify({
      academicExplanation: res.academicExplanation,
      academicOverview: res.academicOverview,
      academicPerformance: res.academicPerformance,
      subjectWeaknessAnalysis: res.subjectWeaknessAnalysis,
      supportiveInterventions: res.supportiveInterventions,
      fourWeekImprovementPlan: res.fourWeekImprovementPlan,
      dataLimitations: res.dataLimitations,
    });

    // 1. No "6 passed courses" or "6 passed/active courses"
    assert.ok(!/6\s+passed/i.test(serializedSections), "Must never state 6 passed courses");
    assert.ok(!/six\s+passed/i.test(serializedSections), "Must never state six passed courses");

    // 2. No unverified "3 cr" or "3 credits" course claims
    assert.ok(!/\b3\s*cr\b/i.test(serializedSections), "Must never output 3 cr");
    assert.ok(!/\b3\s*credits\b/i.test(serializedSections), "Must never output 3 credits");

    // 3. No "12 backlog credits" or "15 credits" or "18 credits"
    assert.ok(!/\b12\s+(?:backlog\s+)?(?:course\s+)?credits/i.test(serializedSections), "Must never output 12 backlog credits");
    assert.ok(!/\b15\s+credits/i.test(serializedSections), "Must never output 15 credits");
    assert.ok(!/\b18\s+credits/i.test(serializedSections), "Must never output 18 credits");

    // 4 & 5. 23ASH1103 explicitly identified as status conflict; counts are 5 PASS / 1 conflict / 4 backlogs
    assert.equal(res.academicOverview.strengths.length, 5);
    assert.equal(res.academicPerformance.statusConflictSubjects.length, 1);
    assert.ok(res.academicPerformance.statusConflictSubjects[0].includes("23ASH1103"));
    assert.equal(res.academicPerformance.failedSubjects.length, 4);
    assert.equal(res.subjectWeaknessAnalysis.length, 4);

    // 6. 11 earned credits and SGPA/CGPA 3.24 remain unchanged, and never imply 11 credits come "from" the 5 passes
    assert.ok(
      res.academicExplanation.includes(
        "The student summary register records 11 earned credits. Five courses are confirmed PASS, one course has an unresolved Grade P / IN_PROGRESS status conflict, and four courses are active backlogs. Individual course credit weights remain unverified."
      )
    );
    assert.ok(!/earned\s+11\s+credits\s+from/i.test(serializedSections), "Must never imply 11 credits are attributed from the 5 passes");
    assert.ok(res.academicPerformance.creditStatus.includes("The student summary register records 11 earned credits. Five courses are confirmed PASS"));
    assert.ok(res.academicPerformance.sgpaAnalysis.includes("3.24"));
    assert.ok(res.academicPerformance.cgpaAnalysis.includes("3.24"));

    // Section 10 missing-data statement must NOT say "No missing data identified" when unverified credit weights exist
    assert.equal(res.dataLimitations.hasMissingData, true);
    assert.ok(res.dataLimitations.missingFields.includes("UNVERIFIED_COURSE_CREDIT_WEIGHTS"));
    assert.ok(res.dataLimitations.missingFields.includes("UNVERIFIED_REGISTERED_CREDIT_DENOMINATOR"));
    assert.ok(res.dataLimitations.missingFields.includes("COURSE_STATUS_CONFLICT_23ASH1103"));
    assert.ok(
      !/no\s+missing\s+data/i.test(res.dataLimitations.explanation),
      "Section 10 explanation must not say No missing data identified when credit/status limitations exist"
    );
    assert.ok(
      !/no\s+missing\s+data/i.test(res.missingDataExplanation),
      "missingDataExplanation must not say No missing data identified when credit/status limitations exist"
    );

    // Static UI description in StudentIntelligenceTab.tsx uses "retrieved academic guidance resources"
    const uiTabSource = fs.readFileSync("src/app/ai-advisor/components/StudentIntelligenceTab.tsx", "utf8");
    assert.ok(uiTabSource.includes("retrieved academic guidance resources"));
    assert.ok(!uiTabSource.includes("retrieved curriculum syllabi"));

    // 7 & 8. Generated resources never labelled official; retrieved (3 chunks) and citation-matched (1) reported separately
    assert.equal(res.retrievedChunks.length, 3);
    assert.equal(res.citations.length, 1);
    assert.ok(
      res.dataLimitations.ragLibraryStatus.includes(
        "Generated academic guidance resources retrieved (SIMULATED_DEMO — non-official): 3 chunks across 2 documents retrieved; 1 citation-matched."
      )
    );
    assert.ok(!res.dataLimitations.ragLibraryStatus.includes("curriculum documents retrieved and verified"));

    // 9. Citation card preserves all provenance fields
    const cit = res.citations[0];
    assert.equal(cit.chunkId, "DOC-CSE-FY-PROGRAMMING-C1");
    assert.equal(cit.documentId, "DOC-CSE-FY-PROGRAMMING");
    assert.equal(
      cit.documentTitle,
      "First-Year Engineering & CSE: Computational Thinking, C Programming & OOP with Java"
    );
    assert.equal(
      cit.sectionHeading,
      "Computational Thinking & Algorithmic Problem Decomposition (23CSE1101)"
    );
    assert.equal(cit.sourceStatus, "SIMULATED_DEMO");
    assert.equal(cit.classification, "GENERATED_ACADEMIC_RESOURCE");
    assert.equal(cit.isVerifiedOfficial, false);
    assert.ok(cit.disclaimer.includes("NOT AN OFFICIAL"));
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Fix 4.23 (Task 5.2): Final Academic Wording & Course Status Table Reconciliation for ADT25SOCB0072", async () => {
  const adtStudent = {
    id: "stu-adt25socb0072",
    token: "ADT25SOCB0072",
    displayName: "Dhage Aditya Shesherao",
    department: "Computer Science and Engineering",
    semester: 1,
    academicYear: "FY",
    currentSgpa: 3.24,
    currentCgpa: 3.24,
    activeBacklogsCount: 4,
    totalCreditsEarned: 11,
    totalCreditsRegistered: 11,
    attendanceRate: 50.0,
    totalLecturesAttended: 1,
    totalLecturesConducted: 2,
    totalLecturesMissed: 1,
    institutionalAttendanceTarget: 75,
    assignmentSubmissionRate: 30.8,
    lmsActivityHoursPerWeek: 5.8,
    currentRiskScore: 82.8,
    currentRiskLevel: "CRITICAL",
    riskFactors: [
      { factor: "Attendance Deficit (50.0%)", score: 35, pointsContributed: 35, description: "Attendance 50%" },
      { factor: "Academic & Backlogs (SGPA 3.24, 4 Backlogs)", score: 35, pointsContributed: 35, description: "4 active backlogs" },
      { factor: "Coursework Completion (30.8%)", score: 12.8, pointsContributed: 12.8, description: "30.8% submitted" },
      { factor: "LMS Engagement (5.80 hrs/wk)", score: 0, pointsContributed: 0, description: "Satisfactory LMS engagement" },
    ],
    courseRecords: [
      { courseCode: "23ASH1103", courseName: "23ASH1103 Coursework", credits: 3, creditsEarned: 3, grade: "P", gradePoint: 4.0, resultStatus: "IN_PROGRESS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23ASH1105", courseName: "23ASH1105 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23ASH1108", courseName: "23ASH1108 Coursework", credits: 3, creditsEarned: 3, grade: "B", gradePoint: 6.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1101", courseName: "23CSE1101 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1102R", courseName: "23CSE1102R Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1104", courseName: "23CSE1104 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23SHD1005", courseName: "23SHD1005 Coursework", credits: 3, creditsEarned: 3, grade: "A", gradePoint: 8.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23SHD1146", courseName: "23SHD1146 Coursework", credits: 3, creditsEarned: 3, grade: "A", gradePoint: 8.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "25CSE1108", courseName: "25CSE1108 Coursework", credits: 3, creditsEarned: 3, grade: "B+", gradePoint: 7.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "25SVS1002", courseName: "25SVS1002 Coursework", credits: 3, creditsEarned: 3, grade: "B", gradePoint: 6.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
    ],
    hasLongitudinalHistory: false,
  };

  // Reconcile academic evidence and verify every course row's status label and unverified credit state
  const reconciled = reconcileAcademicEvidence(adtStudent);

  // Assertion 6: All course credits remain Unverified for this student
  assert.equal(reconciled.hasUnverifiedCourseCredits, true, "All course credits must remain Unverified for ADT25SOCB0072");
  assert.equal(reconciled.creditsEarned, 11, "Authoritative summary earned credits must remain 11");
  assert.equal(reconciled.currentSgpa, 3.24, "SGPA must remain 3.24");
  assert.equal(reconciled.currentCgpa, 3.24, "CGPA must remain 3.24");

  const statusByCourseCode = new Map();
  for (const row of reconciled.reconciledCourses) {
    const statusMeta = resolveCourseHistoryStatusLabel(row);
    // Assertion 2: Every course row has a non-empty, correctly reconciled status label
    assert.ok(row.statusLabel && row.statusLabel.trim().length > 0, `Course ${row.courseCode} must have a non-empty statusLabel`);
    assert.equal(row.statusLabel, statusMeta.label);
    assert.equal(row.statusCategory, statusMeta.category);
    statusByCourseCode.set(row.courseCode, row.statusLabel);
  }
  assert.equal(reconciled.reconciledCourses.length, 10);

  // Assertion 3: The P / IN_PROGRESS record (23ASH1103) is shown as a status conflict
  assert.equal(
    statusByCourseCode.get("23ASH1103"),
    "Status Conflict — Grade P / DB Status IN_PROGRESS",
    "23ASH1103 must display Status Conflict — Grade P / DB Status IN_PROGRESS"
  );

  // Assertion 4: All four failed courses are shown as active backlogs
  for (const failedCode of ["23ASH1105", "23CSE1101", "23CSE1102R", "23CSE1104"]) {
    assert.equal(
      statusByCourseCode.get(failedCode),
      "Active Backlog — FAIL — 0 Credits Earned",
      `${failedCode} must display Active Backlog — FAIL — 0 Credits Earned`
    );
  }

  // Assertion 5: The five confirmed passes are displayed as Confirmed Pass
  for (const passCode of ["23SHD1005", "23SHD1146", "25CSE1108", "23ASH1108", "25SVS1002"]) {
    assert.equal(
      statusByCourseCode.get(passCode),
      "Confirmed Pass",
      `${passCode} must display Confirmed Pass`
    );
  }

  // Assertion 1: Verify unsupported 11-credit attribution variants do not appear in any generated report text
  const baseline = evaluateStudentBaseline({
    studentRef: adtStudent.token,
    currentSgpa: adtStudent.currentSgpa,
    currentCgpa: adtStudent.currentCgpa,
    activeBacklogsCount: adtStudent.activeBacklogsCount,
    department: adtStudent.department,
    semester: adtStudent.semester,
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("cloudflare.com")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  academicExplanation:
                    "The student has secured 11 earned credits through five confirmed passing courses. Additionally, 11 credits from five passes and 11 credits across five passed courses were noted.",
                  academicOverview: {
                    overallStanding: "Critical Risk",
                    strengths: [],
                    concerns: [],
                    progressAssessment: "11 credits earned through five courses.",
                    missingInformation: [],
                  },
                  academicPerformance: {
                    cgpaAnalysis: "CGPA is 3.24",
                    sgpaAnalysis: "SGPA is 3.24",
                    failedSubjects: [],
                    creditStatus: "11 credits across five passed courses.",
                    studyPriorities: [],
                  },
                  courseworkAnalysis: {
                    submissionRate: 30.8,
                    submissionStatus: "Student obtained 11 credits from five passes while submitting 30.8% coursework.",
                    concerns: ["11 credits earned through five courses"],
                    practicalRecoveryRecommendations: ["Maintain 11 credits across five passed courses"],
                  },
                  subjectWeaknessAnalysis: [],
                  supportiveInterventions: [
                    {
                      title: "Review 11 credits from five passes",
                      targetRole: "MENTOR",
                      actionDescription: "The student has secured 11 earned credits through five confirmed passing courses.",
                      urgency: "IMMEDIATE",
                    },
                  ],
                  fourWeekImprovementPlan: [
                    {
                      weekNumber: 1,
                      focusArea: "Build on 11 credits across five passed courses",
                      recommendedActivity: "Review 11 credits earned through five courses.",
                      verificationMetric: "Mentor check",
                    },
                  ],
                  facultyRecommendations: {
                    priorityAreas: ["11 credits from five passes"],
                    mentoringDiscussionTopics: ["11 credits across five passed courses"],
                    suggestedInquiryQuestions: ["How were 11 credits earned through five courses?"],
                    supportiveActions: ["The student has secured 11 earned credits through five confirmed passing courses."],
                    escalationCriteria: "Escalate if 4 backlogs persist.",
                  },
                  missingDataExplanation: "The student has secured 11 earned credits through five confirmed passing courses.",
                  conversationalAnswer: "The student has secured 11 earned credits through five confirmed passing courses.",
                  citations: [],
                }),
              },
            },
          ],
          usage: { neurons: 62 },
        }),
      };
    }
    return origFetch(url, init);
  };

  try {
    _resetRateTrackerForTesting();
    const res = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student: adtStudent,
      baseline,
      facultyQuestion: "Summarize the student's credit progression.",
      allowTranscriptInferenceWithoutRag: true,
      forceRefresh: true,
    });

    assert.equal(res.success, true);

    const allGeneratedText = JSON.stringify({
      summary: res.summary,
      academicExplanation: res.academicExplanation,
      academicOverview: res.academicOverview,
      academicPerformance: res.academicPerformance,
      courseworkAnalysis: res.courseworkAnalysis,
      subjectWeaknessAnalysis: res.subjectWeaknessAnalysis,
      supportiveInterventions: res.supportiveInterventions,
      fourWeekImprovementPlan: res.fourWeekImprovementPlan,
      facultyRecommendations: res.facultyRecommendations,
      missingDataExplanation: res.missingDataExplanation,
      dataLimitations: res.dataLimitations,
      conversationalAnswer: res.conversationalAnswer,
    });

    const canonicalReplacement =
      "The student summary register records 11 earned credits. Five courses are confirmed PASS, one course has an unresolved Grade P / IN_PROGRESS status conflict, and four courses are active backlogs. Individual course credit weights remain unverified.";

    assert.ok(
      res.academicExplanation.includes(canonicalReplacement),
      "academicExplanation must use the exact non-attributive summary credit wording"
    );
    assert.ok(
      !/secured\s+11\s+(?:earned\s+)?credits\s+through/i.test(allGeneratedText),
      "Must never output 'secured 11 earned credits through five confirmed passing courses'"
    );
    assert.ok(
      !/11\s+(?:earned\s+)?credits\s+from\s+(?:five|5)/i.test(allGeneratedText),
      "Must never output '11 credits from five passes'"
    );
    assert.ok(
      !/11\s+(?:earned\s+)?credits\s+across\s+(?:five|5)/i.test(allGeneratedText),
      "Must never output '11 credits across five passed courses'"
    );
    assert.ok(
      !/11\s+credits\s+earned\s+through\s+(?:five|5)/i.test(allGeneratedText),
      "Must never output '11 credits earned through five courses'"
    );
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Fix 4.24 (Task 5.2.1): Course Title Source Consistency & Canonical Resolution for ADT25SOCB0072", async () => {
  const expectedCanonicalTitles = {
    "23ASH1103": "Mathematical Foundations for Computing - I",
    "23ASH1105": "Engineering Physics",
    "23ASH1108": "English Communication for Engineers",
    "23CSE1101": "Computational Thinking",
    "23CSE1102R": "C Programming",
    "23CSE1104": "Electrical and Electronics Engineering",
    "23SHD1005": "Holistic Health and Physical Fitness - I",
    "23SHD1146": "SHD - Creative Arts, Design & Crafts",
    "25CSE1108": "Object-Oriented Programming with Java",
    "25SVS1002": "Indian Knowledge Systems & Vedic Sciences",
  };

  const adtStudent = {
    id: "stu-adt25socb0072",
    token: "ADT25SOCB0072",
    displayName: "Dhage Aditya Shesherao",
    department: "Computer Science and Engineering",
    semester: 1,
    academicYear: "FY",
    currentSgpa: 3.24,
    currentCgpa: 3.24,
    activeBacklogsCount: 4,
    totalCreditsEarned: 11,
    totalCreditsRegistered: 11,
    attendanceRate: 50.0,
    totalLecturesAttended: 1,
    totalLecturesConducted: 2,
    totalLecturesMissed: 1,
    institutionalAttendanceTarget: 75,
    assignmentSubmissionRate: 30.8,
    lmsActivityHoursPerWeek: 5.8,
    currentRiskScore: 82.8,
    currentRiskLevel: "CRITICAL",
    riskFactors: [],
    courseRecords: [
      { courseCode: "23ASH1103", courseName: "23ASH1103 Coursework", credits: 3, creditsEarned: 3, grade: "P", gradePoint: 4.0, resultStatus: "IN_PROGRESS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23ASH1105", courseName: "23ASH1105 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23ASH1108", courseName: "23ASH1108 Coursework", credits: 3, creditsEarned: 3, grade: "B", gradePoint: 6.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1101", courseName: "23CSE1101 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1102R", courseName: "23CSE1102R Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1104", courseName: "23CSE1104 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23SHD1005", courseName: "23SHD1005 Coursework", credits: 3, creditsEarned: 3, grade: "A", gradePoint: 8.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23SHD1146", courseName: "23SHD1146 Coursework", credits: 3, creditsEarned: 3, grade: "A", gradePoint: 8.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "25CSE1108", courseName: "25CSE1108 Coursework", credits: 3, creditsEarned: 3, grade: "B+", gradePoint: 7.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "25SVS1002", courseName: "25SVS1002 Coursework", credits: 3, creditsEarned: 3, grade: "B", gradePoint: 6.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
    ],
    hasLongitudinalHistory: false,
  };

  const reconciled = reconcileAcademicEvidence(adtStudent);

  // 1. Verify every course row in reconciledCourses maps to the exact canonical title
  for (const c of reconciled.reconciledCourses) {
    const expectedTitle = expectedCanonicalTitles[c.courseCode];
    assert.ok(expectedTitle, `Unexpected course code: ${c.courseCode}`);
    assert.equal(
      c.courseName,
      expectedTitle,
      `Course ${c.courseCode} title '${c.courseName}' must match authoritative catalog title '${expectedTitle}'`
    );
  }

  // 2. Also verify if divergent names were supplied in raw record, canonical catalog title takes precedence
  const divergentStudent = {
    ...adtStudent,
    courseRecords: [
      { courseCode: "23SHD1005", courseName: "Design Thinking & Innovation Lab", credits: 3, grade: "A", gradePoint: 8.0, resultStatus: "PASS", isBacklog: false, semester: 1 },
      { courseCode: "23ASH1105", courseName: "Applied Physics / Basic Sciences", credits: 3, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1 },
    ],
  };
  const reconciledDivergent = reconcileAcademicEvidence(divergentStudent);
  const shdRec = reconciledDivergent.reconciledCourses.find((c) => c.courseCode === "23SHD1005");
  const ashRec = reconciledDivergent.reconciledCourses.find((c) => c.courseCode === "23ASH1105");
  assert.equal(shdRec.courseName, "Holistic Health and Physical Fitness - I", "Canonical catalog title must override divergent name for 23SHD1005");
  assert.equal(ashRec.courseName, "Engineering Physics", "Canonical catalog title must override divergent name for 23ASH1105");

  // 3. Test end-to-end advisory payload consistency across strengths, concerns, backlogs and diagnostics
  const baseline = evaluateStudentBaseline({
    studentRef: adtStudent.token,
    currentSgpa: adtStudent.currentSgpa,
    currentCgpa: adtStudent.currentCgpa,
    activeBacklogsCount: adtStudent.activeBacklogsCount,
    department: adtStudent.department,
    semester: adtStudent.semester,
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("cloudflare.com")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  academicExplanation: "Valid explanation.",
                  academicOverview: {
                    overallStanding: "Critical Risk",
                    strengths: [],
                    concerns: [],
                    progressAssessment: "Credit progress.",
                    missingInformation: [],
                  },
                  academicPerformance: {
                    cgpaAnalysis: "CGPA 3.24",
                    sgpaAnalysis: "SGPA 3.24",
                    failedSubjects: [],
                    creditStatus: "Credits reviewed.",
                    studyPriorities: [],
                  },
                  subjectWeaknessAnalysis: [
                    {
                      courseCode: "23CSE1101",
                      courseName: "Wrong Noncanonical Name",
                      observedDeficit: "Needs diagnostic inquiry.",
                      prerequisiteGap: null,
                    },
                  ],
                  citations: [],
                }),
              },
            },
          ],
          usage: { neurons: 50 },
        }),
      };
    }
    return origFetch(url, init);
  };

  try {
    _resetRateTrackerForTesting();
    const res = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student: adtStudent,
      baseline,
      allowTranscriptInferenceWithoutRag: true,
      forceRefresh: true,
    });

    assert.equal(res.success, true);

    // Verify strengths contain canonical names
    assert.ok(res.academicOverview.strengths.some((s) => s.includes("23SHD1005: Holistic Health and Physical Fitness - I")));
    assert.ok(res.academicOverview.strengths.some((s) => s.includes("23SHD1146: SHD - Creative Arts, Design & Crafts")));
    assert.ok(res.academicOverview.strengths.some((s) => s.includes("25CSE1108: Object-Oriented Programming with Java")));
    assert.ok(res.academicOverview.strengths.some((s) => s.includes("23ASH1108: English Communication for Engineers")));
    assert.ok(res.academicOverview.strengths.some((s) => s.includes("25SVS1002: Indian Knowledge Systems & Vedic Sciences")));

    // Verify concerns and failed subjects contain canonical names
    assert.ok(res.academicPerformance.failedSubjects.some((f) => f.includes("23CSE1101: Computational Thinking")));
    assert.ok(res.academicPerformance.failedSubjects.some((f) => f.includes("23CSE1102R: C Programming")));
    assert.ok(res.academicPerformance.failedSubjects.some((f) => f.includes("23ASH1105: Engineering Physics")));
    assert.ok(res.academicPerformance.failedSubjects.some((f) => f.includes("23CSE1104: Electrical and Electronics Engineering")));

    // Verify status conflict course contains canonical name
    assert.ok(res.academicPerformance.statusConflictSubjects.some((sc) => sc.includes("23ASH1103: Mathematical Foundations for Computing - I")));

    // Verify subject weakness analysis has canonical course name
    const ctWeakness = res.subjectWeaknessAnalysis.find((w) => w.courseCode === "23CSE1101");
    assert.equal(ctWeakness.courseName, "Computational Thinking", "Weakness analysis must overwrite noncanonical name with canonical catalog title");
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Fix 4.25 (Task 5.3): Attendance Evidence Consistency, Dynamic Multi-Student Targets, Missing Policy Disclosure & Exact Citation Text Integrity", async () => {
  // 1, 2, 3 & 6: ADT25SOCB0072 (8/16 = 50%, target 75%, 16 consecutive) with conflicting Gemma prose ("5%", "7%", "pointerc, structures")
  // ALSO verify SSE streaming chunk boundary reassembly preserves split tokens ("50%", "75%", "pointer arithmetic, structures").
  const adtStudent = {
    id: "stu-adt25socb0072",
    token: "ADT25SOCB0072",
    displayName: "Dhage Aditya Shesherao",
    department: "Computer Science and Engineering",
    semester: 1,
    academicYear: "FY",
    currentSgpa: 3.24,
    currentCgpa: 3.24,
    activeBacklogsCount: 4,
    totalCreditsEarned: 11,
    totalCreditsRegistered: 11,
    attendanceRate: 50.0,
    totalLecturesAttended: 8,
    totalLecturesConducted: 16,
    totalLecturesMissed: 8,
    institutionalAttendanceTarget: 75,
    assignmentSubmissionRate: 30.8,
    lmsActivityHoursPerWeek: 5.8,
    currentRiskScore: 82.8,
    currentRiskLevel: "CRITICAL",
    riskFactors: [
      { factor: "Attendance Deficit (50.0%)", score: 35, pointsContributed: 35, description: "Attendance 50%" },
      { factor: "Academic & Backlogs (SGPA 3.24, 4 Backlogs)", score: 35, pointsContributed: 35, description: "4 active backlogs" },
      { factor: "Coursework Completion (30.8%)", score: 12.8, pointsContributed: 12.8, description: "30.8% submitted" },
      { factor: "LMS Engagement (5.80 hrs/wk)", score: 0, pointsContributed: 0, description: "Satisfactory LMS engagement" },
    ],
    courseRecords: [
      { courseCode: "23ASH1103", courseName: "23ASH1103 Coursework", credits: 3, creditsEarned: 3, grade: "P", gradePoint: 4.0, resultStatus: "IN_PROGRESS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23ASH1105", courseName: "23ASH1105 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23ASH1108", courseName: "23ASH1108 Coursework", credits: 3, creditsEarned: 3, grade: "B", gradePoint: 6.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1101", courseName: "23CSE1101 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1102R", courseName: "23CSE1102R Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23CSE1104", courseName: "23CSE1104 Coursework", credits: 3, creditsEarned: 0, grade: "F", gradePoint: 0.0, resultStatus: "FAIL", isBacklog: true, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23SHD1005", courseName: "23SHD1005 Coursework", credits: 3, creditsEarned: 3, grade: "A", gradePoint: 8.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "23SHD1146", courseName: "23SHD1146 Coursework", credits: 3, creditsEarned: 3, grade: "A", gradePoint: 8.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "25CSE1108", courseName: "25CSE1108 Coursework", credits: 3, creditsEarned: 3, grade: "B+", gradePoint: 7.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
      { courseCode: "25SVS1002", courseName: "25SVS1002 Coursework", credits: 3, creditsEarned: 3, grade: "B", gradePoint: 6.0, resultStatus: "PASS", isBacklog: false, semester: 1, academicTerm: "AY2024_25_ODD" },
    ],
    hasLongitudinalHistory: false,
  };

  const baselineAdt = evaluateStudentBaseline({
    studentRef: adtStudent.token,
    currentSgpa: adtStudent.currentSgpa,
    currentCgpa: adtStudent.currentCgpa,
    activeBacklogsCount: adtStudent.activeBacklogsCount,
    department: adtStudent.department,
    semester: adtStudent.semester,
  });

  // Verify mathematical recovery calculation for 8/16 at 75% -> 16 consecutive lectures
  const adtRecovery = calculateAttendanceRecovery(8, 16, 50.0, 75);
  assert.equal(adtRecovery.attendanceRate, 50);
  assert.equal(adtRecovery.institutionalThreshold, 75);
  assert.equal(adtRecovery.requiredConsecutiveLectures, 16);
  assert.equal(adtRecovery.projectedAttendanceAfterRecovery, 75);

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("cloudflare.com")) {
      const payload = JSON.stringify({
        academicExplanation:
          "The student summary register records 11 earned credits. Five courses are confirmed PASS, one course has an unresolved Grade P / IN_PROGRESS status conflict, and four courses are active backlogs. Individual course credit weights remain unverified. The student currently has a 5% attendance rate, which is below the 7% institutional requirement (2/4 lectures attended), and submits 30.8% coursework.",
        academicOverview: {
          overallStanding: "Critical Academic Risk with 5% attendance",
          strengths: [],
          concerns: [],
          progressAssessment: "Credits reviewed.",
          missingInformation: [],
        },
        academicPerformance: {
          cgpaAnalysis: "CGPA is 3.24",
          sgpaAnalysis: "SGPA is 3.24",
          failedSubjects: [],
          creditStatus: "11 earned credits.",
          studyPriorities: [],
        },
        courseworkAnalysis: {
          submissionRate: 30.8,
          submissionStatus: "Coursework submission stands at 30.8% while attendance is 5% against the 7% institutional requirement.",
          concerns: ["Low coursework submission (30.8%) and 5% attendance rate."],
          practicalRecoveryRecommendations: ["Attend 4 consecutive lectures to reach the 7% institutional threshold."],
        },
        subjectWeaknessAnalysis: [
          {
            courseCode: "23CSE1102R",
            courseName: "C Programming",
            observedDeficit: "Recommended diagnostic area: investigate C programming pointer arithmetic; attendance at 5% is below 7% institutional requirement.",
            prerequisiteGap: null,
          },
        ],
        supportiveInterventions: [
          {
            title: "Recover 5% attendance to 7% institutional requirement",
            targetRole: "MENTOR",
            actionDescription: "Monitor student across 4 consecutive lectures so attendance rises from 5% to the 7% attendance requirement.",
            urgency: "IMMEDIATE",
          },
        ],
        fourWeekImprovementPlan: [
          {
            weekNumber: 1,
            focusArea: "Attendance restoration from 5% toward 7% institutional target",
            recommendedActivity: "Attend 4 consecutive lectures and practice C programming pointer arithmetic.",
            verificationMetric: "Verify attendance climbs above 5% toward 7% institutional requirement.",
          },
        ],
        facultyRecommendations: {
          priorityAreas: ["Address 5% attendance rate against 7% institutional requirement"],
          mentoringDiscussionTopics: ["Discuss why attendance stands at 5% (2/4 lectures)"],
          suggestedInquiryQuestions: ["What prevents attending 4 consecutive lectures to reach 7% institutional threshold?"],
          supportiveActions: ["Track attendance from 5% up to 7% institutional requirement"],
          escalationCriteria: "Escalate if attendance remains at 5% below 7% institutional requirement.",
        },
        missingDataExplanation: "Attendance is 5% (below 7% institutional requirement).",
        citations: [
          {
            documentId: "DOC-CSE-FY-PROGRAMMING",
            sectionHeading: "Structured C Programming & Memory Management Foundations (23CSE1102R)",
            supportingExcerpt:
              "Master procedural programming in C, including control structures, modular functions, arrays, null-terminated character strings, pointerc, structures, and dynamic heap memory allocation.",
          },
        ],
      });

      // Stream the SSE payload with deliberate mid-JSON chunk splits to verify lossless SSE buffering
      const sseFrames = [];
      for (let i = 0; i < payload.length; i += 17) {
        const piece = payload.slice(i, i + 17);
        sseFrames.push(`data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`);
      }
      sseFrames.push(`data: ${JSON.stringify({ choices: [], usage: { neurons: 74 } })}\n\n`);
      sseFrames.push("data: [DONE]\n\n");
      const fullSse = sseFrames.join("");
      const encoder = new TextEncoder();

      // Split the SSE bytes at irregular 29-byte boundaries (breaking right inside `data: {...}` JSON lines)
      const stream = new ReadableStream({
        start(controller) {
          const bytes = encoder.encode(fullSse);
          for (let offset = 0; offset < bytes.length; offset += 29) {
            controller.enqueue(bytes.slice(offset, offset + 29));
          }
          controller.close();
        },
      });

      return {
        ok: true,
        status: 200,
        body: stream,
      };
    }
    return origFetch(url, init);
  };

  try {
    _resetRateTrackerForTesting();
    const res = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student: adtStudent,
      baseline: baselineAdt,
      allowTranscriptInferenceWithoutRag: true,
      stream: true,
      forceRefresh: true,
    });

    assert.equal(res.success, true);

    // Assertion 1 & 2: Section 1 attendance says 50% (not 5%) and configured target says 75% (not 7%)
    assert.ok(
      res.academicExplanation.includes("50% attendance rate"),
      `Section 1 must state 50% attendance rate, got: ${res.academicExplanation}`
    );
    assert.ok(
      res.academicExplanation.includes("75% institutional requirement"),
      `Section 1 must state 75% institutional requirement, got: ${res.academicExplanation}`
    );
    assert.ok(
      res.academicExplanation.includes("8/16 lectures"),
      `Section 1 must reconcile lecture fraction to 8/16, got: ${res.academicExplanation}`
    );
    assert.ok(
      res.academicExplanation.includes("30.8% coursework"),
      "Attendance sanitizer must NOT corrupt coursework submission percentage (30.8%)"
    );
    assert.ok(!/\b5%\s+attendance/i.test(res.academicExplanation), "Section 1 must never contain 5% attendance");
    assert.ok(!/\b7%\s+institutional/i.test(res.academicExplanation), "Section 1 must never contain 7% institutional");

    // Assertion 3: All sections agree with deterministic attendance evidence (50%, 75%, 8/16, 16 consecutive)
    assert.equal(res.attendanceAnalysis.attendanceRate, 50);
    assert.equal(res.attendanceAnalysis.lecturesAttended, 8);
    assert.equal(res.attendanceAnalysis.lecturesConducted, 16);
    assert.equal(res.attendanceAnalysis.institutionalThreshold, 75);
    assert.equal(res.attendanceAnalysis.recoveryPlan.requiredConsecutiveLectures, 16);

    const serializedAll = JSON.stringify({
      summary: res.summary,
      academicExplanation: res.academicExplanation,
      academicOverview: res.academicOverview,
      attendanceAnalysis: res.attendanceAnalysis,
      academicPerformance: res.academicPerformance,
      courseworkAnalysis: res.courseworkAnalysis,
      subjectWeaknessAnalysis: res.subjectWeaknessAnalysis,
      supportiveInterventions: res.supportiveInterventions,
      fourWeekImprovementPlan: res.fourWeekImprovementPlan,
      facultyRecommendations: res.facultyRecommendations,
      officialRiskExplanation: res.officialRiskExplanation,
      dataLimitations: res.dataLimitations,
      missingDataExplanation: res.missingDataExplanation,
    });
    assert.ok(!/\b5%\s+attendance|\battendance(?:\s+rate)?\s+(?:of|is|at|stands\s+at)\s+5%/i.test(serializedAll), "No section may contain conflicting 5% attendance");
    assert.ok(!/\b7%\s+(?:institutional|attendance)\s+(?:requirement|threshold|target)/i.test(serializedAll), "No section may contain conflicting 7% institutional target");
    assert.ok(!/\b4\s+consecutive\s+lectures/i.test(serializedAll), "No section may contain conflicting 4 consecutive lectures");
    assert.ok(serializedAll.includes("16 consecutive lectures"), "Reconciled consecutive recovery count (16) must propagate to recommendations");

    // Assertion 6 & 7: Citation excerpt text is byte-for-byte consistent with its stored chunk ("pointer arithmetic, structures", never "pointerc")
    assert.ok(res.citations && res.citations.length >= 1, "Must include verified citation for DOC-CSE-FY-PROGRAMMING-C2");
    const cCit = res.citations.find((c) => c.chunkId === "DOC-CSE-FY-PROGRAMMING-C2");
    assert.ok(cCit, "Citation must resolve to exact chunk DOC-CSE-FY-PROGRAMMING-C2");
    assert.ok(
      cCit.supportingExcerpt.includes("pointer arithmetic, structures"),
      `Citation excerpt must preserve exact 'pointer arithmetic, structures', got: ${cCit.supportingExcerpt}`
    );
    assert.ok(!cCit.supportingExcerpt.includes("pointerc"), "Citation excerpt must never contain corrupted 'pointerc'");
    const storedChunk = res.retrievedChunks.find((sc) => sc.chunk.chunkId === "DOC-CSE-FY-PROGRAMMING-C2");
    assert.ok(storedChunk, "Retrieved chunks must contain DOC-CSE-FY-PROGRAMMING-C2");
    assert.ok(
      storedChunk.chunk.content.includes(cCit.supportingExcerpt),
      "Citation supportingExcerpt must be an exact byte-for-byte substring of the stored chunk content"
    );
  } finally {
    globalThis.fetch = origFetch;
  }

  // Assertion 4: Another student with DIFFERENT attendance (25/40 = 62.5%) and DIFFERENT target (80%) gets 62.5%, 80%, 35 consecutive — NOT hardcoded 50/75
  const otherRecovery = calculateAttendanceRecovery(25, 40, 62.5, 80);
  assert.equal(otherRecovery.attendanceRate, 62.5);
  assert.equal(otherRecovery.institutionalThreshold, 80);
  // (25 + x)/(40 + x) >= 0.80 => 25 + x >= 32 + 0.8x => 0.2x >= 7 => x = 35
  assert.equal(otherRecovery.requiredConsecutiveLectures, 35);

  const sanitizedOther = sanitizeAttendanceClaimsText(
    "The student has a 50% attendance rate (8/16 lectures), below the 75% institutional requirement, needing 16 consecutive lectures.",
    otherRecovery
  );
  assert.ok(sanitizedOther.includes("62.5% attendance rate"), `Expected 62.5% attendance rate, got: ${sanitizedOther}`);
  assert.ok(sanitizedOther.includes("25/40 lectures"), `Expected 25/40 lectures, got: ${sanitizedOther}`);
  assert.ok(sanitizedOther.includes("80% institutional requirement"), `Expected 80% institutional requirement, got: ${sanitizedOther}`);
  assert.ok(sanitizedOther.includes("35 consecutive lectures"), `Expected 35 consecutive lectures, got: ${sanitizedOther}`);
  assert.ok(!sanitizedOther.includes("50%"), "Must NOT hardcode 50% for another student");
  assert.ok(!sanitizedOther.includes("75%"), "Must NOT hardcode 75% for another student");

  // Assertion 5: Missing attendance and missing policy configuration are disclosed, not filled with invented values
  const missingBothRecovery = calculateAttendanceRecovery(null, null, null, null);
  assert.equal(missingBothRecovery.attendanceRate, null);
  assert.equal(missingBothRecovery.institutionalThreshold, null);
  assert.equal(missingBothRecovery.targetPercentage, null);
  assert.equal(missingBothRecovery.requiredConsecutiveLectures, null);
  assert.equal(missingBothRecovery.status, "UNRECORDED");
  assert.ok(missingBothRecovery.calculationExplanation.toLowerCase().includes("unavailable"));
  assert.ok(missingBothRecovery.calculationExplanation.toLowerCase().includes("not configured"));

  const missingPolicyOnly = calculateAttendanceRecovery(34, 50, 68.0, null);
  assert.equal(missingPolicyOnly.attendanceRate, 68.0);
  assert.equal(missingPolicyOnly.institutionalThreshold, null);
  assert.equal(missingPolicyOnly.status, "POLICY_UNCONFIGURED");
  assert.equal(missingPolicyOnly.requiredConsecutiveLectures, null);

  const sanitizedMissingBoth = sanitizeAttendanceClaimsText(
    "The student has a 50% attendance rate, which is below the 75% institutional requirement.",
    missingBothRecovery
  );
  assert.ok(!sanitizedMissingBoth.includes("50%"), "Missing attendance must never keep invented 50%");
  assert.ok(!sanitizedMissingBoth.includes("75%"), "Missing policy target must never keep invented 75%");
  assert.ok(sanitizedMissingBoth.toLowerCase().includes("unavailable"));
  assert.ok(sanitizedMissingBoth.toLowerCase().includes("unconfigured"));
});
