# Synthetic Longitudinal Academic Cohort Dataset Documentation

> [!IMPORTANT]
> **Provenance & Integrity Notice:**  
> This dataset is **100% SYNTHETICALLY GENERATED** for research, benchmarking, and machine learning pipeline demonstration.  
> It contains **zero real student records or personal data**. Model metrics achieved on this dataset **must never be cited as evidence of real-world accuracy**.

## 1. Dataset Overview

- **Storage Location:** `ml/data/synthetic_cohorts.csv`
- **Provenance Label:** `SYNTHETIC_ONLY` on every record
- **Student Entities:** 1000 synthetic longitudinal students
- **Total Longitudinal Records:** 4000 student-term records (4 terms per student)
- **Random Seed:** 42 (fully reproducible)
- **Grading Scale:** Indian University CBCS 10.0 Scale

## 2. Target Variable & Outcome Definition

- **Target Column:** `target_future_failure`
- **Definition:** Binary indicator where `1` denotes that the student experiences academic failure or probation in semester $t+1$ (defined as Semester SGPA $< 5.00$ or $\ge 2$ active backlogs in term $t+1$); `0` denotes satisfactory progression.
- **Label Distribution:**
  - Positive Class (`target_future_failure = 1`): **355 (8.9%)**
  - Negative Class (`target_future_failure = 0`): **3645 (91.1%)**

## 3. Feature Dictionary & Temporal Boundaries

All predictor features are measured **at or before semester $t$ cutoff** to strictly prevent target leakage:

| Feature Name | Scale / Unit | Description | Missing Rate |
|---|---|---|---|
| `current_cgpa` | 0.00 – 10.00 | Cumulative Grade Point Average up to term $t$ | 26.7% (Term 1 unrecorded) |
| `current_sgpa` | 0.00 – 10.00 | Semester Grade Point Average in term $t$ | 0% |
| `attendance_rate` | 30.0% – 100.0% | Overall lecture & lab attendance compliance | 2.23% |
| `subject_internal_marks`| 0.0 – 100.0 | Continuous internal assessment average | 0% |
| `midterm_marks` | 0.0 – 100.0 | Midterm examination marks average | 3.62% |
| `assignment_submission_rate`| 0.0% – 100.0% | Course assignment completion rate | 0% |
| `lms_activity_hours_per_week` | 0.5 – 25.0 hrs/wk | Digital engagement on university LMS | 4.65% |
| `active_backlogs_count` | 0, 1, 2, 3+ | Active uncleared course backlogs | 0% |
| `cgpa_drop_flag` | Binary (0 / 1) | Indicator if CGPA dropped $>0.75$ points | 0% |
| `semester` | Integer (1 – 4) | Academic term standing | 0% |
| `is_*_missing` | Binary (0 / 1) | Explicit missingness indicator flags | — |

## 4. Leakage Prevention & Data Separation

1. **Target Leakage:** The target variable is derived strictly from term $t+1$ outcomes. No $t+1$ marks or attendance are included in feature matrices.
2. **Longitudinal Leakage:** When splitting data, a **Grouped Split** by `student_id_hash` must be used so that all longitudinal terms of a given student belong to exactly one split (train, validation, or test).
3. **Application Separation:** This dataset is stored exclusively in `ml/data/`. It is never merged or loaded into the application's 20-student demo repository (`src/lib/cohort-generator/minimal-demo-sample.ts`).
