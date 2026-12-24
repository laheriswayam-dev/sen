-- ============================================================================
-- EDU-INSIGHT PostgreSQL Schema Migration
-- Migration: 20261104_academic_structure_and_gemma_snapshots.sql
-- Target: Supabase PostgreSQL 15+
--
-- Supported Architecture:
-- 1. Institutional Academic Structure:
--    - 3 Departments: Computer Science (CS), Business Administration (BBA), Information Technology (IT)
--    - 4 Study Years (1-4) per department, 2 Sections (A and B) per year
--    - 24 Classes total with strict target capacity of 40 students per class (960 students total)
--    - 24 Class-Specific Faculty accounts with 1:1 primary teacher assignment exclusivity
-- 2. Complete Semester-Wise Academic History (Semesters 1-8 across Study Years 1-4)
--    - Score bounds [0, 100], grade point bounds [0, 10.0], credits [1, 16]
--    - Attendance bounds [0, 100%], lecture count integrity (attended <= conducted)
--    - Study-year and semester correlation checks
-- 3. Granular Assessment & Continuous Marks Tracking
--    - Course & class level assessments with positive max marks and publication timeline
--    - Cross-table marks validation trigger (marks_obtained <= assessments.max_marks)
-- 4. Immutable Pre-Outcome Academic Performance Snapshots (Anti-Leakage Design for Gemma 4)
--    - Complete input feature snapshot at designated checkpoint
--    - Anti-leakage database trigger (trg_enforce_snapshot_immutability) preventing mutation of inputs
--    - Post-hoc ground-truth outcomes strictly verified against snapshot timestamp
-- 5. Persistent Gemma 4 AI Risk Prediction History
--    - Immutable audit log trigger (trg_prevent_prediction_mutation)
--    - Bound checks on probabilities [0.000, 1.000] and confidence [0.000, 1.000]
-- 6. Strict Data Trust Provenance
--    - Mandatory classification: VERIFIED_HISTORICAL, SYNTHETIC_DEMO, LIVE_OPERATIONAL, IMPORTED_UNVERIFIED
-- 7. Class Capacity Enforcement Trigger (trg_enforce_class_capacity)
-- 8. Row-Level Security (RLS) & Multi-Tenant Isolation
-- ============================================================================

-- Enable pgcrypto if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. CLASSES TABLE ENHANCEMENTS & STRUCTURAL HARDENING
-- ============================================================================

-- A. Add columns for normalized department_code, study_year, section, and capacity
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'classes' AND column_name = 'department_code') THEN
    ALTER TABLE classes ADD COLUMN department_code VARCHAR(32);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'classes' AND column_name = 'study_year') THEN
    ALTER TABLE classes ADD COLUMN study_year INT;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'classes' AND column_name = 'section') THEN
    ALTER TABLE classes ADD COLUMN section VARCHAR(10);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'classes' AND column_name = 'capacity') THEN
    ALTER TABLE classes ADD COLUMN capacity INT NOT NULL DEFAULT 40;
  END IF;
END $$;

-- B. Backfill existing classes data before hardening constraints
UPDATE classes
SET 
  department_code = CASE
    WHEN department ILIKE '%Computer Science%' OR department ILIKE '%CS%' THEN 'CS'
    WHEN department ILIKE '%Information Technology%' OR department ILIKE '%IT%' THEN 'IT'
    WHEN department ILIKE '%Business%' OR department ILIKE '%BBA%' THEN 'BBA'
    ELSE 'CS'
  END,
  study_year = CASE
    WHEN academic_year = 'FY' OR academic_year = '1' THEN 1
    WHEN academic_year = 'SY' OR academic_year = '2' THEN 2
    WHEN academic_year = 'TY' OR academic_year = '3' THEN 3
    WHEN academic_year = 'LY' OR academic_year = 'Final Year' OR academic_year = '4' THEN 4
    ELSE 1
  END,
  section = CASE
    WHEN division = '1' THEN 'A'
    WHEN division = '2' THEN 'B'
    WHEN division IN ('A', 'B') THEN division
    ELSE 'A'
  END,
  capacity = 40
WHERE department_code IS NULL OR study_year IS NULL OR section IS NULL OR capacity IS NULL OR capacity > 40;

-- C. Apply CHECK constraints on classes
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_classes_dept_code') THEN
    ALTER TABLE classes ADD CONSTRAINT chk_classes_dept_code
      CHECK (department_code IS NULL OR department_code IN ('CS', 'BBA', 'IT'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_classes_study_year') THEN
    ALTER TABLE classes ADD CONSTRAINT chk_classes_study_year
      CHECK (study_year IS NULL OR (study_year >= 1 AND study_year <= 4));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_classes_section') THEN
    ALTER TABLE classes ADD CONSTRAINT chk_classes_section
      CHECK (section IS NULL OR section IN ('A', 'B'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_classes_capacity') THEN
    ALTER TABLE classes ADD CONSTRAINT chk_classes_capacity
      CHECK (capacity > 0 AND capacity <= 40);
  END IF;

  -- Unique class per department, study_year, and section within an institution
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_classes_inst_dept_yr_sec') THEN
    ALTER TABLE classes ADD CONSTRAINT uq_classes_inst_dept_yr_sec
      UNIQUE (institution_id, department_code, study_year, section);
  END IF;
END $$;

-- D. Indexes and 1:1 primary teacher exclusivity
CREATE INDEX IF NOT EXISTS idx_classes_inst_deptcode_yr_sec ON classes(institution_id, department_code, study_year, section);

-- Ensure a primary teacher cannot be assigned to more than one class within the institution
CREATE UNIQUE INDEX IF NOT EXISTS uq_classes_inst_primary_teacher 
  ON classes(institution_id, primary_teacher_id) 
  WHERE primary_teacher_id IS NOT NULL AND primary_teacher_id != '';

CREATE UNIQUE INDEX IF NOT EXISTS uq_classes_inst_primary_teacher_email 
  ON classes(institution_id, primary_teacher_email) 
  WHERE primary_teacher_email IS NOT NULL AND primary_teacher_email != '';


-- ============================================================================
-- 2. STUDENTS TABLE ENHANCEMENTS & ENROLLMENT CAPACITY HARDENING
-- ============================================================================

-- A. Add columns for department_code, study_year, section, class_ref
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'department_code') THEN
    ALTER TABLE students ADD COLUMN department_code VARCHAR(32);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'study_year') THEN
    ALTER TABLE students ADD COLUMN study_year INT;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'section') THEN
    ALTER TABLE students ADD COLUMN section VARCHAR(10);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'class_ref') THEN
    ALTER TABLE students ADD COLUMN class_ref UUID REFERENCES classes(id) ON DELETE SET NULL;
  END IF;
END $$;

-- B. Apply CHECK constraints on students
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_students_dept_code') THEN
    ALTER TABLE students ADD CONSTRAINT chk_students_dept_code
      CHECK (department_code IS NULL OR department_code IN ('CS', 'BBA', 'IT'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_students_study_year') THEN
    ALTER TABLE students ADD CONSTRAINT chk_students_study_year
      CHECK (study_year IS NULL OR (study_year >= 1 AND study_year <= 4));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_students_section') THEN
    ALTER TABLE students ADD CONSTRAINT chk_students_section
      CHECK (section IS NULL OR section IN ('A', 'B'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_students_provenance') THEN
    ALTER TABLE students ADD CONSTRAINT chk_students_provenance
      CHECK (provenance_state IS NULL OR provenance_state IN ('VERIFIED_HISTORICAL', 'SYNTHETIC_DEMO', 'LIVE_OPERATIONAL', 'IMPORTED_UNVERIFIED'));
  END IF;

  -- Correlation check: Study Year vs Semester (Year 1 = Sem 1-2, Year 2 = Sem 3-4, Year 3 = Sem 5-6, Year 4 = Sem 7-8)
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_students_year_sem_correl') THEN
    ALTER TABLE students ADD CONSTRAINT chk_students_year_sem_correl
      CHECK (
        study_year IS NULL OR semester IS NULL OR
        (study_year = 1 AND semester IN (1, 2)) OR
        (study_year = 2 AND semester IN (3, 4)) OR
        (study_year = 3 AND semester IN (5, 6)) OR
        (study_year = 4 AND semester IN (7, 8))
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_students_inst_class_ref ON students(institution_id, class_ref);
CREATE INDEX IF NOT EXISTS idx_students_inst_deptcode_yr ON students(institution_id, department_code, study_year);

-- C. Trigger: Enforce maximum enrolled capacity per class (Target capacity = 40)
-- Concurrency Hardened: Serializes enrollment attempts using SELECT ... FOR UPDATE on the parent class row
-- Volatile Trigger Function with Canonical Class Resolution & Legacy Reference Parity
CREATE OR REPLACE FUNCTION fn_enforce_class_capacity()
RETURNS TRIGGER 
VOLATILE
LANGUAGE plpgsql AS $$
DECLARE
  v_capacity INT;
  v_enrolled_count INT;
  v_class_ref UUID;
  v_class_code VARCHAR(64);
  v_old_class_ref UUID;
  v_is_new_enrollment BOOLEAN := FALSE;
BEGIN
  -- Only execute capacity enforcement for enrolled students with an assigned class
  IF NEW.status = 'ENROLLED' AND (NEW.class_ref IS NOT NULL OR (NEW.class_id IS NOT NULL AND NEW.class_id <> '')) THEN

    -- Concurrency & Serialization: Lock destination class row via FOR UPDATE
    -- Handle canonical UUID vs legacy class_id and verify cross-attribute consistency
    IF NEW.class_ref IS NOT NULL THEN
      -- Resolve and lock by canonical class_ref UUID
      SELECT id, capacity, class_code 
      INTO v_class_ref, v_capacity, v_class_code
      FROM classes
      WHERE institution_id = NEW.institution_id 
        AND id = NEW.class_ref
      FOR UPDATE;

      IF v_class_ref IS NULL THEN
        RAISE EXCEPTION 'Class assignment failed: referenced class_ref % does not exist in institution %.',
          NEW.class_ref, NEW.institution_id;
      END IF;

      -- Validate identifier consistency if class_id string was also supplied
      IF NEW.class_id IS NOT NULL AND NEW.class_id <> '' AND NEW.class_id <> v_class_code AND NEW.class_id <> v_class_ref::text THEN
        RAISE EXCEPTION 'Class identifier mismatch: class_id (%) conflicts with class_ref (% matching class_code %).',
          NEW.class_id, NEW.class_ref, v_class_code;
      END IF;

      -- Auto-synchronize canonical class_code
      NEW.class_id := v_class_code;

    ELSE
      -- Resolve and lock by legacy class_id (class_code or UUID text)
      SELECT id, capacity, class_code 
      INTO v_class_ref, v_capacity, v_class_code
      FROM classes
      WHERE institution_id = NEW.institution_id 
        AND (class_code = NEW.class_id OR id::text = NEW.class_id)
      FOR UPDATE;

      IF v_class_ref IS NULL THEN
        RAISE EXCEPTION 'Class assignment failed: referenced class_id % does not exist in institution %.',
          NEW.class_id, NEW.institution_id;
      END IF;

      -- Auto-synchronize canonical UUID and class_code
      NEW.class_ref := v_class_ref;
      NEW.class_id := v_class_code;
    END IF;

    -- Evaluate whether this operation is a new enrollment requiring seat capacity validation:
    -- 1. INSERT of an actively enrolled student
    -- 2. Status change from non-ENROLLED to ENROLLED
    -- 3. Actual transfer to a different class (comparing canonical class references)
    IF TG_OP = 'INSERT' THEN
      v_is_new_enrollment := TRUE;
    ELSE -- TG_OP = 'UPDATE'
      IF OLD.status IS DISTINCT FROM 'ENROLLED' THEN
        v_is_new_enrollment := TRUE;
      ELSE
        -- Resolve canonical OLD class reference to handle legacy records where OLD.class_ref was NULL
        IF OLD.class_ref IS NOT NULL THEN
          v_old_class_ref := OLD.class_ref;
        ELSIF OLD.class_id IS NOT NULL AND OLD.class_id <> '' THEN
          SELECT id INTO v_old_class_ref
          FROM classes
          WHERE institution_id = OLD.institution_id
            AND (class_code = OLD.class_id OR id::text = OLD.class_id)
          LIMIT 1;
        ELSE
          v_old_class_ref := NULL;
        END IF;

        -- Seat is newly consumed ONLY if destination class differs from canonical old class
        v_is_new_enrollment := (v_old_class_ref IS DISTINCT FROM v_class_ref);
      END IF;
    END IF;

    -- Enforce capacity check if a new seat in destination class is being claimed
    IF v_is_new_enrollment AND v_capacity IS NOT NULL THEN
      -- Count currently enrolled students in this class (excluding this student on updates)
      SELECT COUNT(*) INTO v_enrolled_count
      FROM students
      WHERE status = 'ENROLLED'
        AND institution_id = NEW.institution_id
        AND (class_ref = v_class_ref OR (class_ref IS NULL AND class_id = v_class_code))
        AND (TG_OP = 'INSERT' OR id <> NEW.id);

      IF v_enrolled_count >= v_capacity THEN
        RAISE EXCEPTION 'Class capacity exceeded: class % (%) has maximum capacity % but already has % enrolled students.',
          v_class_code, v_class_ref, v_capacity, v_enrolled_count;
      END IF;
    END IF;

  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_class_capacity ON students;
CREATE TRIGGER trg_enforce_class_capacity
  BEFORE INSERT OR UPDATE OF status, class_ref, class_id ON students
  FOR EACH ROW
  EXECUTE FUNCTION fn_enforce_class_capacity();


-- ============================================================================
-- 3. ACADEMIC RECORDS TABLE ENHANCEMENTS & HISTORICAL PARITY HARDENING
-- ============================================================================

-- A. Add columns for class_id, class_ref, study_year, publication, verification
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'academic_records' AND column_name = 'class_id') THEN
    ALTER TABLE academic_records ADD COLUMN class_id VARCHAR(100);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'academic_records' AND column_name = 'class_ref') THEN
    ALTER TABLE academic_records ADD COLUMN class_ref UUID REFERENCES classes(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'academic_records' AND column_name = 'study_year') THEN
    ALTER TABLE academic_records ADD COLUMN study_year INT;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'academic_records' AND column_name = 'result_published_at') THEN
    ALTER TABLE academic_records ADD COLUMN result_published_at TIMESTAMPTZ;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'academic_records' AND column_name = 'verification_status') THEN
    ALTER TABLE academic_records ADD COLUMN verification_status VARCHAR(50) DEFAULT 'UNVERIFIED';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'academic_records' AND column_name = 'verified_at') THEN
    ALTER TABLE academic_records ADD COLUMN verified_at TIMESTAMPTZ;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'academic_records' AND column_name = 'verified_by') THEN
    ALTER TABLE academic_records ADD COLUMN verified_by VARCHAR(120);
  END IF;
END $$;

-- B. Apply CHECK constraints on academic_records
DO $$
BEGIN
  -- Semester range: strictly 1 to 8 for 4-year undergraduate programs
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_academic_records_sem_range') THEN
    ALTER TABLE academic_records ADD CONSTRAINT chk_academic_records_sem_range
      CHECK (semester IS NULL OR (semester >= 1 AND semester <= 8));
  END IF;

  -- Correlation between study_year and semester
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_academic_records_year_sem') THEN
    ALTER TABLE academic_records ADD CONSTRAINT chk_academic_records_year_sem
      CHECK (
        study_year IS NULL OR semester IS NULL OR
        (study_year = 1 AND semester IN (1, 2)) OR
        (study_year = 2 AND semester IN (3, 4)) OR
        (study_year = 3 AND semester IN (5, 6)) OR
        (study_year = 4 AND semester IN (7, 8))
      );
  END IF;

  -- Score range bounds [0, 100] (NULL permitted for in-progress terms)
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_academic_records_scores_range') THEN
    ALTER TABLE academic_records ADD CONSTRAINT chk_academic_records_scores_range
      CHECK (
        (internal_score IS NULL OR (internal_score >= 0 AND internal_score <= 100)) AND
        (midterm_score IS NULL OR (midterm_score >= 0 AND midterm_score <= 100)) AND
        (end_sem_score IS NULL OR (end_sem_score >= 0 AND end_sem_score <= 100)) AND
        (practical_score IS NULL OR (practical_score >= 0 AND practical_score <= 100)) AND
        (total_marks IS NULL OR (total_marks >= 0 AND total_marks <= 100))
      );
  END IF;

  -- Grade point range bounds [0.0, 10.0]
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_academic_records_grade_point') THEN
    ALTER TABLE academic_records ADD CONSTRAINT chk_academic_records_grade_point
      CHECK (grade_point IS NULL OR (grade_point >= 0.0 AND grade_point <= 10.0));
  END IF;

  -- Course credits range bounds (1 to 16 credits per course)
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_academic_records_credits') THEN
    ALTER TABLE academic_records ADD CONSTRAINT chk_academic_records_credits
      CHECK (credits > 0 AND credits <= 16.0);
  END IF;

  -- Credits earned bounds
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_academic_records_credits_earned') THEN
    ALTER TABLE academic_records ADD CONSTRAINT chk_academic_records_credits_earned
      CHECK (credits_earned IS NULL OR (credits_earned >= 0 AND credits_earned <= credits));
  END IF;

  -- Attendance percentage [0, 100] and lecture count coherence
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_academic_records_attendance') THEN
    ALTER TABLE academic_records ADD CONSTRAINT chk_academic_records_attendance
      CHECK (
        (attendance_percentage IS NULL OR (attendance_percentage >= 0 AND attendance_percentage <= 100.0)) AND
        (lectures_conducted IS NULL OR lectures_attended IS NULL OR (lectures_attended >= 0 AND lectures_conducted >= 0 AND lectures_attended <= lectures_conducted))
      );
  END IF;

  -- Provenance classification
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_academic_records_provenance') THEN
    ALTER TABLE academic_records ADD CONSTRAINT chk_academic_records_provenance
      CHECK (provenance_state IS NULL OR provenance_state IN ('VERIFIED_HISTORICAL', 'SYNTHETIC_DEMO', 'LIVE_OPERATIONAL', 'IMPORTED_UNVERIFIED'));
  END IF;

  -- Result status enumeration
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_academic_records_result_status') THEN
    ALTER TABLE academic_records ADD CONSTRAINT chk_academic_records_result_status
      CHECK (result_status IN ('PASS', 'FAIL', 'IN_PROGRESS', 'DETAINED', 'WITHHELD', 'EXEMPTED'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_academic_records_inst_class ON academic_records(institution_id, class_id);
CREATE INDEX IF NOT EXISTS idx_academic_records_inst_published ON academic_records(institution_id, result_published_at);


-- ============================================================================
-- 4. DETAILED ASSESSMENT TRACKING TABLES
-- ============================================================================

-- Table: assessments (Defines exam/assignment sessions at course & class level)
CREATE TABLE IF NOT EXISTS assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL,
  class_id VARCHAR(100),
  class_ref UUID REFERENCES classes(id) ON DELETE SET NULL,
  department_code VARCHAR(32) NOT NULL CHECK (department_code IN ('CS', 'BBA', 'IT')),
  academic_term VARCHAR(64) NOT NULL,
  study_year INT NOT NULL CHECK (study_year >= 1 AND study_year <= 4),
  semester INT NOT NULL CHECK (semester >= 1 AND semester <= 8),
  course_code VARCHAR(32) NOT NULL,
  course_name VARCHAR(255) NOT NULL,
  assessment_type VARCHAR(50) NOT NULL CHECK (assessment_type IN ('INTERNAL', 'MIDTERM', 'END_SEMESTER', 'PRACTICAL', 'ASSIGNMENT', 'QUIZ')),
  title VARCHAR(255) NOT NULL,
  max_marks NUMERIC(5,2) NOT NULL CHECK (max_marks > 0),
  weightage_percentage NUMERIC(5,2) CHECK (weightage_percentage IS NULL OR (weightage_percentage >= 0 AND weightage_percentage <= 100)),
  assessment_date DATE NOT NULL,
  result_publication_date TIMESTAMPTZ,
  provenance_state VARCHAR(50) NOT NULL DEFAULT 'LIVE_OPERATIONAL' CHECK (provenance_state IN ('VERIFIED_HISTORICAL', 'SYNTHETIC_DEMO', 'LIVE_OPERATIONAL', 'IMPORTED_UNVERIFIED')),
  created_by VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_assessment_pub_date CHECK (result_publication_date IS NULL OR result_publication_date >= assessment_date),
  CONSTRAINT chk_assessment_year_sem CHECK (
    (study_year = 1 AND semester IN (1, 2)) OR
    (study_year = 2 AND semester IN (3, 4)) OR
    (study_year = 3 AND semester IN (5, 6)) OR
    (study_year = 4 AND semester IN (7, 8))
  )
);

CREATE INDEX IF NOT EXISTS idx_assessments_inst_course ON assessments(institution_id, course_code, academic_term);
CREATE INDEX IF NOT EXISTS idx_assessments_inst_class ON assessments(institution_id, class_id, assessment_date);
CREATE INDEX IF NOT EXISTS idx_assessments_type ON assessments(institution_id, assessment_type);

-- Table: student_assessment_scores (Individual student marks per assessment)
CREATE TABLE IF NOT EXISTS student_assessment_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL,
  assessment_id UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  student_id VARCHAR(32) NOT NULL,
  student_ref UUID REFERENCES students(id) ON DELETE CASCADE,
  marks_obtained NUMERIC(5,2) CHECK (marks_obtained IS NULL OR marks_obtained >= 0),
  submission_status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED' CHECK (submission_status IN ('SUBMITTED', 'GRADED', 'ABSENT', 'EXCUSED', 'PENDING', 'LATE')),
  remarks TEXT,
  recorded_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_student_assessment_score UNIQUE (institution_id, assessment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_student_scores_inst_stu ON student_assessment_scores(institution_id, student_id);
CREATE INDEX IF NOT EXISTS idx_student_scores_assessment ON student_assessment_scores(assessment_id);

-- Trigger: Validate assessment score does not exceed parent assessment max_marks & institution matches
CREATE OR REPLACE FUNCTION fn_validate_student_assessment_score()
RETURNS TRIGGER AS $$
DECLARE
  v_max_marks NUMERIC(5,2);
  v_assessment_inst VARCHAR(64);
BEGIN
  SELECT max_marks, institution_id INTO v_max_marks, v_assessment_inst
  FROM assessments
  WHERE id = NEW.assessment_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referenced assessment % does not exist.', NEW.assessment_id;
  END IF;

  IF NEW.institution_id <> v_assessment_inst THEN
    RAISE EXCEPTION 'Institution mismatch: score institution % does not match assessment institution %.',
      NEW.institution_id, v_assessment_inst;
  END IF;

  IF NEW.marks_obtained IS NOT NULL AND NEW.marks_obtained > v_max_marks THEN
    RAISE EXCEPTION 'Score validation failed: marks obtained (%) exceeds assessment maximum marks (%) for assessment %.',
      NEW.marks_obtained, v_max_marks, NEW.assessment_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_student_assessment_score ON student_assessment_scores;
CREATE TRIGGER trg_validate_student_assessment_score
  BEFORE INSERT OR UPDATE OF marks_obtained, assessment_id, institution_id ON student_assessment_scores
  FOR EACH ROW
  EXECUTE FUNCTION fn_validate_student_assessment_score();


-- ============================================================================
-- 5. HISTORICAL ACADEMIC PERFORMANCE SNAPSHOTS (FOR GEMMA 4)
-- Anti-data leakage design: strictly immutable pre-outcome features
-- ============================================================================
CREATE TABLE IF NOT EXISTS academic_performance_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL,
  student_id VARCHAR(32) NOT NULL,
  student_ref UUID REFERENCES students(id) ON DELETE RESTRICT,
  class_id VARCHAR(100),
  class_ref UUID REFERENCES classes(id) ON DELETE SET NULL,
  department_code VARCHAR(32) NOT NULL CHECK (department_code IN ('CS', 'BBA', 'IT')),
  academic_term VARCHAR(64) NOT NULL,
  study_year INT NOT NULL CHECK (study_year >= 1 AND study_year <= 4),
  semester INT NOT NULL CHECK (semester >= 1 AND semester <= 8),
  subject_code VARCHAR(32), -- Nullable: populated if snapshot is course-specific, null if semester-wide
  snapshot_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  snapshot_checkpoint VARCHAR(50) NOT NULL DEFAULT 'PRE_MIDTERM' CHECK (snapshot_checkpoint IN ('DAY_30_ONBOARDING', 'PRE_MIDTERM', 'POST_MIDTERM', 'PRE_FINAL_EXAM', 'END_OF_TERM_AUDIT')),

  -- Pre-outcome features available AT snapshot_timestamp (Input Features for Gemma 4)
  attendance_percentage NUMERIC(5,2) CHECK (attendance_percentage IS NULL OR (attendance_percentage >= 0 AND attendance_percentage <= 100)),
  lectures_attended INT DEFAULT 0 CHECK (lectures_attended IS NULL OR lectures_attended >= 0),
  lectures_conducted INT DEFAULT 0 CHECK (lectures_conducted IS NULL OR lectures_conducted >= 0),
  internal_marks_available NUMERIC(5,2) CHECK (internal_marks_available IS NULL OR (internal_marks_available >= 0 AND internal_marks_available <= 100)),
  max_internal_marks_available NUMERIC(5,2) CHECK (max_internal_marks_available IS NULL OR (max_internal_marks_available > 0 AND max_internal_marks_available <= 100)),
  assignment_submission_rate NUMERIC(5,2) CHECK (assignment_submission_rate IS NULL OR (assignment_submission_rate >= 0 AND assignment_submission_rate <= 100)),
  assignments_completed INT DEFAULT 0 CHECK (assignments_completed IS NULL OR assignments_completed >= 0),
  total_assignments INT DEFAULT 0 CHECK (total_assignments IS NULL OR total_assignments >= 0),
  lms_activity_hours_per_week NUMERIC(5,2) DEFAULT 0 CHECK (lms_activity_hours_per_week IS NULL OR lms_activity_hours_per_week >= 0),
  previous_semester_sgpa NUMERIC(4,2) CHECK (previous_semester_sgpa IS NULL OR (previous_semester_sgpa >= 0 AND previous_semester_sgpa <= 10.0)),
  cumulative_cgpa NUMERIC(4,2) CHECK (cumulative_cgpa IS NULL OR (cumulative_cgpa >= 0 AND cumulative_cgpa <= 10.0)),
  active_backlogs_count INT DEFAULT 0 CHECK (active_backlogs_count IS NULL OR active_backlogs_count >= 0),
  data_completeness_score NUMERIC(3,2) NOT NULL DEFAULT 1.00 CHECK (data_completeness_score >= 0 AND data_completeness_score <= 1.00),
  feature_payload JSONB NOT NULL DEFAULT '{}'::jsonb,

  -- Provenance and Immutability Governance
  provenance_state VARCHAR(50) NOT NULL DEFAULT 'LIVE_OPERATIONAL' CHECK (provenance_state IN ('VERIFIED_HISTORICAL', 'SYNTHETIC_DEMO', 'LIVE_OPERATIONAL', 'IMPORTED_UNVERIFIED')),
  is_immutable BOOLEAN NOT NULL DEFAULT TRUE,
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- SEPARATE GROUND-TRUTH OUTCOME (Filled ONLY post-examination for model training & empirical validation)
  -- Data Leakage Invariant: actual_outcome_published_at MUST be >= snapshot_timestamp
  actual_outcome_status VARCHAR(30) CHECK (actual_outcome_status IN ('PASS', 'FAIL', 'DETAINED', 'WITHDRAWN', 'PENDING')),
  actual_final_grade VARCHAR(10),
  actual_total_marks NUMERIC(5,2) CHECK (actual_total_marks IS NULL OR (actual_total_marks >= 0 AND actual_total_marks <= 100)),
  actual_outcome_published_at TIMESTAMPTZ,
  outcome_recorded_at TIMESTAMPTZ,

  CONSTRAINT chk_snapshot_year_sem CHECK (
    (study_year = 1 AND semester IN (1, 2)) OR
    (study_year = 2 AND semester IN (3, 4)) OR
    (study_year = 3 AND semester IN (5, 6)) OR
    (study_year = 4 AND semester IN (7, 8))
  ),
  CONSTRAINT chk_snapshot_lectures CHECK (
    lectures_conducted IS NULL OR lectures_attended IS NULL OR lectures_attended <= lectures_conducted
  ),
  CONSTRAINT chk_snapshot_assignments CHECK (
    total_assignments IS NULL OR assignments_completed IS NULL OR assignments_completed <= total_assignments
  ),
  CONSTRAINT chk_snapshot_internal_marks CHECK (
    internal_marks_available IS NULL OR max_internal_marks_available IS NULL OR internal_marks_available <= max_internal_marks_available
  ),
  CONSTRAINT chk_snapshot_no_future_leakage CHECK (
    actual_outcome_published_at IS NULL OR actual_outcome_published_at >= snapshot_timestamp
  )
);

CREATE INDEX IF NOT EXISTS idx_snapshots_inst_stu_time ON academic_performance_snapshots(institution_id, student_id, snapshot_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_snapshots_inst_term_sem ON academic_performance_snapshots(institution_id, academic_term, semester);
CREATE INDEX IF NOT EXISTS idx_snapshots_checkpoint ON academic_performance_snapshots(institution_id, snapshot_checkpoint);
CREATE INDEX IF NOT EXISTS idx_snapshots_provenance ON academic_performance_snapshots(institution_id, provenance_state);

-- Trigger: Snapshot Immutability & Anti-Leakage Feature Protection
CREATE OR REPLACE FUNCTION fn_enforce_snapshot_immutability()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Academic performance snapshots are immutable historical records and cannot be deleted (Snapshot ID: %).', OLD.id;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Verify pre-outcome feature inputs are completely untouched
    IF (NEW.institution_id IS DISTINCT FROM OLD.institution_id) OR
       (NEW.student_id IS DISTINCT FROM OLD.student_id) OR
       (NEW.student_ref IS DISTINCT FROM OLD.student_ref) OR
       (NEW.class_id IS DISTINCT FROM OLD.class_id) OR
       (NEW.class_ref IS DISTINCT FROM OLD.class_ref) OR
       (NEW.department_code IS DISTINCT FROM OLD.department_code) OR
       (NEW.academic_term IS DISTINCT FROM OLD.academic_term) OR
       (NEW.study_year IS DISTINCT FROM OLD.study_year) OR
       (NEW.semester IS DISTINCT FROM OLD.semester) OR
       (NEW.subject_code IS DISTINCT FROM OLD.subject_code) OR
       (NEW.snapshot_timestamp IS DISTINCT FROM OLD.snapshot_timestamp) OR
       (NEW.snapshot_checkpoint IS DISTINCT FROM OLD.snapshot_checkpoint) OR
       (NEW.attendance_percentage IS DISTINCT FROM OLD.attendance_percentage) OR
       (NEW.lectures_attended IS DISTINCT FROM OLD.lectures_attended) OR
       (NEW.lectures_conducted IS DISTINCT FROM OLD.lectures_conducted) OR
       (NEW.internal_marks_available IS DISTINCT FROM OLD.internal_marks_available) OR
       (NEW.max_internal_marks_available IS DISTINCT FROM OLD.max_internal_marks_available) OR
       (NEW.assignment_submission_rate IS DISTINCT FROM OLD.assignment_submission_rate) OR
       (NEW.assignments_completed IS DISTINCT FROM OLD.assignments_completed) OR
       (NEW.total_assignments IS DISTINCT FROM OLD.total_assignments) OR
       (NEW.lms_activity_hours_per_week IS DISTINCT FROM OLD.lms_activity_hours_per_week) OR
       (NEW.previous_semester_sgpa IS DISTINCT FROM OLD.previous_semester_sgpa) OR
       (NEW.cumulative_cgpa IS DISTINCT FROM OLD.cumulative_cgpa) OR
       (NEW.active_backlogs_count IS DISTINCT FROM OLD.active_backlogs_count) OR
       (NEW.data_completeness_score IS DISTINCT FROM OLD.data_completeness_score) OR
       (NEW.feature_payload IS DISTINCT FROM OLD.feature_payload) OR
       (NEW.provenance_state IS DISTINCT FROM OLD.provenance_state) OR
       (NEW.created_at IS DISTINCT FROM OLD.created_at) THEN
      RAISE EXCEPTION 'Pre-outcome feature inputs in academic_performance_snapshots are immutable to prevent data leakage (Snapshot ID: %). Create a new snapshot checkpoint instead.', OLD.id;
    END IF;

    -- Anti-leakage temporal verification: outcome publication must be >= snapshot timestamp
    IF NEW.actual_outcome_published_at IS NOT NULL AND NEW.actual_outcome_published_at < OLD.snapshot_timestamp THEN
      RAISE EXCEPTION 'Ground-truth outcome publication time (%) cannot be before snapshot timestamp (%) (anti-leakage invariant violated).',
        NEW.actual_outcome_published_at, OLD.snapshot_timestamp;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_enforce_snapshot_immutability ON academic_performance_snapshots;
CREATE TRIGGER trg_enforce_snapshot_immutability
  BEFORE UPDATE OR DELETE ON academic_performance_snapshots
  FOR EACH ROW
  EXECUTE FUNCTION fn_enforce_snapshot_immutability();


-- ============================================================================
-- 6. GEMMA RISK PREDICTIONS PERSISTENCE (IMMUTABLE AUDIT TRAIL)
-- ============================================================================
CREATE TABLE IF NOT EXISTS risk_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL,
  student_id VARCHAR(32) NOT NULL,
  student_ref UUID REFERENCES students(id) ON DELETE RESTRICT,
  class_id VARCHAR(100),
  target_type VARCHAR(50) NOT NULL CHECK (target_type IN ('SUBJECT_FAILURE', 'SEMESTER_FAILURE', 'NEW_BACKLOG', 'ACADEMIC_DETERIORATION')),
  target_subject_code VARCHAR(32),
  target_semester INT CHECK (target_semester >= 1 AND target_semester <= 8),
  predicted_failure_probability NUMERIC(4,3) CHECK (predicted_failure_probability >= 0 AND predicted_failure_probability <= 1.000),
  risk_level VARCHAR(20) NOT NULL CHECK (risk_level IN ('CRITICAL', 'MODERATE', 'LOW', 'INSUFFICIENT_DATA')),
  confidence_score NUMERIC(4,3) CHECK (confidence_score >= 0 AND confidence_score <= 1.000),
  model_provider VARCHAR(50) NOT NULL DEFAULT 'CLOUDFLARE_WORKERS_AI',
  model_name VARCHAR(100) NOT NULL DEFAULT '@cf/google/gemma-4-26b-a4b-it',
  model_version VARCHAR(50) NOT NULL DEFAULT 'gemma-4-26b-a4b-it-v1.0',
  feature_snapshot_id UUID REFERENCES academic_performance_snapshots(id) ON DELETE RESTRICT,
  prediction_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  prediction_horizon VARCHAR(50) NOT NULL DEFAULT 'END_OF_TERM' CHECK (prediction_horizon IN ('MID_TERM', 'END_OF_TERM', 'NEXT_SEMESTER', 'ACADEMIC_YEAR')),
  data_quality_status VARCHAR(50) NOT NULL DEFAULT 'SUFFICIENT' CHECK (data_quality_status IN ('SUFFICIENT', 'PARTIAL', 'INSUFFICIENT')),
  explanation TEXT,
  contributing_factors JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_interventions JSONB NOT NULL DEFAULT '[]'::jsonb,
  calibration_version VARCHAR(50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_risk_predictions_inst_stu ON risk_predictions(institution_id, student_id, prediction_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_risk_predictions_inst_level ON risk_predictions(institution_id, risk_level, target_type);
CREATE INDEX IF NOT EXISTS idx_risk_predictions_snapshot ON risk_predictions(feature_snapshot_id);

-- Trigger: Predictions must be strictly append-only audit records (No update, no delete)
CREATE OR REPLACE FUNCTION fn_prevent_prediction_mutation()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Risk predictions are immutable historical audit records and cannot be deleted (Prediction ID: %).', OLD.id;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Risk predictions are immutable historical audit records and cannot be updated (Prediction ID: %). Generate a new prediction record instead.', OLD.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_prediction_mutation ON risk_predictions;
CREATE TRIGGER trg_prevent_prediction_mutation
  BEFORE UPDATE OR DELETE ON risk_predictions
  FOR EACH ROW
  EXECUTE FUNCTION fn_prevent_prediction_mutation();


-- ============================================================================
-- 7. INSTITUTION ERP CONFIGURATION & SYNC AUDIT LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS institution_erp_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL UNIQUE,
  provider VARCHAR(50) NOT NULL,
  api_endpoint VARCHAR(255),
  api_key_encrypted TEXT,
  auth_type VARCHAR(50) DEFAULT 'API_KEY',
  sync_frequency VARCHAR(50) DEFAULT 'DAILY',
  last_sync_at TIMESTAMPTZ,
  sync_status VARCHAR(50) DEFAULT 'IDLE',
  field_mappings JSONB DEFAULT '{}'::jsonb,
  is_enabled BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS erp_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL,
  trigger_type VARCHAR(50) NOT NULL,
  status VARCHAR(50) NOT NULL,
  records_processed INT DEFAULT 0,
  records_created INT DEFAULT 0,
  records_updated INT DEFAULT 0,
  records_failed INT DEFAULT 0,
  error_details JSONB,
  duration_ms INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_erp_sync_logs_inst_time ON erp_sync_logs(institution_id, created_at DESC);


-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS) & SERVICE ROLE POLICIES
-- ============================================================================
ALTER TABLE assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_assessment_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_performance_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE institution_erp_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_sync_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'service_role_all_assessments') THEN
    CREATE POLICY service_role_all_assessments ON assessments FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'service_role_all_student_scores') THEN
    CREATE POLICY service_role_all_student_scores ON student_assessment_scores FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'service_role_all_snapshots') THEN
    CREATE POLICY service_role_all_snapshots ON academic_performance_snapshots FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'service_role_all_risk_predictions') THEN
    CREATE POLICY service_role_all_risk_predictions ON risk_predictions FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'service_role_all_erp_configs') THEN
    CREATE POLICY service_role_all_erp_configs ON institution_erp_configs FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'service_role_all_erp_sync_logs') THEN
    CREATE POLICY service_role_all_erp_sync_logs ON erp_sync_logs FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
END $$;


-- ============================================================================
-- 9. ATOMIC STORED PROCEDURES (RPC) FOR TRANSACTIONAL OPERATIONS
-- ============================================================================

-- Function: fn_assign_faculty_to_class
-- Atomically assigns a dedicated faculty member to a class:
-- 1. Enforces SECURITY DEFINER with fixed search_path (public, pg_temp) against search_path injection.
-- 2. Validates institution isolation.
-- 3. Strictly validates faculty user identity and ensures role is exactly FACULTY_MEMBER.
--    (HODs are department-level; Admins are institution-level; neither can hold class-level seats).
-- 4. Validates faculty account status is ACTIVE.
-- 5. Locks destination class row FOR UPDATE and verifies existence.
-- 6. Validates 1:1 exclusivity: faculty member cannot be assigned to another class.
-- 7. If class previously had another primary teacher, clears that teacher's assigned_class_id.
-- 8. Updates public.classes (primary_teacher_*) and public.users (assigned_class_id, department) atomically.

DROP FUNCTION IF EXISTS fn_assign_faculty_to_class(VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR);

CREATE OR REPLACE FUNCTION fn_assign_faculty_to_class(
  p_institution_id VARCHAR(64),
  p_class_id_or_code VARCHAR(100),
  p_faculty_id VARCHAR(64),
  p_faculty_name VARCHAR(255) DEFAULT NULL,
  p_faculty_email VARCHAR(255) DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_class_id UUID;
  v_class_code VARCHAR(64);
  v_class_dept VARCHAR(100);
  v_prev_teacher_id VARCHAR(64);
  v_faculty_user_id VARCHAR(64);
  v_faculty_name VARCHAR(255);
  v_faculty_email VARCHAR(255);
  v_faculty_role VARCHAR(50);
  v_user_status VARCHAR(20);
  v_clean_email VARCHAR(255);
  v_clean_faculty_id VARCHAR(64);
  v_result JSONB;
BEGIN
  v_clean_faculty_id := NULLIF(TRIM(p_faculty_id), '');
  v_clean_email := NULLIF(LOWER(TRIM(p_faculty_email)), '');

  IF v_clean_faculty_id IS NULL AND v_clean_email IS NULL THEN
    RAISE EXCEPTION 'Faculty assignment failed: At least one of faculty ID or email must be provided.';
  END IF;

  -- 1. Unambiguous faculty identity resolution and row lock
  IF v_clean_faculty_id IS NOT NULL THEN
    SELECT id::text, name, email, role, status
    INTO v_faculty_user_id, v_faculty_name, v_faculty_email, v_faculty_role, v_user_status
    FROM public.users
    WHERE institution_id = p_institution_id
      AND id::text = v_clean_faculty_id
    FOR UPDATE;

    IF v_faculty_user_id IS NULL THEN
      RAISE EXCEPTION 'Faculty assignment failed: User with ID % not found in institution %.',
        v_clean_faculty_id, p_institution_id;
    END IF;

    -- If email was also supplied, verify consistency with the canonical user row
    IF v_clean_email IS NOT NULL AND LOWER(TRIM(v_faculty_email)) <> v_clean_email THEN
      RAISE EXCEPTION 'Faculty assignment failed: Provided email % does not match user % record (canonical: %).',
        v_clean_email, v_clean_faculty_id, v_faculty_email;
    END IF;
  ELSE
    SELECT id::text, name, email, role, status
    INTO v_faculty_user_id, v_faculty_name, v_faculty_email, v_faculty_role, v_user_status
    FROM public.users
    WHERE institution_id = p_institution_id
      AND LOWER(TRIM(email)) = v_clean_email
    FOR UPDATE;

    IF v_faculty_user_id IS NULL THEN
      RAISE EXCEPTION 'Faculty assignment failed: User with email % not found in institution %.',
        v_clean_email, p_institution_id;
    END IF;
  END IF;

  -- 2. Validate active status
  IF v_user_status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Faculty assignment failed: User % has status %, but only ACTIVE faculty can be assigned to classes.',
      v_faculty_user_id, v_user_status;
  END IF;

  -- 3. Strict Role Validation: Dedicated class faculty assignments MUST be strictly FACULTY_MEMBER
  -- HODs are department-level accounts; Admins are institution-level accounts.
  IF v_faculty_role <> 'FACULTY_MEMBER' THEN
    RAISE EXCEPTION 'Faculty assignment failed: User % has role %, but dedicated class assignment strictly requires role FACULTY_MEMBER (HODs and Admins cannot be assigned as class primary teachers).',
      v_faculty_user_id, v_faculty_role;
  END IF;

  -- 4. Resolve destination class and lock row FOR UPDATE
  SELECT id, class_code, department, primary_teacher_id
  INTO v_class_id, v_class_code, v_class_dept, v_prev_teacher_id
  FROM public.classes
  WHERE institution_id = p_institution_id
    AND (id::text = p_class_id_or_code OR class_code = p_class_id_or_code)
  FOR UPDATE;

  IF v_class_id IS NULL THEN
    RAISE EXCEPTION 'Faculty assignment failed: Class % does not exist in institution %.',
      p_class_id_or_code, p_institution_id;
  END IF;

  -- 5. Validate 1:1 primary teacher exclusivity (faculty cannot teach multiple classes)
  IF EXISTS (
    SELECT 1 FROM public.classes
    WHERE institution_id = p_institution_id
      AND id <> v_class_id
      AND (primary_teacher_id = v_faculty_user_id OR primary_teacher_email = LOWER(TRIM(v_faculty_email)))
  ) THEN
    RAISE EXCEPTION 'Faculty assignment failed: Faculty member % is already assigned as primary teacher of another class.',
      v_faculty_email;
  END IF;

  -- 6. If destination class previously had a different primary teacher, unassign that user's record
  IF v_prev_teacher_id IS NOT NULL AND v_prev_teacher_id <> v_faculty_user_id THEN
    UPDATE public.users
    SET assigned_class_id = NULL,
        updated_at = NOW()
    WHERE id::text = v_prev_teacher_id
      AND institution_id = p_institution_id;
  END IF;

  -- 7. Perform atomic update on public.classes table using CANONICAL database values
  UPDATE public.classes
  SET
    primary_teacher_id = v_faculty_user_id,
    primary_teacher_name = COALESCE(NULLIF(TRIM(v_faculty_name), ''), TRIM(p_faculty_name)),
    primary_teacher_email = LOWER(TRIM(v_faculty_email)),
    updated_at = NOW()
  WHERE id = v_class_id;

  -- 8. Perform atomic update on public.users table (synchronize assigned_class_id and department)
  UPDATE public.users
  SET
    assigned_class_id = v_class_code,
    department = COALESCE(v_class_dept, department),
    updated_at = NOW()
  WHERE id::text = v_faculty_user_id;

  -- 9. Return updated class representation
  SELECT to_jsonb(c) INTO v_result
  FROM public.classes c
  WHERE c.id = v_class_id;

  RETURN v_result;
END;
$$;


-- Function: fn_append_intervention_follow_up
-- Atomically appends a follow-up entry to an intervention without read-modify-write race conditions:
-- 1. Enforces SECURITY DEFINER with fixed search_path (public, pg_temp) against search_path injection.
-- 2. Validates institution ownership and locks the intervention row FOR UPDATE.
-- 3. Validates follow_up JSON payload schema and required audit properties.
-- 4. Appends JSONB object into follow_ups array atomically without overwriting history.
-- 5. Updates next_follow_up_date if provided with safe timestamp parsing.
-- 6. Updates status to FOLLOW_UP_REQUIRED if OPEN.

DROP FUNCTION IF EXISTS fn_append_intervention_follow_up(VARCHAR, UUID, JSONB);
DROP FUNCTION IF EXISTS fn_append_intervention_follow_up(VARCHAR, VARCHAR, JSONB);

CREATE OR REPLACE FUNCTION fn_append_intervention_follow_up(
  p_institution_id VARCHAR(64),
  p_intervention_id VARCHAR(64),
  p_follow_up JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result JSONB;
  v_next_date TIMESTAMPTZ;
  v_intervention_id UUID;
  v_current_status VARCHAR(50);
BEGIN
  -- 1. Validate input parameters
  IF p_institution_id IS NULL OR TRIM(p_institution_id) = '' THEN
    RAISE EXCEPTION 'Follow-up append failed: p_institution_id is required.';
  END IF;

  IF p_intervention_id IS NULL OR TRIM(p_intervention_id) = '' THEN
    RAISE EXCEPTION 'Follow-up append failed: p_intervention_id is required.';
  END IF;

  IF p_follow_up IS NULL OR jsonb_typeof(p_follow_up) <> 'object' THEN
    RAISE EXCEPTION 'Follow-up append failed: p_follow_up must be a valid, non-null JSON object.';
  END IF;

  -- 2. Validate payload integrity: must include actorId and either observations or actionTaken
  IF p_follow_up->>'actorId' IS NULL OR TRIM(p_follow_up->>'actorId') = '' THEN
    RAISE EXCEPTION 'Follow-up append failed: follow_up payload must include actorId.';
  END IF;

  IF (p_follow_up->>'observations' IS NULL OR TRIM(p_follow_up->>'observations') = '')
     AND (p_follow_up->>'actionTaken' IS NULL OR TRIM(p_follow_up->>'actionTaken') = '') THEN
    RAISE EXCEPTION 'Follow-up append failed: follow_up payload must include observations or actionTaken.';
  END IF;

  -- 3. Lock intervention row FOR UPDATE and validate institution ownership
  SELECT id, status
  INTO v_intervention_id, v_current_status
  FROM public.interventions
  WHERE institution_id = p_institution_id
    AND id::text = p_intervention_id
  FOR UPDATE;

  IF v_intervention_id IS NULL THEN
    RAISE EXCEPTION 'Follow-up append failed: Intervention % not found in institution %.',
      p_intervention_id, p_institution_id;
  END IF;

  -- 4. Parse nextFollowUpDate safely if supplied
  IF p_follow_up->>'nextFollowUpDate' IS NOT NULL AND p_follow_up->>'nextFollowUpDate' <> '' THEN
    BEGIN
      v_next_date := (p_follow_up->>'nextFollowUpDate')::TIMESTAMPTZ;
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'Follow-up append failed: invalid timestamp format for nextFollowUpDate: %',
        p_follow_up->>'nextFollowUpDate';
    END;
  ELSE
    v_next_date := NULL;
  END IF;

  -- 5. Perform atomic append on public.interventions
  UPDATE public.interventions
  SET
    follow_ups = COALESCE(follow_ups, '[]'::jsonb) || jsonb_build_array(p_follow_up),
    next_follow_up_date = COALESCE(v_next_date, next_follow_up_date),
    status = CASE WHEN status = 'OPEN' THEN 'FOLLOW_UP_REQUIRED' ELSE status END,
    updated_at = NOW()
  WHERE id = v_intervention_id;

  -- 6. Return updated intervention representation
  SELECT to_jsonb(i) INTO v_result
  FROM public.interventions i
  WHERE i.id = v_intervention_id;

  RETURN v_result;
END;
$$;


-- ============================================================================
-- 10. RPC ACCESS CONTROL & SECURITY HARDENING
-- ============================================================================

-- Explicitly revoke default EXECUTE privileges from PUBLIC, anon, and authenticated
REVOKE ALL ON FUNCTION fn_assign_faculty_to_class(VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR) FROM PUBLIC;
REVOKE ALL ON FUNCTION fn_assign_faculty_to_class(VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR) FROM anon;
REVOKE ALL ON FUNCTION fn_assign_faculty_to_class(VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR) FROM authenticated;
GRANT EXECUTE ON FUNCTION fn_assign_faculty_to_class(VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR) TO service_role;

REVOKE ALL ON FUNCTION fn_append_intervention_follow_up(VARCHAR, VARCHAR, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION fn_append_intervention_follow_up(VARCHAR, VARCHAR, JSONB) FROM anon;
REVOKE ALL ON FUNCTION fn_append_intervention_follow_up(VARCHAR, VARCHAR, JSONB) FROM authenticated;
GRANT EXECUTE ON FUNCTION fn_append_intervention_follow_up(VARCHAR, VARCHAR, JSONB) TO service_role;
