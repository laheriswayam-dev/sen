-- ============================================================================
-- Migration: 20261118_risk_predictions_persistence.sql
-- Description: Creates public.risk_predictions table for student risk reassessment
-- persistence with deterministic rule-v2.0 score preservation, model provenance,
-- and append-only immutability.
-- DO NOT APPLY AUTOMATICALLY: Created for Fix 6; awaits explicit administrator execution.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.risk_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(64) NOT NULL,
  student_id VARCHAR(32) NOT NULL,
  student_ref UUID REFERENCES public.students(id) ON DELETE RESTRICT,
  class_id VARCHAR(100),
  target_type VARCHAR(50) NOT NULL DEFAULT 'SEMESTER_FAILURE' CHECK (target_type IN ('SUBJECT_FAILURE', 'SEMESTER_FAILURE', 'NEW_BACKLOG', 'ACADEMIC_DETERIORATION')),
  target_subject_code VARCHAR(32),
  target_semester INT CHECK (target_semester >= 1 AND target_semester <= 16),
  predicted_risk_score NUMERIC(5,2) CHECK (predicted_risk_score >= 0 AND predicted_risk_score <= 100.00),
  predicted_failure_probability NUMERIC(4,3) CHECK (predicted_failure_probability >= 0 AND predicted_failure_probability <= 1.000),
  risk_level VARCHAR(20) NOT NULL CHECK (risk_level IN ('CRITICAL', 'MODERATE', 'LOW', 'INSUFFICIENT_DATA')),
  confidence_score NUMERIC(4,3) CHECK (confidence_score >= 0 AND confidence_score <= 1.000),
  model_provider VARCHAR(50) NOT NULL DEFAULT 'DETERMINISTIC_RULE_ENGINE',
  model_name VARCHAR(100) NOT NULL DEFAULT 'CanonicalRiskService',
  model_version VARCHAR(50) NOT NULL DEFAULT 'rule-v2.0',
  -- feature_snapshot_id intentionally has no foreign key to academic_performance_snapshots
  -- to avoid blocking until that table is reviewed and created.
  feature_snapshot_id UUID,
  prediction_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  prediction_horizon VARCHAR(50) NOT NULL DEFAULT 'END_OF_TERM' CHECK (prediction_horizon IN ('MID_TERM', 'END_OF_TERM', 'NEXT_SEMESTER', 'ACADEMIC_YEAR')),
  data_quality_status VARCHAR(50) NOT NULL DEFAULT 'SUFFICIENT' CHECK (data_quality_status IN ('SUFFICIENT', 'PARTIAL', 'INSUFFICIENT')),
  explanation TEXT,
  contributing_factors JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_interventions JSONB NOT NULL DEFAULT '[]'::jsonb,
  assessed_by_role VARCHAR(50),
  assessed_by_user_id VARCHAR(64),
  calibration_version VARCHAR(50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Idempotent column additions in case table was partially created previously
ALTER TABLE public.risk_predictions ADD COLUMN IF NOT EXISTS predicted_risk_score NUMERIC(5,2) CHECK (predicted_risk_score >= 0 AND predicted_risk_score <= 100.00);
ALTER TABLE public.risk_predictions ADD COLUMN IF NOT EXISTS assessed_by_role VARCHAR(50);
ALTER TABLE public.risk_predictions ADD COLUMN IF NOT EXISTS assessed_by_user_id VARCHAR(64);

-- Indexes for high-performance scoped lookups
CREATE INDEX IF NOT EXISTS idx_risk_predictions_inst_stu ON public.risk_predictions(institution_id, student_id, prediction_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_risk_predictions_inst_level ON public.risk_predictions(institution_id, risk_level, target_type);
CREATE INDEX IF NOT EXISTS idx_risk_predictions_student_ref ON public.risk_predictions(student_ref);
CREATE INDEX IF NOT EXISTS idx_risk_predictions_snapshot ON public.risk_predictions(feature_snapshot_id);

-- Append-only immutability trigger function and trigger
CREATE OR REPLACE FUNCTION public.fn_prevent_risk_prediction_mutation()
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

DROP TRIGGER IF EXISTS trg_prevent_prediction_mutation ON public.risk_predictions;
DROP TRIGGER IF EXISTS trg_prevent_risk_prediction_mutation ON public.risk_predictions;
CREATE TRIGGER trg_prevent_risk_prediction_mutation
  BEFORE UPDATE OR DELETE ON public.risk_predictions
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_prevent_risk_prediction_mutation();

-- Row Level Security
ALTER TABLE public.risk_predictions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'risk_predictions' AND policyname = 'service_role_all_risk_predictions'
  ) THEN
    CREATE POLICY service_role_all_risk_predictions ON public.risk_predictions FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
END;
$$;

-- Explicit Table Grants & Role Boundary
DO $$
BEGIN
  EXECUTE 'REVOKE ALL ON TABLE public.risk_predictions FROM PUBLIC';

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.risk_predictions FROM anon';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.risk_predictions FROM authenticated';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT SELECT, INSERT ON TABLE public.risk_predictions TO service_role';
  END IF;
END;
$$;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
