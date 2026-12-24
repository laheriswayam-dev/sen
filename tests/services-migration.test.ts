/**
 * EDU-INSIGHT — Phase A, Task A7 Test Suite
 *
 * Migration of Application Services to Supabase PostgreSQL Exclusively
 *
 * Verifies:
 * 1. StudentService (RBAC list, get, create, update, reassign with capacity check, archive)
 * 2. AcademicRecordService (recalculate academic standing with credit-weighted SGPA/CGPA, 10-point scale, backlog counting, loud error)
 * 3. InterventionService (human-session enforcement, atomic follow-up with trusted actor injection, outcome completion)
 * 4. AnalyticsService (genuine dashboard stats, correct denominators, no zero-coercion, INSUFFICIENT_DATA distinction)
 * 5. Architectural Invariant (Zero MongoDB / Mongoose dependencies in migrated application services)
 */

import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { setSupabaseClientForTesting } from "../src/lib/db/supabase.ts";
import { StudentService } from "../src/lib/services/student-service.ts";
import { AcademicRecordService } from "../src/lib/services/academic-record-service.ts";
import { InterventionService } from "../src/lib/services/intervention-service.ts";
import { AnalyticsService } from "../src/lib/services/analytics-service.ts";
import { isDepartmentMatch } from "../src/lib/auth/rbac.ts";
import type { SessionUserPayload } from "../src/lib/auth/jwt.ts";

/**
 * In-memory mock database state for testing services
 */
interface MockDbState {
  users: any[];
  classes: any[];
  students: any[];
  academic_records: any[];
  interventions: any[];
  audit_logs: any[];
}

function createMockSupabaseService(db: MockDbState) {
  return {
    async rpc(fnName: string, args: any) {
      if (fnName === "fn_append_intervention_follow_up") {
        const inv = db.interventions.find((i) => i.id === args.p_intervention_id && i.institution_id === args.p_institution_id);
        if (!inv) {
          return { data: null, error: { message: "Intervention not found" } };
        }
        const followUps = inv.follow_ups || [];
        const entry = args.p_follow_up || args.p_follow_up_payload;
        const newEntry = {
          ...entry,
          timestamp: new Date().toISOString(),
        };
        inv.follow_ups = [...followUps, newEntry];
        inv.status = args.p_new_status || "FOLLOW_UP_REQUIRED";
        inv.updated_at = new Date().toISOString();
        return { data: inv, error: null };
      }
      return { data: null, error: { message: `RPC ${fnName} not implemented` } };
    },
    from(tableName: string) {
      const state: any = {
        table: tableName,
        operation: "select",
        selectedColumns: "*",
        filters: [],
        orders: [],
        dataToInsert: null,
        dataToUpdate: null,
      };

      const builder: any = {
        select(columns = "*", options = {}) {
          state.selectedColumns = columns;
          state.options = options;
          return builder;
        },
        eq(col: string, val: any) {
          state.filters.push({ type: "eq", col, val });
          return builder;
        },
        neq(col: string, val: any) {
          state.filters.push({ type: "neq", col, val });
          return builder;
        },
        in(col: string, vals: any[]) {
          state.filters.push({ type: "in", col, vals });
          return builder;
        },
        or(clause: string) {
          state.filters.push({ type: "or", clause });
          return builder;
        },
        ilike(col: string, pattern: string) {
          state.filters.push({ type: "ilike", col, pattern });
          return builder;
        },
        order(col: string, options = {}) {
          state.orders.push({ col, options });
          return builder;
        },
        range(from: number, to: number) {
          state.from = from;
          state.to = to;
          return builder;
        },
        limit(count: number) {
          state.limit = count;
          return builder;
        },
        insert(data: any) {
          state.operation = "insert";
          state.dataToInsert = data;
          return builder;
        },
        update(data: any) {
          state.operation = "update";
          state.dataToUpdate = data;
          return builder;
        },
        delete() {
          state.operation = "delete";
          return builder;
        },
        async single() {
          const res = executeQuery(db, state);
          const item = Array.isArray(res.data) ? res.data[0] || null : res.data;
          return { data: item, error: res.error || null };
        },
        async maybeSingle() {
          const res = executeQuery(db, state);
          const item = Array.isArray(res.data) ? res.data[0] || null : res.data;
          return { data: item || null, error: res.error || null };
        },
        then(resolve: any, reject: any) {
          try {
            const res = executeQuery(db, state);
            resolve(res);
          } catch (e) {
            reject(e);
          }
        },
      };

      return builder;
    },
  };
}

function executeQuery(db: MockDbState, state: any): { data: any; count?: number; error: any } {
  const tableData: any[] = (db as any)[state.table] || [];

  if (state.operation === "insert") {
    const items = Array.isArray(state.dataToInsert) ? state.dataToInsert : [state.dataToInsert];
    const inserted = items.map((item: any) => {
      const row = {
        id: item.id || `gen-${Math.random().toString(36).substring(2, 9)}`,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...item,
      };
      tableData.push(row);
      return row;
    });
    return { data: Array.isArray(state.dataToInsert) ? inserted : inserted[0], error: null };
  }

  if (state.operation === "update") {
    let matches = [...tableData];
    for (const f of state.filters) {
      if (f.type === "eq") matches = matches.filter((r) => r[f.col] === f.val);
      if (f.type === "in") matches = matches.filter((r) => f.vals.includes(r[f.col]));
    }
    for (const row of matches) {
      Object.assign(row, state.dataToUpdate, { updated_at: new Date().toISOString() });
    }
    return { data: matches[0] || null, error: null };
  }

  if (state.operation === "select") {
    let rows = [...tableData];
    for (const f of state.filters) {
      if (f.type === "eq") rows = rows.filter((r) => r[f.col] === f.val);
      if (f.type === "neq") rows = rows.filter((r) => r[f.col] !== f.val);
      if (f.type === "in") rows = rows.filter((r) => f.vals.includes(r[f.col]));
      if (f.type === "or") {
        const parts = f.clause.split(",").map((p: string) => p.trim());
        rows = rows.filter((r) => {
          return parts.some((part: string) => {
            const [col, op, val] = part.split(".");
            if (op === "eq") return r[col] === val;
            return false;
          });
        });
      }
      if (f.type === "ilike") {
        const pattern = f.pattern.replace(/%/g, "").toLowerCase();
        rows = rows.filter((r) => String(r[f.col] || "").toLowerCase().includes(pattern));
      }
    }

    const count = rows.length;

    for (const ord of state.orders) {
      rows.sort((a, b) => {
        const valA = a[ord.col];
        const valB = b[ord.col];
        if (valA < valB) return ord.options?.ascending ? -1 : 1;
        if (valA > valB) return ord.options?.ascending ? 1 : -1;
        return 0;
      });
    }

    if (state.from !== undefined && state.to !== undefined) {
      rows = rows.slice(state.from, state.to + 1);
    } else if (state.limit !== undefined) {
      rows = rows.slice(0, state.limit);
    }

    return { data: rows, count, error: null };
  }

  return { data: [], error: null };
}

describe("Phase A, Task A7 — Application Services Supabase Migration Suite", () => {
  const institutionId = "inst-mitadt-001";

  // Test sessions
  const adminSession: SessionUserPayload = {
    userId: "admin-uuid-1",
    name: "System Admin",
    email: "admin@mitadt.edu",
    role: "INSTITUTION_ADMIN",
    institutionId,
  };

  const csHodSession: SessionUserPayload = {
    userId: "hod-cs-uuid",
    name: "Dr. CS HOD",
    email: "hod.cs@mitadt.edu",
    role: "DEPARTMENT_HEAD",
    department: "Computer Science",
    institutionId,
  };

  const csFacultySession: SessionUserPayload = {
    userId: "faculty-cs1a-uuid",
    name: "Dr. A. Sharma",
    email: "faculty.cs1a@mitadt.edu",
    role: "FACULTY_MEMBER",
    department: "Computer Science",
    assignedClassId: "CS-Y1-A",
    institutionId,
  };

  const csMentorSession: SessionUserPayload = {
    userId: "mentor-cs-uuid",
    name: "Prof. Mentor",
    email: "mentor.cs@mitadt.edu",
    role: "MENTOR",
    department: "Computer Science",
    institutionId,
  };

  let mockDb: MockDbState;

  beforeEach(() => {
    mockDb = {
      users: [
        {
          id: adminSession.userId,
          institution_id: institutionId,
          name: "System Admin",
          email: adminSession.email,
          role: "INSTITUTION_ADMIN",
          status: "ACTIVE",
        },
        {
          id: csFacultySession.userId,
          institution_id: institutionId,
          name: csFacultySession.name,
          email: csFacultySession.email,
          role: "FACULTY_MEMBER",
          department: "Computer Science",
          assigned_class_id: "CS-Y1-A",
          status: "ACTIVE",
        },
      ],
      classes: [
        {
          id: "class-cs-y1-a-uuid",
          institution_id: institutionId,
          department_code: "CS",
          study_year: 1,
          section: "A",
          class_code: "CS-Y1-A",
          capacity: 40,
          academic_year: "2024-2025",
          division: "A",
          program_code: "BTECH_CS",
        },
        {
          id: "class-cs-y1-b-uuid",
          institution_id: institutionId,
          department_code: "CS",
          study_year: 1,
          section: "B",
          class_code: "CS-Y1-B",
          capacity: 40,
          academic_year: "2024-2025",
          division: "B",
          program_code: "BTECH_CS",
        },
      ],
      students: [
        {
          id: "stu-cs-001-uuid",
          student_id: "CS2026001",
          institution_id: institutionId,
          first_name: "Aditi",
          last_name: "Patil",
          email: "aditi.patil@mitadt.edu",
          department: "Computer Science",
          study_year: 1,
          section: "A",
          class_id: "CS-Y1-A",
          class_ref: "class-cs-y1-a-uuid",
          division: "A",
          academic_year: "FY",
          status: "ENROLLED",
          current_risk_level: "LOW",
          current_risk_score: 18.5,
          current_cgpa: 8.5,
          current_gpa: 8.5,
          current_sgpa: 8.5,
          attendance_rate: 92.0,
          assigned_mentor_email: csMentorSession.email,
          active_backlogs_count: 0,
          provenance_state: "VERIFIED",
          is_insufficient_data: false,
        },
        {
          id: "stu-cs-002-uuid",
          student_id: "CS2026002",
          institution_id: institutionId,
          first_name: "Rahul",
          last_name: "Deshmukh",
          email: "rahul.d@mitadt.edu",
          department: "Computer Science",
          study_year: 1,
          section: "B",
          class_id: "CS-Y1-B",
          class_ref: "class-cs-y1-b-uuid",
          division: "B",
          academic_year: "FY",
          status: "ENROLLED",
          current_risk_level: "CRITICAL",
          current_risk_score: 82.0,
          current_cgpa: 4.8,
          current_gpa: 4.8,
          current_sgpa: 4.5,
          attendance_rate: 61.0,
          assigned_mentor_email: "other.mentor@mitadt.edu",
          active_backlogs_count: 3,
          provenance_state: "VERIFIED",
          is_insufficient_data: false,
        },
        {
          id: "stu-it-001-uuid",
          student_id: "IT2026001",
          institution_id: institutionId,
          first_name: "Karan",
          last_name: "Joshi",
          email: "karan.j@mitadt.edu",
          department: "Information Technology",
          study_year: 1,
          section: "A",
          class_id: "IT-Y1-A",
          division: "A",
          academic_year: "FY",
          status: "ENROLLED",
          current_risk_level: "MODERATE",
          current_risk_score: 55.0,
          current_cgpa: 6.8,
          current_gpa: 6.8,
          current_sgpa: 6.8,
          attendance_rate: 78.0,
          assigned_mentor_email: "it.mentor@mitadt.edu",
          active_backlogs_count: 1,
          provenance_state: "VERIFIED",
          is_insufficient_data: false,
        },
      ],
      academic_records: [
        {
          id: "rec-cs-001-cs101",
          student_id: "CS2026001",
          institution_id: institutionId,
          semester: 1,
          academic_term: "Semester 1",
          course_code: "CS101",
          course_name: "Introduction to Computer Science",
          credits: 4,
          letter_grade: "A+",
          grade_point: 9.0,
          attendance_percentage: 92.0,
          result_status: "PASSED",
          is_backlog: false,
        },
        {
          id: "rec-cs-001-ma101",
          student_id: "CS2026001",
          institution_id: institutionId,
          semester: 1,
          academic_term: "Semester 1",
          course_code: "MA101",
          course_name: "Calculus and Linear Algebra",
          credits: 4,
          letter_grade: "A",
          grade_point: 8.0,
          attendance_percentage: 90.0,
          result_status: "PASSED",
          is_backlog: false,
        },
      ],
      interventions: [
        {
          id: "inv-001-uuid",
          student_id: "CS2026001",
          institution_id: institutionId,
          department: "Computer Science",
          title: "Academic Mentoring Check-in",
          intervention_type: "ACADEMIC_COUNSELING",
          priority: "HIGH",
          status: "OPEN",
          trigger_reason: "Quarterly performance review",
          assigned_staff_id: csFacultySession.userId,
          assigned_staff_name: csFacultySession.name,
          assigned_staff_email: csFacultySession.email,
          created_by_user_id: csFacultySession.userId,
          created_by_role: csFacultySession.role,
          created_by_name: csFacultySession.name,
          follow_up_history: [],
          due_date: new Date(Date.now() + 86400000 * 7).toISOString(),
        },
      ],
      audit_logs: [],
    };

    setSupabaseClientForTesting(createMockSupabaseService(mockDb) as any);
  });

  afterEach(() => {
    setSupabaseClientForTesting(null);
  });

  // ==========================================
  // 1. STUDENT SERVICE TESTS
  // ==========================================
  describe("1. StudentService (Supabase-driven data access and RBAC)", () => {
    it("should list students scoped to faculty's assigned class", async () => {
      const result = await StudentService.listStudents({}, csFacultySession);
      assert.strictEqual(result.data.length, 1);
      assert.strictEqual(result.data[0].studentId, "CS2026001");
      assert.strictEqual(result.data[0].classId, "CS-Y1-A");
    });

    it("should list all students within department for Department Head", async () => {
      const result = await StudentService.listStudents({}, csHodSession);
      assert.strictEqual(result.data.length, 2);
      assert.ok(result.data.every((s: any) => isDepartmentMatch(s.department, csHodSession.department)));
    });

    it("should list all institutional students for Institution Admin", async () => {
      const result = await StudentService.listStudents({}, adminSession);
      assert.strictEqual(result.data.length, 3);
    });

    it("should list only assigned mentees for Mentor role", async () => {
      const result = await StudentService.listStudents({}, csMentorSession);
      assert.strictEqual(result.data.length, 1);
      assert.strictEqual(result.data[0].studentId, "CS2026001");
    });

    it("should get student by ID when caller has RBAC permission", async () => {
      const student = await StudentService.getStudentById("CS2026001", csFacultySession);
      assert.ok(student);
      assert.strictEqual(student.studentId, "CS2026001");
    });

    it("should return null when faculty attempts to access student in another class", async () => {
      const student = await StudentService.getStudentById("CS2026002", csFacultySession);
      assert.strictEqual(student, null);
    });

    it("should prevent non-privileged roles from creating students", async () => {
      await assert.rejects(
        async () => {
          await StudentService.createStudent(
            { firstName: "Test", lastName: "Student", studentId: "CS2026999" },
            csMentorSession
          );
        },
        (err: any) => {
          assert.strictEqual(err.statusCode, 403);
          return true;
        }
      );
    });

    it("should create student in Supabase when caller is authorized", async () => {
      const newStudent = await StudentService.createStudent(
        {
          studentId: "CS2026003",
          firstName: "Sneha",
          lastName: "Kulkarni",
          email: "sneha.k@mitadt.edu",
          department: "Computer Science",
          studyYear: 1,
          section: "A",
          classId: "CS-Y1-A",
          academicYear: "FY",
          status: "ENROLLED",
        },
        adminSession
      );

      assert.ok(newStudent);
      assert.strictEqual(newStudent.studentId, "CS2026003");
      const inDb = mockDb.students.find((s) => s.student_id === "CS2026003");
      assert.ok(inDb);
    });

    it("should enforce class capacity of 40 on reassignClass", async () => {
      // Artificially populate target class to capacity 40
      const classBStudents = Array.from({ length: 39 }, (_, i) => ({
        id: `stu-b-fill-${i}`,
        student_id: `CS2026_FILL_${i}`,
        institution_id: institutionId,
        department: "Computer Science",
        study_year: 1,
        section: "B",
        class_id: "CS-Y1-B",
        class_ref: "class-cs-y1-b-uuid",
        status: "ENROLLED",
      }));
      mockDb.students.push(...classBStudents);

      // Now CS-Y1-B has 1 existing (CS2026002) + 39 fill = 40 students
      await assert.rejects(
        async () => {
          await StudentService.reassignClass("CS2026001", "CS-Y1-B", adminSession);
        },
        (err: any) => {
          assert.strictEqual(err.statusCode, 409);
          assert.match(err.message, /maximum capacity/i);
          return true;
        }
      );
    });

    it("should allow reassignClass when destination class has remaining seats", async () => {
      const reassigned = await StudentService.reassignClass("CS2026001", "CS-Y1-B", adminSession);
      assert.ok(reassigned);
      assert.strictEqual(reassigned.classId, "CS-Y1-B");
      assert.strictEqual(reassigned.section, "B");
    });

    it("should archive student with ARCHIVED status exclusively by admin", async () => {
      // Non-admin rejection
      await assert.rejects(
        async () => {
          await StudentService.archiveStudent("CS2026001", csFacultySession);
        },
        (err: any) => {
          assert.strictEqual(err.statusCode, 403);
          return true;
        }
      );

      // Admin archival success
      const archived = await StudentService.archiveStudent("CS2026001", adminSession);
      assert.strictEqual(archived.status, "ARCHIVED");
    });
  });

  // ==========================================
  // 2. ACADEMIC RECORD SERVICE TESTS
  // ==========================================
  describe("2. AcademicRecordService (Supabase standing recalculation & 10-point scale)", () => {
    it("should list academic records for a valid student", async () => {
      const response = await AcademicRecordService.listRecordsByStudent("CS2026001", csFacultySession);
      assert.ok(response);
      assert.strictEqual(response.studentId, "CS2026001");
      assert.strictEqual(response.records.length, 2);
    });

    it("should recalculate standing with credit-weighted SGPA and cumulative CGPA across semesters", async () => {
      // Sem 1 already has CS101 (4 credits, 9.0) and MA101 (4 credits, 8.0)
      // Total grade points = 36 + 32 = 68. Total credits = 8.
      // Add Sem 2: CS201 (4 credits, 8.0) and CS202 (4 credits, 7.0)
      // Total grade points = 32 + 28 = 60. Total credits = 8.
      // Cumulative CGPA = (68 + 60) / 16 = 128 / 16 = 8.00
      mockDb.academic_records.push(
        {
          id: "rec-cs-001-cs201",
          student_id: "CS2026001",
          institution_id: institutionId,
          semester: 2,
          academic_term: "Semester 2",
          course_code: "CS201",
          course_name: "Data Structures & Algorithms",
          credits: 4,
          letter_grade: "A",
          grade_point: 8.0,
          attendance_percentage: 90.0,
          result_status: "PASSED",
          is_backlog: false,
        },
        {
          id: "rec-cs-001-cs202",
          student_id: "CS2026001",
          institution_id: institutionId,
          semester: 2,
          academic_term: "Semester 2",
          course_code: "CS202",
          course_name: "Computer Architecture",
          credits: 4,
          letter_grade: "B+",
          grade_point: 7.0,
          attendance_percentage: 88.0,
          result_status: "PASSED",
          is_backlog: false,
        }
      );

      const updatedStudent = await AcademicRecordService.recalculateStudentAcademicStanding(
        "CS2026001",
        institutionId
      );

      assert.ok(updatedStudent);
      assert.strictEqual(updatedStudent.currentCgpa, 8.0);
      assert.strictEqual(updatedStudent.totalCreditsEarned, 16);
      assert.strictEqual(updatedStudent.activeBacklogsCount, 0);
      assert.strictEqual(updatedStudent.academicStanding, "GOOD_STANDING");
    });

    it("should accurately track backlogs when a course has grade F (0.0 points)", async () => {
      // Add a semester with 1 failed course (F grade, 0 grade points)
      mockDb.academic_records.push({
        id: "rec-cs-001-cs302-backlog",
        student_id: "CS2026001",
        institution_id: institutionId,
        semester: 3,
        academic_term: "Semester 3",
        course_code: "CS302",
        course_name: "Operating Systems",
        credits: 4,
        letter_grade: "F",
        grade_point: 0.0,
        attendance_percentage: 60.0,
        result_status: "FAILED",
        is_backlog: true,
      });

      const updatedStudent = await AcademicRecordService.recalculateStudentAcademicStanding(
        "CS2026001",
        institutionId
      );

      assert.strictEqual(updatedStudent.activeBacklogsCount, 1);
      assert.ok(updatedStudent.currentCgpa! < 8.5);
    });

    it("should throw a loud error and never fail silently if student does not exist", async () => {
      await assert.rejects(
        async () => {
          await AcademicRecordService.recalculateStudentAcademicStanding("NONEXISTENT_STU", institutionId);
        },
        (err: any) => {
          assert.match(err.message, /not found in institution/i);
          return true;
        }
      );
    });
  });

  // ==========================================
  // 3. INTERVENTION SERVICE TESTS
  // ==========================================
  describe("3. InterventionService (Trusted session identity & atomic RPC follow-ups)", () => {
    it("should enforce human session and reject unauthenticated intervention creation", async () => {
      await assert.rejects(
        async () => {
          await InterventionService.createIntervention(
            { studentId: "CS2026001", title: "Test", description: "Test" },
            { role: "ANONYMOUS" } as any
          );
        },
        (err: any) => {
          assert.strictEqual(err.statusCode, 401);
          return true;
        }
      );
    });

    it("should reject AI bots or non-human roles from creating interventions", async () => {
      await assert.rejects(
        async () => {
          await InterventionService.createIntervention(
            { studentId: "CS2026001", title: "AI Generated", description: "Automated trigger" },
            { userId: "gemini-bot", role: "AI_ADVISOR", institutionId } as any
          );
        },
        (err: any) => {
          assert.strictEqual(err.statusCode, 403);
          assert.match(err.message, /Human faculty or mentor session required/i);
          return true;
        }
      );
    });

    it("should create intervention with server-side assigned creator identity", async () => {
      const inv = await InterventionService.createIntervention(
        {
          studentId: "CS2026001",
          title: "Math Remedial Tutoring",
          description: "Assigned peer tutor for Calculus I",
          interventionType: "PEER_TUTORING",
          priority: "MEDIUM",
        },
        csFacultySession
      );

      assert.ok(inv);
      assert.strictEqual(inv.studentId, "CS2026001");
      assert.strictEqual(inv.assignedStaffId, csFacultySession.userId);
      assert.strictEqual(inv.assignedStaffRole, csFacultySession.role);
    });

    it("should derive follow-up actor identity strictly from server-side session and call atomic RPC", async () => {
      // Untrusted payload attempting to spoof actor
      const spoofedPayload = {
        actorId: "malicious-hacker",
        actorName: "Fake Admin",
        actorRole: "SUPER_ADMIN",
        observations: "Student attended mentoring session and showed improvement.",
        actionTaken: "Reviewed remedial test papers.",
        nextFollowUpDate: new Date(Date.now() + 86400000 * 14).toISOString(),
      };

      const followUp = await InterventionService.addFollowUp(
        "inv-001-uuid",
        spoofedPayload,
        csFacultySession
      );

      assert.ok(followUp);
      // Verifies server-side session identity was enforced on the returned follow-up entry
      assert.strictEqual(followUp.actorId, csFacultySession.userId);
      assert.strictEqual(followUp.actorName, csFacultySession.name);
      assert.strictEqual(followUp.actorRole, csFacultySession.role);
      assert.strictEqual(followUp.observations, spoofedPayload.observations);
      assert.strictEqual(followUp.actionTaken, spoofedPayload.actionTaken);

      const refreshed = await InterventionService.getInterventionById("inv-001-uuid", csFacultySession);
      assert.ok(refreshed);
      assert.strictEqual(refreshed.followUps.length, 1);
      assert.strictEqual(refreshed.followUps[0].actorId, csFacultySession.userId);
    });

    it("should mark intervention outcome and complete status", async () => {
      const completed = await InterventionService.updateInterventionOutcome(
        "inv-001-uuid",
        {
          finalOutcome: "SUCCESS",
          outcomeSummary: "Student cleared all backlogs in supplementary exam.",
        },
        csFacultySession
      );

      assert.ok(completed);
      assert.strictEqual(completed.status, "COMPLETED");
      assert.strictEqual(completed.finalOutcome, "SUCCESS");
    });
  });

  // ==========================================
  // 4. ANALYTICS SERVICE TESTS
  // ==========================================
  describe("4. AnalyticsService (Genuine Supabase metrics, correct denominators, no zero-coercion)", () => {
    it("should delegate dashboard stats to SupabaseRepository", async () => {
      const stats = await AnalyticsService.getDashboardStats(csFacultySession);
      assert.ok(stats);
      assert.strictEqual(stats.isDemoData, false);
      assert.ok(stats.metrics);
      assert.strictEqual(stats.metrics.totalStudents, 1);
      assert.strictEqual(stats.metrics.averageAttendanceRate, 92.0);
    });

    it("should compute analytics summary with exact student denominators and distinguish INSUFFICIENT_DATA", async () => {
      // Add an unassessed student with missing data
      mockDb.students.push({
        id: "stu-unassessed-uuid",
        student_id: "CS2026999",
        institution_id: institutionId,
        department: "Computer Science",
        study_year: 1,
        section: "A",
        class_id: "CS-Y1-A",
        status: "ENROLLED",
        current_risk_level: "INSUFFICIENT_DATA",
        current_risk_score: null,
        current_cgpa: null,
        attendance_rate: null,
        active_backlogs_count: 0,
        is_insufficient_data: true,
      });

      const summary = await AnalyticsService.getAnalyticsSummary(csHodSession);
      assert.ok(summary);

      // Denominator must equal total active students (2 previous CS + 1 new unassessed = 3)
      assert.strictEqual(summary.totalStudents, 3);
      assert.strictEqual(summary.kpis.totalStudents, 3);
      assert.strictEqual(summary.kpis.unassessedStudents, 1);
      assert.strictEqual(summary.kpis.criticalRiskCount, 1);
      assert.strictEqual(summary.kpis.lowRiskCount, 1);
      assert.strictEqual(summary.kpis.assessedStudents, 2);
    });
  });

  // ==========================================
  // 5. ARCHITECTURAL ZERO-MONGODB INVARIANT
  // ==========================================
  describe("5. Zero-MongoDB Invariant Verification in Application Services", () => {
    const serviceFiles = [
      "src/lib/services/student-service.ts",
      "src/lib/services/academic-record-service.ts",
      "src/lib/services/intervention-service.ts",
      "src/lib/services/analytics-service.ts",
      "src/lib/auth/audit.ts",
      "src/lib/erp/sync-engine.ts",
      "src/lib/ai/grounding.ts",
      "src/lib/erp/connectors/factory.ts",
    ];

    for (const relPath of serviceFiles) {
      it(`should verify ${relPath} contains zero MongoDB, Mongoose, or demo fallbacks`, () => {
        const fullPath = path.join(process.cwd(), relPath);
        assert.ok(fs.existsSync(fullPath), `Expected service file to exist: ${relPath}`);
        const content = fs.readFileSync(fullPath, "utf-8");

        assert.ok(
          !content.includes('import mongoose from "mongoose"'),
          `Forbidden mongoose import found in ${relPath}`
        );
        assert.ok(
          !content.includes("connectToDatabase"),
          `Forbidden connectToDatabase invocation found in ${relPath}`
        );
        assert.ok(
          !content.includes("ENABLE_DEMO_MODE"),
          `Forbidden ENABLE_DEMO_MODE toggle found in ${relPath}`
        );
        assert.ok(
          !content.includes("isSupabaseConfigured()"),
          `Forbidden database provider branching isSupabaseConfigured() found in ${relPath}`
        );
        assert.ok(
          !content.includes("@/models/") && !content.includes("../../models/"),
          `Forbidden Mongoose model import found in ${relPath}`
        );
      });
    }
  });
});
