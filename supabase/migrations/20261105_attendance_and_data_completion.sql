-- 20261105_attendance_and_data_completion.sql
-- Production Schema Migration for A12.1: Attendance Management System and Data Completion

BEGIN;

-- 1. Faculty Profiles Table (Rich Directory for CS, IT, and BBA Faculty)
CREATE TABLE IF NOT EXISTS public.faculty_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL DEFAULT 'inst-mitadt-pune',
  staff_id VARCHAR(64) UNIQUE NOT NULL,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  title VARCHAR(32) NOT NULL,
  full_name VARCHAR(128) NOT NULL,
  department VARCHAR(128) NOT NULL DEFAULT 'Computer Science & Engineering',
  department_code VARCHAR(32) NOT NULL DEFAULT 'CS',
  qualification VARCHAR(255) NOT NULL,
  specialization VARCHAR(255) NOT NULL,
  experience_years INTEGER NOT NULL DEFAULT 1,
  designation VARCHAR(64) NOT NULL DEFAULT 'Assistant Professor',
  faculty_type VARCHAR(32) NOT NULL DEFAULT 'REGULAR',
  email VARCHAR(128) UNIQUE NOT NULL,
  assigned_class_id VARCHAR(64),
  assigned_class_ref UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  data_origin VARCHAR(64) NOT NULL DEFAULT 'A12_COMPLETION',
  is_generated BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_faculty_profiles_class ON public.faculty_profiles(assigned_class_id);
CREATE INDEX IF NOT EXISTS idx_faculty_profiles_dept ON public.faculty_profiles(department_code);
CREATE INDEX IF NOT EXISTS idx_faculty_profiles_email ON public.faculty_profiles(email);

-- 2. Attendance Sessions Table
CREATE TABLE IF NOT EXISTS public.attendance_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL DEFAULT 'inst-mitadt-pune',
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  class_code VARCHAR(64) NOT NULL,
  course_id VARCHAR(64),
  course_code VARCHAR(64) NOT NULL,
  course_name VARCHAR(255) NOT NULL,
  session_date DATE NOT NULL,
  lecture_number INTEGER NOT NULL CHECK (lecture_number > 0),
  topic TEXT,
  session_status VARCHAR(32) NOT NULL DEFAULT 'FINALIZED' CHECK (session_status IN ('DRAFT', 'FINALIZED', 'CANCELLED')),
  conducted_by_email VARCHAR(128) NOT NULL,
  conducted_by_name VARCHAR(128),
  data_origin VARCHAR(64) NOT NULL DEFAULT 'LIVE_MANUAL',
  is_generated BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_session_slot UNIQUE (class_id, course_code, session_date, lecture_number)
);

CREATE INDEX IF NOT EXISTS idx_attendance_sessions_class_date ON public.attendance_sessions(class_id, session_date);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_class_code ON public.attendance_sessions(class_code);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_course ON public.attendance_sessions(course_code, session_date);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_status ON public.attendance_sessions(session_status);

-- 3. Attendance Records Table
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL DEFAULT 'inst-mitadt-pune',
  session_id UUID NOT NULL REFERENCES public.attendance_sessions(id) ON DELETE CASCADE,
  student_id VARCHAR(64) NOT NULL,
  student_ref UUID REFERENCES public.students(id) ON DELETE CASCADE,
  status VARCHAR(16) NOT NULL CHECK (status IN ('PRESENT', 'ABSENT')),
  marked_by VARCHAR(128) NOT NULL,
  marked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes TEXT,
  data_origin VARCHAR(64) NOT NULL DEFAULT 'LIVE_MANUAL',
  is_generated BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_record_student_session UNIQUE (session_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_attendance_records_session ON public.attendance_records(session_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_student ON public.attendance_records(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_student_ref ON public.attendance_records(student_ref);
CREATE INDEX IF NOT EXISTS idx_attendance_records_status ON public.attendance_records(status);

-- Grant privileges for Supabase roles
GRANT ALL ON TABLE public.faculty_profiles TO postgres, service_role;
GRANT SELECT ON TABLE public.faculty_profiles TO authenticated, anon;

GRANT ALL ON TABLE public.attendance_sessions TO postgres, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.attendance_sessions TO authenticated;
GRANT SELECT ON TABLE public.attendance_sessions TO anon;

GRANT ALL ON TABLE public.attendance_records TO postgres, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.attendance_records TO authenticated;
GRANT SELECT ON TABLE public.attendance_records TO anon;

COMMIT;

