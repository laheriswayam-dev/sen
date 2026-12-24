-- Migration: Make current_risk_score nullable and set unassessed students to NULL
-- Context: Students without complete assessments should have current_risk_score = NULL (Assessment Pending)
-- Preserves existing scores for assessed students (e.g. ADT24SOCB0053 = 35)

ALTER TABLE students ALTER COLUMN current_risk_score DROP NOT NULL;
ALTER TABLE students ALTER COLUMN current_risk_score DROP DEFAULT;
ALTER TABLE students ALTER COLUMN current_risk_score SET DEFAULT NULL;

UPDATE students
SET current_risk_score = NULL
WHERE (current_risk_level = 'ASSESSMENT_PENDING' OR current_risk_level = 'INSUFFICIENT_DATA' OR is_insufficient_data = TRUE)
  AND student_id != 'ADT24SOCB0053';

