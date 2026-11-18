/**
 * EDU-INSIGHT — FIX 5 OF 17 REGRESSION TEST SUITE
 * Student Profile Edit Validation, Dirty-Field PATCH Updates, Null Preservation & Repository Mapping
 *
 * Strictly isolated: uses mocked SupabaseRepository methods and never writes to production Supabase.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { NextRequest } from "next/server";

// Load local env for AUTH_SECRET (used by signSessionToken)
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

import {
  CANONICAL_ACADEMIC_STANDINGS,
  isCanonicalAcademicStanding,
  updateStudentSchema,
  buildInitialStudentFormState,
  buildStudentPatchPayload,
  formatStudentApiError,
} from "../src/lib/students/student-edit-utils.ts";
import { CANONICAL_DEPARTMENTS } from "../src/lib/academic/cohort-validator.ts";
import { SupabaseRepository } from "../src/lib/db/supabase-repository.ts";
import { PATCH as patchStudentRoute } from "../src/app/api/students/[id]/route.ts";
import { signSessionToken } from "../src/lib/auth/jwt.ts";

function makeRequest(url, method, body, token) {
  return new NextRequest(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

async function withMockedRepository(mockStudent, fn) {
  const origFind = SupabaseRepository.findStudentById;
  const origUpdate = SupabaseRepository.updateStudent;
  const origAudit = SupabaseRepository.recordAuditLog;

  let capturedUpdateCall = null;

  SupabaseRepository.findStudentById = async (id, instId) => {
    if (instId !== mockStudent.institutionId) return null;
    if (
      id.toUpperCase() === mockStudent.studentId.toUpperCase() ||
      id === mockStudent.id
    ) {
      return { ...mockStudent };
    }
    return null;
  };

  SupabaseRepository.updateStudent = async (id, updates, instId) => {
    capturedUpdateCall = {
      id,
      updates,
      instId,
      rowUpdates: SupabaseRepository.buildStudentRowUpdates(updates),
    };
    return {
      ...mockStudent,
      ...updates,
    };
  };

  SupabaseRepository.recordAuditLog = async () => ({ id: "mock-audit-1" });

  try {
    return await fn(() => capturedUpdateCall);
  } finally {
    SupabaseRepository.findStudentById = origFind;
    SupabaseRepository.updateStudent = origUpdate;
    SupabaseRepository.recordAuditLog = origAudit;
  }
}

// =============================================================================
// 1. LEGACY ACADEMIC STANDING PRESERVATION & STRICT ZOD VALIDATION
// =============================================================================
test("Fix 5.1 — Legacy Academic Standing preserved on unrelated edit; explicit canonical updates succeed; invalid enum rejected", async () => {
  const adminToken = await signSessionToken({
    userId: "admin-1",
    email: "admin@mitadt.edu.in",
    name: "Dr. Admin",
    role: "INSTITUTION_ADMIN",
    institutionId: "inst-mitadt-pune",
  });

  const legacyStandings = [
    "Fail",
    "Pass",
    "First Class",
    "Second Class",
    "First Class with Distinction",
  ];

  for (const legacy of legacyStandings) {
    assert.equal(isCanonicalAcademicStanding(legacy), false, `${legacy} must be recognized as non-canonical legacy`);

    const student = {
      id: "uuid-legacy-1",
      institutionId: "inst-mitadt-pune",
      studentId: "ADT25SOCB0072",
      firstName: "Dhage",
      lastName: "Aditya Shesherao",
      email: "adt25socb0072@mitadt.edu.in",
      department: "Computer Science & Engineering",
      academicYear: "FY",
      program: "BTCS - B. Tech. (Computer Science and Engineering)",
      specialization: "Common Engineering Foundation",
      cohort: "2024-2028",
      semester: 1,
      status: "ENROLLED",
      currentCgpa: 3.24,
      currentSgpa: 3.24,
      totalCreditsEarned: 11,
      totalCreditsRegistered: 11,
      academicStanding: legacy,
      attendanceRate: 50,
      assignmentSubmissionRate: 50,
      lmsActivityHoursPerWeek: 2.5,
      assignedMentorName: "Mentor CSE",
      assignedMentorEmail: "mentor.cse@mitadt.edu.in",
    };

    const initial = buildInitialStudentFormState(student);
    assert.equal(initial.academicStanding, legacy, "Initial form state must preserve exact legacy standing without remapping");

    // Edit ONLY assignedMentorName
    const edited = { ...initial, assignedMentorName: "Dr. Priya Deshmukh" };
    const patchBody = buildStudentPatchPayload(initial, edited);

    assert.deepEqual(patchBody, { assignedMentorName: "Dr. Priya Deshmukh" });
    assert.equal("academicStanding" in patchBody, false, "Untouched legacy academicStanding must NOT be sent in PATCH");
    assert.equal("studentId" in patchBody, false, "Immutable studentId must NEVER be sent in PATCH");

    await withMockedRepository(student, async (getCapture) => {
      const req = makeRequest(
        `http://localhost:3000/api/students/${student.studentId}`,
        "PATCH",
        patchBody,
        adminToken
      );
      const res = await patchStudentRoute(req, { params: Promise.resolve({ id: student.studentId }) });
      const data = await res.json();

      assert.equal(res.status, 200, `Edit with untouched legacy '${legacy}' must return 200`);
      assert.equal(data.success, true);
      assert.equal(data.student.academicStanding, legacy, `Stored legacy value '${legacy}' must remain intact`);
      const cap = getCapture();
      assert.equal("academic_standing" in cap.rowUpdates, false, "Untouched legacy standing must not be overwritten in DB");
      assert.equal(cap.rowUpdates.assigned_mentor_name, "Dr. Priya Deshmukh");
    });
  }

  // Explicit change from legacy "Fail" to canonical "ACADEMIC_PROBATION" must succeed
  const baseStudent = {
    id: "uuid-legacy-2",
    institutionId: "inst-mitadt-pune",
    studentId: "ADT25SOCB0072",
    firstName: "Dhage",
    lastName: "Aditya Shesherao",
    email: "adt25socb0072@mitadt.edu.in",
    department: "Computer Science & Engineering",
    academicYear: "FY",
    cohort: "2024-2028",
    semester: 1,
    status: "ENROLLED",
    academicStanding: "Fail",
  };
  const initialState = buildInitialStudentFormState(baseStudent);
  const canonicalPatch = buildStudentPatchPayload(initialState, {
    ...initialState,
    academicStanding: "ACADEMIC_PROBATION",
  });
  assert.deepEqual(canonicalPatch, { academicStanding: "ACADEMIC_PROBATION" });

  await withMockedRepository(baseStudent, async (getCapture) => {
    const req = makeRequest(
      "http://localhost:3000/api/students/ADT25SOCB0072",
      "PATCH",
      canonicalPatch,
      adminToken
    );
    const res = await patchStudentRoute(req, { params: Promise.resolve({ id: "ADT25SOCB0072" }) });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(getCapture().rowUpdates.academic_standing, "ACADEMIC_PROBATION");
    assert.equal(data.student.academicStanding, "ACADEMIC_PROBATION");
  });

  // Arbitrary invalid standing ("INVALID_STANDING") and raw legacy string submitted directly must still be rejected with 400
  for (const badStanding of ["INVALID_STANDING", "Fail", ""]) {
    await withMockedRepository(baseStudent, async (getCapture) => {
      const req = makeRequest(
        "http://localhost:3000/api/students/ADT25SOCB0072",
        "PATCH",
        { academicStanding: badStanding },
        adminToken
      );
      const res = await patchStudentRoute(req, { params: Promise.resolve({ id: "ADT25SOCB0072" }) });
      const data = await res.json();
      assert.equal(res.status, 400, `Direct submission of '${badStanding}' must be rejected with 400`);
      assert.ok(data.details?.academicStanding?.length > 0);
      assert.equal(getCapture(), null, "Repository must never be called on rejected validation");
    });
  }
});

// =============================================================================
// 2. NULL TELEMETRY PRESERVATION & INTENTIONAL CLEARING
// =============================================================================
test("Fix 5.2 — Untouched null telemetry metrics remain null (no fabricated 8.0 / 85.0 / 90.0 defaults); intentional numeric entry & clearing work", async () => {
  const adminToken = await signSessionToken({
    userId: "admin-1",
    email: "admin@mitadt.edu.in",
    name: "Dr. Admin",
    role: "INSTITUTION_ADMIN",
    institutionId: "inst-mitadt-pune",
  });

  const nullTelemetryStudent = {
    id: "uuid-null-1",
    institutionId: "inst-mitadt-pune",
    studentId: "ADT25SOCB9991",
    firstName: "Aarav",
    lastName: "Patil",
    email: "aarav.patil@mitadt.edu.in",
    department: "Computer Science & Engineering",
    academicYear: "FY",
    cohort: "2024-2028",
    semester: 1,
    status: "ENROLLED",
    currentCgpa: null,
    currentSgpa: null,
    currentGpa: null,
    totalCreditsEarned: 0,
    totalCreditsRegistered: 0,
    academicStanding: "First Class",
    attendanceRate: null,
    assignmentSubmissionRate: null,
    lmsActivityHoursPerWeek: null,
    assignedMentorName: null,
    assignedMentorEmail: null,
  };

  const initial = buildInitialStudentFormState(nullTelemetryStudent);

  // Verify zero fabricated defaults in edit mode
  assert.equal(initial.currentCgpa, "");
  assert.equal(initial.currentSgpa, "");
  assert.equal(initial.attendanceRate, "");
  assert.equal(initial.assignmentSubmissionRate, "");
  assert.equal(initial.lmsActivityHoursPerWeek, "");
  assert.equal(initial.totalCreditsEarned, "0");
  assert.equal(initial.totalCreditsRegistered, "0");

  // Edit ONLY mentor name
  const edited = { ...initial, assignedMentorName: "Prof. Sneha Kulkarni" };
  const patchBody = buildStudentPatchPayload(initial, edited);
  assert.deepEqual(patchBody, { assignedMentorName: "Prof. Sneha Kulkarni" });

  for (const metric of [
    "currentCgpa",
    "currentSgpa",
    "attendanceRate",
    "assignmentSubmissionRate",
    "lmsActivityHoursPerWeek",
  ]) {
    assert.equal(metric in patchBody, false, `Untouched null metric '${metric}' must NOT appear in PATCH body`);
  }

  await withMockedRepository(nullTelemetryStudent, async (getCapture) => {
    const req = makeRequest(
      "http://localhost:3000/api/students/ADT25SOCB9991",
      "PATCH",
      patchBody,
      adminToken
    );
    const res = await patchStudentRoute(req, { params: Promise.resolve({ id: "ADT25SOCB9991" }) });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.student.currentCgpa, null);
    assert.equal(data.student.currentSgpa, null);
    assert.equal(data.student.attendanceRate, null);
    assert.equal(data.student.assignmentSubmissionRate, null);
    assert.equal(data.student.lmsActivityHoursPerWeek, null);
    assert.equal("current_cgpa" in getCapture().rowUpdates, false);
    assert.equal("attendance_rate" in getCapture().rowUpdates, false);
  });

  // Intentionally entering a number converts to numeric type and persists
  const enteredPatch = buildStudentPatchPayload(initial, {
    ...initial,
    attendanceRate: "78.5",
    currentCgpa: "7.42",
  });
  assert.deepEqual(enteredPatch, { attendanceRate: 78.5, currentCgpa: 7.42 });
  const parsedEntered = updateStudentSchema.safeParse(enteredPatch);
  assert.equal(parsedEntered.success, true);
  assert.equal(parsedEntered.data.attendanceRate, 78.5);
  assert.equal(parsedEntered.data.currentCgpa, 7.42);

  // Intentionally clearing previously non-null attendance and mentor email submits explicit null (NOT 0!)
  const populatedStudent = {
    ...nullTelemetryStudent,
    attendanceRate: 82.0,
    lmsActivityHoursPerWeek: 4.5,
    assignedMentorEmail: "mentor.cse@mitadt.edu.in",
  };
  const popInit = buildInitialStudentFormState(populatedStudent);
  const clearPatch = buildStudentPatchPayload(popInit, {
    ...popInit,
    attendanceRate: "",
    lmsActivityHoursPerWeek: "",
    assignedMentorEmail: "",
  });
  assert.deepEqual(clearPatch, {
    attendanceRate: null,
    lmsActivityHoursPerWeek: null,
    assignedMentorEmail: null,
  });
  const parsedCleared = updateStudentSchema.safeParse(clearPatch);
  assert.equal(parsedCleared.success, true);
  assert.equal(parsedCleared.data.attendanceRate, null, "Cleared attendance must stay null, never coerced to 0");
  assert.equal(parsedCleared.data.lmsActivityHoursPerWeek, null, "Cleared LMS hours must stay null, never coerced to 0");
  assert.equal(parsedCleared.data.assignedMentorEmail, null, "Cleared mentor email must stay null");
});

// =============================================================================
// 3. REPOSITORY PERSISTENCE MAPPING (ALL 9 PREVIOUSLY OMITTED FIELDS)
// =============================================================================
test("Fix 5.3 — SupabaseRepository.buildStudentRowUpdates maps all 9 previously omitted fields, omits undefined, preserves intentional null", () => {
  const rowUpdates = SupabaseRepository.buildStudentRowUpdates({
    email: "Updated.Student@MITADT.edu.in ",
    cohort: "2023-2027",
    program: "B.Tech Information Technology",
    specialization: "Cloud Computing",
    totalCreditsEarned: 44,
    totalCreditsRegistered: 48,
    academicStanding: "GOOD_STANDING",
    assignedMentorName: "Dr. Meera Joshi",
    assignedMentorEmail: "Meera.Joshi@MITADT.edu.in",
    // Undefined fields must be omitted
    firstName: undefined,
    attendanceRate: undefined,
  });

  assert.equal(rowUpdates.email, "updated.student@mitadt.edu.in");
  assert.equal(rowUpdates.cohort, "2023-2027");
  assert.equal(rowUpdates.program, "B.Tech Information Technology");
  assert.equal(rowUpdates.specialization, "Cloud Computing");
  assert.equal(rowUpdates.total_credits_earned, 44);
  assert.equal(rowUpdates.total_credits_registered, 48);
  assert.equal(rowUpdates.academic_standing, "GOOD_STANDING");
  assert.equal(rowUpdates.assigned_mentor_name, "Dr. Meera Joshi");
  assert.equal(rowUpdates.assigned_mentor_email, "meera.joshi@mitadt.edu.in");

  // Undefined fields MUST NOT exist as keys on rowUpdates
  assert.equal("first_name" in rowUpdates, false);
  assert.equal("attendance_rate" in rowUpdates, false);

  // Intentional null values MUST be preserved as explicit null
  const nullClears = SupabaseRepository.buildStudentRowUpdates({
    program: null,
    specialization: null,
    totalCreditsEarned: null,
    assignedMentorName: null,
    assignedMentorEmail: null,
    currentCgpa: null,
    attendanceRate: null,
    lmsActivityHoursPerWeek: null,
  });
  assert.equal(nullClears.program, null);
  assert.equal(nullClears.specialization, null);
  assert.equal(nullClears.total_credits_earned, null);
  assert.equal(nullClears.assigned_mentor_name, null);
  assert.equal(nullClears.assigned_mentor_email, null);
  assert.equal(nullClears.current_cgpa, null);
  assert.equal(nullClears.attendance_rate, null);
  assert.equal(nullClears.lms_activity_hours_per_week, null);
});

// =============================================================================
// 4. DROPDOWN OPTIONS: 'LY' ACADEMIC YEAR & 'Business Administration' DEPARTMENT
// =============================================================================
test("Fix 5.4 — LY academic year and Business Administration department are supported and preserved on unrelated edits", () => {
  assert.ok(
    CANONICAL_DEPARTMENTS.includes("Business Administration"),
    "CANONICAL_DEPARTMENTS must include Business Administration"
  );

  const lyBbaStudent = {
    id: "uuid-ly-bba",
    institutionId: "inst-mitadt-pune",
    studentId: "ADT22BBA0045",
    firstName: "Riya",
    lastName: "Desai",
    email: "riya.desai@mitadt.edu.in",
    department: "Business Administration",
    academicYear: "LY",
    cohort: "2021-2025",
    semester: 7,
    status: "ENROLLED",
    program: "Bachelor of Business Administration",
    specialization: null,
    academicStanding: "First Class with Distinction",
    currentCgpa: 8.65,
    currentSgpa: 8.8,
    attendanceRate: 88.0,
    assignmentSubmissionRate: 92.0,
    lmsActivityHoursPerWeek: 6.0,
  };

  const initial = buildInitialStudentFormState(lyBbaStudent);
  assert.equal(initial.academicYear, "LY", "Must preserve LY without resetting to FY");
  assert.equal(initial.department, "Business Administration", "Must preserve Business Administration without resetting to CSE");
  assert.equal(initial.specialization, "", "Null specialization must stay blank, not default to Common Engineering Foundation");

  const patch = buildStudentPatchPayload(initial, { ...initial, firstName: "Riya S." });
  assert.deepEqual(patch, { firstName: "Riya S." });
  assert.equal("academicYear" in patch, false);
  assert.equal("department" in patch, false);
  assert.equal("cohort" in patch, false);

  // Explicit LY + Business Administration update validates cleanly
  const explicitParsed = updateStudentSchema.safeParse({
    academicYear: "LY",
    department: "Business Administration",
  });
  assert.equal(explicitParsed.success, true);
  assert.equal(explicitParsed.data.academicYear, "LY");
  assert.equal(explicitParsed.data.department, "Business Administration");
});

// =============================================================================
// 5. VALIDATION REJECTIONS, RBAC SECURITY & HUMAN-READABLE UI ERROR FORMATTING
// =============================================================================
test("Fix 5.5 — Strict validation rejects invalid submissions, RBAC blocks unauthorized roles/departments, and UI formats readable errors", async () => {
  const adminToken = await signSessionToken({
    userId: "admin-1",
    email: "admin@mitadt.edu.in",
    name: "Dr. Admin",
    role: "INSTITUTION_ADMIN",
    institutionId: "inst-mitadt-pune",
  });
  const studentToken = await signSessionToken({
    userId: "stu-1",
    email: "student@mitadt.edu.in",
    name: "Student User",
    role: "STUDENT",
    institutionId: "inst-mitadt-pune",
  });
  const itHodToken = await signSessionToken({
    userId: "hod-it",
    email: "hod.it@mitadt.edu.in",
    name: "HOD IT",
    role: "DEPARTMENT_HEAD",
    department: "Information Technology",
    institutionId: "inst-mitadt-pune",
  });

  const cseStudent = {
    id: "uuid-sec-1",
    institutionId: "inst-mitadt-pune",
    studentId: "ADT25SOCB0072",
    firstName: "Dhage",
    lastName: "Aditya",
    email: "adt25socb0072@mitadt.edu.in",
    department: "Computer Science & Engineering",
    academicYear: "FY",
    cohort: "2024-2028",
    semester: 1,
    status: "ENROLLED",
    academicStanding: "Fail",
  };

  const invalidCases = [
    { name: "invalid email", body: { email: "not-an-email" }, field: "email" },
    { name: "invalid mentor email", body: { assignedMentorEmail: "bad-mentor" }, field: "assignedMentorEmail" },
    { name: "invalid academic standing", body: { academicStanding: "INVALID_STANDING" }, field: "academicStanding" },
    { name: "invalid cohort", body: { cohort: "1999-2000" }, field: "cohort" },
    { name: "CGPA > 10", body: { currentCgpa: 12.5 }, field: "currentCgpa" },
    { name: "attendance > 100", body: { attendanceRate: 150 }, field: "attendanceRate" },
    { name: "semester 0", body: { semester: 0 }, field: "semester" },
    { name: "semester 17", body: { semester: 17 }, field: "semester" },
    { name: "empty first name", body: { firstName: "   " }, field: "firstName" },
    { name: "empty last name", body: { lastName: "   " }, field: "lastName" },
  ];

  for (const tc of invalidCases) {
    await withMockedRepository(cseStudent, async (getCapture) => {
      const req = makeRequest(
        "http://localhost:3000/api/students/ADT25SOCB0072",
        "PATCH",
        tc.body,
        adminToken
      );
      const res = await patchStudentRoute(req, { params: Promise.resolve({ id: "ADT25SOCB0072" }) });
      const data = await res.json();
      assert.equal(res.status, 400, `Case '${tc.name}' must return HTTP 400`);
      assert.ok(data.details?.[tc.field]?.length > 0, `Case '${tc.name}' must report error on '${tc.field}'`);
      assert.equal(getCapture(), null, `Case '${tc.name}' must not reach SupabaseRepository.updateStudent`);

      // Verify human-readable UI error formatting
      const formatted = formatStudentApiError(data);
      assert.ok(formatted.fieldErrors[tc.field], `UI formatter must expose field error for '${tc.field}'`);
      assert.ok(
        formatted.summary !== "Validation error",
        `UI summary must explain the failing field instead of bare 'Validation error', got: ${formatted.summary}`
      );
    });
  }

  // Unauthorized role (STUDENT) must receive HTTP 403
  await withMockedRepository(cseStudent, async (getCapture) => {
    const req = makeRequest(
      "http://localhost:3000/api/students/ADT25SOCB0072",
      "PATCH",
      { firstName: "Hacked" },
      studentToken
    );
    const res = await patchStudentRoute(req, { params: Promise.resolve({ id: "ADT25SOCB0072" }) });
    assert.ok(res.status === 403 || res.status === 404, `STUDENT role must be denied, got ${res.status}`);
    assert.equal(getCapture(), null);
  });

  // Cross-department DEPARTMENT_HEAD (IT trying to edit CSE student) must be denied
  await withMockedRepository(cseStudent, async (getCapture) => {
    const req = makeRequest(
      "http://localhost:3000/api/students/ADT25SOCB0072",
      "PATCH",
      { firstName: "CrossDept" },
      itHodToken
    );
    const res = await patchStudentRoute(req, { params: Promise.resolve({ id: "ADT25SOCB0072" }) });
    assert.ok(res.status === 403 || res.status === 404, `Cross-department HOD must be denied, got ${res.status}`);
    assert.equal(getCapture(), null);
  });

  // Verify CANONICAL_ACADEMIC_STANDINGS matches exact 4 domain values
  assert.deepEqual(CANONICAL_ACADEMIC_STANDINGS, [
    "GOOD_STANDING",
    "ACADEMIC_WARNING",
    "ACADEMIC_PROBATION",
    "NOT_EVALUATED",
  ]);
});
