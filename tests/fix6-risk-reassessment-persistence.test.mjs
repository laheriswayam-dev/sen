/**
 * EDU-INSIGHT — FIX 6 OF 17 REGRESSION TEST SUITE
 * Risk Reassessment Persistence & Deterministic Model Provenance
 *
 * Strictly isolated: uses mocked Supabase operations and never writes to production Supabase.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { NextRequest } from "next/server";

// Load local env for AUTH_SECRET
for (const envFile of [".env.production.local", ".env.local", ".env"]) {
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, "utf8").split("\n")) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith("#")) {
        const idx = trimmed.indexOf("=");
        if (idx > 0) {
          const key = trimmed.slice(0, idx).trim();
          let val = trimmed.slice(idx + 1).trim();
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
          }
          if (!process.env[key]) process.env[key] = val;
        }
      }
    }
  }
}
if (!process.env.AUTH_SECRET) {
  process.env.AUTH_SECRET = "test-auth-secret-32-chars-long-minimum!!";
}

import { signSessionToken } from "../src/lib/auth/jwt.ts";
import { setSupabaseClientForTesting } from "../src/lib/db/supabase.ts";
import { SupabaseRepository, mapRiskPredictionFromDb } from "../src/lib/db/supabase-repository.ts";
import { POST as reassessRiskRoute, GET as getRiskRoute } from "../src/app/api/students/[id]/risk/route.ts";
import { POST as batchRiskRoute } from "../src/app/api/risk/batch/route.ts";

function createMockToken(role = "INSTITUTION_ADMIN", institutionId = "inst_test_001", userId = "usr_admin_1") {
  return signSessionToken({
    userId,
    email: `${userId}@university.edu`,
    role,
    institutionId,
    name: "Test Administrator",
  });
}

function makeRequest(url, method = "POST", body = null, token = null) {
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers["cookie"] = `edu_insight_session=${token}`;
    headers["authorization"] = `Bearer ${token}`;
  }
  return new NextRequest(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

// ---------------------------------------------------------------------------
// 1. Successful rule-v2.0 prediction insert with a numeric 0-100 score
// ---------------------------------------------------------------------------
test("Fix 6.1: Successful rule-v2.0 prediction insert maps numeric 0-100 score", async () => {
  let insertedRow = null;

  setSupabaseClientForTesting({
    from: (table) => {
      assert.equal(table, "risk_predictions");
      return {
        insert: (row) => {
          insertedRow = row;
          return {
            select: () => ({
              single: async () => ({
                data: {
                  id: "pred_uuid_1001",
                  ...row,
                  created_at: new Date().toISOString(),
                },
                error: null,
              }),
            }),
          };
        },
      };
    },
  });

  try {
    const result = await SupabaseRepository.recordRiskPrediction({
      institutionId: "inst_test_001",
      studentId: "ADT25SOCB0072",
      studentRef: "stu_uuid_72",
      classId: "CLASS-CSE-2024-SEM3-A",
      targetType: "SEMESTER_FAILURE",
      predictedRiskScore: 78.5,
      riskLevel: "CRITICAL",
      confidenceScore: 0.95,
      modelProvider: "DETERMINISTIC_RULE_ENGINE",
      modelName: "CanonicalRiskService",
      modelVersion: "rule-v2.0",
      explanation: "Deterministic evaluation complete",
      contributingFactors: [{ factor: "Backlog Count", impact: "HIGH" }],
      recommendedInterventions: [{ title: "Academic Tutoring", priority: "HIGH" }],
      assessedByRole: "INSTITUTION_ADMIN",
      assessedByUserId: "usr_admin_1",
    });

    assert.equal(insertedRow.predicted_risk_score, 78.5);
    assert.equal(result.riskScore, 78.5);
    assert.equal(result.predictedRiskScore, 78.5);
    assert.equal(result.modelProvider, "DETERMINISTIC_RULE_ENGINE");
    assert.equal(result.modelName, "CanonicalRiskService");
  } finally {
    setSupabaseClientForTesting(null);
  }
});

// ---------------------------------------------------------------------------
// 2. Exact persistence and retrieval of a decimal score such as 82.8
// ---------------------------------------------------------------------------
test("Fix 6.2: Exact decimal risk score (82.8) is preserved without integer rounding while probability is NULL", async () => {
  let insertedRow = null;

  setSupabaseClientForTesting({
    from: (table) => {
      assert.equal(table, "risk_predictions");
      return {
        insert: (row) => {
          insertedRow = row;
          return {
            select: () => ({
              single: async () => ({
                data: {
                  id: "pred_uuid_828",
                  ...row,
                  created_at: new Date().toISOString(),
                },
                error: null,
              }),
            }),
          };
        },
      };
    },
  });

  try {
    // Record deterministic reassessment without independent probability
    const result = await SupabaseRepository.recordRiskPrediction({
      institutionId: "inst_test_001",
      studentId: "ADT25SOCB0072",
      studentRef: "stu_uuid_72",
      classId: "CLASS-CSE-2024-SEM3-A",
      targetType: "SEMESTER_FAILURE",
      predictedRiskScore: 82.8, // Exact decimal
      riskLevel: "CRITICAL",
      confidenceScore: 0.95,
      modelProvider: "DETERMINISTIC_RULE_ENGINE",
      modelName: "CanonicalRiskService",
      modelVersion: "rule-v2.0",
      explanation: "Deterministic evaluation complete",
      assessedByRole: "INSTITUTION_ADMIN",
      assessedByUserId: "usr_admin_1",
    });

    // Verify row sent to DB: score is 82.8 and probability is strictly null (not 0.828)
    assert.equal(insertedRow.predicted_risk_score, 82.8);
    assert.equal(insertedRow.predicted_failure_probability, null, "Deterministic rule evaluation must NOT derive probability by dividing score by 100");

    // Verify mapped result
    assert.equal(result.predictedRiskScore, 82.8);
    assert.equal(result.riskScore, 82.8, "riskScore must preserve 82.8 and NOT round to 83");
    assert.equal(result.predictedFailureProbability, null, "predictedFailureProbability must be null when not independently supplied");
  } finally {
    setSupabaseClientForTesting(null);
  }
});

// ---------------------------------------------------------------------------
// 3. Preservation of all four risk-factor contributions
// ---------------------------------------------------------------------------
test("Fix 6.3: Preservation of all four risk-factor contribution categories", () => {
  const dbRow = {
    id: "pred_factors_001",
    institution_id: "inst_test_001",
    student_id: "ADT25SOCB0072",
    predicted_risk_score: 75.0,
    risk_level: "CRITICAL",
    contributing_factors: [
      { category: "ATTENDANCE", factor: "Attendance 50%", impact: "HIGH", pointsContributed: 35 },
      { category: "ACADEMIC", factor: "SGPA 3.24", impact: "HIGH", pointsContributed: 25 },
      { category: "ENGAGEMENT", factor: "Assignment submission 60%", impact: "MEDIUM", pointsContributed: 10 },
      { category: "HISTORICAL", factor: "4 Backlogs", impact: "HIGH", pointsContributed: 30 },
    ],
    recommended_interventions: [{ title: "Attendance Notice" }],
    created_at: new Date().toISOString(),
  };

  const domain = mapRiskPredictionFromDb(dbRow);
  assert.equal(domain.contributingFactors.length, 4);

  const categories = domain.contributingFactors.map((f) => f.category);
  assert.deepEqual(categories, ["ATTENDANCE", "ACADEMIC", "ENGAGEMENT", "HISTORICAL"]);
});

// ---------------------------------------------------------------------------
// 4. Correct DETERMINISTIC_RULE_ENGINE provider
// ---------------------------------------------------------------------------
test("Fix 6.4: Correct DETERMINISTIC_RULE_ENGINE provider metadata", () => {
  const dbRow = {
    id: "pred_prov_001",
    institution_id: "inst_test_001",
    student_id: "ADT25SOCB0072",
    predicted_risk_score: 82.8,
    risk_level: "CRITICAL",
    model_provider: "DETERMINISTIC_RULE_ENGINE",
    model_name: "CanonicalRiskService",
    model_version: "rule-v2.0",
    created_at: new Date().toISOString(),
  };

  const domain = mapRiskPredictionFromDb(dbRow);
  assert.equal(domain.modelProvider, "DETERMINISTIC_RULE_ENGINE");
  assert.notEqual(domain.modelProvider, "CLOUDFLARE_WORKERS_AI");
  assert.notEqual(domain.modelProvider, "GOOGLE_GEMINI");
});

// ---------------------------------------------------------------------------
// 5. Correct CanonicalRiskService model name
// ---------------------------------------------------------------------------
test("Fix 6.5: Correct CanonicalRiskService model name metadata", () => {
  const dbRow = {
    id: "pred_name_001",
    institution_id: "inst_test_001",
    student_id: "ADT25SOCB0072",
    predicted_risk_score: 82.8,
    risk_level: "CRITICAL",
    model_provider: "DETERMINISTIC_RULE_ENGINE",
    model_name: "CanonicalRiskService",
    model_version: "rule-v2.0",
    created_at: new Date().toISOString(),
  };

  const domain = mapRiskPredictionFromDb(dbRow);
  assert.equal(domain.modelName, "CanonicalRiskService");
  assert.notEqual(domain.modelName, "@cf/google/gemma-4-26b-a4b-it");
  assert.notEqual(domain.modelName, "gemini-1.5-flash");
});

// ---------------------------------------------------------------------------
// 6. Correct rule-v2.0 model version
// ---------------------------------------------------------------------------
test("Fix 6.6: Correct rule-v2.0 model version metadata", () => {
  const dbRow = {
    id: "pred_ver_001",
    institution_id: "inst_test_001",
    student_id: "ADT25SOCB0072",
    predicted_risk_score: 82.8,
    risk_level: "CRITICAL",
    model_provider: "DETERMINISTIC_RULE_ENGINE",
    model_name: "CanonicalRiskService",
    model_version: "rule-v2.0",
    created_at: new Date().toISOString(),
  };

  const domain = mapRiskPredictionFromDb(dbRow);
  assert.equal(domain.modelVersion, "rule-v2.0");
  assert.notEqual(domain.modelVersion, "gemma-4-26b-a4b-it-v1.0");
});

// ---------------------------------------------------------------------------
// 7. Probabilistic failure value remains separate from deterministic score
// ---------------------------------------------------------------------------
test("Fix 6.7: Probabilistic failure value remains distinct from deterministic score", () => {
  const dbRow = {
    id: "pred_prob_001",
    institution_id: "inst_test_001",
    student_id: "ADT25SOCB0072",
    predicted_risk_score: 82.8, // 0 to 100 scale
    predicted_failure_probability: 0.828, // 0 to 1 scale
    risk_level: "CRITICAL",
    created_at: new Date().toISOString(),
  };

  const domain = mapRiskPredictionFromDb(dbRow);
  assert.equal(domain.predictedRiskScore, 82.8);
  assert.equal(domain.predictedFailureProbability, 0.828);
  assert.notEqual(domain.predictedRiskScore, domain.predictedFailureProbability);
});

// ---------------------------------------------------------------------------
// 8. Assessed-by role and user identity are persisted
// ---------------------------------------------------------------------------
test("Fix 6.8: Assessed-by role and user identity are recorded and mapped", async () => {
  let capturedRow = null;

  setSupabaseClientForTesting({
    from: () => ({
      insert: (row) => {
        capturedRow = row;
        return {
          select: () => ({
            single: async () => ({
              data: { id: "pred_assessed_1", ...row, created_at: new Date().toISOString() },
              error: null,
            }),
          }),
        };
      },
    }),
  });

  try {
    const result = await SupabaseRepository.recordRiskPrediction({
      institutionId: "inst_test_001",
      studentId: "ADT25SOCB0072",
      predictedRiskScore: 90,
      riskLevel: "CRITICAL",
      assessedByRole: "DEPARTMENT_HEAD",
      assessedByUserId: "usr_hod_cse",
    });

    assert.equal(capturedRow.assessed_by_role, "DEPARTMENT_HEAD");
    assert.equal(capturedRow.assessed_by_user_id, "usr_hod_cse");
    assert.equal(result.assessedByRole, "DEPARTMENT_HEAD");
    assert.equal(result.assessedByUserId, "usr_hod_cse");
  } finally {
    setSupabaseClientForTesting(null);
  }
});

// ---------------------------------------------------------------------------
// 9. Database insert failure returns an honest error
// ---------------------------------------------------------------------------
test("Fix 6.9: Database insert failure returns an honest error without swallowing", async () => {
  setSupabaseClientForTesting({
    from: () => ({
      insert: () => ({
        select: () => ({
          single: async () => ({
            data: null,
            error: { message: "database connection timeout", code: "57P01" },
          }),
        }),
      }),
    }),
  });

  try {
    await assert.rejects(
      async () => {
        await SupabaseRepository.recordRiskPrediction({
          institutionId: "inst_test_001",
          studentId: "ADT25SOCB0072",
          predictedRiskScore: 50,
          riskLevel: "MODERATE",
        });
      },
      (err) => {
        assert.match(err.message, /Failed to record risk prediction: database connection timeout/);
        return true;
      }
    );
  } finally {
    setSupabaseClientForTesting(null);
  }
});

// ---------------------------------------------------------------------------
// 9b. Reassessment preserves score and sets predicted_failure_probability = NULL
// ---------------------------------------------------------------------------
test("Fix 6.9b: POST /api/students/[id]/risk reassessment preserves score and writes predicted_failure_probability = NULL", async () => {
  const originalFindStudent = SupabaseRepository.findStudentById;
  const originalListRecords = SupabaseRepository.listAcademicRecords;
  const originalGetInstConfig = SupabaseRepository.getInstitutionConfig;
  const originalUpdateStudent = SupabaseRepository.updateStudent;
  const originalRecordAudit = SupabaseRepository.recordAuditLog;

  let capturedDbRow = null;

  setSupabaseClientForTesting({
    from: (table) => {
      assert.equal(table, "risk_predictions");
      return {
        insert: (row) => {
          capturedDbRow = row;
          return {
            select: () => ({
              single: async () => ({
                data: { id: "pred_reassess_828", ...row, created_at: new Date().toISOString() },
                error: null,
              }),
            }),
          };
        },
      };
    },
  });

  SupabaseRepository.findStudentById = async () => ({
    id: "stu_test_828",
    studentId: "ADT25SOCB0072",
    classId: "CLASS-CSE-2024-SEM3-A",
    institutionId: "inst_test_001",
    department: "Computer Science and Engineering",
    semester: 3,
    status: "ENROLLED",
    currentCgpa: 3.24,
    currentSgpa: 3.24,
    attendanceRate: 50.0,
  });

  SupabaseRepository.listAcademicRecords = async () => [
    { courseCode: "23CSE1101", courseName: "Computational Thinking", credits: 4, attendancePercentage: 50, letterGrade: "F", isBacklog: true, resultStatus: "FAIL" },
    { courseCode: "23CSE1102R", courseName: "C Programming", credits: 4, attendancePercentage: 50, letterGrade: "F", isBacklog: true, resultStatus: "FAIL" },
    { courseCode: "23CSE1104", courseName: "EEE", credits: 4, attendancePercentage: 50, letterGrade: "F", isBacklog: true, resultStatus: "FAIL" },
    { courseCode: "23ASH1105", courseName: "Physics", credits: 4, attendancePercentage: 50, letterGrade: "F", isBacklog: true, resultStatus: "FAIL" },
    { courseCode: "23ASH1103", courseName: "Math", credits: 4, attendancePercentage: 50, letterGrade: "P", gradePoint: 4, resultStatus: "PASS" },
  ];

  SupabaseRepository.getInstitutionConfig = async () => null;
  SupabaseRepository.updateStudent = async () => {};
  SupabaseRepository.recordAuditLog = async () => {};

  try {
    const token = await createMockToken("INSTITUTION_ADMIN", "inst_test_001", "usr_admin_1");
    const req = makeRequest("http://localhost:3000/api/students/ADT25SOCB0072/risk", "POST", null, token);
    const res = await reassessRiskRoute(req, { params: Promise.resolve({ id: "ADT25SOCB0072" }) });
    const json = await res.json();

    assert.equal(res.status, 200);
    assert.equal(json.success, true);
    assert.ok(json.assessment, "Must return assessment");
    assert.equal(typeof json.assessment.riskScore, "number");
    assert.ok(json.assessment.riskScore > 0, "Risk score must be positive");

    // Verify row persisted to DB
    assert.ok(capturedDbRow, "Must insert row to DB");
    assert.equal(capturedDbRow.predicted_risk_score, json.assessment.riskScore);
    assert.equal(capturedDbRow.predicted_failure_probability, null, "Must NOT derive failure probability from score; must remain NULL");
    assert.equal(capturedDbRow.model_provider, "DETERMINISTIC_RULE_ENGINE");
    assert.equal(capturedDbRow.model_name, "CanonicalRiskService");
    assert.equal(capturedDbRow.model_version, "rule-v2.0");
  } finally {
    setSupabaseClientForTesting(null);
    SupabaseRepository.findStudentById = originalFindStudent;
    SupabaseRepository.listAcademicRecords = originalListRecords;
    SupabaseRepository.getInstitutionConfig = originalGetInstConfig;
    SupabaseRepository.updateStudent = originalUpdateStudent;
    SupabaseRepository.recordAuditLog = originalRecordAudit;
  }
});

// ---------------------------------------------------------------------------
// 10. Missing-table error is not treated as successful persistence
// ---------------------------------------------------------------------------
test("Fix 6.10: Missing-table error (PGRST205) is returned honestly and stops POST route", async () => {
  const originalFindStudent = SupabaseRepository.findStudentById;
  const originalListRecords = SupabaseRepository.listAcademicRecords;
  const originalGetInstConfig = SupabaseRepository.getInstitutionConfig;
  const originalRecordPred = SupabaseRepository.recordRiskPrediction;
  const originalUpdateStudent = SupabaseRepository.updateStudent;

  let updateStudentCalled = false;

  SupabaseRepository.findStudentById = async () => ({
    id: "stu_test_1",
    studentId: "ADT25SOCB0072",
    institutionId: "inst_test_001",
    department: "Computer Science and Engineering",
    semester: 3,
    status: "ENROLLED",
  });

  SupabaseRepository.listAcademicRecords = async () => [
    {
      courseCode: "23CSE1101",
      courseName: "Computational Thinking",
      credits: 4,
      attendancePercentage: 45,
      totalMarks: 30,
      letterGrade: "F",
      isBacklog: true,
      resultStatus: "FAIL",
    },
  ];

  SupabaseRepository.getInstitutionConfig = async () => null;

  SupabaseRepository.recordRiskPrediction = async () => {
    throw new Error("Failed to record risk prediction: Could not find the table 'public.risk_predictions' in the schema cache");
  };

  SupabaseRepository.updateStudent = async () => {
    updateStudentCalled = true;
  };

  try {
    const token = await createMockToken("INSTITUTION_ADMIN", "inst_test_001", "usr_admin_1");
    const req = makeRequest("http://localhost:3000/api/students/ADT25SOCB0072/risk", "POST", null, token);
    const res = await reassessRiskRoute(req, { params: Promise.resolve({ id: "ADT25SOCB0072" }) });
    const json = await res.json();

    assert.equal(res.status, 500);
    assert.equal(json.error, "Assessment failed");
    assert.match(json.message, /Could not find the table 'public.risk_predictions'/);
    assert.equal(updateStudentCalled, false, "updateStudent must NOT be called if risk prediction insert fails");
  } finally {
    SupabaseRepository.findStudentById = originalFindStudent;
    SupabaseRepository.listAcademicRecords = originalListRecords;
    SupabaseRepository.getInstitutionConfig = originalGetInstConfig;
    SupabaseRepository.recordRiskPrediction = originalRecordPred;
    SupabaseRepository.updateStudent = originalUpdateStudent;
  }
});

// ---------------------------------------------------------------------------
// 11. Multiple reassessments create separate history entries (append-only)
// ---------------------------------------------------------------------------
test("Fix 6.11: Multiple reassessments create separate history records without overwriting", async () => {
  const historyStore = [];

  setSupabaseClientForTesting({
    from: (table) => {
      assert.equal(table, "risk_predictions");
      return {
        insert: (row) => {
          const entry = {
            id: `pred_uuid_${historyStore.length + 1}`,
            ...row,
            created_at: new Date().toISOString(),
          };
          historyStore.push(entry);
          return {
            select: () => ({
              single: async () => ({
                data: entry,
                error: null,
              }),
            }),
          };
        },
        select: () => ({
          eq: (col1, val1) => ({
            eq: (col2, val2) => ({
              order: (orderCol, { ascending }) => ({
                limit: async (lim) => ({
                  data: [...historyStore].slice(0, lim),
                  error: null,
                }),
              }),
            }),
          }),
        }),
      };
    },
  });

  try {
    // Assessment 1
    const first = await SupabaseRepository.recordRiskPrediction({
      institutionId: "inst_test_001",
      studentId: "ADT25SOCB0072",
      predictedRiskScore: 85.0,
      riskLevel: "CRITICAL",
      modelProvider: "DETERMINISTIC_RULE_ENGINE",
      modelName: "CanonicalRiskService",
      modelVersion: "rule-v2.0",
    });

    // Assessment 2 (e.g. after intervention)
    const second = await SupabaseRepository.recordRiskPrediction({
      institutionId: "inst_test_001",
      studentId: "ADT25SOCB0072",
      predictedRiskScore: 65.0,
      riskLevel: "MODERATE",
      modelProvider: "DETERMINISTIC_RULE_ENGINE",
      modelName: "CanonicalRiskService",
      modelVersion: "rule-v2.0",
    });

    assert.equal(historyStore.length, 2, "Append-only: must contain exactly 2 distinct historical entries");
    assert.equal(historyStore[0].id, "pred_uuid_1");
    assert.equal(historyStore[1].id, "pred_uuid_2");
    assert.equal(first.riskScore, 85.0);
    assert.equal(second.riskScore, 65.0);
    assert.notEqual(first.id, second.id);
  } finally {
    setSupabaseClientForTesting(null);
  }
});

// ---------------------------------------------------------------------------
// 12. RBAC and institution isolation remain enforced
// ---------------------------------------------------------------------------
test("Fix 6.12: RBAC and institution isolation are strictly enforced on risk routes", async () => {
  // Test 1: Unauthenticated request to POST
  {
    const req = makeRequest("http://localhost:3000/api/students/ADT25SOCB0072/risk", "POST", null, null);
    const res = await reassessRiskRoute(req, { params: Promise.resolve({ id: "ADT25SOCB0072" }) });
    assert.equal(res.status, 401);
  }

  // Test 2: Cross-institution request to POST
  const originalFindStudent = SupabaseRepository.findStudentById;
  SupabaseRepository.findStudentById = async (id, instId) => {
    // Student belongs to inst_other, not inst_test_001
    return null;
  };

  try {
    const token = await createMockToken("INSTITUTION_ADMIN", "inst_test_001", "usr_admin_1");
    const req = makeRequest("http://localhost:3000/api/students/ADT25SOCB0072/risk", "POST", null, token);
    const res = await reassessRiskRoute(req, { params: Promise.resolve({ id: "ADT25SOCB0072" }) });
    assert.equal(res.status, 404);
    const json = await res.json();
    assert.match(json.message, /not found in your institution/i);
  } finally {
    SupabaseRepository.findStudentById = originalFindStudent;
  }
});

// ---------------------------------------------------------------------------
// 13. /api/risk/batch uses consistent deterministic provenance
// ---------------------------------------------------------------------------
test("Fix 6.13: /api/risk/batch records risk predictions with consistent deterministic provenance", async () => {
  const originalListStudents = SupabaseRepository.listStudents;
  const originalListRecords = SupabaseRepository.listAcademicRecords;
  const originalGetInstConfig = SupabaseRepository.getInstitutionConfig;
  const originalRecordPred = SupabaseRepository.recordRiskPrediction;
  const originalUpdateStudent = SupabaseRepository.updateStudent;
  const originalRecordAudit = SupabaseRepository.recordAuditLog;

  const capturedBatchPredictions = [];

  SupabaseRepository.listStudents = async () => ({
    data: [
      {
        id: "stu_batch_1",
        studentId: "ADT25SOCB0072",
        classId: "CLASS-CSE-2024-SEM3-A",
        department: "Computer Science and Engineering",
        semester: 3,
        status: "ENROLLED",
        currentCgpa: 3.24,
        attendanceRate: 50.0,
      },
    ],
    total: 1,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  SupabaseRepository.listAcademicRecords = async () => [
    {
      courseCode: "23CSE1101",
      courseName: "Computational Thinking",
      credits: 4,
      attendancePercentage: 50,
      letterGrade: "F",
      isBacklog: true,
      resultStatus: "FAIL",
    },
  ];

  SupabaseRepository.getInstitutionConfig = async () => null;

  SupabaseRepository.recordRiskPrediction = async (pred) => {
    capturedBatchPredictions.push(pred);
    return { id: "pred_batch_1", ...pred };
  };

  SupabaseRepository.updateStudent = async () => {};
  SupabaseRepository.recordAuditLog = async () => {};

  try {
    const token = await createMockToken("INSTITUTION_ADMIN", "inst_test_001", "usr_admin_1");
    const req = makeRequest("http://localhost:3000/api/risk/batch", "POST", { department: "Computer Science and Engineering" }, token);
    const res = await batchRiskRoute(req);
    const json = await res.json();

    assert.equal(res.status, 200);
    assert.equal(capturedBatchPredictions.length, 1);

    const recorded = capturedBatchPredictions[0];
    assert.equal(recorded.modelProvider, "DETERMINISTIC_RULE_ENGINE");
    assert.equal(recorded.modelName, "CanonicalRiskService");
    assert.equal(recorded.modelVersion, "rule-v2.0");
    assert.equal(typeof recorded.predictedRiskScore, "number");
    assert.equal(recorded.studentId, "ADT25SOCB0072");
    assert.equal(recorded.classId, "CLASS-CSE-2024-SEM3-A");
    assert.equal(recorded.assessedByRole, "INSTITUTION_ADMIN");
    assert.equal(recorded.assessedByUserId, "usr_admin_1");
  } finally {
    SupabaseRepository.listStudents = originalListStudents;
    SupabaseRepository.listAcademicRecords = originalListRecords;
    SupabaseRepository.getInstitutionConfig = originalGetInstConfig;
    SupabaseRepository.recordRiskPrediction = originalRecordPred;
    SupabaseRepository.updateStudent = originalUpdateStudent;
    SupabaseRepository.recordAuditLog = originalRecordAudit;
  }
});

// ---------------------------------------------------------------------------
// 14. Verification of GET live assessment vs history separation
// ---------------------------------------------------------------------------
test("Fix 6.14: GET /api/students/[id]/risk separates live canonical assessment from persisted history", async () => {
  const originalFindStudent = SupabaseRepository.findStudentById;
  const originalListRecords = SupabaseRepository.listAcademicRecords;
  const originalGetInstConfig = SupabaseRepository.getInstitutionConfig;
  const originalGetHistory = SupabaseRepository.getStudentRiskHistory;
  const originalUpdateStudent = SupabaseRepository.updateStudent;

  SupabaseRepository.findStudentById = async () => ({
    id: "stu_test_1",
    studentId: "ADT25SOCB0072",
    institutionId: "inst_test_001",
    department: "Computer Science and Engineering",
    semester: 3,
    status: "ENROLLED",
    currentRiskScore: 82.8,
    currentRiskLevel: "CRITICAL",
  });

  SupabaseRepository.listAcademicRecords = async () => [
    {
      courseCode: "23CSE1101",
      courseName: "Computational Thinking",
      credits: 4,
      attendancePercentage: 50,
      letterGrade: "F",
      isBacklog: true,
      resultStatus: "FAIL",
    },
  ];

  SupabaseRepository.getInstitutionConfig = async () => null;

  // Persisted history has 1 historical record
  SupabaseRepository.getStudentRiskHistory = async () => [
    {
      id: "hist_1",
      studentId: "ADT25SOCB0072",
      riskScore: 82.8,
      riskLevel: "CRITICAL",
      modelProvider: "DETERMINISTIC_RULE_ENGINE",
      modelName: "CanonicalRiskService",
      modelVersion: "rule-v2.0",
      predictionTimestamp: new Date("2026-11-17T10:00:00Z"),
    },
  ];

  SupabaseRepository.updateStudent = async () => {};

  try {
    const token = await createMockToken("INSTITUTION_ADMIN", "inst_test_001", "usr_admin_1");
    const req = makeRequest("http://localhost:3000/api/students/ADT25SOCB0072/risk", "GET", null, token);
    const res = await getRiskRoute(req, { params: Promise.resolve({ id: "ADT25SOCB0072" }) });
    const json = await res.json();

    assert.equal(res.status, 200);
    assert.ok(json.assessment, "Must return live assessment");
    assert.ok(Array.isArray(json.history), "Must return history array");
    assert.equal(json.history.length, 1);
    assert.equal(json.history[0].id, "hist_1");
    assert.equal(json.history[0].modelProvider, "DETERMINISTIC_RULE_ENGINE");
  } finally {
    SupabaseRepository.findStudentById = originalFindStudent;
    SupabaseRepository.listAcademicRecords = originalListRecords;
    SupabaseRepository.getInstitutionConfig = originalGetInstConfig;
    SupabaseRepository.getStudentRiskHistory = originalGetHistory;
    SupabaseRepository.updateStudent = originalUpdateStudent;
  }
});
