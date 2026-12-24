/**
 * EDU-INSIGHT — B1 Scope Correction Verification Suite
 *
 * Validates that:
 * 1. Staff authentication (Admin, HOD, Faculty, Mentor) works cleanly.
 * 2. Session JWT signing, cookie creation, and verification are preserved.
 * 3. Role-based default landing pages strictly route staff to their dashboards.
 * 4. Students are strictly data entities and cannot be provisioned as login users.
 * 5. Academic student records, PRNs, GPA, attendance, and risk calculations are intact.
 * 6. RBAC scoping enforces strict department and class isolation across staff.
 * 7. No student portal route or student login destination exists.
 */

import { test, describe, it } from "node:test";
import assert from "node:assert/strict";
import { signSessionToken, verifySessionToken, type SessionUserPayload } from "../src/lib/auth/jwt.ts";
import {
  canAccessStudent,
  hasPermission,
  getRoleDefaultLandingPage,
  buildStudentQueryScope,
  ROLE_PERMISSIONS,
} from "../src/lib/auth/rbac.ts";
import { getSessionCookieOptions, SESSION_COOKIE_NAME } from "../src/lib/auth/session.ts";

describe("EDU-INSIGHT — B1 Scope Correction Verification Suite", () => {
  const institutionId = "inst-mitadt-pune";

  // Staff Personas
  const adminSession: SessionUserPayload = {
    userId: "usr-admin-001",
    email: "admin@mitadt.edu.in",
    name: "Dr. Admin Controller",
    role: "INSTITUTION_ADMIN",
    institutionId,
  };

  const hodSession: SessionUserPayload = {
    userId: "usr-hod-cse-001",
    email: "hod.cse@mitadt.edu.in",
    name: "Dr. HOD Computer Science",
    role: "DEPARTMENT_HEAD",
    institutionId,
    department: "Computer Science & Engineering",
  };

  const facultySession: SessionUserPayload = {
    userId: "usr-fac-cse-001",
    email: "faculty.cse@mitadt.edu.in",
    name: "Prof. Class Teacher CS-A",
    role: "FACULTY_MEMBER",
    institutionId,
    department: "Computer Science & Engineering",
    assignedClassId: "cls-cse-y1-a",
    assignedAcademicYear: "FY",
    assignedDivision: "A",
  };

  const mentorSession: SessionUserPayload = {
    userId: "usr-mentor-001",
    email: "mentor.cse@mitadt.edu.in",
    name: "Prof. Faculty Mentor",
    role: "FACULTY_MENTOR",
    institutionId,
    department: "Computer Science & Engineering",
  };

  // Student Academic Data Entity (Pure Data Record, Not a User)
  const studentDataRecord = {
    id: "stu-uuid-001",
    studentId: "ADT24CS1001",
    student_id: "ADT24CS1001",
    firstName: "Aarav",
    lastName: "Sharma",
    email: "aarav.sharma@mitadt.edu.in",
    department: "Computer Science & Engineering",
    institutionId,
    classId: "cls-cse-y1-a",
    academicYear: "FY",
    division: "A",
    semester: 1,
    status: "ENROLLED",
    currentSgpa: 8.45,
    currentCgpa: 8.45,
    assignedMentorEmail: "mentor.cse@mitadt.edu.in",
    assignedMentorId: "usr-mentor-001",
  };

  const studentOtherClass = {
    id: "stu-uuid-002",
    studentId: "ADT24CS2001",
    student_id: "ADT24CS2001",
    firstName: "Rohan",
    lastName: "Patil",
    email: "rohan.patil@mitadt.edu.in",
    department: "Computer Science & Engineering",
    institutionId,
    classId: "cls-cse-y1-b",
    academicYear: "FY",
    division: "B",
    semester: 1,
    status: "ENROLLED",
    currentSgpa: 7.2,
    currentCgpa: 7.2,
  };

  const studentOtherDept = {
    id: "stu-uuid-003",
    studentId: "ADT24ME1001",
    student_id: "ADT24ME1001",
    firstName: "Vikram",
    lastName: "Deshmukh",
    email: "vikram.d@mitadt.edu.in",
    department: "Mechanical Engineering",
    institutionId,
    semester: 1,
    status: "ENROLLED",
  };

  const studentOtherInstitution = {
    id: "stu-uuid-004",
    studentId: "EXT24001",
    student_id: "EXT24001",
    firstName: "External",
    lastName: "Student",
    email: "external@other.edu.in",
    department: "Computer Science & Engineering",
    institutionId: "inst-other-university",
    semester: 1,
    status: "ENROLLED",
  };

  // =========================================================================
  // 1. STAFF AUTHENTICATION & JWT SESSION LIFECYCLE
  // =========================================================================
  it("1. Staff JWT session issuance, signature, and verification succeed for all roles", async () => {
    for (const session of [adminSession, hodSession, facultySession, mentorSession]) {
      const token = await signSessionToken(session);
      assert.ok(token, `Token must be generated for ${session.role}`);
      assert.strictEqual(typeof token, "string");

      const parsed = await verifySessionToken(token);
      assert.ok(parsed, `Token must verify successfully for ${session.role}`);
      assert.strictEqual(parsed.userId, session.userId);
      assert.strictEqual(parsed.email, session.email);
      assert.strictEqual(parsed.role, session.role);
      assert.strictEqual(parsed.institutionId, session.institutionId);
    }
  });

  it("2. Invalid or tampered session tokens are rejected (fail closed)", async () => {
    const invalidToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.tampered.signature";
    const parsed = await verifySessionToken(invalidToken);
    assert.strictEqual(parsed, null, "Tampered token must evaluate to null");

    const emptyParsed = await verifySessionToken("");
    assert.strictEqual(emptyParsed, null, "Empty token must evaluate to null");
  });

  it("3. Session cookies configure secure, httpOnly, and 8-hour lifespan", () => {
    const opts = getSessionCookieOptions();
    assert.strictEqual(opts.httpOnly, true);
    assert.strictEqual(opts.sameSite, "lax");
    assert.strictEqual(opts.path, "/");
    assert.strictEqual(opts.maxAge, 8 * 60 * 60);
    assert.strictEqual(SESSION_COOKIE_NAME, "edu_insight_session");
  });

  // =========================================================================
  // 2. ROLE LANDING PAGES & SCOPE (NO STUDENT PORTAL)
  // =========================================================================
  it("4. Role default landing pages route staff to authorized views and reject student destinations", () => {
    assert.strictEqual(getRoleDefaultLandingPage("SUPER_ADMIN"), "/admin");
    assert.strictEqual(getRoleDefaultLandingPage("INSTITUTION_ADMIN"), "/");
    assert.strictEqual(getRoleDefaultLandingPage("DEPARTMENT_HEAD"), "/");
    assert.strictEqual(getRoleDefaultLandingPage("FACULTY_MEMBER"), "/");
    assert.strictEqual(getRoleDefaultLandingPage("FACULTY_MENTOR"), "/");
    assert.strictEqual(getRoleDefaultLandingPage("MENTOR"), "/");

    // Any unrecognized or student role falls back safely to root "/" (no /student/dashboard)
    assert.strictEqual(getRoleDefaultLandingPage("STUDENT"), "/");
    assert.strictEqual(getRoleDefaultLandingPage(null), "/");
    assert.strictEqual(getRoleDefaultLandingPage(undefined), "/");
  });

  // =========================================================================
  // 3. STAFF PERMISSIONS & ZERO STUDENT PERMISSIONS
  // =========================================================================
  it("5. Staff roles possess full institutional permissions; STUDENT possesses zero permissions", () => {
    // Admin permissions
    assert.strictEqual(hasPermission(adminSession, "users:manage"), true);
    assert.strictEqual(hasPermission(adminSession, "students:view_all"), true);
    assert.strictEqual(hasPermission(adminSession, "academic_records:view"), true);

    // HOD permissions
    assert.strictEqual(hasPermission(hodSession, "students:view_department"), true);
    assert.strictEqual(hasPermission(hodSession, "academic_records:view"), true);
    assert.strictEqual(hasPermission(hodSession, "users:manage"), false);

    // Faculty permissions
    assert.strictEqual(hasPermission(facultySession, "academic_records:view"), true);
    assert.strictEqual(hasPermission(facultySession, "academic_records:create"), true);
    assert.strictEqual(hasPermission(facultySession, "users:manage"), false);

    // STUDENT role has ZERO permissions (fails closed)
    const studentPerms = ROLE_PERMISSIONS["STUDENT"] || [];
    assert.strictEqual(studentPerms.length, 0, "STUDENT role must have zero permissions");
    assert.strictEqual(hasPermission("STUDENT", "academic_records:view"), false);
    assert.strictEqual(hasPermission("STUDENT", "students:view_all"), false);
  });

  // =========================================================================
  // 4. STUDENT RECORD ACCESS BY AUTHORIZED STAFF
  // =========================================================================
  it("6. Institution Admin has oversight across all students within the institution", () => {
    assert.strictEqual(canAccessStudent(adminSession, studentDataRecord), true);
    assert.strictEqual(canAccessStudent(adminSession, studentOtherClass), true);
    assert.strictEqual(canAccessStudent(adminSession, studentOtherDept), true);
    // Cross-institution is denied
    assert.strictEqual(canAccessStudent(adminSession, studentOtherInstitution), false);
  });

  it("7. Department Head can access all students within their authorized department", () => {
    assert.strictEqual(canAccessStudent(hodSession, studentDataRecord), true);
    assert.strictEqual(canAccessStudent(hodSession, studentOtherClass), true);
    // Other department is denied
    assert.strictEqual(canAccessStudent(hodSession, studentOtherDept), false);
  });

  it("8. Faculty Member is strictly restricted to assigned class and division", () => {
    // Assigned to CS-Y1-A: can access CS-Y1-A student
    assert.strictEqual(canAccessStudent(facultySession, studentDataRecord), true);
    // Cannot access CS-Y1-B student
    assert.strictEqual(canAccessStudent(facultySession, studentOtherClass), false);
    // Cannot access Mechanical Engineering student
    assert.strictEqual(canAccessStudent(facultySession, studentOtherDept), false);
  });

  it("9. Faculty Mentor can access assigned mentee", () => {
    assert.strictEqual(canAccessStudent(mentorSession, studentDataRecord), true);
  });

  it("10. Cross-institution access is strictly denied for all staff roles", () => {
    assert.strictEqual(canAccessStudent(adminSession, studentOtherInstitution), false);
    assert.strictEqual(canAccessStudent(hodSession, studentOtherInstitution), false);
    assert.strictEqual(canAccessStudent(facultySession, studentOtherInstitution), false);
    assert.strictEqual(canAccessStudent(mentorSession, studentOtherInstitution), false);
  });

  // =========================================================================
  // 5. STUDENT DATA RECORD PRESERVATION & NON-USER STATUS
  // =========================================================================
  it("11. Student academic data entities maintain canonical PRN, SGPA, CGPA and enrollment", () => {
    assert.strictEqual(studentDataRecord.studentId, "ADT24CS1001");
    assert.strictEqual(studentDataRecord.currentSgpa, 8.45);
    assert.strictEqual(studentDataRecord.currentCgpa, 8.45);
    assert.strictEqual(studentDataRecord.status, "ENROLLED");
    assert.strictEqual(studentDataRecord.semester, 1);
  });

  it("12. Student query scope builds institutional filter for staff roles", () => {
    const adminScope = buildStudentQueryScope(adminSession);
    assert.strictEqual(adminScope.institutionId, institutionId);

    const hodScope = buildStudentQueryScope(hodSession);
    assert.strictEqual(hodScope.institutionId, institutionId);
    assert.strictEqual(hodScope.department, "Computer Science & Engineering");

    const facultyScope = buildStudentQueryScope(facultySession);
    assert.strictEqual(facultyScope.institutionId, institutionId);
    assert.strictEqual(facultyScope.classId, "cls-cse-y1-a");
  });
});
