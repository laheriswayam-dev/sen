"""
EDU-INSIGHT — Machine Learning Evaluation & Diagnostics Pipeline (scikit-learn)
Evaluates trained scikit-learn model artifact on test cohort data and produces diagnostic reports.
"""

import os
import json
import numpy as np
import sklearn
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    brier_score_loss,
    confusion_matrix,
    classification_report,
)
from train import (
    load_dataset,
    prepare_arrays,
    FEATURE_NAMES,
    CONTINUOUS_FEATURES,
    MISSING_FLAGS,
)
from sklearn.model_selection import GroupShuffleSplit

def run_evaluation(model_path="ml/models/model_v1.0.json", data_path="ml/data/synthetic_cohorts.csv"):
    if not os.path.exists(model_path):
        from train import train_and_export_pipeline
        train_and_export_pipeline()

    with open(model_path, "r", encoding="utf-8") as f:
        model = json.load(f)

    rows = load_dataset(data_path)
    X_cont, X_flags, y, groups = prepare_arrays(rows)

    # Recreate the exact same GroupShuffleSplit
    gss = GroupShuffleSplit(n_splits=1, train_size=0.70, random_state=model.get("randomSeed", 42))
    train_idx, temp_idx = next(gss.split(X_cont, y, groups))

    temp_groups = groups[temp_idx]
    gss_val = GroupShuffleSplit(n_splits=1, train_size=0.50, random_state=model.get("randomSeed", 42))
    val_sub_idx, test_sub_idx = next(gss_val.split(X_cont[temp_idx], y[temp_idx], temp_groups))
    test_idx = temp_idx[test_sub_idx]

    # Preprocess test set using saved parameters
    prep_stats = model["preprocessingStats"]
    X_cont_test_imp = np.copy(X_cont[test_idx])
    for i, feat in enumerate(CONTINUOUS_FEATURES):
        med = prep_stats[feat]["median"]
        mask = np.isnan(X_cont_test_imp[:, i])
        X_cont_test_imp[mask, i] = med

    X_cont_test_scl = np.copy(X_cont_test_imp)
    for i, feat in enumerate(CONTINUOUS_FEATURES):
        mean = prep_stats[feat]["mean"]
        std = prep_stats[feat]["std"]
        X_cont_test_scl[:, i] = (X_cont_test_scl[:, i] - mean) / std

    X_test_full = np.hstack([X_cont_test_scl, X_flags[test_idx]])

    # Calculate logit: z = intercept + sum(w_i * x_i)
    weights = np.array([model["featureWeights"][f] for f in FEATURE_NAMES])
    intercept = model["intercept"]
    threshold = model.get("decisionThreshold", 0.50)

    logits = intercept + np.dot(X_test_full, weights)
    clipped_logits = np.clip(logits, -15.0, 15.0)
    probs = 1.0 / (1.0 + np.exp(-clipped_logits))
    preds = (probs >= threshold).astype(int)
    y_test = y[test_idx]

    acc = accuracy_score(y_test, preds)
    prec = precision_score(y_test, preds, zero_division=0)
    rec = recall_score(y_test, preds, zero_division=0)
    f1 = f1_score(y_test, preds, zero_division=0)
    auc = roc_auc_score(y_test, probs)
    brier = brier_score_loss(y_test, probs)
    cm = confusion_matrix(y_test, preds, labels=[0, 1])
    tn, fp, fn, tp = cm.ravel()

    pos_count = int(np.sum(y_test))
    neg_count = len(y_test) - pos_count
    fn_rate = fn / (fn + tp) if (fn + tp) > 0 else 0.0
    fp_rate = fp / (fp + tn) if (fp + tn) > 0 else 0.0

    print("=" * 70)
    print(f"EDU-INSIGHT — Model Evaluation: {model['modelVersion']}")
    print(f"Model Type:   {model['modelType']}")
    print(f"Status:       {model['modelStatus']} ({model['statusExplanation']})")
    print(f"Provenance:   {model['datasetProvenance']}")
    print("=" * 70)
    print(f"Target:               {model['targetDefinition']}")
    print(f"Test Partition Size:  {len(y_test)} records ({pos_count} positive at-risk, {neg_count} negative on-track)")
    print(f"Decision Threshold:   {threshold:.2f}")
    print(f"Accuracy:             {acc * 100:.2f}%")
    print(f"Precision:            {prec * 100:.2f}%")
    print(f"Recall:               {rec * 100:.2f}%")
    print(f"F1-Score:             {f1:.4f}")
    print(f"ROC-AUC:              {auc:.4f}")
    print(f"Brier Score Loss:     {brier:.4f}")
    print(f"False Positive Rate:  {fp_rate * 100:.2f}%")
    print(f"False Negative Rate:  {fn_rate * 100:.2f}%")
    print("\nConfusion Matrix:")
    print(f"  True Positives  (TP): {tp:>4}  |  False Positives (FP): {fp:>4}")
    print(f"  False Negatives (FN): {fn:>4}  |  True Negatives  (TN): {tn:>4}")
    print("=" * 70)

    # Threshold sensitivity comparison
    print("\n--- Sensitivity Across Thresholds ---")
    print(f"{'Threshold':<10} {'Precision':<12} {'Recall':<10} {'F1-Score':<10} {'FN Rate':<10}")
    for th in [0.30, 0.40, 0.50, 0.60, 0.70]:
        t_preds = (probs >= th).astype(int)
        t_cm = confusion_matrix(y_test, t_preds, labels=[0, 1])
        t_tn, t_fp, t_fn, t_tp = t_cm.ravel()
        p = precision_score(y_test, t_preds, zero_division=0)
        r = recall_score(y_test, t_preds, zero_division=0)
        f = f1_score(y_test, t_preds, zero_division=0)
        r_fn = t_fn / (t_fn + t_tp) if (t_fn + t_tp) > 0 else 0.0
        print(f"{th:<10.2f} {p*100:<11.1f}% {r*100:<9.1f}% {f:<10.4f} {r_fn*100:<9.1f}%")

    print("=" * 70)

    return {
        "accuracy": acc,
        "precision": prec,
        "recall": rec,
        "f1": f1,
        "rocAuc": auc,
        "brierScore": brier,
        "confusionMatrix": {"tp": tp, "fp": fp, "tn": tn, "fn": fn},
    }

if __name__ == "__main__":
    run_evaluation()
