/**
 * EDU-INSIGHT — Supabase Repository Unit Test Suite (Task A6)
 *
 * Verifies all operations of the Supabase Data Access Layer:
 * 1. Data Mappers (snake_case <-> camelCase, null preservation, 4 canonical provenance states)
 * 2. User operations (CRUD, isolation)
 * 3. Class and Faculty operations (creation, filtering, faculty 1:1 assignment, HOD assignment, capacity tracking)
 * 4. Student operations (CRUD, registration ID lookup, soft-delete archive, batch upsert)
 * 5. Academic Records operations (filtering, empty array fail-closed, nullable marks, batch upsert, history)
 * 6. Detailed Assessments (sessions, student scores, joined history, class summary analytics)
 * 7. Academic Performance Snapshots (anti-leakage immutability, checkpoints, post-hoc outcomes, training eligibility filtering)
 * 8. Gemma Risk Predictions (append-only predictions, history, class/department summaries)
 * 9. Interventions (safe follow-up append without overwrite, outcome completion)
 * 10. Audit Logs and Institution Configs
 */

import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { setSupabaseClientForTesting } from "../src/lib/db/supabase.ts";
import {
  SupabaseRepository,
  mapUserFromDb,
  mapClassFromDb,
  mapStudentFromDb,
  mapAcademicRecordFromDb,
  mapInterventionFromDb,
  mapAuditLogFromDb,
  mapAssessmentFromDb,
  mapStudentAssessmentScoreFromDb,
  mapPerformanceSnapshotFromDb,
  mapRiskPredictionFromDb,
  mapInstitutionERPConfigFromDb,
  mapERPSyncLogFromDb,
} from "../src/lib/db/supabase-repository.ts";
import type { ProvenanceState } from "../src/types/domain";

/**
 * Creates a fluent query builder mock for Supabase.
 */
function createMockSupabaseClient(
  tableHandlers: Record<string, (op: string, state: any) => any>,
  rpcHandlers?: Record<string, (args: any) => any>
) {
  return {
    async rpc(fnName: string, args: any) {
      if (rpcHandlers && rpcHandlers[fnName]) {
        return rpcHandlers[fnName](args);
      }
      return { data: null, error: new Error(`Mock RPC '${fnName}' not implemented`) };
    },
    from(tableName: string) {
      const state: any = {
        table: tableName,
        operation: "select",
        selectedColumns: "*",
        options: {},
        filters: [],
        orders: [],
        ranges: [],
        dataToInsert: null,
        dataToUpdate: null,
        dataToUpsert: null,
        upsertOptions: null,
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
        not(col: string, operator: string, val: any) {
          state.filters.push({ type: "not", col, operator, val });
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
          state.ranges.push({ from, to });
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
        upsert(data: any, options = {}) {
          state.operation = "upsert";
          state.dataToUpsert = data;
          state.upsertOptions = options;
          return builder;
        },
        delete() {
          state.operation = "delete";
          return builder;
        },
        async single() {
          const handler = tableHandlers[tableName];
          if (!handler) return { data: null, error: null };
          const result = await handler(state.operation, state);
          const item = Array.isArray(result?.data) ? result.data[0] || null : result?.data;
          return { data: item, error: result?.error || null };
        },
        async maybeSingle() {
          const handler = tableHandlers[tableName];
          if (!handler) return { data: null, error: null };
          const result = await handler(state.operation, state);
          const item = Array.isArray(result?.data) ? result.data[0] || null : result?.data;
          return { data: item || null, error: result?.error || null };
        },
        then(resolve: any, reject: any) {
          const handler = tableHandlers[tableName];
          if (!handler) return resolve({ data: [], error: null });
          Promise.resolve(handler(state.operation, state))
            .then(resolve)
            .catch(reject);
        },
      };

      return builder;
    },
  };
}

describe("Phase A, Task A6 — Supabase Repository & Data Access Layer Test Suite", () => {
  const institutionId = "inst-mitadt-pune";

  afterEach(() => {
    // Reset mock client after each test
    setSupabaseClientForTesting(null as any);
  });

  // ==========================================================================
  // 1. DATA MAPPERS & PROVENANCE RECONCILIATION
  // ==========================================================================
  describe("1. Data Mappers & Provenance State Reconciliation", () => {
    it("should map PostgreSQL student row to camelCase and resolve canonical department and risk", () => {
      const dbRow = {
        id: "stu-uuid-001",
        institution_id: institutionId,
        student_id: "CS2026001",
        first_name: "Aditya",
        last_name: "Sharma",
        email: "aditya.sharma@mitadt.edu.in",
        department: "Computer Science & Engineering",
        department_code: "CS",
        study_year: 1,
        section: "A",
        class_ref: "cls-uuid-cs1a",
        cohort: "2026",
        semester: 1,
        status: "ENROLLED",
        current_sgpa: 8.5,
        current_cgpa: 8.5,
        attendance_rate: 92.5,
        assignment_submission_rate: 95.0,
        lms_activity_hours_per_week: 14.5,
        current_risk_score: 12,
        current_risk_level: "LOW",
        active_backlogs_count: 0,
        provenance_state: "VERIFIED_HISTORICAL",
        created_at: "2026-08-01T00:00:00Z",
        updated_at: "2026-11-04T00:00:00Z",
      };

      const mapped = mapStudentFromDb(dbRow);
      assert.equal(mapped.id, "stu-uuid-001");
      assert.equal(mapped.studentId, "CS2026001");
      assert.equal(mapped.name, "Aditya Sharma");
      assert.equal(mapped.departmentCode, "CS");
      assert.equal(mapped.studyYear, 1);
      assert.equal(mapped.section, "A");
      assert.equal(mapped.classRef, "cls-uuid-cs1a");
      assert.equal(mapped.provenanceState, "VERIFIED_HISTORICAL");
      assert.equal(mapped.currentRiskLevel, "LOW");
    });

    it("should map academic records preserving null marks for in-progress terms", () => {
      const dbRow = {
        id: "rec-uuid-001",
        institution_id: institutionId,
        student_id: "CS2026001",
        class_id: "cls-inst-mitadt-pune-cse-fy-1",
        academic_term: "AY2026-27-SEM1",
        course_code: "CS101",
        course_name: "Introduction to Computer Systems",
        credits: 4,
        semester: 1,
        study_year: 1,
        attendance_percentage: 88.0,
        lectures_attended: 22,
        lectures_conducted: 25,
        midterm_score: 26.5,
        end_sem_score: null, // Term in progress: end semester exam not yet conducted
        internal_score: 18.0,
        practical_score: null,
        total_marks: null,
        grade_point: null,
        result_status: "IN_PROGRESS",
        credits_earned: 0,
        is_backlog: false,
        attempt_number: 1,
        provenance_state: "LIVE_OPERATIONAL",
        result_published_at: null,
        created_at: "2026-08-15T00:00:00Z",
        updated_at: "2026-11-04T00:00:00Z",
      };

      const mapped = mapAcademicRecordFromDb(dbRow);
      assert.equal(mapped.midtermScore, 26.5);
      assert.equal(mapped.endSemScore, undefined); // Preserved as undefined/not zero
      assert.equal(mapped.totalMarks, undefined);
      assert.equal(mapped.gradePoint, null);
      assert.equal(mapped.resultStatus, "IN_PROGRESS");
      assert.equal(mapped.studyYear, 1);
      assert.equal(mapped.provenanceState, "LIVE_OPERATIONAL");
    });

    it("should verify canonical 4-state provenance enum compliance", () => {
      const validStates: ProvenanceState[] = [
        "VERIFIED_HISTORICAL",
        "SYNTHETIC_DEMO",
        "LIVE_OPERATIONAL",
        "IMPORTED_UNVERIFIED",
      ];
      assert.equal(validStates.length, 4);
    });

    it("should map assessment and student assessment score rows accurately", () => {
      const assessmentRow = {
        id: "asm-uuid-001",
        institution_id: institutionId,
        class_id: "cls-cs-y1-a",
        department_code: "CS",
        academic_term: "AY2026-27-SEM1",
        study_year: 1,
        semester: 1,
        course_code: "CS101",
        course_name: "Computer Programming",
        assessment_type: "MIDTERM",
        title: "Mid-Term Examination CS101",
        max_marks: 30.0,
        weightage_percentage: 30.0,
        assessment_date: "2026-10-15",
        result_publication_date: "2026-10-25T10:00:00Z",
        provenance_state: "LIVE_OPERATIONAL",
        created_by: "faculty@mitadt.edu.in",
        created_at: "2026-10-01T00:00:00Z",
        updated_at: "2026-10-25T10:00:00Z",
      };

      const mappedAssessment = mapAssessmentFromDb(assessmentRow);
      assert.equal(mappedAssessment.id, "asm-uuid-001");
      assert.equal(mappedAssessment.assessmentType, "MIDTERM");
      assert.equal(mappedAssessment.maxMarks, 30.0);
      assert.equal(mappedAssessment.weightagePercentage, 30.0);

      const scoreRow = {
        id: "score-uuid-001",
        institution_id: institutionId,
        assessment_id: "asm-uuid-001",
        student_id: "CS2026001",
        marks_obtained: 27.5,
        submission_status: "GRADED",
        remarks: "Excellent grasp of core concepts",
        recorded_timestamp: "2026-10-20T12:00:00Z",
        updated_at: "2026-10-20T12:00:00Z",
      };

      const mappedScore = mapStudentAssessmentScoreFromDb(scoreRow);
      assert.equal(mappedScore.studentId, "CS2026001");
      assert.equal(mappedScore.marksObtained, 27.5);
      assert.equal(mappedScore.submissionStatus, "GRADED");
    });
  });

  // ==========================================================================
  // 2. USER REPOSITORY OPERATIONS
  // ==========================================================================
  describe("2. User Repository Operations", () => {
    it("should find user by email with institution isolation", async () => {
      let queriedTable = "";
      let queriedFilters: any[] = [];

      const mock = createMockSupabaseClient({
        users: (_op, state) => {
          queriedTable = state.table;
          queriedFilters = state.filters;
          return {
            data: {
              id: "usr-001",
              institution_id: institutionId,
              name: "Prof. John Doe",
              email: "john.doe@mitadt.edu.in",
              role: "FACULTY_MEMBER",
              department: "Computer Science",
              status: "ACTIVE",
              created_at: "2026-01-01T00:00:00Z",
              updated_at: "2026-01-01T00:00:00Z",
            },
          };
        },
      });

      setSupabaseClientForTesting(mock as any);
      const user = await SupabaseRepository.findUserByEmail("john.doe@mitadt.edu.in", institutionId);

      assert.equal(queriedTable, "users");
      assert.equal(user.email, "john.doe@mitadt.edu.in");
      assert.equal(user.role, "FACULTY_MEMBER");
      assert.ok(queriedFilters.some((f) => f.col === "institution_id" && f.val === institutionId));
    });

    it("should create user and update user fields", async () => {
      let insertedRow: any = null;
      let updatedRow: any = null;

      const mock = createMockSupabaseClient({
        users: (op, state) => {
          if (op === "insert") {
            insertedRow = state.dataToInsert;
            return { data: { id: "usr-new", ...insertedRow, created_at: new Date(), updated_at: new Date() } };
          }
          if (op === "update") {
            updatedRow = state.dataToUpdate;
            return { data: { id: "usr-new", role: "DEPARTMENT_HEAD", ...updatedRow, created_at: new Date(), updated_at: new Date() } };
          }
        },
      });

      setSupabaseClientForTesting(mock as any);
      const created = await SupabaseRepository.createUser({
        institutionId,
        name: "Dr. Jane Smith",
        email: "jane.smith@mitadt.edu.in",
        role: "FACULTY_MEMBER",
        department: "Computer Science",
      });

      assert.equal(created.email, "jane.smith@mitadt.edu.in");
      assert.equal(insertedRow.institution_id, institutionId);

      const updated = await SupabaseRepository.updateUser("usr-new", { role: "DEPARTMENT_HEAD" }, institutionId);
      assert.equal(updated.role, "DEPARTMENT_HEAD");
      assert.equal(updatedRow.role, "DEPARTMENT_HEAD");
    });
  });

  // ==========================================================================
  // 3. CLASS, DEPARTMENT & FACULTY OPERATIONS
  // ==========================================================================
  describe("3. Class, Department & Faculty Operations", () => {
    it("should list classes filtered by department_code, study_year, and section", async () => {
      let appliedFilters: any[] = [];
      const mock = createMockSupabaseClient({
        classes: (_op, state) => {
          appliedFilters = state.filters;
          return {
            data: [
              {
                id: "cls-cs-y1-a",
                institution_id: institutionId,
                class_code: "CS-Y1-A",
                name: "Computer Science Year 1 Section A",
                department: "Computer Science",
                department_code: "CS",
                study_year: 1,
                section: "A",
                capacity: 40,
                program_code: "BTECH-CS",
                academic_year: "FY",
                division: "1",
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        },
      });

      setSupabaseClientForTesting(mock as any);
      const classes = await SupabaseRepository.listClasses(institutionId, {
        departmentCode: "CS",
        studyYear: 1,
        section: "A",
      });

      assert.equal(classes.length, 1);
      assert.equal(classes[0].classCode, "CS-Y1-A");
      assert.equal(classes[0].capacity, 40);
      assert.ok(appliedFilters.some((f) => f.col === "department_code" && f.val === "CS"));
      assert.ok(appliedFilters.some((f) => f.col === "study_year" && f.val === 1));
      assert.ok(appliedFilters.some((f) => f.col === "section" && f.val === "A"));
    });

    it("should assign faculty to class atomically via fn_assign_faculty_to_class RPC", async () => {
      let rpcNameCalled = "";
      let rpcArgsPassed: any = null;

      const mock = createMockSupabaseClient({}, {
        fn_assign_faculty_to_class: (args) => {
          rpcNameCalled = "fn_assign_faculty_to_class";
          rpcArgsPassed = args;
          return {
            data: {
              id: "cls-uuid-cs1a",
              institution_id: institutionId,
              class_code: "CS-Y1-A",
              name: "CS Year 1 Section A",
              department: "Computer Science",
              primary_teacher_id: args.p_faculty_id,
              primary_teacher_name: args.p_faculty_name,
              primary_teacher_email: args.p_faculty_email,
              created_at: new Date(),
              updated_at: new Date(),
            },
            error: null,
          };
        },
      });

      setSupabaseClientForTesting(mock as any);
      const assigned = await SupabaseRepository.assignFacultyToClass(
        "CS-Y1-A",
        "usr-fac-01",
        "Prof. Alan Turing",
        "alan.turing@mitadt.edu.in",
        institutionId
      );

      assert.equal(rpcNameCalled, "fn_assign_faculty_to_class");
      assert.equal(rpcArgsPassed.p_institution_id, institutionId);
      assert.equal(rpcArgsPassed.p_class_id_or_code, "CS-Y1-A");
      assert.equal(rpcArgsPassed.p_faculty_id, "usr-fac-01");
      assert.equal(rpcArgsPassed.p_faculty_name, "Prof. Alan Turing");
      assert.equal(rpcArgsPassed.p_faculty_email, "alan.turing@mitadt.edu.in");
      assert.equal(assigned.primaryTeacherId, "usr-fac-01");
      assert.equal(assigned.primaryTeacherEmail, "alan.turing@mitadt.edu.in");
    });

    it("should compute class capacity summary with exact remaining seats", async () => {
      const mock = createMockSupabaseClient({
        classes: (_op, _state) => ({
          data: {
            id: "cls-uuid-cs1a",
            institution_id: institutionId,
            class_code: "CS-Y1-A",
            name: "CS Year 1 A",
            department_code: "CS",
            study_year: 1,
            section: "A",
            capacity: 40,
          },
        }),
        students: (_op, _state) => ({
          count: 38, // 38 students currently enrolled
          data: [],
        }),
      });

      setSupabaseClientForTesting(mock as any);
      const summary = await SupabaseRepository.getClassCapacitySummary("CS-Y1-A", institutionId);

      assert.equal(summary.capacity, 40);
      assert.equal(summary.enrolledCount, 38);
      assert.equal(summary.remainingSeats, 2);
      assert.equal(summary.isAtCapacity, false);
    });
  });

  // ==========================================================================
  // 4. STUDENT REPOSITORY OPERATIONS
  // ==========================================================================
  describe("4. Student Repository Operations", () => {
    it("should list students with RBAC scope, department aliases, and pagination", async () => {
      const mock = createMockSupabaseClient({
        students: (_op, state) => {
          return {
            count: 40,
            data: [
              {
                id: "stu-001",
                institution_id: institutionId,
                student_id: "CS2026001",
                first_name: "Aditya",
                last_name: "Sharma",
                email: "aditya@mitadt.edu.in",
                department: "Computer Science",
                department_code: "CS",
                study_year: 1,
                section: "A",
                semester: 1,
                status: "ENROLLED",
                current_risk_level: "LOW",
                current_risk_score: 10,
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        },
      });

      setSupabaseClientForTesting(mock as any);
      const result = await SupabaseRepository.listStudents(
        { page: 1, limit: 10, departmentCode: "CS", studyYear: 1, section: "A" },
        { institutionId, department: "Computer Science" }
      );

      assert.equal(result.data.length, 1);
      assert.equal(result.data[0].studentId, "CS2026001");
      assert.equal(result.pagination.total, 40);
    });

    it("should find student by registration ID", async () => {
      let filterCol = "";
      let filterVal = "";

      const mock = createMockSupabaseClient({
        students: (_op, state) => {
          const match = state.filters.find((f: any) => f.col === "student_id");
          if (match) {
            filterCol = match.col;
            filterVal = match.val;
          }
          return {
            data: {
              id: "stu-uuid-001",
              institution_id: institutionId,
              student_id: "CS2026001",
              first_name: "Aditya",
              last_name: "Sharma",
              created_at: new Date(),
              updated_at: new Date(),
            },
          };
        },
      });

      setSupabaseClientForTesting(mock as any);
      const student = await SupabaseRepository.getStudentByRegistrationId("cs2026001", institutionId);

      assert.equal(student.studentId, "CS2026001");
      assert.equal(filterCol, "student_id");
      assert.equal(filterVal, "CS2026001"); // Auto uppercase normalized
    });

    it("should soft-delete a student via archiveStudent", async () => {
      let updateRow: any = null;

      const mock = createMockSupabaseClient({
        students: (op, state) => {
          if (op === "update") {
            updateRow = state.dataToUpdate;
            return {
              data: {
                id: "stu-uuid-001",
                institution_id: institutionId,
                student_id: "CS2026001",
                status: "ARCHIVED",
                created_at: new Date(),
                updated_at: new Date(),
              },
            };
          }
        },
      });

      setSupabaseClientForTesting(mock as any);
      const archived = await SupabaseRepository.archiveStudent("CS2026001", institutionId);

      assert.equal(archived.status, "ARCHIVED");
      assert.equal(updateRow.status, "ARCHIVED");
    });

    it("should batch upsert students with chunking and conflict handling", async () => {
      const upsertedBatches: any[] = [];

      const mock = createMockSupabaseClient({
        students: (op, state) => {
          if (op === "upsert") {
            upsertedBatches.push(state.dataToUpsert);
            return {
              data: state.dataToUpsert.map((item: any) => ({
                id: `uuid-${item.student_id}`,
                ...item,
                created_at: new Date(),
              })),
            };
          }
        },
      });

      setSupabaseClientForTesting(mock as any);

      // Create 60 students to test 50-chunking boundary
      const testStudents = Array.from({ length: 60 }, (_, i) => ({
        studentId: `CS2026${String(i + 1).padStart(3, "0")}`,
        firstName: `Student`,
        lastName: `${i + 1}`,
        email: `student${i + 1}@mitadt.edu.in`,
        department: "Computer Science",
        departmentCode: "CS",
        studyYear: 1,
        section: "A",
        semester: 1,
        cohort: "2026",
      }));

      const results = await SupabaseRepository.batchUpsertStudents(testStudents, institutionId);

      assert.equal(results.length, 60);
      assert.equal(upsertedBatches.length, 2); // 50 in first batch, 10 in second
      assert.equal(upsertedBatches[0].length, 50);
      assert.equal(upsertedBatches[1].length, 10);
    });

    it("should deduplicate students within batch preserving latest input before database upsert", async () => {
      let upsertedData: any[] = [];
      let conflictTarget = "";

      const mock = createMockSupabaseClient({
        students: (op, state) => {
          if (op === "upsert") {
            upsertedData = state.dataToUpsert;
            conflictTarget = state.upsertOptions?.onConflict || "";
            return {
              data: state.dataToUpsert.map((item: any) => ({
                id: `uuid-${item.student_id}`,
                ...item,
                created_at: new Date(),
              })),
            };
          }
        },
      });

      setSupabaseClientForTesting(mock as any);

      // Pass duplicate student with different email in same batch
      const input = [
        { studentId: "CS2026001", firstName: "Aditya", lastName: "Old", email: "old@mitadt.edu.in", department: "Computer Science", departmentCode: "CS", studyYear: 1, section: "A" },
        { studentId: "CS2026001", firstName: "Aditya", lastName: "New", email: "new@mitadt.edu.in", department: "Computer Science", departmentCode: "CS", studyYear: 1, section: "A" },
      ];

      const res = await SupabaseRepository.batchUpsertStudents(input as any, institutionId);
      assert.equal(res.length, 1);
      assert.equal(upsertedData.length, 1);
      assert.equal(upsertedData[0].last_name, "New");
      assert.equal(upsertedData[0].email, "new@mitadt.edu.in");
      assert.equal(conflictTarget, "institution_id,student_id");
    });
  });

  // ==========================================================================
  // 5. ACADEMIC RECORDS OPERATIONS
  // ==========================================================================
  describe("5. Academic Records Operations", () => {
    it("should fail-closed and return empty array when studentIds is an empty array", async () => {
      let queryTriggered = false;

      const mock = createMockSupabaseClient({
        academic_records: () => {
          queryTriggered = true;
          return { data: [] };
        },
      });

      setSupabaseClientForTesting(mock as any);
      const records = await SupabaseRepository.listAcademicRecords({
        institutionId,
        studentIds: [], // Empty array must not trigger query
      });

      assert.deepEqual(records, []);
      assert.equal(queryTriggered, false, "Database query should never execute when studentIds is explicitly empty.");
    });

    it("should preserve null marks on create and update without coercing to zero", async () => {
      let insertedRec: any = null;
      let updatedRec: any = null;

      const mock = createMockSupabaseClient({
        academic_records: (op, state) => {
          if (op === "insert") {
            insertedRec = state.dataToInsert;
            return { data: { id: "rec-new", ...insertedRec, created_at: new Date(), updated_at: new Date() } };
          }
          if (op === "update") {
            updatedRec = state.dataToUpdate;
            return { data: { id: "rec-new", ...updatedRec, created_at: new Date(), updated_at: new Date() } };
          }
        },
      });

      setSupabaseClientForTesting(mock as any);
      const created = await SupabaseRepository.createAcademicRecord({
        institutionId,
        studentId: "CS2026001",
        academicTerm: "AY2026-27-SEM1",
        courseCode: "CS101",
        courseName: "Programming",
        credits: 4,
        midtermScore: 24.0,
        endSemScore: undefined, // In progress
        totalMarks: null,
      });

      assert.equal(insertedRec.midterm_score, 24.0);
      assert.equal(insertedRec.end_sem_score, null);
      assert.equal(insertedRec.total_marks, null);

      await SupabaseRepository.updateAcademicRecord("rec-new", {
        practicalScore: 18.0,
      }, institutionId);

      assert.equal(updatedRec.practical_score, 18.0);
    });

    it("should retrieve student academic history ordered by semester ascending", async () => {
      let queryOrders: any[] = [];

      const mock = createMockSupabaseClient({
        academic_records: (_op, state) => {
          queryOrders = state.orders;
          return {
            data: [
              {
                id: "rec-01",
                institution_id: institutionId,
                student_id: "CS2026001",
                course_code: "CS101",
                course_name: "Prog I",
                semester: 1,
                credits: 4,
                created_at: new Date(),
                updated_at: new Date(),
              },
              {
                id: "rec-02",
                institution_id: institutionId,
                student_id: "CS2026001",
                course_code: "CS201",
                course_name: "Prog II",
                semester: 2,
                credits: 4,
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        },
      });

      setSupabaseClientForTesting(mock as any);
      const history = await SupabaseRepository.getStudentAcademicHistory("CS2026001", institutionId);

      assert.equal(history.length, 2);
      assert.equal(history[0].semester, 1);
      assert.equal(history[1].semester, 2);
      assert.ok(queryOrders.some((o) => o.col === "semester" && o.options.ascending === true));
    });

    it("should batch upsert academic records with deduplication on composite key and explicit onConflict target", async () => {
      let upsertedData: any[] = [];
      let conflictTarget = "";

      const mock = createMockSupabaseClient({
        academic_records: (op, state) => {
          if (op === "upsert") {
            upsertedData = state.dataToUpsert;
            conflictTarget = state.upsertOptions?.onConflict || "";
            return {
              data: state.dataToUpsert.map((item: any) => ({
                id: `uuid-${item.student_id}-${item.course_code}`,
                ...item,
                created_at: new Date(),
              })),
            };
          }
        },
      });

      setSupabaseClientForTesting(mock as any);

      const records = [
        {
          studentId: "CS2026001",
          academicTerm: "AY2026-27-SEM1",
          courseCode: "CS101",
          courseName: "Programming I",
          credits: 4,
          midtermScore: 20,
        },
        {
          // Duplicate in batch with updated score
          studentId: "CS2026001",
          academicTerm: "AY2026-27-SEM1",
          courseCode: "CS101",
          courseName: "Programming I",
          credits: 4,
          midtermScore: 28,
        },
      ];

      const res = await SupabaseRepository.upsertAcademicRecordsBatch(records as any, institutionId);
      assert.equal(res.length, 1);
      assert.equal(upsertedData.length, 1);
      assert.equal(upsertedData[0].midterm_score, 28);
      assert.equal(conflictTarget, "institution_id,student_id,academic_term,course_code");
    });
  });

  // ==========================================================================
  // 6. DETAILED ASSESSMENTS OPERATIONS
  // ==========================================================================
  describe("6. Detailed Assessment & Student Score Operations", () => {
    it("should create assessment and list by class & course", async () => {
      let insertedRow: any = null;

      const mock = createMockSupabaseClient({
        assessments: (op, state) => {
          if (op === "insert") {
            insertedRow = state.dataToInsert;
            return { data: { id: "asm-new", ...insertedRow, created_at: new Date(), updated_at: new Date() } };
          }
          return {
            data: [
              {
                id: "asm-new",
                institution_id: institutionId,
                class_id: "cls-cs-y1-a",
                department_code: "CS",
                academic_term: "AY2026-27-SEM1",
                study_year: 1,
                semester: 1,
                course_code: "CS101",
                course_name: "Programming",
                assessment_type: "INTERNAL",
                title: "Quiz 1",
                max_marks: 20,
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        },
      });

      setSupabaseClientForTesting(mock as any);
      const assessment = await SupabaseRepository.createAssessment({
        institutionId,
        classId: "cls-cs-y1-a",
        departmentCode: "CS",
        academicTerm: "AY2026-27-SEM1",
        studyYear: 1,
        semester: 1,
        courseCode: "CS101",
        courseName: "Programming",
        assessmentType: "INTERNAL",
        title: "Quiz 1",
        maxMarks: 20,
        assessmentDate: "2026-09-15",
      });

      assert.equal(assessment.title, "Quiz 1");
      assert.equal(insertedRow.max_marks, 20);

      const list = await SupabaseRepository.listAssessmentsByClassCourse(institutionId, {
        classId: "cls-cs-y1-a",
        courseCode: "CS101",
      });

      assert.equal(list.length, 1);
      assert.equal(list[0].courseCode, "CS101");
    });

    it("should compute class assessment summary metrics with dynamic pass-rate configuration", async () => {
      const mock = createMockSupabaseClient({
        assessments: () => ({
          data: {
            id: "asm-01",
            title: "Mid-Term CS101",
            max_marks: 50,
          },
        }),
        student_assessment_scores: () => ({
          data: [
            { student_id: "S1", marks_obtained: 45, submission_status: "GRADED" }, // 90%
            { student_id: "S2", marks_obtained: 35, submission_status: "GRADED" }, // 70%
            { student_id: "S3", marks_obtained: 22, submission_status: "GRADED" }, // 44%
            { student_id: "S4", marks_obtained: 15, submission_status: "GRADED" }, // 30%
            { student_id: "S5", marks_obtained: null, submission_status: "ABSENT" },
          ],
        }),
        institution_configs: () => ({
          data: {
            institution_policy: {
              minimumPassingPercentage: 45,
            },
          },
        }),
      });

      setSupabaseClientForTesting(mock as any);

      // Case 1: Explicit passingPercentage: 50% (threshold: 25). Passing: S1(45), S2(35) => 2
      const explicitSummary = await SupabaseRepository.getClassAssessmentSummary("asm-01", institutionId, {
        passingPercentage: 50,
      });
      assert.equal(explicitSummary.maxMarks, 50);
      assert.equal(explicitSummary.totalSubmissions, 5);
      assert.equal(explicitSummary.gradedCount, 4);
      assert.equal(explicitSummary.absentCount, 1);
      assert.equal(explicitSummary.passingThreshold, 25);
      assert.equal(explicitSummary.passingPercentage, 50);
      assert.equal(explicitSummary.passingCount, 2);
      assert.equal(explicitSummary.passingCriteriaSource, "EXPLICIT_PERCENTAGE");

      // Case 2: Institution policy fallback (45%, threshold: 22.5). Passing: S1(45), S2(35) => 2 (22 < 22.5)
      const policySummary = await SupabaseRepository.getClassAssessmentSummary("asm-01", institutionId);
      assert.equal(policySummary.passingThreshold, 22.5);
      assert.equal(policySummary.passingPercentage, 45);
      assert.equal(policySummary.passingCriteriaSource, "INSTITUTION_POLICY");

      // Case 3: Default 40% standard when no policy exists (threshold: 20). Passing: S1(45), S2(35), S3(22) => 3
      const mockNoConfig = createMockSupabaseClient({
        assessments: () => ({
          data: {
            id: "asm-01",
            title: "Mid-Term CS101",
            max_marks: 50,
          },
        }),
        student_assessment_scores: () => ({
          data: [
            { student_id: "S1", marks_obtained: 45, submission_status: "GRADED" },
            { student_id: "S2", marks_obtained: 35, submission_status: "GRADED" },
            { student_id: "S3", marks_obtained: 22, submission_status: "GRADED" },
            { student_id: "S4", marks_obtained: 15, submission_status: "GRADED" },
          ],
        }),
        institution_configs: () => ({ data: null }),
      });
      setSupabaseClientForTesting(mockNoConfig as any);
      const defaultSummary = await SupabaseRepository.getClassAssessmentSummary("asm-01", institutionId);
      assert.equal(defaultSummary.passingThreshold, 20);
      assert.equal(defaultSummary.passingPercentage, 40);
      assert.equal(defaultSummary.passingCount, 3);
      assert.equal(defaultSummary.passingCriteriaSource, "DEFAULT_STANDARD_40");
    });
  });

  // ==========================================================================
  // 7. ACADEMIC PERFORMANCE SNAPSHOTS (FOR GEMMA 4)
  // ==========================================================================
  describe("7. Academic Performance Snapshots Operations", () => {
    it("should create immutable pre-outcome performance snapshot", async () => {
      let insertedSnapshot: any = null;

      const mock = createMockSupabaseClient({
        academic_performance_snapshots: (op, state) => {
          if (op === "insert") {
            insertedSnapshot = state.dataToInsert;
            return {
              data: {
                id: "snap-uuid-001",
                ...insertedSnapshot,
                created_at: new Date(),
              },
            };
          }
        },
      });

      setSupabaseClientForTesting(mock as any);
      const snapshot = await SupabaseRepository.createPerformanceSnapshot({
        institutionId,
        studentId: "CS2026001",
        departmentCode: "CS",
        academicTerm: "AY2026-27-SEM1",
        studyYear: 1,
        semester: 1,
        snapshotCheckpoint: "PRE_MIDTERM",
        attendancePercentage: 84.5,
        lecturesAttended: 17,
        lecturesConducted: 20,
        internalMarksAvailable: 16.5,
        maxInternalMarksAvailable: 20.0,
        assignmentSubmissionRate: 100.0,
        assignmentsCompleted: 4,
        totalAssignments: 4,
        lmsActivityHoursPerWeek: 12.0,
        activeBacklogsCount: 0,
        dataCompletenessScore: 1.0,
        provenanceState: "LIVE_OPERATIONAL",
      });

      assert.equal(snapshot.snapshotCheckpoint, "PRE_MIDTERM");
      assert.equal(insertedSnapshot.is_immutable, true);
      assert.equal(insertedSnapshot.data_completeness_score, 1.0);
    });

    it("should attach ground-truth outcome to snapshot post-examination", async () => {
      let updatedSnapshot: any = null;

      const mock = createMockSupabaseClient({
        academic_performance_snapshots: (op, state) => {
          if (op === "update") {
            updatedSnapshot = state.dataToUpdate;
            return {
              data: {
                id: "snap-uuid-001",
                institution_id: institutionId,
                student_id: "CS2026001",
                snapshot_checkpoint: "PRE_MIDTERM",
                actual_outcome_status: updatedSnapshot.actual_outcome_status,
                actual_final_grade: updatedSnapshot.actual_final_grade,
                actual_total_marks: updatedSnapshot.actual_total_marks,
                actual_outcome_published_at: updatedSnapshot.actual_outcome_published_at,
                outcome_recorded_at: updatedSnapshot.outcome_recorded_at,
                created_at: new Date(),
              },
            };
          }
        },
      });

      setSupabaseClientForTesting(mock as any);
      const updated = await SupabaseRepository.attachSnapshotOutcome(
        "snap-uuid-001",
        {
          actualOutcomeStatus: "PASS",
          actualFinalGrade: "A",
          actualTotalMarks: 82.5,
          actualOutcomePublishedAt: new Date("2026-11-20T00:00:00Z"),
        },
        institutionId
      );

      assert.equal(updated.actualOutcomeStatus, "PASS");
      assert.equal(updated.actualFinalGrade, "A");
      assert.equal(updatedSnapshot.actual_total_marks, 82.5);
      assert.ok(updatedSnapshot.outcome_recorded_at);
    });

    it("should strictly enforce ground-truth outcome, exclude PENDING, and guard temporal integrity", async () => {
      let appliedFilters: any[] = [];

      const mock = createMockSupabaseClient({
        academic_performance_snapshots: (_op, state) => {
          appliedFilters = state.filters;
          return {
            data: [
              // 1. Valid snapshot: outcome published after snapshot creation
              {
                id: "snap-valid-01",
                institution_id: institutionId,
                student_id: "CS2026001",
                provenance_state: "VERIFIED_HISTORICAL",
                actual_outcome_status: "PASS",
                actual_outcome_published_at: "2026-11-04T12:00:00Z",
                snapshot_timestamp: "2026-08-01T10:00:00Z",
                created_at: "2026-08-01T10:00:00Z",
              },
              // 2. Invalid: outcome is still PENDING
              {
                id: "snap-pending",
                institution_id: institutionId,
                student_id: "CS2026002",
                provenance_state: "VERIFIED_HISTORICAL",
                actual_outcome_status: "PENDING",
                actual_outcome_published_at: "2026-11-04T12:00:00Z",
                snapshot_timestamp: "2026-08-01T10:00:00Z",
                created_at: "2026-08-01T10:00:00Z",
              },
              // 3. Invalid: missing actual_outcome_published_at
              {
                id: "snap-no-publish-date",
                institution_id: institutionId,
                student_id: "CS2026003",
                provenance_state: "VERIFIED_HISTORICAL",
                actual_outcome_status: "PASS",
                actual_outcome_published_at: null,
                snapshot_timestamp: "2026-08-01T10:00:00Z",
                created_at: "2026-08-01T10:00:00Z",
              },
              // 4. Invalid: temporal leakage anomaly (publication date before snapshot)
              {
                id: "snap-leakage",
                institution_id: institutionId,
                student_id: "CS2026004",
                provenance_state: "VERIFIED_HISTORICAL",
                actual_outcome_status: "FAIL",
                actual_outcome_published_at: "2026-07-01T10:00:00Z",
                snapshot_timestamp: "2026-08-01T10:00:00Z",
                created_at: "2026-08-01T10:00:00Z",
              },
            ],
          };
        },
      });

      setSupabaseClientForTesting(mock as any);
      const eligible = await SupabaseRepository.getTrainingEligibleSnapshots(institutionId);

      assert.equal(eligible.length, 1);
      assert.equal(eligible[0].id, "snap-valid-01");
      assert.equal(eligible[0].provenanceState, "VERIFIED_HISTORICAL");

      // Verify that query enforces provenances in ['VERIFIED_HISTORICAL', 'LIVE_OPERATIONAL']
      const provFilter = appliedFilters.find((f) => f.col === "provenance_state");
      assert.ok(provFilter, "Must filter on provenance_state");
      assert.deepEqual(provFilter.vals, ["VERIFIED_HISTORICAL", "LIVE_OPERATIONAL"]);

      // Verify that ground truth outcome must be non-null
      const outcomeFilter = appliedFilters.find((f) => f.col === "actual_outcome_status");
      assert.ok(outcomeFilter, "Must filter out null actual_outcome_status");
    });
  });

  // ==========================================================================
  // 8. GEMMA RISK PREDICTIONS
  // ==========================================================================
  describe("8. Gemma Risk Predictions Operations", () => {
    it("should record append-only risk prediction", async () => {
      let insertedPrediction: any = null;

      const mock = createMockSupabaseClient({
        risk_predictions: (op, state) => {
          if (op === "insert") {
            insertedPrediction = state.dataToInsert;
            return {
              data: {
                id: "pred-uuid-001",
                ...insertedPrediction,
                created_at: new Date(),
              },
            };
          }
        },
      });

      setSupabaseClientForTesting(mock as any);
      const pred = await SupabaseRepository.recordRiskPrediction({
        institutionId,
        studentId: "CS2026001",
        targetType: "SEMESTER_FAILURE",
        predictedFailureProbability: 0.125,
        riskLevel: "LOW",
        confidenceScore: 0.89,
        modelProvider: "CLOUDFLARE_WORKERS_AI",
        modelName: "@cf/google/gemma-4-26b-a4b-it",
        explanation: "Consistent high attendance and assignment scores.",
      });

      assert.equal(pred.riskLevel, "LOW");
      assert.equal(pred.riskScore, 13); // 0.125 * 100 rounded
      assert.equal(insertedPrediction.model_name, "@cf/google/gemma-4-26b-a4b-it");
    });

    it("should preserve full float precision in risk predictions and handle null for INSUFFICIENT_DATA", async () => {
      const dbRowWithFloat = {
        id: "pred-float-01",
        institution_id: institutionId,
        student_id: "CS2026001",
        target_type: "SEMESTER_FAILURE",
        predicted_failure_probability: 0.8765432198,
        risk_level: "HIGH",
        risk_score: 88,
        prediction_timestamp: "2026-11-01T10:00:00Z",
        created_at: new Date(),
      };
      const mappedFloat = mapRiskPredictionFromDb(dbRowWithFloat);
      assert.equal(mappedFloat.predictedFailureProbability, 0.8765432198);
      assert.equal(mappedFloat.riskScore, 88);

      const dbRowWithNull = {
        id: "pred-null-01",
        institution_id: institutionId,
        student_id: "CS2026002",
        target_type: "SEMESTER_FAILURE",
        predicted_failure_probability: null,
        risk_level: "INSUFFICIENT_DATA",
        risk_score: null,
        prediction_timestamp: "2026-11-01T10:00:00Z",
        created_at: new Date(),
      };
      const mappedNull = mapRiskPredictionFromDb(dbRowWithNull);
      assert.equal(mappedNull.predictedFailureProbability, null);
      assert.equal(mappedNull.riskScore, null);
      assert.equal(mappedNull.riskLevel, "INSUFFICIENT_DATA");
    });

    it("should retrieve latest risk prediction for student", async () => {
      let queryOrders: any[] = [];

      const mock = createMockSupabaseClient({
        risk_predictions: (_op, state) => {
          queryOrders = state.orders;
          return {
            data: {
              id: "pred-latest",
              institution_id: institutionId,
              student_id: "CS2026001",
              risk_level: "MODERATE",
              predicted_failure_probability: 0.45,
              prediction_timestamp: "2026-11-01T10:00:00Z",
              created_at: new Date(),
            },
          };
        },
      });

      setSupabaseClientForTesting(mock as any);
      const latest = await SupabaseRepository.getLatestRiskPrediction("CS2026001", institutionId);

      assert.equal(latest.riskLevel, "MODERATE");
      assert.equal(latest.riskScore, 45);
      assert.ok(queryOrders.some((o) => o.col === "prediction_timestamp" && o.options.ascending === false));
    });

    it("should compute class and department risk summaries accurately", async () => {
      const mock = createMockSupabaseClient({
        students: () => ({
          data: [
            { current_risk_level: "CRITICAL", status: "ENROLLED" },
            { current_risk_level: "CRITICAL", status: "ENROLLED" },
            { current_risk_level: "MODERATE", status: "ENROLLED" },
            { current_risk_level: "LOW", status: "ENROLLED" },
            { current_risk_level: "INSUFFICIENT_DATA", status: "ENROLLED" },
          ],
        }),
      });

      setSupabaseClientForTesting(mock as any);
      const classSummary = await SupabaseRepository.getClassRiskSummary("CS-Y1-A", institutionId);

      assert.equal(classSummary.totalStudents, 5);
      assert.equal(classSummary.critical, 2);
      assert.equal(classSummary.moderate, 1);
      assert.equal(classSummary.low, 1);
      assert.equal(classSummary.unassessed, 1);
      assert.equal(classSummary.criticalRatePct, 40.0);
    });
  });

  // ==========================================================================
  // 9. INTERVENTIONS & FOLLOW-UP AUDIT TRAIL
  // ==========================================================================
  describe("9. Intervention Operations", () => {
    it("should safely append follow-up entry atomically via fn_append_intervention_follow_up RPC", async () => {
      let rpcNameCalled = "";
      let rpcArgsPassed: any = null;

      const mock = createMockSupabaseClient({}, {
        fn_append_intervention_follow_up: (args) => {
          rpcNameCalled = "fn_append_intervention_follow_up";
          rpcArgsPassed = args;
          return {
            data: {
              id: "inv-001",
              institution_id: institutionId,
              status: args.p_new_status || "OPEN",
              follow_ups: [
                {
                  id: "fu-1",
                  date: "2026-10-01T10:00:00Z",
                  observations: "Initial discussion with student regarding attendance.",
                  actionTaken: "Informed parents and assigned peer mentor.",
                },
                args.p_follow_up,
              ],
              next_follow_up_date: args.p_next_follow_up_date,
              created_at: new Date(),
              updated_at: new Date(),
              session_date: new Date(),
            },
            error: null,
          };
        },
      });

      setSupabaseClientForTesting(mock as any);
      const updated = await SupabaseRepository.addFollowUpEntry(
        "inv-001",
        {
          id: "fu-2",
          date: new Date("2026-10-15T10:00:00Z"),
          actorId: "usr-fac-01",
          actorName: "Prof. Mentor",
          actorRole: "MENTOR",
          observations: "Second checkpoint: attendance improved from 68% to 76%.",
          actionTaken: "Pleased with progress; continue monitoring.",
          nextFollowUpDate: new Date("2026-11-01T10:00:00Z"),
        },
        institutionId
      );

      assert.equal(rpcNameCalled, "fn_append_intervention_follow_up");
      assert.equal(rpcArgsPassed.p_intervention_id, "inv-001");
      assert.equal(rpcArgsPassed.p_institution_id, institutionId);
      assert.equal(rpcArgsPassed.p_follow_up.id, "fu-2");
      assert.equal(updated.followUps.length, 2);
      assert.equal(updated.followUps[0].id, "fu-1");
      assert.equal(updated.followUps[1].id, "fu-2");
      assert.ok(rpcArgsPassed.p_follow_up.nextFollowUpDate);
    });

    it("should update intervention outcome and set status to COMPLETED", async () => {
      let updatedRow: any = null;

      const mock = createMockSupabaseClient({
        interventions: (op, state) => {
          if (op === "update") {
            updatedRow = state.dataToUpdate;
            return {
              data: {
                id: "inv-001",
                institution_id: institutionId,
                status: "COMPLETED",
                final_outcome: updatedRow.final_outcome,
                outcome_summary: updatedRow.outcome_summary,
                completed_by: updatedRow.completed_by,
                completion_notes: updatedRow.completion_notes,
                completed_at: updatedRow.completed_at,
                created_at: new Date(),
                updated_at: new Date(),
                session_date: new Date(),
              },
            };
          }
        },
      });

      setSupabaseClientForTesting(mock as any);
      const completed = await SupabaseRepository.updateInterventionOutcome(
        "inv-001",
        {
          finalOutcome: "RESOLVED_SUCCESSFULLY",
          outcomeSummary: "Student cleared all continuous assessments and reached 82% attendance.",
          completedBy: "Prof. Mentor",
          completionNotes: "Case closed.",
        },
        institutionId
      );

      assert.equal(completed.status, "COMPLETED");
      assert.equal(completed.finalOutcome, "RESOLVED_SUCCESSFULLY");
      assert.equal(updatedRow.status, "COMPLETED");
      assert.ok(updatedRow.completed_at);
    });
  });

  // ==========================================================================
  // 10. AUDIT LOGS & CONFIGURATION
  // ==========================================================================
  describe("10. Audit Logs & System Configuration", () => {
    it("should record audit logs with ip address and actor details", async () => {
      let insertedLog: any = null;

      const mock = createMockSupabaseClient({
        audit_logs: (op, state) => {
          if (op === "insert") {
            insertedLog = state.dataToInsert;
            return { data: { id: "log-001" }, error: null };
          }
        },
      });

      setSupabaseClientForTesting(mock as any);
      await SupabaseRepository.recordAuditLog({
        institutionId,
        actorId: "usr-admin-01",
        actorEmail: "admin@mitadt.edu.in",
        actorRole: "INSTITUTION_ADMIN",
        action: "UPDATE_CLASS_TEACHER",
        resourceType: "CLASS",
        resourceId: "CS-Y1-A",
        details: { previousTeacher: "None", newTeacher: "Prof. Turing" },
        ipAddress: "192.168.1.10",
        userAgent: "Mozilla/5.0",
      });

      assert.equal(insertedLog.action, "UPDATE_CLASS_TEACHER");
      assert.equal(insertedLog.ip_address, "192.168.1.10");
      assert.equal(insertedLog.resource_id, "CS-Y1-A");
    });

    it("should query audit logs with pagination and filters", async () => {
      const mock = createMockSupabaseClient({
        audit_logs: (_op, state) => {
          return {
            count: 15,
            data: [
              {
                id: "log-01",
                institution_id: institutionId,
                actor_id: "usr-01",
                actor_email: "admin@mitadt.edu.in",
                actor_role: "INSTITUTION_ADMIN",
                action: "EXPORT_REPORTS",
                resource_type: "REPORT",
                created_at: new Date(),
              },
            ],
          };
        },
      });

      setSupabaseClientForTesting(mock as any);
      const result = await SupabaseRepository.queryAuditLogs({
        institutionId,
        actorEmail: "admin@mitadt.edu.in",
        limit: 10,
        page: 1,
      });

      assert.equal(result.data.length, 1);
      assert.equal(result.data[0].action, "EXPORT_REPORTS");
      assert.equal(result.pagination.total, 15);
    });
  });

  // ==========================================================================
  // 11. ERP CONFIGURATION & SYNCHRONIZATION LOGS (TABLES 12 & 13)
  // ==========================================================================
  describe("11. ERP Configuration & Synchronization Logs", () => {
    it("should get and upsert institution ERP config with provider settings", async () => {
      let upsertedRow: any = null;

      const mock = createMockSupabaseClient({
        institution_erp_configs: (op, state) => {
          if (op === "select") {
            return {
              data: {
                id: "erp-cfg-01",
                institution_id: institutionId,
                provider: "SAP",
                api_endpoint: "https://erp.mitadt.edu.in/api/v2",
                auth_type: "API_KEY",
                sync_frequency: "HOURLY",
                sync_status: "IDLE",
                is_enabled: true,
                created_at: new Date(),
                updated_at: new Date(),
              },
            };
          }
          if (op === "upsert") {
            upsertedRow = state.dataToUpsert;
            return {
              data: {
                id: "erp-cfg-01",
                ...upsertedRow,
                created_at: new Date(),
                updated_at: new Date(),
              },
            };
          }
        },
      });

      setSupabaseClientForTesting(mock as any);

      const config = await SupabaseRepository.getInstitutionERPConfig(institutionId);
      assert.ok(config);
      assert.equal(config.provider, "SAP");
      assert.equal(config.syncFrequency, "HOURLY");

      const saved = await SupabaseRepository.upsertInstitutionERPConfig({
        institutionId,
        provider: "SAP",
        apiEndpoint: "https://erp.mitadt.edu.in/api/v2",
        authType: "API_KEY",
        syncFrequency: "DAILY",
        isEnabled: true,
      });

      assert.equal(saved.syncFrequency, "DAILY");
      assert.equal(upsertedRow.sync_frequency, "DAILY");
    });

    it("should record ERP sync log and list logs", async () => {
      let insertedSyncLog: any = null;

      const mock = createMockSupabaseClient({
        erp_sync_logs: (op, state) => {
          if (op === "insert") {
            insertedSyncLog = state.dataToInsert;
            return {
              data: {
                id: "sync-log-001",
                ...insertedSyncLog,
                created_at: new Date(),
              },
            };
          }
          if (op === "select") {
            return {
              data: [
                {
                  id: "sync-log-001",
                  institution_id: institutionId,
                  trigger_type: "MANUAL",
                  status: "SUCCESS",
                  records_processed: 960,
                  records_created: 0,
                  records_updated: 960,
                  records_failed: 0,
                  created_at: new Date(),
                },
              ],
            };
          }
        },
      });

      setSupabaseClientForTesting(mock as any);

      const logged = await SupabaseRepository.recordERPSyncLog({
        institutionId,
        triggerType: "MANUAL",
        status: "SUCCESS",
        recordsProcessed: 960,
        recordsCreated: 0,
        recordsUpdated: 960,
        recordsFailed: 0,
      });

      assert.equal(logged.recordsProcessed, 960);
      assert.equal(insertedSyncLog.trigger_type, "MANUAL");

      const listResult = await SupabaseRepository.listERPSyncLogs(institutionId, 10);
      assert.equal(listResult.length, 1);
      assert.equal(listResult[0].status, "SUCCESS");
    });
  });
});
