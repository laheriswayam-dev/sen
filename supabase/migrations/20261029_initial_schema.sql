-- ============================================================================
-- EDU-INSIGHT PostgreSQL Schema for Supabase (Zero-Cost Free Staging Database)
-- Target: Supabase Free Tier (PostgreSQL 15+)
-- Features:
-- - Multi-tenant isolation by institution_id
-- - Strict unique compound constraints
-- - Complete parity with MongoDB models (User, Class, Student, AcademicRecord, Intervention, InstitutionConfig, AuditLog)
-- - RLS policies for service role and authenticated access
-- ============================================================================

-- Enable pgcrypto for UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. USERS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL,
  department VARCHAR(100),
  assigned_class_id VARCHAR(100),
  assigned_division VARCHAR(10),
  assigned_academic_year VARCHAR(20),
  assigned_program VARCHAR(50),
  password_hash VARCHAR(255) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_users_institution_email UNIQUE (institution_id, email)
);

CREATE INDEX IF NOT EXISTS idx_users_institution_role ON users(institution_id, role);
CREATE INDEX IF NOT EXISTS idx_users_institution_dept ON users(institution_id, department);
CREATE INDEX IF NOT EXISTS idx_users_assigned_class ON users(institution_id, assigned_class_id);

-- ----------------------------------------------------------------------------
-- 2. CLASSES TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL,
  class_code VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  department VARCHAR(100) NOT NULL,
  program_code VARCHAR(64) NOT NULL,
  program_name VARCHAR(255) NOT NULL,
  academic_year VARCHAR(20) NOT NULL,
  division VARCHAR(10) NOT NULL,
  primary_teacher_id VARCHAR(100),
  primary_teacher_name VARCHAR(120),
  primary_teacher_email VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_classes_inst_prog_yr_div UNIQUE (institution_id, program_code, academic_year, division)
);

CREATE INDEX IF NOT EXISTS idx_classes_inst_dept ON classes(institution_id, department);
CREATE INDEX IF NOT EXISTS idx_classes_inst_teacher ON classes(institution_id, primary_teacher_id);
CREATE INDEX IF NOT EXISTS idx_classes_inst_teacher_email ON classes(institution_id, primary_teacher_email);

-- ----------------------------------------------------------------------------
-- 3. STUDENTS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL,
  student_id VARCHAR(32) NOT NULL,
  first_name VARCHAR(60) NOT NULL,
  last_name VARCHAR(60) NOT NULL,
  email VARCHAR(255) NOT NULL,
  department VARCHAR(100) NOT NULL,
  cohort VARCHAR(64) NOT NULL,
  semester INT NOT NULL CHECK (semester >= 1 AND semester <= 16),
  status VARCHAR(20) NOT NULL DEFAULT 'ENROLLED',
  current_sgpa NUMERIC(4,2),
  current_cgpa NUMERIC(4,2),
  current_gpa NUMERIC(4,2),
  legacy_gpa_4_scale NUMERIC(3,2),
  total_credits_earned INT DEFAULT 0,
  total_credits_registered INT DEFAULT 0,
  academic_standing VARCHAR(50) DEFAULT 'NOT_EVALUATED',
  active_backlogs_count INT DEFAULT 0,
  gpa_scale_version VARCHAR(50),
  attendance_rate NUMERIC(5,2),
  assignment_submission_rate NUMERIC(5,2),
  lms_activity_hours_per_week NUMERIC(5,2),
  current_risk_level VARCHAR(20) NOT NULL DEFAULT 'LOW',
  current_risk_score INT NOT NULL DEFAULT 0,
  is_insufficient_data BOOLEAN DEFAULT FALSE,
  assigned_mentor_id UUID,
  assigned_mentor_name VARCHAR(120),
  assigned_mentor_email VARCHAR(255),
  academic_year VARCHAR(20),
  division VARCHAR(10),
  class_id VARCHAR(100),
  specialization VARCHAR(100),
  program VARCHAR(100),
  source_system VARCHAR(50) DEFAULT 'MANUAL_SYSTEM',
  provenance_state VARCHAR(50) DEFAULT 'SYNTHETIC_DEMO',
  external_source_id VARCHAR(100),
  last_assessment_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_students_inst_student_id UNIQUE (institution_id, student_id),
  CONSTRAINT uq_students_inst_email UNIQUE (institution_id, email)
);

CREATE INDEX IF NOT EXISTS idx_students_inst_dept_risk ON students(institution_id, department, current_risk_level);
CREATE INDEX IF NOT EXISTS idx_students_inst_dept_yr_div ON students(institution_id, department, academic_year, division);
CREATE INDEX IF NOT EXISTS idx_students_inst_class ON students(institution_id, class_id);
CREATE INDEX IF NOT EXISTS idx_students_inst_score ON students(institution_id, current_risk_score DESC);
CREATE INDEX IF NOT EXISTS idx_students_inst_status ON students(institution_id, status);

-- ----------------------------------------------------------------------------
-- 4. ACADEMIC RECORDS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS academic_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL,
  student_id VARCHAR(32) NOT NULL,
  student_ref UUID,
  academic_term VARCHAR(64) NOT NULL,
  semester INT,
  academic_year VARCHAR(20),
  course_code VARCHAR(32) NOT NULL,
  course_name VARCHAR(255) NOT NULL,
  credits NUMERIC(4,1) NOT NULL,
  attendance_percentage NUMERIC(5,2),
  lectures_attended INT,
  lectures_conducted INT,
  midterm_score NUMERIC(5,2),
  end_sem_score NUMERIC(5,2),
  internal_score NUMERIC(5,2),
  practical_score NUMERIC(5,2),
  total_marks NUMERIC(5,2),
  letter_grade VARCHAR(10),
  grade_point NUMERIC(4,2),
  result_status VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS',
  credits_earned NUMERIC(4,1) DEFAULT 0,
  is_backlog BOOLEAN DEFAULT FALSE,
  attempt_number INT DEFAULT 1,
  re_exam_status VARCHAR(20) DEFAULT 'NOT_APPLICABLE',
  assessment_type VARCHAR(30) DEFAULT 'CONTINUOUS_EVALUATION',
  provenance_state VARCHAR(30) DEFAULT 'SYNTHETIC_DEMO',
  assignment_submission_rate NUMERIC(5,2) DEFAULT 0,
  assignments_completed INT DEFAULT 0,
  total_assignments INT DEFAULT 0,
  lms_activity_hours_per_week NUMERIC(5,2) DEFAULT 0,
  estimated_grade VARCHAR(10),
  final_grade VARCHAR(10),
  is_current_term BOOLEAN DEFAULT TRUE,
  source_system VARCHAR(50),
  original_grade_scale VARCHAR(50),
  migration_run_id VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_academic_records_inst_stu_term_course UNIQUE (institution_id, student_id, academic_term, course_code)
);

CREATE INDEX IF NOT EXISTS idx_academic_records_inst_stu_sem ON academic_records(institution_id, student_id, semester);
CREATE INDEX IF NOT EXISTS idx_academic_records_inst_term_course ON academic_records(institution_id, academic_term, course_code);

-- ----------------------------------------------------------------------------
-- 5. INTERVENTIONS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS interventions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL,
  student_id VARCHAR(32) NOT NULL,
  student_ref UUID,
  title VARCHAR(255) NOT NULL,
  department VARCHAR(100),
  assigned_mentor_id UUID,
  assigned_staff_id UUID,
  assigned_staff_name VARCHAR(120),
  assigned_staff_email VARCHAR(255),
  assigned_staff_role VARCHAR(50),
  mentor_name VARCHAR(120) NOT NULL,
  intervention_type VARCHAR(50) NOT NULL,
  priority VARCHAR(20) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
  session_date TIMESTAMPTZ NOT NULL,
  due_date TIMESTAMPTZ,
  notes TEXT NOT NULL,
  action_items JSONB DEFAULT '[]'::jsonb,
  next_follow_up_date TIMESTAMPTZ,
  outcome_summary TEXT,
  linked_risk_score INT,
  linked_risk_level VARCHAR(20),
  trigger_reason TEXT,
  follow_ups JSONB DEFAULT '[]'::jsonb,
  completed_at TIMESTAMPTZ,
  completed_by VARCHAR(120),
  completion_notes TEXT,
  final_outcome VARCHAR(30),
  baseline_snapshot JSONB,
  post_outcome_snapshot JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interventions_inst_stu ON interventions(institution_id, student_id, session_date DESC);
CREATE INDEX IF NOT EXISTS idx_interventions_inst_status ON interventions(institution_id, status);
CREATE INDEX IF NOT EXISTS idx_interventions_inst_staff ON interventions(institution_id, assigned_staff_email, status);

-- ----------------------------------------------------------------------------
-- 6. INSTITUTION CONFIGS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS institution_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL UNIQUE,
  active_academic_term VARCHAR(64) DEFAULT 'AY2024_25_ODD',
  risk_thresholds JSONB NOT NULL DEFAULT '{}'::jsonb,
  institution_policy JSONB,
  updated_by VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. AUDIT LOGS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL,
  actor_id VARCHAR(64) NOT NULL,
  actor_email VARCHAR(255) NOT NULL,
  actor_role VARCHAR(50) NOT NULL,
  action VARCHAR(64) NOT NULL,
  resource_type VARCHAR(50) NOT NULL,
  resource_id VARCHAR(100),
  details JSONB,
  ip_address VARCHAR(45),
  user_agent TEXT,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_inst_time ON audit_logs(institution_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_inst_resource ON audit_logs(institution_id, resource_type, resource_id);

-- ----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) & SERVICE ROLE POLICIES
-- ----------------------------------------------------------------------------
-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE institution_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Allow service_role full access to all tables (used by server-side Next.js APIs)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'service_role_all_users') THEN
    CREATE POLICY service_role_all_users ON users FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'service_role_all_classes') THEN
    CREATE POLICY service_role_all_classes ON classes FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'service_role_all_students') THEN
    CREATE POLICY service_role_all_students ON students FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'service_role_all_academic_records') THEN
    CREATE POLICY service_role_all_academic_records ON academic_records FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'service_role_all_interventions') THEN
    CREATE POLICY service_role_all_interventions ON interventions FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'service_role_all_institution_configs') THEN
    CREATE POLICY service_role_all_institution_configs ON institution_configs FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'service_role_all_audit_logs') THEN
    CREATE POLICY service_role_all_audit_logs ON audit_logs FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
END $$;

