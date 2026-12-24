# Machine Learning Risk Prediction Readiness Evaluation & Architectural Boundaries

## 1. Executive Summary & Policy Declaration

In accordance with Phase 6 of the EDU-INSIGHT Enhancement Roadmap and institutional ethics policies:
- **ML Operational Status:** `INACTIVE / NOT_VALIDATED` (`isOperational: false`).
- **Primary Operational Engine:** Deterministic Institutional Rule Engine (`rule-v2.0`).
- **Explanatory Faculty Assistant:** Google Gemini Advisory Client (strictly qualitative and evidence-backed, **zero numeric scoring authority**).
- **Declaration:** In the absence of authorized, multi-term, real-world longitudinal ground-truth outcome labels from the university ERP, **no machine learning model is claimed or deployed as operational**. All ML artifacts derived from synthetic cohorts are strictly classified as demonstration/experimental prototypes and withheld from production student evaluations.

---

## 2. Separation of Responsibilities Architecture

The system enforces a strict 3-tier boundary between deterministic scoring, statistical machine learning, and natural language explanations:

```
+---------------------------------------------------------------------------------------------------+
|                                 1. DETERMINISTIC RULE ENGINE (rule-v2.0)                          |
|  - Sole authoritative generator of 0-100 numerical risk scores and risk levels (LOW/MOD/CRIT).    |
|  - Directly codified to institutional attendance policy (75% min) and backlog thresholds.         |
|  - Fully auditable, transparent point allocations, and explicit missing-data handling.            |
+---------------------------------------------------------------------------------------------------+
                                                  |
                                                  v
+---------------------------------------------------------------------------------------------------+
|                            2. GEMINI FACULTY ADVISING ASSISTANT (Qualitative)                     |
|  - Consumes verified academic evidence DTOs retrieved server-side under strict RBAC.              |
|  - Answers mentor queries, identifies missing data ("Not recorded"), and recommends support.      |
|  - NEVER computes, modifies, or overrides numerical risk scores or student grades.               |
|  - Zero PII exposure; prompt-injection neutralized.                                               |
+---------------------------------------------------------------------------------------------------+
                                                  |
                                                  v
+---------------------------------------------------------------------------------------------------+
|                         3. SCIKIT-LEARN / ML PREDICTION RESEARCH PIPELINE                         |
|  - Research prototype (`model_v1.0.json`, logistic regression with student-grouped cross-split).   |
|  - Status: EXPERIMENTAL / NOT_VERIFIED (`isOperational: false`).                                  |
|  - Evaluates auxiliary failure probability on synthetic cohort distributions.                      |
|  - BLOCKED from production execution until real ERP outcome data and IRB approvals are certified. |
+---------------------------------------------------------------------------------------------------+
```

---

## 3. Data Inventory & Outcome Label Audit

An exhaustive inventory of current repository data confirms:
1. **Current Production / Live Data:** Unlabelled. The system currently connects to no live ERP database and operates in isolated demo mode (`ENABLE_DEMO_MODE="true"`).
2. **Historical Longitudinal Records:** Zero multi-year historical semester transition records exist with verified ground truth (e.g., whether a student in Semester 3 failed Semester 4 or dropped out).
3. **Synthetic Dataset (`ml/data/synthetic_cohorts.csv`):** Generated via mathematical Gaussian sampling (`ml/generate_dataset.py`) simulating 500 synthetic students over 4 terms.
4. **Target Leakage Safeguards:** Features are strictly sampled at term cutoff $t$ prior to outcome measurement at term $t+1$.
5. **Ethical Evaluation:** Because synthetic distributions cannot capture unobserved socio-economic, pedagogical, or institutional dynamics, deploying any statistical model trained on synthetic data to make real-world student decisions violates the primary principle: *Never claim a model is reliable without suitable labelled data and proper validation.*

---

## 4. scikit-learn Evaluation & Training Pipeline

A reproducible scikit-learn training pipeline (`ml/train.py` and `ml/evaluate.py`) is preserved for future institutional activation when real labelled data becomes available:

- **Algorithm:** Calibrated Logistic Regression with L2 regularization.
- **Split Strategy:** Student-grouped 70% Train, 15% Validation, 15% Test (ensures no data leakage across longitudinal student terms).
- **Features (Pre-Cutoff Only):**
  - `current_gpa` (normalized CBCS CGPA / 2.5)
  - `attendance_rate` (percentage)
  - `assignment_submission_rate` (percentage)
  - `lms_activity_hours_per_week` (numeric)
  - `semester` (term index)
  - `course_failures_count` (active backlogs)
  - `gpa_drop_flag` (binary indicator for $>0.3$ GPA drop)
  - `is_gpa_missing`, `is_attendance_missing`, `is_lms_missing` (explicit missingness flags)
- **Imputation:** Median imputation fitted strictly on the training partition.
- **Scaling:** Standard z-score normalization fitted strictly on the training partition.

---

## 5. Non-Punitive & Human-in-the-Loop Safeguards

1. **No Automated Disciplinary Actions:** Risk scores and probability estimates never trigger automatic suspensions, debarments, or grade reductions.
2. **Supportive Intervention Triggers:** All high-risk alerts trigger supportive faculty mentoring, academic counseling, or tutoring referrals.
3. **Missing Data Protection:** Missing attendance or CGPA (such as for newly enrolled First Year Semester 1 students) is explicitly marked `"Not recorded"` with an `isInsufficientData` flag. No artificial failure scores or default penalties are applied.
4. **Human Final Authority:** Consequential academic decisions remain exclusively with authorized faculty advisors, departmental heads, and academic review committees.

---

## 6. Pre-requisites for Production ML Activation

Activation of production ML risk prediction requires:
1. Extraction and anonymization of at least 3 historical academic cohorts (minimum 3,000 students over $\ge 4$ completed semesters).
2. Institutional validation of outcome definition (e.g., academic probation, semester repetition, or degree attrition).
3. Calibration check across degree programs (B.Tech, B.Sc, M.Tech, MBA) to ensure equalized error rates and absence of algorithmic bias.
4. Formal review and written authorization from the University Academic Council and Data Governance Board.

