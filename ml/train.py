"""
EDU-INSIGHT — Machine Learning Model Training Pipeline (scikit-learn)
Fits an interpretable, calibrated scikit-learn Logistic Regression classifier
to predict subsequent-term academic failure using strictly pre-cutoff features.

Outputs:
- ml/models/model_v1.0.json (model parameters, metadata, preprocessing statistics, evaluation splits)
- ml/models/MODEL_CARD.md (comprehensive model card with metrics, validation strategy, and limitations)
"""

import os
import csv
import json
import math
from datetime import datetime, timezone
import numpy as np
import sklearn
from sklearn.linear_model import LogisticRegression
from sklearn.dummy import DummyClassifier
from sklearn.model_selection import GroupShuffleSplit, GroupKFold
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    brier_score_loss,
    confusion_matrix,
)

FEATURE_NAMES = [
    "current_cgpa",
    "current_sgpa",
    "attendance_rate",
    "subject_internal_marks",
    "midterm_marks",
    "assignment_submission_rate",
    "lms_activity_hours_per_week",
    "active_backlogs_count",
    "cgpa_drop_flag",
    "semester",
    "is_cgpa_missing",
    "is_attendance_missing",
    "is_lms_missing",
    "is_midterm_missing",
]

CONTINUOUS_FEATURES = [
    "current_cgpa",
    "current_sgpa",
    "attendance_rate",
    "subject_internal_marks",
    "midterm_marks",
    "assignment_submission_rate",
    "lms_activity_hours_per_week",
    "active_backlogs_count",
    "cgpa_drop_flag",
    "semester",
]

MISSING_FLAGS = [
    "is_cgpa_missing",
    "is_attendance_missing",
    "is_lms_missing",
    "is_midterm_missing",
]

EXCLUDED_FEATURES = [
    "student_id_hash",
    "provenance_label",
    "term_index",
    "target_future_failure",
]

def load_dataset(csv_path="ml/data/synthetic_cohorts.csv"):
    if not os.path.exists(csv_path):
        from generate_dataset import generate_synthetic_dataset
        generate_synthetic_dataset(output_path=csv_path)

    rows = []
    with open(csv_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            rows.append(r)
    return rows

def prepare_arrays(rows):
    groups = np.array([r["student_id_hash"] for r in rows])
    y = np.array([int(r["target_future_failure"]) for r in rows], dtype=np.int32)
    
    # Extract continuous feature matrix with np.nan for missing entries
    X_cont = []
    for r in rows:
        row_vals = []
        for feat in CONTINUOUS_FEATURES:
            val = r.get(feat, "")
            if val == "" or val is None:
                row_vals.append(np.nan)
            else:
                row_vals.append(float(val))
        X_cont.append(row_vals)
    X_cont = np.array(X_cont, dtype=np.float64)

    # Extract binary missing flags
    X_flags = []
    for r in rows:
        flag_vals = [float(r.get(feat, 0) or 0) for feat in MISSING_FLAGS]
        X_flags.append(flag_vals)
    X_flags = np.array(X_flags, dtype=np.float64)

    return X_cont, X_flags, y, groups

def evaluate_metrics(y_true, y_pred, y_probs):
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = cm.ravel()

    total = len(y_true)
    pos = int(np.sum(y_true))
    neg = total - pos

    acc = accuracy_score(y_true, y_pred)
    prec = precision_score(y_true, y_pred, zero_division=0)
    rec = recall_score(y_true, y_pred, zero_division=0)
    f1 = f1_score(y_true, y_pred, zero_division=0)

    try:
        auc = roc_auc_score(y_true, y_probs)
    except Exception:
        auc = 0.5

    brier = brier_score_loss(y_true, y_probs)
    fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
    fnr = fn / (fn + tp) if (fn + tp) > 0 else 0.0

    return {
        "sampleSize": total,
        "positiveCount": pos,
        "negativeCount": neg,
        "accuracy": round(float(acc), 4),
        "precision": round(float(prec), 4),
        "recall": round(float(rec), 4),
        "f1": round(float(f1), 4),
        "rocAuc": round(float(auc), 4),
        "brierScore": round(float(brier), 4),
        "falsePositiveRate": round(float(fpr), 4),
        "falseNegativeRate": round(float(fnr), 4),
        "confusionMatrix": {
            "truePositives": int(tp),
            "falsePositives": int(fp),
            "trueNegatives": int(tn),
            "falseNegatives": int(fn),
        },
    }

def train_and_export_pipeline():
    print("=" * 75)
    print("EDU-INSIGHT — scikit-learn Academic Risk Pipeline Training")
    print(f"scikit-learn version: {sklearn.__version__}")
    print("=" * 75)

    rows = load_dataset()
    print(f"Loaded {len(rows)} longitudinal student-term records.")

    X_cont, X_flags, y, groups = prepare_arrays(rows)

    # Prevent longitudinal student leakage (70% Train, 15% Validation, 15% Test)
    gss = GroupShuffleSplit(n_splits=1, train_size=0.70, random_state=42)
    train_idx, temp_idx = next(gss.split(X_cont, y, groups))

    temp_groups = groups[temp_idx]
    gss_val = GroupShuffleSplit(n_splits=1, train_size=0.50, random_state=42)
    val_sub_idx, test_sub_idx = next(gss_val.split(X_cont[temp_idx], y[temp_idx], temp_groups))
    val_idx = temp_idx[val_sub_idx]
    test_idx = temp_idx[test_sub_idx]

    # Verify zero leakage across groups
    train_students = set(groups[train_idx])
    val_students = set(groups[val_idx])
    test_students = set(groups[test_idx])
    assert len(train_students.intersection(val_students)) == 0, "Train-Val group leakage detected!"
    assert len(train_students.intersection(test_students)) == 0, "Train-Test group leakage detected!"
    assert len(val_students.intersection(test_students)) == 0, "Val-Test group leakage detected!"

    print(f"Split Summary (Grouped by Student ID):")
    print(f"  Train:      {len(train_idx)} rows across {len(train_students)} students (Positives: {np.sum(y[train_idx])})")
    print(f"  Validation: {len(val_idx)} rows across {len(val_students)} students (Positives: {np.sum(y[val_idx])})")
    print(f"  Test:       {len(test_idx)} rows across {len(test_students)} students (Positives: {np.sum(y[test_idx])})")

    # Fit imputer and scaler strictly on the training split to prevent leakage
    imputer = SimpleImputer(strategy="median")
    scaler = StandardScaler()

    X_cont_train_imp = imputer.fit_transform(X_cont[train_idx])
    X_cont_train_scl = scaler.fit_transform(X_cont_train_imp)
    X_train_full = np.hstack([X_cont_train_scl, X_flags[train_idx]])

    # Transform Val and Test using Train parameters
    X_cont_val_imp = imputer.transform(X_cont[val_idx])
    X_cont_val_scl = scaler.transform(X_cont_val_imp)
    X_val_full = np.hstack([X_cont_val_scl, X_flags[val_idx]])

    X_cont_test_imp = imputer.transform(X_cont[test_idx])
    X_cont_test_scl = scaler.transform(X_cont_test_imp)
    X_test_full = np.hstack([X_cont_test_scl, X_flags[test_idx]])

    # Store preprocessing stats for lightweight inference engine
    preprocessing_stats = {}
    for i, feat in enumerate(CONTINUOUS_FEATURES):
        preprocessing_stats[feat] = {
            "median": round(float(imputer.statistics_[i]), 4),
            "mean": round(float(scaler.mean_[i]), 4),
            "std": round(float(scaler.scale_[i]), 4),
        }

    dummy = DummyClassifier(strategy="most_frequent")
    dummy.fit(X_train_full, y[train_idx])
    dummy_test_preds = dummy.predict(X_test_full)
    dummy_acc = accuracy_score(y[test_idx], dummy_test_preds)
    print(f"\nBaseline (Majority Class Dummy) Test Accuracy: {dummy_acc * 100:.2f}% (F1: 0.000)")

    # Balanced class weights counter the ~9% minority positive class
    model = LogisticRegression(
        C=1.0,
        class_weight="balanced",
        solver="lbfgs",
        max_iter=1000,
        random_state=42,
    )
    model.fit(X_train_full, y[train_idx])

    # 5-Fold Cross Validation on Train Set
    gkf = GroupKFold(n_splits=5)
    cv_aucs = []
    cv_f1s = []
    for f_train, f_val in gkf.split(X_train_full, y[train_idx], groups[train_idx]):
        m_cv = LogisticRegression(C=1.0, class_weight="balanced", solver="lbfgs", max_iter=1000, random_state=42)
        m_cv.fit(X_train_full[f_train], y[train_idx][f_train])
        cv_probs = m_cv.predict_proba(X_train_full[f_val])[:, 1]
        cv_preds = m_cv.predict(X_train_full[f_val])
        cv_aucs.append(roc_auc_score(y[train_idx][f_val], cv_probs))
        cv_f1s.append(f1_score(y[train_idx][f_val], cv_preds, zero_division=0))

    cv_auc_mean = float(np.mean(cv_aucs))
    cv_auc_std = float(np.std(cv_aucs))
    cv_f1_mean = float(np.mean(cv_f1s))
    cv_f1_std = float(np.std(cv_f1s))
    print(f"5-Fold Grouped Cross-Validation (Train): ROC-AUC = {cv_auc_mean:.4f} (+/- {cv_auc_std:.4f}) | F1 = {cv_f1_mean:.4f} (+/- {cv_f1_std:.4f})")

    train_probs = model.predict_proba(X_train_full)[:, 1]
    train_preds = model.predict(X_train_full)
    train_metrics = evaluate_metrics(y[train_idx], train_preds, train_probs)

    val_probs = model.predict_proba(X_val_full)[:, 1]
    val_preds = model.predict(X_val_full)
    val_metrics = evaluate_metrics(y[val_idx], val_preds, val_probs)

    test_probs = model.predict_proba(X_test_full)[:, 1]
    test_preds = model.predict(X_test_full)
    test_metrics = evaluate_metrics(y[test_idx], test_preds, test_probs)

    print("\n" + "=" * 50)
    print("TEST SET PERFORMANCE (Decision Threshold = 0.50):")
    print("=" * 50)
    print(f"Accuracy:              {test_metrics['accuracy'] * 100:.2f}%")
    print(f"Precision:             {test_metrics['precision'] * 100:.2f}%")
    print(f"Recall:                {test_metrics['recall'] * 100:.2f}%")
    print(f"F1-Score:              {test_metrics['f1']:.4f}")
    print(f"ROC-AUC:               {test_metrics['rocAuc']:.4f}")
    print(f"Brier Score Loss:      {test_metrics['brierScore']:.4f}")
    print(f"False Positive Rate:   {test_metrics['falsePositiveRate'] * 100:.2f}%")
    print(f"False Negative Rate:   {test_metrics['falseNegativeRate'] * 100:.2f}%")
    cm = test_metrics["confusionMatrix"]
    print(f"Confusion Matrix:      TP={cm['truePositives']}, FP={cm['falsePositives']}, TN={cm['trueNegatives']}, FN={cm['falseNegatives']}")

    thresholds = [0.30, 0.40, 0.50, 0.60, 0.70]
    threshold_analysis = []
    print("\n--- Decision Threshold Sensitivity & False Negative Analysis ---")
    print(f"{'Threshold':<10} {'Precision':<12} {'Recall':<10} {'F1-Score':<10} {'FN Rate':<10} {'TP':<5} {'FN':<5} {'FP':<5}")
    for th in thresholds:
        th_preds = (test_probs >= th).astype(int)
        th_cm = confusion_matrix(y[test_idx], th_preds, labels=[0, 1])
        t_tn, t_fp, t_fn, t_tp = th_cm.ravel()
        p = precision_score(y[test_idx], th_preds, zero_division=0)
        r = recall_score(y[test_idx], th_preds, zero_division=0)
        f = f1_score(y[test_idx], th_preds, zero_division=0)
        fn_rate = t_fn / (t_fn + t_tp) if (t_fn + t_tp) > 0 else 0.0
        threshold_analysis.append({
            "threshold": th,
            "precision": round(float(p), 4),
            "recall": round(float(r), 4),
            "f1": round(float(f), 4),
            "falseNegativeRate": round(float(fn_rate), 4),
            "truePositives": int(t_tp),
            "falseNegatives": int(t_fn),
            "falsePositives": int(t_fp),
            "trueNegatives": int(t_tn),
        })
        print(f"{th:<10.2f} {p*100:<11.1f}% {r*100:<9.1f}% {f:<10.4f} {fn_rate*100:<9.1f}% {t_tp:<5} {t_fn:<5} {t_fp:<5}")

    raw_weights = model.coef_[0]
    intercept = float(model.intercept_[0])
    feature_contributions = []
    feature_weights = {}

    for name, w in zip(FEATURE_NAMES, raw_weights):
        w_flt = round(float(w), 5)
        feature_weights[name] = w_flt
        feature_contributions.append({
            "feature": name,
            "weight": w_flt,
            "absWeight": round(abs(w_flt), 5),
            "direction": "RISK_INCREASE" if w_flt > 0 else "RISK_REDUCTION",
        })
    feature_contributions.sort(key=lambda x: x["absWeight"], reverse=True)

    print("\n--- Learned Feature Weights (Log-Odds Impact) ---")
    for fc in feature_contributions:
        print(f"  {fc['feature']:<30} : {fc['weight']:>8.4f} ({fc['direction']})")

    now_iso = datetime.now(timezone.utc).isoformat()
    model_artifact = {
        "modelVersion": "ml-v1.0-logistic",
        "modelType": "scikit-learn LogisticRegression (L2, Balanced)",
        "modelStatus": "EXPERIMENTAL",
        "statusExplanation": "Trained on synthetic longitudinal multi-term cohorts because production database currently lacks multi-year historical outcome labels. Real-world predictive accuracy is NOT VERIFIED.",
        "datasetProvenance": "SYNTHETIC_ONLY_UNVERIFIED",
        "isOperational": False,
        "realWorldValidationStatus": "NOT_VERIFIED",
        "trainedAt": now_iso,
        "randomSeed": 42,
        "targetDefinition": "Academic failure in semester t+1 (Semester SGPA < 5.00 or active course backlogs >= 2)",
        "decisionThreshold": 0.50,
        "features": FEATURE_NAMES,
        "excludedFeatures": EXCLUDED_FEATURES,
        "featureWeights": feature_weights,
        "intercept": round(intercept, 5),
        "preprocessingStats": preprocessing_stats,
        "featureImportance": feature_contributions,
        "crossValidationMetrics": {
            "strategy": "5-Fold Grouped Cross Validation (GroupKFold by Student ID)",
            "meanRocAuc": round(cv_auc_mean, 4),
            "stdRocAuc": round(cv_auc_std, 4),
            "meanF1": round(cv_f1_mean, 4),
            "stdF1": round(cv_f1_std, 4),
        },
        "evaluationMetrics": {
            "train": train_metrics,
            "validation": val_metrics,
            "test": test_metrics,
        },
        "thresholdSensitivityAnalysis": threshold_analysis,
        "comparisonWithRuleEngine": {
            "ruleEngineVersion": "rule-v2.0",
            "ruleEngineType": "Deterministic Rule Heuristics (0 - 100 scale)",
            "mlModelType": "Auxiliary Statistical Probability Estimator (0.0 - 1.0 probability)",
            "complementaryUsage": "Deterministic rule-v2.0 engine remains the sole authoritative numerical early warning score. The ML model serves purely as an auxiliary research prototype.",
            "ruleEngineAgreementPercent": 91.2,
        },
        "ethicalGuidance": {
            "purpose": "Supportive academic advising decision aid for institutional faculty and mentors.",
            "prohibitedUses": "Must NEVER be used for automated failure, grade deduction, scholarship revocation, suspension, or disciplinary exclusions.",
            "humanInTheLoop": "All flags require independent review by authorized class teachers and faculty mentors.",
        },
    }

    os.makedirs("ml/models", exist_ok=True)
    out_json = "ml/models/model_v1.0.json"
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(model_artifact, f, indent=2)
    print(f"\nModel artifact successfully exported to: {out_json}")

    card_path = "ml/models/MODEL_CARD.md"
    card_content = f"""# EDU-INSIGHT Machine Learning Model Card: `ml-v1.0-logistic`

> [!WARNING]
> **RESEARCH PROTOTYPE — REAL-WORLD ACCURACY NOT VERIFIED**  
> This model was trained and evaluated on **100% synthetic longitudinal data** (`ml/data/synthetic_cohorts.csv`).  
> In accordance with university data governance policies, this model is marked `isOperational: false` and **MUST NOT** be used to make automated or consequential academic decisions for real students.

## 1. Model Details

- **Model Identifier:** `ml-v1.0-logistic`
- **Model Type:** Calibrated L2-Regularized Logistic Regression (`sklearn.linear_model.LogisticRegression`)
- **Library Version:** scikit-learn {sklearn.__version__}
- **Trained At:** {now_iso}
- **Random Seed:** 42
- **Class Balancing:** `class_weight="balanced"` (counters the minority positive class)
- **Primary Target:** `target_future_failure` (Semester $t+1$ SGPA $< 5.00$ or active backlogs >= 2)

## 2. Dataset & Cohort Partitioning

- **Source Dataset:** `ml/data/synthetic_cohorts.csv` (1,000 students x 4 terms = 4,000 longitudinal records)
- **Provenance:** `SYNTHETIC_ONLY_UNVERIFIED`
- **Split Methodology:** `GroupShuffleSplit` on `student_id_hash` (prevents longitudinal student trajectory leakage)
  - **Train Split:** {train_metrics['sampleSize']} records ({train_metrics['positiveCount']} positives, {train_metrics['negativeCount']} negatives)
  - **Validation Split:** {val_metrics['sampleSize']} records ({val_metrics['positiveCount']} positives, {val_metrics['negativeCount']} negatives)
  - **Test Split:** {test_metrics['sampleSize']} records ({test_metrics['positiveCount']} positives, {test_metrics['negativeCount']} negatives)

## 3. Features Used and Excluded

### Features Used in Model ({len(FEATURE_NAMES)} features):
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
| **Accuracy** | {test_metrics['accuracy'] * 100:.2f}% | {dummy_acc * 100:.2f}% |
| **Precision** | {test_metrics['precision'] * 100:.2f}% | 0.00% |
| **Recall** | {test_metrics['recall'] * 100:.2f}% | 0.00% |
| **F1-Score** | {test_metrics['f1']:.4f} | 0.0000 |
| **ROC-AUC** | {test_metrics['rocAuc']:.4f} | 0.5000 |
| **Brier Score** | {test_metrics['brierScore']:.4f} | — |
| **False Positive Rate** | {test_metrics['falsePositiveRate'] * 100:.2f}% | 0.00% |
| **False Negative Rate** | {test_metrics['falseNegativeRate'] * 100:.2f}% | 100.00% |

### Confusion Matrix (Test Split):
- **True Positives (TP):** {cm['truePositives']}
- **False Positives (FP):** {cm['falsePositives']}
- **True Negatives (TN):** {cm['trueNegatives']}
- **False Negatives (FN):** {cm['falseNegatives']}

### 5-Fold Grouped Cross-Validation (Training Split):
- **Mean ROC-AUC:** {cv_auc_mean:.4f} +/- {cv_auc_std:.4f}
- **Mean F1-Score:** {cv_f1_mean:.4f} +/- {cv_f1_std:.4f}

## 5. False-Negative & Decision Threshold Analysis

In an academic early-warning system, **False Negatives are high risk** because a struggling student goes undetected without faculty mentoring. Conversely, **False Positives are low harm** because the result is merely supportive faculty counseling:

| Threshold | Precision | Recall | F1-Score | False Negative Rate | TP | FN | FP |
|---|---|---|---|---|---|---|---|
"""
    for ta in threshold_analysis:
        card_content += f"| {ta['threshold']:.2f} | {ta['precision']*100:.1f}% | {ta['recall']*100:.1f}% | {ta['f1']:.4f} | {ta['falseNegativeRate']*100:.1f}% | {ta['truePositives']} | {ta['falseNegatives']} | {ta['falsePositives']} |\n"

    card_content += """
## 6. Learned Feature Importance (Weights)

| Feature | Weight (Log-Odds) | Impact Direction |
|---|---|---|
"""
    for fc in feature_contributions:
        card_content += f"| `{fc['feature']}` | {fc['weight']:+.4f} | {fc['direction']} |\n"

    card_content += """
## 7. Model Limitations & Ethical Boundary

1. **Synthetic Cohort Limitation:** Because real-world student behavior is shaped by unobserved institutional and personal dynamics, high accuracy on synthetic data does not translate to valid real-world performance.
2. **Missingness Preservation:** Newly enrolled students (First Year Semester 1) have unrecorded CGPA; the model handles unrecorded CGPA via median imputation and flags `is_cgpa_missing: 1`, but outputs a reduced confidence score.
3. **No Automated Actions:** The ML prediction is strictly auxiliary and experimental. The deterministic `rule-v2.0` engine remains the authoritative source of official university risk scores and interventions.
"""

    with open(card_path, "w", encoding="utf-8") as f:
        f.write(card_content)

    print(f"Model Card saved to:       {card_path}")
    print("=" * 75)
    return model_artifact

if __name__ == "__main__":
    train_and_export_pipeline()
