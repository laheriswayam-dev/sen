-- ============================================================================
-- EDU-INSIGHT PostgreSQL Migration: Student Authentication & Portal Schema
-- Migration ID: 20261115_student_auth_and_portal.sql
-- Target: Supabase Free Tier (PostgreSQL 15+)
--
-- OPERATOR NOTICE:
-- DO NOT APPLY TO PRODUCTION DATABASE WITHOUT EXPLICIT OPERATOR AUTHORIZATION.
-- This migration script is reversible and idempotent.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. EXTEND USERS TABLE FOR CANONICAL STUDENT LINKAGE
-- ----------------------------------------------------------------------------

-- Add student_id (canonical PRN / roll number) to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS student_id VARCHAR(32);

-- Add foreign key reference to students table (optional/nullable for non-student users)
ALTER TABLE users ADD COLUMN IF NOT EXISTS student_ref UUID REFERENCES students(id) ON DELETE SET NULL;

-- Index student_id for fast institutional lookups
CREATE INDEX IF NOT EXISTS idx_users_institution_student_id 
  ON users(institution_id, student_id);

-- Enforce strict 1-to-1 mapping between a student record and a student user account
-- within each institution. Partial unique index ensures non-student users are unaffected.
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_institution_student_id 
  ON users (institution_id, student_id) 
  WHERE role = 'STUDENT' AND student_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_institution_student_ref 
  ON users (institution_id, student_ref) 
  WHERE role = 'STUDENT' AND student_ref IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. CREATE STUDENT ACTIVATION & PASSWORD RESET TOKENS TABLE
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS student_activation_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id VARCHAR(32) NOT NULL,
  token_hash VARCHAR(64) NOT NULL,
  token_type VARCHAR(32) NOT NULL DEFAULT 'ACTIVATION', -- 'ACTIVATION' or 'PASSWORD_RESET'
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by VARCHAR(64)
);

-- Index for fast token lookups by SHA-256 hash
CREATE INDEX IF NOT EXISTS idx_student_activation_tokens_hash 
  ON student_activation_tokens(token_hash);

-- Index for user token lifecycle management
CREATE INDEX IF NOT EXISTS idx_student_activation_tokens_user 
  ON student_activation_tokens(user_id, token_type);

-- Enforce Row Level Security
ALTER TABLE student_activation_tokens ENABLE ROW LEVEL SECURITY;

-- Allow service role full access to tokens
CREATE POLICY "Service role full access on student_activation_tokens"
  ON student_activation_tokens
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- ROLLBACK / DOWN MIGRATION SCRIPT (For Operator Reference)
-- ----------------------------------------------------------------------------
/*
-- To reverse this migration completely:
DROP TABLE IF EXISTS student_activation_tokens CASCADE;
DROP INDEX IF EXISTS uq_users_institution_student_ref;
DROP INDEX IF EXISTS uq_users_institution_student_id;
DROP INDEX IF EXISTS idx_users_institution_student_id;
ALTER TABLE users DROP COLUMN IF EXISTS student_ref;
ALTER TABLE users DROP COLUMN IF EXISTS student_id;
*/
