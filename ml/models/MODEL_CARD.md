# EDU-INSIGHT Machine Learning Model Card: `ml-v1.0-logistic`

> [!WARNING]
> **RESEARCH PROTOTYPE — REAL-WORLD ACCURACY NOT VERIFIED**  
> This model was trained and evaluated on **100% synthetic longitudinal data** (`ml/data/synthetic_cohorts.csv`).  
> In accordance with university data governance policies, this model is marked `isOperational: false` and **MUST NOT** be used to make automated or consequential academic decisions for real students.

## 1. Model Details

- **Model Identifier:** `ml-v1.0-logistic`
- **Model Type:** Calibrated L2-Regularized Logistic Regression (`sklearn.linear_model.LogisticRegression`)
- **Library Version:** scikit-learn 1.9.1
- **Trained At:** 2026-10-29T09:15:32.957210+00:00
- **Random Seed:** 42
- **Class Balancing:** `class_weight="balanced"` (counters the minority positive class)
- **Primary Target:** `target_future_failure` (Semester $t+1$ SGPA $< 5.00$ or active backlogs $\ge 2$)

## 2. Dataset & Cohort Partitioning

- **Source Dataset:** `ml/data/synthetic_cohorts.csv` (1,000 students $	imes$ 4 terms = 4,000 longitudinal records)
- **Provenance:** `SYNTHETIC_ONLY_UNVERIFIED`
- **Split Methodology:** `GroupShuffleSplit` on `student_id_hash` (prevents longitudinal student trajectory leakage)
  - **Train Split:** 2800 records (256 positives, 2544 negatives)
  - **Validation Split:** 600 records (42 positives, 558 negatives)
  - **Test Split:** 600 records (57 positives, 543 negatives)

## 3. Features Used and Excluded

### Features Used in Model (14 features):
1. `current_cgpa`: Indian CBCS cumulative GPA up to term $t$
2. `current_sgpa`: Semester GPA in term $t$
3. `attendance_rate`: Percentage of lecture & lab attendance
4. `subject_internal_marks`: Continuous internal assessment average
5. `midterm_marks`: Midterm examination marks average
6. `assignment_submission_rate`: Assignment completion rate
7. `lms_activity_hours_per_week`: Digital engagement on LMS
8. `active_backlogs_count`: Active uncleared courses
9. `cgpa_drop_flag`: Binary indicator of sudden drop $> 0.75$ points
10. `semester`: Academic term standing
11. `is_cgpa_missing`, `is_attendance_missing`, `is_lms_missing`, `is_midterm_missing`: Explicit missingness indicators

### Features Excluded from Predictors:
- `student_id_hash`: Unique student entity identifier
- `provenance_label`: System provenance metadata
- `term_index`: Redundant with semester
- `target_future_failure`: Target outcome variable
- Demographic & sensitive attributes: Gender, caste, religion, socio-economic status (strictly excluded from all risk engines)

## 4. Evaluated Performance Metrics

### Test Split Performance (Threshold = 0.50):
| Metric | Value | Baseline (Dummy Most-Frequent) |
|---|---|---|
| **Accuracy** | 84.50% | 90.50% |
| **Precision** | 36.15% | 0.00% |
| **Recall** | 82.46% | 0.00% |
| **F1-Score** | 0.5027 | 0.0000 |
| **ROC-AUC** | 0.9191 | 0.5000 |
| **Brier Score** | 0.1104 | — |
| **False Positive Rate** | 15.29% | 0.00% |
| **False Negative Rate** | 17.54% | 100.00% |

### Confusion Matrix (Test Split):
- **True Positives (TP):** 47
- **False Positives (FP):** 83
- **True Negatives (TN):** 460
- **False Negatives (FN):** 10

### 5-Fold Grouped Cross-Validation (Training Split):
- **Mean ROC-AUC:** 0.9231 $\pm$ 0.0205
- **Mean F1-Score:** 0.5076 $\pm$ 0.0507

## 5. False-Negative & Decision Threshold Analysis

In an academic early-warning system, **False Negatives are high risk** because a struggling student goes undetected without faculty mentoring. Conversely, **False Positives are low harm** because the result is merely supportive faculty counseling:

| Threshold | Precision | Recall | F1-Score | False Negative Rate | TP | FN | FP |
|---|---|---|---|---|---|---|---|
| 0.30 | 26.5% | 93.0% | 0.4125 | 7.0% | 53 | 4 | 147 |
| 0.40 | 30.6% | 86.0% | 0.4516 | 14.0% | 49 | 8 | 111 |
| 0.50 | 36.1% | 82.5% | 0.5027 | 17.5% | 47 | 10 | 83 |
| 0.60 | 42.2% | 80.7% | 0.5542 | 19.3% | 46 | 11 | 63 |
| 0.70 | 52.6% | 71.9% | 0.6074 | 28.1% | 41 | 16 | 37 |

## 6. Learned Feature Importance (Weights)

| Feature | Weight (Log-Odds) | Impact Direction |
|---|---|---|
| `is_midterm_missing` | +1.2940 | RISK_INCREASE |
| `is_attendance_missing` | +0.6982 | RISK_INCREASE |
| `active_backlogs_count` | +0.6145 | RISK_INCREASE |
| `midterm_marks` | -0.5884 | RISK_REDUCTION |
| `assignment_submission_rate` | -0.5379 | RISK_REDUCTION |
| `subject_internal_marks` | -0.4763 | RISK_REDUCTION |
| `attendance_rate` | -0.4319 | RISK_REDUCTION |
| `is_lms_missing` | -0.3146 | RISK_REDUCTION |
| `lms_activity_hours_per_week` | -0.2083 | RISK_REDUCTION |
| `semester` | +0.2007 | RISK_INCREASE |
| `current_sgpa` | -0.1853 | RISK_REDUCTION |
| `cgpa_drop_flag` | +0.1176 | RISK_INCREASE |
| `is_cgpa_missing` | +0.0666 | RISK_INCREASE |
| `current_cgpa` | -0.0185 | RISK_REDUCTION |

## 7. Model Limitations & Ethical Boundary

1. **Synthetic Cohort Limitation:** Because real-world student behavior is shaped by unobserved institutional and personal dynamics, high accuracy on synthetic data does not translate to valid real-world performance.
2. **Missingness Preservation:** Newly enrolled students (First Year Semester 1) have unrecorded CGPA; the model handles unrecorded CGPA via median imputation and flags `is_cgpa_missing: 1`, but outputs a reduced confidence score.
3. **No Automated Actions:** The ML prediction is strictly auxiliary and experimental. The deterministic `rule-v2.0` engine remains the authoritative source of official university risk scores and interventions.
