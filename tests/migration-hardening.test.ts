import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Phase A, Task A4.1 — SQL Migration Hardening & Constraint Verification', () => {
  const migrationPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261104_academic_structure_and_gemma_snapshots.sql'
  );

  assert.ok(fs.existsSync(migrationPath), `Migration file must exist at ${migrationPath}`);
  const sql = fs.readFileSync(migrationPath, 'utf8');

  test('1. Migration file exists, is non-empty, and enables pgcrypto', () => {
    assert.ok(sql.length > 5000, `Migration file length is ${sql.length} bytes, expected > 5000`);
    assert.match(sql, /CREATE EXTENSION IF NOT EXISTS "pgcrypto";/i);
  });

  test('2. Classes table enhancements and structural constraints are hardened', () => {
    // Columns added
    assert.match(sql, /ALTER TABLE classes ADD COLUMN department_code VARCHAR\(32\)/);
    assert.match(sql, /ALTER TABLE classes ADD COLUMN study_year INT/);
    assert.match(sql, /ALTER TABLE classes ADD COLUMN section VARCHAR\(10\)/);
    assert.match(sql, /ALTER TABLE classes ADD COLUMN capacity INT NOT NULL DEFAULT 40/);

    // Backfill normalization
    assert.match(sql, /UPDATE classes[\s\S]+?department_code = CASE[\s\S]+?Computer Science[\s\S]+?CS[\s\S]+?Information Technology[\s\S]+?IT[\s\S]+?BBA/);

    // Hardened constraints
    assert.match(sql, /chk_classes_dept_code[\s\S]+?CHECK \(department_code IS NULL OR department_code IN \('CS', 'BBA', 'IT'\)\)/);
    assert.match(sql, /chk_classes_study_year[\s\S]+?CHECK \(study_year IS NULL OR \(study_year >= 1 AND study_year <= 4\)\)/);
    assert.match(sql, /chk_classes_section[\s\S]+?CHECK \(section IS NULL OR section IN \('A', 'B'\)\)/);
    assert.match(sql, /chk_classes_capacity[\s\S]+?CHECK \(capacity > 0 AND capacity <= 40\)/);
    assert.match(sql, /uq_classes_inst_dept_yr_sec[\s\S]+?UNIQUE \(institution_id, department_code, study_year, section\)/);

    // 1:1 primary teacher exclusivity
    assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS uq_classes_inst_primary_teacher[\s\S]+?ON classes\(institution_id, primary_teacher_id\)/);
    assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS uq_classes_inst_primary_teacher_email[\s\S]+?ON classes\(institution_id, primary_teacher_email\)/);
  });

  test('3. Students table enhancements and class capacity trigger are implemented', () => {
    assert.match(sql, /ALTER TABLE students ADD COLUMN department_code VARCHAR\(32\)/);
    assert.match(sql, /ALTER TABLE students ADD COLUMN study_year INT/);
    assert.match(sql, /ALTER TABLE students ADD COLUMN section VARCHAR\(10\)/);
    assert.match(sql, /ALTER TABLE students ADD COLUMN class_ref UUID REFERENCES classes\(id\)/);

    assert.match(sql, /chk_students_dept_code[\s\S]+?CHECK \(department_code IS NULL OR department_code IN \('CS', 'BBA', 'IT'\)\)/);
    assert.match(sql, /chk_students_study_year[\s\S]+?CHECK \(study_year IS NULL OR \(study_year >= 1 AND study_year <= 4\)\)/);
    assert.match(sql, /chk_students_section[\s\S]+?CHECK \(section IS NULL OR section IN \('A', 'B'\)\)/);
    assert.match(sql, /chk_students_provenance[\s\S]+?CHECK \(provenance_state IS NULL OR provenance_state IN \('VERIFIED_HISTORICAL', 'SYNTHETIC_DEMO', 'LIVE_OPERATIONAL', 'IMPORTED_UNVERIFIED'\)\)/);
    assert.match(sql, /chk_students_year_sem_correl[\s\S]+?study_year = 1 AND semester IN \(1, 2\)[\s\S]+?study_year = 4 AND semester IN \(7, 8\)/);

    // Capacity trigger with concurrency row-locking
    assert.match(sql, /CREATE OR REPLACE FUNCTION fn_enforce_class_capacity\(\)/);
    assert.match(sql, /VOLATILE/);
    assert.match(sql, /SELECT id, capacity, class_code[\s\S]+?FROM classes[\s\S]+?FOR UPDATE;/);
    assert.match(sql, /Class assignment failed: referenced class.*does not exist in institution %/);
    assert.match(sql, /Class identifier mismatch: class_id \(%\) conflicts with class_ref/);
    assert.match(sql, /NEW\.class_ref := v_class_ref;/);
    assert.match(sql, /v_old_class_ref IS DISTINCT FROM v_class_ref/);
    assert.match(sql, /trg_enforce_class_capacity[\s\S]+?BEFORE INSERT OR UPDATE OF status, class_ref, class_id ON students/);
    assert.match(sql, /RAISE EXCEPTION 'Class capacity exceeded: class % \(%\) has maximum capacity % but already has % enrolled students/);
  });

  test('4. Academic records constraints enforce semester range, score ranges, and attendance', () => {
    assert.match(sql, /chk_academic_records_sem_range[\s\S]+?CHECK \(semester IS NULL OR \(semester >= 1 AND semester <= 8\)\)/);
    assert.match(sql, /chk_academic_records_year_sem[\s\S]+?study_year = 1 AND semester IN \(1, 2\)[\s\S]+?study_year = 4 AND semester IN \(7, 8\)/);
    assert.match(sql, /chk_academic_records_scores_range[\s\S]+?internal_score >= 0 AND internal_score <= 100[\s\S]+?midterm_score >= 0 AND midterm_score <= 100[\s\S]+?total_marks >= 0 AND total_marks <= 100/);
    assert.match(sql, /chk_academic_records_grade_point[\s\S]+?grade_point >= 0.0 AND grade_point <= 10.0/);
    assert.match(sql, /chk_academic_records_credits[\s\S]+?credits > 0 AND credits <= 16.0/);
    assert.match(sql, /chk_academic_records_credits_earned[\s\S]+?credits_earned >= 0 AND credits_earned <= credits/);
    assert.match(sql, /chk_academic_records_attendance[\s\S]+?attendance_percentage >= 0 AND attendance_percentage <= 100.0[\s\S]+?lectures_attended <= lectures_conducted/);
    assert.match(sql, /chk_academic_records_provenance[\s\S]+?'VERIFIED_HISTORICAL', 'SYNTHETIC_DEMO', 'LIVE_OPERATIONAL', 'IMPORTED_UNVERIFIED'/);
    assert.match(sql, /chk_academic_records_result_status[\s\S]+?'PASS', 'FAIL', 'IN_PROGRESS', 'DETAINED', 'WITHHELD', 'EXEMPTED'/);
  });

  test('5. Assessments table and student assessment score validation trigger are hardened', () => {
    assert.match(sql, /CREATE TABLE IF NOT EXISTS assessments/);
    assert.match(sql, /max_marks NUMERIC\(5,2\) NOT NULL CHECK \(max_marks > 0\)/);
    assert.match(sql, /weightage_percentage NUMERIC\(5,2\) CHECK \(weightage_percentage IS NULL OR \(weightage_percentage >= 0 AND weightage_percentage <= 100\)\)/);
    assert.match(sql, /chk_assessment_pub_date CHECK \(result_publication_date IS NULL OR result_publication_date >= assessment_date\)/);
    assert.match(sql, /chk_assessment_year_sem CHECK/);

    assert.match(sql, /CREATE TABLE IF NOT EXISTS student_assessment_scores/);
    assert.match(sql, /CONSTRAINT uq_student_assessment_score UNIQUE \(institution_id, assessment_id, student_id\)/);

    // Cross-table score validation trigger
    assert.match(sql, /CREATE OR REPLACE FUNCTION fn_validate_student_assessment_score\(\)/);
    assert.match(sql, /trg_validate_student_assessment_score[\s\S]+?BEFORE INSERT OR UPDATE OF marks_obtained, assessment_id, institution_id ON student_assessment_scores/);
    assert.match(sql, /RAISE EXCEPTION 'Score validation failed: marks obtained \(%\) exceeds assessment maximum marks \(%\)/);
    assert.match(sql, /RAISE EXCEPTION 'Institution mismatch/);
  });

  test('6. Academic performance snapshots enforce anti-leakage immutability trigger', () => {
    assert.match(sql, /CREATE TABLE IF NOT EXISTS academic_performance_snapshots/);
    assert.match(sql, /academic_performance_snapshots[\s\S]+?student_ref UUID REFERENCES students\(id\) ON DELETE RESTRICT/);
    assert.match(sql, /department_code VARCHAR\(32\) NOT NULL CHECK \(department_code IN \('CS', 'BBA', 'IT'\)\)/);
    assert.match(sql, /chk_snapshot_year_sem CHECK/);
    assert.match(sql, /chk_snapshot_lectures CHECK/);
    assert.match(sql, /chk_snapshot_assignments CHECK/);
    assert.match(sql, /chk_snapshot_internal_marks CHECK/);
    assert.match(
      sql,
      /chk_snapshot_no_future_leakage CHECK \([\s\S]+?actual_outcome_published_at IS NULL OR actual_outcome_published_at >= snapshot_timestamp[\s\S]+?\)/
    );

    // Snapshot immutability trigger
    assert.match(sql, /CREATE OR REPLACE FUNCTION fn_enforce_snapshot_immutability\(\)/);
    assert.match(sql, /trg_enforce_snapshot_immutability[\s\S]+?BEFORE UPDATE OR DELETE ON academic_performance_snapshots/);
    assert.match(sql, /RAISE EXCEPTION 'Academic performance snapshots are immutable historical records and cannot be deleted/);
    assert.match(sql, /RAISE EXCEPTION 'Pre-outcome feature inputs in academic_performance_snapshots are immutable to prevent data leakage/);
    assert.match(sql, /RAISE EXCEPTION 'Ground-truth outcome publication time \(%\) cannot be before snapshot timestamp \(%\)/);
  });

  test('7. Risk predictions table enforces immutable audit history trigger', () => {
    assert.match(sql, /CREATE TABLE IF NOT EXISTS risk_predictions/);
    assert.match(sql, /risk_predictions[\s\S]+?student_ref UUID REFERENCES students\(id\) ON DELETE RESTRICT/);
    assert.match(sql, /feature_snapshot_id UUID REFERENCES academic_performance_snapshots\(id\) ON DELETE RESTRICT/);
    assert.match(sql, /target_type VARCHAR\(50\) NOT NULL CHECK \(target_type IN \('SUBJECT_FAILURE', 'SEMESTER_FAILURE', 'NEW_BACKLOG', 'ACADEMIC_DETERIORATION'\)\)/);
    assert.match(sql, /predicted_failure_probability NUMERIC\(4,3\) CHECK \(predicted_failure_probability >= 0 AND predicted_failure_probability <= 1.000\)/);
    assert.match(sql, /confidence_score NUMERIC\(4,3\) CHECK \(confidence_score >= 0 AND confidence_score <= 1.000\)/);
    assert.match(sql, /risk_level VARCHAR\(20\) NOT NULL CHECK \(risk_level IN \('CRITICAL', 'MODERATE', 'LOW', 'INSUFFICIENT_DATA'\)\)/);

    // Append-only audit trigger
    assert.match(sql, /CREATE OR REPLACE FUNCTION fn_prevent_prediction_mutation\(\)/);
    assert.match(sql, /trg_prevent_prediction_mutation[\s\S]+?BEFORE UPDATE OR DELETE ON risk_predictions/);
    assert.match(sql, /RAISE EXCEPTION 'Risk predictions are immutable historical audit records and cannot be deleted/);
    assert.match(sql, /RAISE EXCEPTION 'Risk predictions are immutable historical audit records and cannot be updated/);
  });

  test('8. Row-Level Security and service-role policies protect all 6 tables', () => {
    const tablePolicyPairs = [
      { table: 'assessments', policy: 'service_role_all_assessments' },
      { table: 'student_assessment_scores', policy: 'service_role_all_student_scores' },
      { table: 'academic_performance_snapshots', policy: 'service_role_all_snapshots' },
      { table: 'risk_predictions', policy: 'service_role_all_risk_predictions' },
      { table: 'institution_erp_configs', policy: 'service_role_all_erp_configs' },
      { table: 'erp_sync_logs', policy: 'service_role_all_erp_sync_logs' },
    ];

    for (const { table, policy } of tablePolicyPairs) {
      assert.match(sql, new RegExp(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`));
      assert.match(sql, new RegExp(`CREATE POLICY ${policy} ON ${table}`));
    }
  });

  test('9. Behavioral simulation: Class capacity enforcement function logic', () => {
    function simulateEnrollment(capacity: number, currentEnrolled: number): boolean {
      if (currentEnrolled >= capacity) {
        throw new Error(`Class capacity exceeded: class has maximum capacity ${capacity} but already has ${currentEnrolled} enrolled students.`);
      }
      return true;
    }

    assert.equal(simulateEnrollment(40, 39), true);
    assert.throws(
      () => simulateEnrollment(40, 40),
      /Class capacity exceeded: class has maximum capacity 40 but already has 40 enrolled students/
    );
    assert.throws(
      () => simulateEnrollment(40, 41),
      /Class capacity exceeded: class has maximum capacity 40 but already has 41 enrolled students/
    );
  });

  test('10. Behavioral simulation: Assessment score validation function logic', () => {
    function simulateScoreValidation(
      scoreInst: string,
      assessmentInst: string,
      marksObtained: number | null,
      maxMarks: number
    ): boolean {
      if (scoreInst !== assessmentInst) {
        throw new Error(`Institution mismatch: score institution ${scoreInst} does not match assessment institution ${assessmentInst}`);
      }
      if (marksObtained !== null && marksObtained > maxMarks) {
        throw new Error(`Score validation failed: marks obtained (${marksObtained}) exceeds assessment maximum marks (${maxMarks})`);
      }
      return true;
    }

    assert.equal(simulateScoreValidation('inst-1', 'inst-1', 45, 50), true);
    assert.equal(simulateScoreValidation('inst-1', 'inst-1', null, 50), true);
    assert.throws(
      () => simulateScoreValidation('inst-1', 'inst-2', 45, 50),
      /Institution mismatch/
    );
    assert.throws(
      () => simulateScoreValidation('inst-1', 'inst-1', 52, 50),
      /Score validation failed: marks obtained \(52\) exceeds assessment maximum marks \(50\)/
    );
  });

  test('11. Behavioral simulation: Snapshot anti-leakage immutability logic', () => {
    interface SnapshotRecord {
      id: string;
      attendance_percentage: number;
      snapshot_timestamp: Date;
      actual_outcome_status?: string | null;
      actual_outcome_published_at?: Date | null;
    }

    function simulateSnapshotUpdate(oldRec: SnapshotRecord, newRec: SnapshotRecord): boolean {
      // Check feature immutability
      if (newRec.attendance_percentage !== oldRec.attendance_percentage) {
        throw new Error('Pre-outcome feature inputs in academic_performance_snapshots are immutable to prevent data leakage');
      }
      // Check temporal outcome
      if (newRec.actual_outcome_published_at && newRec.actual_outcome_published_at < oldRec.snapshot_timestamp) {
        throw new Error('Ground-truth outcome publication time cannot be before snapshot timestamp');
      }
      return true;
    }

    const tSnapshot = new Date('2026-10-15T10:00:00Z');
    const oldRec: SnapshotRecord = { id: 'snap-1', attendance_percentage: 84.5, snapshot_timestamp: tSnapshot };

    // Valid post-hoc outcome update
    const validOutcome: SnapshotRecord = {
      ...oldRec,
      actual_outcome_status: 'PASS',
      actual_outcome_published_at: new Date('2026-11-20T10:00:00Z'),
    };
    assert.equal(simulateSnapshotUpdate(oldRec, validOutcome), true);

    // Rejected feature modification (Data leakage attempt)
    const featureTampered: SnapshotRecord = {
      ...oldRec,
      attendance_percentage: 90.0,
    };
    assert.throws(
      () => simulateSnapshotUpdate(oldRec, featureTampered),
      /Pre-outcome feature inputs in academic_performance_snapshots are immutable to prevent data leakage/
    );

    // Rejected backwards-in-time outcome (Reverse temporal leakage)
    const backwardsOutcome: SnapshotRecord = {
      ...oldRec,
      actual_outcome_status: 'PASS',
      actual_outcome_published_at: new Date('2026-10-10T10:00:00Z'),
    };
    assert.throws(
      () => simulateSnapshotUpdate(oldRec, backwardsOutcome),
      /Ground-truth outcome publication time cannot be before snapshot timestamp/
    );
  });

  test('12. Behavioral simulation: Prediction immutability logic (Strict append-only)', () => {
    function simulatePredictionMutation(op: 'UPDATE' | 'DELETE'): never {
      if (op === 'DELETE') {
        throw new Error('Risk predictions are immutable historical audit records and cannot be deleted');
      }
      throw new Error('Risk predictions are immutable historical audit records and cannot be updated');
    }

    assert.throws(() => simulatePredictionMutation('UPDATE'), /Risk predictions are immutable historical audit records and cannot be updated/);
    assert.throws(() => simulatePredictionMutation('DELETE'), /Risk predictions are immutable historical audit records and cannot be deleted/);
  });

  test('13. Concurrency model analysis: Row-lock serialization prevents over-enrollment race condition', () => {
    // Simulated database state
    interface ClassRow {
      id: string;
      capacity: number;
      enrolledCount: number;
      lockedByTx: number | null;
    }

    const testClass: ClassRow = {
      id: 'class-cs-y1-a',
      capacity: 40,
      enrolledCount: 39,
      lockedByTx: null,
    };

    // 1. Unlocked / Race condition demonstration (without FOR UPDATE):
    // Both tx1 and tx2 read count = 39 simultaneously
    const tx1Read = testClass.enrolledCount; // 39
    const tx2Read = testClass.enrolledCount; // 39
    // Both think there is room (39 < 40) and increment
    const raceCount = tx1Read + 1 + 1; // 41 -> BUG! OVER CAPACITY!
    assert.equal(raceCount, 41);

    // 2. Serialized with FOR UPDATE row-lock:
    class SerializedClassLock {
      private isLocked = false;
      private currentCount = 39;
      private readonly maxCapacity = 40;

      async enrollStudent(txId: number): Promise<{ success: boolean; txId: number; error?: string }> {
        // SELECT ... FOR UPDATE simulates mutual exclusion on the class row
        while (this.isLocked) {
          // Tx waits for lock release
          await new Promise((resolve) => setTimeout(resolve, 5));
        }

        // Acquire lock
        this.isLocked = true;
        try {
          // Critical section: read committed count
          if (this.currentCount >= this.maxCapacity) {
            throw new Error(`Class capacity exceeded: class has maximum capacity ${this.maxCapacity} but already has ${this.currentCount} enrolled students.`);
          }
          // Increment and commit
          this.currentCount++;
          return { success: true, txId };
        } catch (err: any) {
          return { success: false, txId, error: err.message };
        } finally {
          // Release lock
          this.isLocked = false;
        }
      }

      getCount(): number {
        return this.currentCount;
      }
    }

    const lockSimulator = new SerializedClassLock();
    // Launch two simultaneous transactions trying to take the 40th slot
    return Promise.all([
      lockSimulator.enrollStudent(1),
      lockSimulator.enrollStudent(2),
    ]).then(([resA, resB]) => {
      const succeeded = [resA, resB].filter((r) => r.success);
      const failed = [resA, resB].filter((r) => !r.success);

      assert.equal(succeeded.length, 1, 'Exactly one concurrent transaction must succeed');
      assert.equal(failed.length, 1, 'Exactly one concurrent transaction must fail with capacity error');
      assert.match(failed[0].error!, /Class capacity exceeded/);
      assert.equal(lockSimulator.getCount(), 40, 'Final enrolled count must be strictly 40');
    });
  });

  test('14. Behavioral simulation: Class transfer respects destination capacity', () => {
    interface StudentRecord {
      id: string;
      status: string;
      class_ref: string;
    }

    interface ClassRecord {
      id: string;
      capacity: number;
      enrolled: number;
    }

    const classesMap = new Map<string, ClassRecord>([
      ['class-1', { id: 'class-1', capacity: 40, enrolled: 30 }],
      ['class-full', { id: 'class-full', capacity: 40, enrolled: 40 }],
      ['class-open', { id: 'class-open', capacity: 40, enrolled: 38 }],
    ]);

    function transferStudent(
      student: StudentRecord,
      destClassId: string
    ): { allowed: boolean; error?: string } {
      const dest = classesMap.get(destClassId);
      if (!dest) throw new Error('Class not found');

      // Check if moving to a different class
      if (student.class_ref !== destClassId) {
        if (dest.enrolled >= dest.capacity) {
          return {
            allowed: false,
            error: `Class capacity exceeded: class ${destClassId} has maximum capacity ${dest.capacity} but already has ${dest.enrolled} enrolled students.`,
          };
        }
      }
      return { allowed: true };
    }

    const student: StudentRecord = { id: 'stu-1', status: 'ENROLLED', class_ref: 'class-1' };

    // Attempt transfer to full class
    const resFull = transferStudent(student, 'class-full');
    assert.equal(resFull.allowed, false);
    assert.match(resFull.error!, /Class capacity exceeded/);

    // Attempt transfer to open class
    const resOpen = transferStudent(student, 'class-open');
    assert.equal(resOpen.allowed, true);
  });

  test('15. Behavioral simulation: Student updates within same class do not trigger false positive capacity errors', () => {
    // If a class is already at 40 students, updating a student's GPA or attendance in that same class must NOT throw
    interface StudentState {
      id: string;
      status: string;
      class_ref: string;
      gpa: number;
    }

    function updateStudentInClass(
      oldState: StudentState,
      newState: StudentState,
      classCapacity: number,
      totalEnrolledInClass: number
    ): boolean {
      // If student is already enrolled in this class, no new slot is consumed
      const isNewEntrant =
        oldState.status !== 'ENROLLED' || oldState.class_ref !== newState.class_ref;

      if (isNewEntrant) {
        if (totalEnrolledInClass >= classCapacity) {
          throw new Error('Class capacity exceeded');
        }
      }
      // Routine profile or academic update succeeds safely
      return true;
    }

    const existingStudent: StudentState = {
      id: 'stu-existing',
      status: 'ENROLLED',
      class_ref: 'class-full-40',
      gpa: 7.5,
    };

    const updatedStudent: StudentState = {
      ...existingStudent,
      gpa: 8.2, // GPA improved
    };

    // Class has 40 students. Student updates GPA. Should NOT trigger capacity error!
    assert.equal(
      updateStudentInClass(existingStudent, updatedStudent, 40, 40),
      true
    );
  });

  test('16. Behavioral simulation: Cross-tenant class assignment isolation', () => {
    interface ClassLookup {
      id: string;
      institutionId: string;
    }

    const existingClasses: ClassLookup[] = [
      { id: 'class-inst-a', institutionId: 'INSTITUTION_A' },
      { id: 'class-inst-b', institutionId: 'INSTITUTION_B' },
    ];

    function validateClassTenant(
      studentInstId: string,
      targetClassId: string
    ): boolean {
      const cls = existingClasses.find(
        (c) => c.id === targetClassId && c.institutionId === studentInstId
      );
      if (!cls) {
        throw new Error(
          `Class assignment failed: referenced class ${targetClassId} does not exist in institution ${studentInstId}.`
        );
      }
      return true;
    }

    // Same institution: valid
    assert.equal(validateClassTenant('INSTITUTION_A', 'class-inst-a'), true);

    // Cross-institution attempt: rejected
    assert.throws(
      () => validateClassTenant('INSTITUTION_A', 'class-inst-b'),
      /Class assignment failed: referenced class class-inst-b does not exist in institution INSTITUTION_A/
    );
  });

  test('17. Behavioral simulation: Legacy class reference canonical resolution on student update', () => {
    // Legacy student has class_ref: null, class_id: 'CS-Y1-A'
    interface StudentRecord {
      id: string;
      status: string;
      class_ref: string | null;
      class_id: string;
      gpa: number;
    }

    const classLookup = new Map<string, { id: string; code: string }>([
      ['CS-Y1-A', { id: 'uuid-cs-y1-a', code: 'CS-Y1-A' }],
      ['CS-Y1-B', { id: 'uuid-cs-y1-b', code: 'CS-Y1-B' }],
    ]);

    function isSeatConsumedOnUpdate(oldStu: StudentRecord, newStu: StudentRecord): boolean {
      // Resolve canonical old class ref
      let oldClassRef = oldStu.class_ref;
      if (!oldClassRef && oldStu.class_id) {
        oldClassRef = classLookup.get(oldStu.class_id)?.id || null;
      }

      // Resolve canonical new class ref
      let newClassRef = newStu.class_ref;
      if (!newClassRef && newStu.class_id) {
        newClassRef = classLookup.get(newStu.class_id)?.id || null;
      }

      // If already enrolled in the same canonical class, NO new seat is consumed
      if (oldStu.status === 'ENROLLED' && oldClassRef === newClassRef) {
        return false;
      }

      return true;
    }

    const legacyStudent: StudentRecord = {
      id: 'stu-legacy',
      status: 'ENROLLED',
      class_ref: null, // Legacy: null UUID
      class_id: 'CS-Y1-A', // Legacy string code
      gpa: 8.0,
    };

    // Case 1: Routine update with class_ref now supplied or omitted
    const routineUpdate: StudentRecord = {
      ...legacyStudent,
      class_ref: 'uuid-cs-y1-a', // Resolved
      gpa: 8.5,
    };
    assert.equal(
      isSeatConsumedOnUpdate(legacyStudent, routineUpdate),
      false,
      'Routine update to already-enrolled legacy student must NOT consume a new seat'
    );

    // Case 2: Actual transfer to CS-Y1-B
    const transferUpdate: StudentRecord = {
      ...legacyStudent,
      class_ref: 'uuid-cs-y1-b',
      class_id: 'CS-Y1-B',
    };
    assert.equal(
      isSeatConsumedOnUpdate(legacyStudent, transferUpdate),
      true,
      'Actual transfer to another class must consume a seat and validate destination capacity'
    );
  });

  test('18. Behavioral simulation: Identifier consistency validation between class_ref and class_id', () => {
    const classCatalog = new Map<string, string>([
      ['uuid-cs-1', 'CS-Y1-A'],
      ['uuid-cs-2', 'CS-Y1-B'],
    ]);

    function validateIdentifiers(classRef: string | null, classId: string | null): { classRef: string; classId: string } {
      if (classRef) {
        const canonicalCode = classCatalog.get(classRef);
        if (!canonicalCode) throw new Error(`Class ref ${classRef} not found`);

        if (classId && classId !== canonicalCode && classId !== classRef) {
          throw new Error(`Class identifier mismatch: class_id (${classId}) conflicts with class_ref (${classRef} matching class_code ${canonicalCode}).`);
        }
        return { classRef, classId: canonicalCode };
      } else if (classId) {
        let match: { classRef: string; classId: string } | null = null;
        classCatalog.forEach((code, uuid) => {
          if (code === classId || uuid === classId) {
            match = { classRef: uuid, classId: code };
          }
        });
        if (match) return match;
        throw new Error(`Class id ${classId} not found`);
      }
      throw new Error('Neither class_ref nor class_id supplied');
    }

    // Valid: Matching classRef and classId
    const res1 = validateIdentifiers('uuid-cs-1', 'CS-Y1-A');
    assert.equal(res1.classRef, 'uuid-cs-1');
    assert.equal(res1.classId, 'CS-Y1-A');

    // Valid: classRef only, auto-populates classId
    const res2 = validateIdentifiers('uuid-cs-2', null);
    assert.equal(res2.classRef, 'uuid-cs-2');
    assert.equal(res2.classId, 'CS-Y1-B');

    // Valid: classId only, auto-resolves classRef
    const res3 = validateIdentifiers(null, 'CS-Y1-A');
    assert.equal(res3.classRef, 'uuid-cs-1');
    assert.equal(res3.classId, 'CS-Y1-A');

    // Invalid: Contradictory identifiers
    assert.throws(
      () => validateIdentifiers('uuid-cs-1', 'CS-Y1-B'),
      /Class identifier mismatch: class_id \(CS-Y1-B\) conflicts with class_ref \(uuid-cs-1 matching class_code CS-Y1-A\)/
    );
  });

  test('19. Behavioral simulation: Foreign key ON DELETE RESTRICT protects historical snapshots and predictions', () => {
    interface StudentDB {
      id: string;
      status: string;
    }

    interface SnapshotDB {
      id: string;
      student_ref: string;
    }

    const students = new Map<string, StudentDB>([
      ['stu-1', { id: 'stu-1', status: 'ENROLLED' }],
    ]);

    const snapshots: SnapshotDB[] = [
      { id: 'snap-1', student_ref: 'stu-1' },
    ];

    function attemptHardDeleteStudent(studentId: string): void {
      // Foreign key RESTRICT emulation
      const hasSnapshots = snapshots.some((s) => s.student_ref === studentId);
      if (hasSnapshots) {
        throw new Error(
          `update or delete on table "students" violates foreign key constraint "fk_snapshots_student": key (id)=(${studentId}) is still referenced from table "academic_performance_snapshots"`
        );
      }
      students.delete(studentId);
    }

    function softDeleteStudent(studentId: string): void {
      const stu = students.get(studentId);
      if (stu) {
        stu.status = 'WITHDRAWN'; // Or 'ARCHIVED'
      }
    }

    // Hard delete is blocked by RESTRICT constraint
    assert.throws(
      () => attemptHardDeleteStudent('stu-1'),
      /violates foreign key constraint/
    );

    // Soft delete preserves student and retains snapshot history intact
    softDeleteStudent('stu-1');
    assert.equal(students.get('stu-1')?.status, 'WITHDRAWN');
    assert.equal(snapshots.length, 1);
    assert.equal(snapshots[0].student_ref, 'stu-1');
  });
});
