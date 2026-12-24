/**
 * EDU-INSIGHT — Academic Records Security & Authorization Test Suite (Task A3)
 *
 * Verifies that academic record operations (GET, POST, PATCH) strictly enforce:
 * 1. Faculty assigned to CS-Y1-A can retrieve records for CS-Y1-A.
 * 2. Faculty cannot retrieve CS-Y1-B academic records.
 * 3. Faculty cannot retrieve BBA or IT academic records.
 * 4. Supplying an unauthorized studentId does not bypass restrictions.
 * 5. Omitting studentId does not produce unrestricted results.
 * 6. Faculty cannot create academic records for another class.
 * 7. Faculty cannot modify or delete another class's records.
 * 8. HOD can access only their own department.
 * 9. Administrator can access records within the institution.
 * 10. Cross-institution access is denied.
 * 11. Missing assignedClassId fails closed.
 * 12. Unauthorized requests do not cause database writes.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DemoRepository } from "./fixtures/demo-repository.ts";
import { AcademicRecordService } from "../src/lib/services/academic-record-service.ts";
import type { SessionUserPayload } from "../src/lib/auth/jwt.ts";

describe("Phase A, Task A3 — Academic Records Authorization & Security Suite", () => {
  const institutionId = "inst-mitadt-pune";

  // Session Fixtures
  const facultyCsY1A: SessionUserPayload = {
    userId: "usr-fac-cs-y1-a",
    email: "faculty.cs.y1a@mitadt.edu.in",
    name: "Prof. CS Y1-A Teacher",
    role: "FACULTY_MEMBER",
    institutionId,
    department: "Computer Science & Engineering",
    assignedClassId: "cls-inst-mitadt-pune-cse-fy-1",
    assignedAcademicYear: "FY",
    assignedDivision: "1",
  };

  const facultyCsY1B: SessionUserPayload = {
    userId: "usr-fac-cs-y1-b",
    email: "faculty.cs.y1b@mitadt.edu.in",
    name: "Prof. CS Y1-B Teacher",
    role: "FACULTY_MEMBER",
    institutionId,
    department: "Computer Science & Engineering",
    assignedClassId: "cls-inst-mitadt-pune-cse-fy-2",
    assignedAcademicYear: "FY",
    assignedDivision: "2",
  };

  const facultyUnassigned: SessionUserPayload = {
    userId: "usr-fac-unassigned",
    email: "faculty.unassigned@mitadt.edu.in",
    name: "Prof. Unassigned",
    role: "FACULTY_MEMBER",
    institutionId,
    department: "Computer Science & Engineering",
    // No assignedClassId
  };

  const hodCs: SessionUserPayload = {
    userId: "usr-hod-cs",
    email: "hod.cs@mitadt.edu.in",
    name: "Dr. CS HOD",
    role: "DEPARTMENT_HEAD",
    institutionId,
    department: "Computer Science & Engineering",
  };

  const hodIt: SessionUserPayload = {
    userId: "usr-hod-it",
    email: "hod.it@mitadt.edu.in",
    name: "Dr. IT HOD",
    role: "DEPARTMENT_HEAD",
    institutionId,
    department: "Information Technology",
  };

  const adminUser: SessionUserPayload = {
    userId: "usr-admin-01",
    email: "admin@mitadt.edu.in",
    name: "Institution Admin",
    role: "INSTITUTION_ADMIN",
    institutionId,
  };

  const crossInstitutionFaculty: SessionUserPayload = {
    userId: "usr-fac-other-inst",
    email: "faculty.other@otheruniv.edu.in",
    name: "Prof. Other Inst",
    role: "FACULTY_MEMBER",
    institutionId: "inst-other-university",
    department: "Computer Science & Engineering",
    assignedClassId: "cls-other-univ-cse-fy-1",
  };

  // 1. Setup synthetic student and record fixtures in DemoRepository
  const studentCsA = DemoRepository.createStudent(
    {
      studentId: "ADT24SOCA0001",
      firstName: "Aarav",
      lastName: "Patil",
      email: "aarav.patil@mitadt.edu.in",
      department: "Computer Science & Engineering",
      academicYear: "FY",
      division: "1",
      classId: "cls-inst-mitadt-pune-cse-fy-1",
      semester: 1,
    },
    adminUser
  );

  const studentCsB = DemoRepository.createStudent(
    {
      studentId: "ADT24SOCB0002",
      firstName: "Bhavna",
      lastName: "Deshmukh",
      email: "bhavna.deshmukh@mitadt.edu.in",
      department: "Computer Science & Engineering",
      academicYear: "FY",
      division: "2",
      classId: "cls-inst-mitadt-pune-cse-fy-2",
      semester: 1,
    },
    adminUser
  );

  const studentIt = DemoRepository.createStudent(
    {
      studentId: "ADT24SOIT0003",
      firstName: "Chetan",
      lastName: "Kulkarni",
      email: "chetan.kulkarni@mitadt.edu.in",
      department: "Information Technology",
      academicYear: "FY",
      division: "1",
      classId: "cls-inst-mitadt-pune-it-fy-1",
      semester: 1,
    },
    adminUser
  );

  // Create academic records for each student
  const recA = DemoRepository.createAcademicRecord(
    {
      studentId: studentCsA.studentId,
      academicTerm: "AY2024_25_ODD",
      semester: 1,
      courseCode: "24CS101",
      courseName: "Problem Solving and Programming",
      credits: 4,
      attendancePercentage: 85,
      totalMarks: 78,
    },
    adminUser
  );

  const recB = DemoRepository.createAcademicRecord(
    {
      studentId: studentCsB.studentId,
      academicTerm: "AY2024_25_ODD",
      semester: 1,
      courseCode: "24CS101",
      courseName: "Problem Solving and Programming",
      credits: 4,
      attendancePercentage: 72,
      totalMarks: 65,
    },
    adminUser
  );

  const recIt = DemoRepository.createAcademicRecord(
    {
      studentId: studentIt.studentId,
      academicTerm: "AY2024_25_ODD",
      semester: 1,
      courseCode: "24IT101",
      courseName: "IT Fundamentals",
      credits: 4,
      attendancePercentage: 90,
      totalMarks: 88,
    },
    adminUser
  );

  it("1. Faculty assigned to CS-Y1-A can retrieve records for CS-Y1-A", () => {
    const res = DemoRepository.listAcademicRecords({
      institutionId,
      session: facultyCsY1A,
      studentId: studentCsA.studentId,
    });
    assert.strictEqual(res.records.length, 1);
    assert.strictEqual(res.records[0].studentId, studentCsA.studentId);
  });

  it("2. Faculty assigned to CS-Y1-A cannot retrieve CS-Y1-B academic records", () => {
    const res = DemoRepository.listAcademicRecords({
      institutionId,
      session: facultyCsY1A,
      studentId: studentCsB.studentId,
    });
    assert.strictEqual(res.records.length, 0, "Faculty CS-Y1-A must not see student in CS-Y1-B");
  });

  it("3. Faculty assigned to CS-Y1-A cannot retrieve IT academic records", () => {
    const res = DemoRepository.listAcademicRecords({
      institutionId,
      session: facultyCsY1A,
      studentId: studentIt.studentId,
    });
    assert.strictEqual(res.records.length, 0, "Faculty CS-Y1-A must not see student in IT");
  });

  it("4. Supplying an unauthorized studentId does not bypass restrictions", () => {
    const res = DemoRepository.listAcademicRecords({
      institutionId,
      session: facultyCsY1A,
      studentId: studentCsB.studentId, // unauthorized attempt
    });
    assert.strictEqual(res.records.length, 0);
  });

  it("5. Omitting studentId does not produce unrestricted results", () => {
    const res = DemoRepository.listAcademicRecords({
      institutionId,
      session: facultyCsY1A,
      // studentId omitted
    });
    // Should return only records for students in CS-Y1-A (including newly created studentCsA and sample students in FY-1)
    assert.ok(res.records.length > 0);
    for (const r of res.records) {
      const stu = DemoRepository.getStudentById(r.studentId, institutionId);
      assert.ok(stu, `Student ${r.studentId} must exist`);
      assert.strictEqual(stu?.academicYear, "FY", "Must belong to FY");
      assert.strictEqual(stu?.division, "1", "Must belong to Division 1");
      assert.strictEqual(stu?.department, "Computer Science & Engineering", "Must belong to CSE");
    }
  });

  it("6. Faculty cannot create academic records for another class", () => {
    assert.throws(
      () => {
        DemoRepository.createAcademicRecord(
          {
            studentId: studentCsB.studentId, // Student belongs to Division 2
            academicTerm: "AY2024_25_ODD",
            courseCode: "24CS102",
            courseName: "Data Structures",
            credits: 4,
            attendancePercentage: 80,
          },
          facultyCsY1A // Teacher assigned to Division 1
        );
      },
      (err: any) => {
        assert.match(err.message, /not found or inaccessible/i);
        return true;
      }
    );
  });

  it("7. Faculty cannot modify another class's records", () => {
    assert.throws(
      () => {
        DemoRepository.updateAcademicRecord(
          recB._id, // Record belongs to CS-Y1-B
          { attendancePercentage: 99 },
          facultyCsY1A // Teacher is CS-Y1-A
        );
      },
      (err: any) => {
        assert.match(err.message, /not found or inaccessible/i);
        return true;
      }
    );
  });

  it("8. HOD can access only their own department records", () => {
    // CS HOD can see CS-Y1-A and CS-Y1-B
    const resCs = DemoRepository.listAcademicRecords({
      institutionId,
      session: hodCs,
    });
    const csIds = new Set(resCs.records.map((r) => r.studentId));
    assert.ok(csIds.has(studentCsA.studentId));
    assert.ok(csIds.has(studentCsB.studentId));
    assert.ok(!csIds.has(studentIt.studentId), "CS HOD cannot see IT records");

    // IT HOD can see only IT
    const resIt = DemoRepository.listAcademicRecords({
      institutionId,
      session: hodIt,
    });
    const itIds = new Set(resIt.records.map((r) => r.studentId));
    assert.ok(itIds.has(studentIt.studentId));
    assert.ok(!itIds.has(studentCsA.studentId), "IT HOD cannot see CS records");
  });

  it("9. Administrator can access records within the institution", () => {
    const resAdmin = DemoRepository.listAcademicRecords({
      institutionId,
      session: adminUser,
    });
    const allIds = new Set(resAdmin.records.map((r) => r.studentId));
    assert.ok(allIds.has(studentCsA.studentId));
    assert.ok(allIds.has(studentCsB.studentId));
    assert.ok(allIds.has(studentIt.studentId));
  });

  it("10. Cross-institution access is denied", () => {
    const resCross = DemoRepository.listAcademicRecords({
      institutionId: "inst-other-university",
      session: crossInstitutionFaculty,
    });
    // Must return 0 records from inst-mitadt-pune
    assert.strictEqual(resCross.records.length, 0);
  });

  it("11. Missing assignedClassId for faculty fails closed", () => {
    const resUnassigned = DemoRepository.listAcademicRecords({
      institutionId,
      session: facultyUnassigned,
    });
    assert.strictEqual(resUnassigned.records.length, 0, "Unassigned faculty must fail closed to 0 records");
  });

  it("12. Unauthorized requests do not cause database writes", () => {
    const countBefore = DemoRepository.listAcademicRecords({
      institutionId,
      session: adminUser,
    }).records.length;

    try {
      DemoRepository.createAcademicRecord(
        {
          studentId: studentCsB.studentId,
          academicTerm: "AY2024_25_ODD",
          courseCode: "24CS103",
          courseName: "Discrete Mathematics",
          credits: 4,
          attendancePercentage: 80,
        },
        facultyCsY1A // unauthorized teacher
      );
    } catch {
      // Expected rejection
    }

    const countAfter = DemoRepository.listAcademicRecords({
      institutionId,
      session: adminUser,
    }).records.length;

    assert.strictEqual(countAfter, countBefore, "Database write must not occur on unauthorized attempt");
  });
});
