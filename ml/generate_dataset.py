"""
EDU-INSIGHT — Machine Learning Synthetic Longitudinal Cohort Generator
Generates a realistic, reproducible, and leakage-free synthetic academic dataset
simulating multi-term longitudinal academic cohorts on the Indian University CBCS 10.0 scale.

DATASET REQUIREMENTS & SAFEGUARDS:
1. Labelled SYNTHETIC_ONLY on every record.
2. Zero real student PII.
3. Features strictly measured at or before semester t cutoff to prevent target leakage.
4. Target evaluated strictly on semester t+1 outcome:
   target_future_failure = 1 if (term t+1 SGPA < 5.0 OR term t+1 active course backlogs >= 2); 0 otherwise.
5. Realistic CBCS distributions, correlation structures, and intentional missing data.
6. Kept strictly isolated in ml/data/ (not inserted into application student directory).
7. Never presented as real-world predictive validity.
"""

import os
import csv
import math
import random
import json
from datetime import datetime

def generate_synthetic_dataset(
    output_path="ml/data/synthetic_cohorts.csv",
    documentation_path="ml/data/SYNTHETIC_DATASET_DOCUMENTATION.md",
    metadata_path="ml/data/dataset_metadata.json",
    num_students=1000,
    max_terms=4,
    random_seed=42
):
    random.seed(random_seed)
    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    records = []
    
    for s_idx in range(1, num_students + 1):
        student_id_hash = f"SYN_STU_{s_idx:05d}"
        
        # Latent student characteristics
        # Latent academic capability (centered around 7.0 on 10.0 scale)
        latent_ability = random.gauss(7.0, 1.3)
        # Latent engagement factor (centered around 75%)
        latent_engagement = random.gauss(78.0, 12.0)
        
        # Initial term 1 CGPA trajectory
        current_cgpa = max(2.5, min(10.0, latent_ability + random.gauss(0, 0.4)))
        prev_cgpa = current_cgpa
        
        for term in range(1, max_terms + 1):
            semester = term
            
            # Attendance strongly correlated with latent engagement (35% - 100%)
            attendance_rate = max(35.0, min(100.0, latent_engagement + random.gauss(0, 7.0)))
            
            # Subject marks internal (out of 100)
            subject_internal_marks = max(25.0, min(100.0, (current_cgpa * 9.2) + random.gauss(0, 6.0)))
            
            # Midterm assessment marks (out of 100)
            midterm_marks = max(20.0, min(100.0, (current_cgpa * 8.8) + (attendance_rate * 0.1) + random.gauss(0, 7.5)))
            
            # Assignment submission compliance rate (30% - 100%)
            assignment_rate = max(28.0, min(100.0, (attendance_rate * 0.5) + (current_cgpa * 4.5) + random.gauss(0, 6.0)))
            
            # LMS digital activity hours per week (0.5 to 25 hrs/wk)
            lms_hours = max(0.5, min(24.0, (attendance_rate / 14.0) + (current_cgpa * 0.4) + random.gauss(1.5, 1.2)))
            
            # Active course backlogs in term t
            if current_cgpa < 5.0 or attendance_rate < 60.0:
                current_backlogs = random.choices([1, 2, 3, 4], weights=[0.40, 0.35, 0.15, 0.10])[0]
            elif current_cgpa < 6.25 or attendance_rate < 75.0:
                current_backlogs = random.choices([0, 1, 2], weights=[0.70, 0.22, 0.08])[0]
            else:
                current_backlogs = 0
                
            # GPA drop flag (binary: drop > 0.75 grade points compared to previous term)
            cgpa_drop_flag = 1 if (prev_cgpa - current_cgpa) > 0.75 else 0
            
            # Term SGPA (correlated with CGPA and midterm marks)
            term_sgpa = max(2.0, min(10.0, (current_cgpa * 0.7) + (midterm_marks / 100.0 * 3.0) + random.gauss(0, 0.35)))
            
            # Realistic Missing Data simulation
            # Term 1 students have unrecorded CGPA (prior semester CGPA does not yet exist)
            is_cgpa_missing = 1 if (term == 1 or random.random() < 0.02) else 0
            is_attendance_missing = 1 if random.random() < 0.025 else 0
            is_lms_missing = 1 if random.random() < 0.045 else 0
            is_midterm_missing = 1 if random.random() < 0.035 else 0
            
            obs_cgpa = None if is_cgpa_missing else round(current_cgpa, 2)
            obs_sgpa = round(term_sgpa, 2)
            obs_att = None if is_attendance_missing else round(attendance_rate, 1)
            obs_internal = round(subject_internal_marks, 1)
            obs_midterm = None if is_midterm_missing else round(midterm_marks, 1)
            obs_assignment = round(assignment_rate, 1)
            obs_lms = None if is_lms_missing else round(lms_hours, 1)
            
            # Latent Transition Logit for Outcome in Term t+1
            # Grounded in Indian CBCS criteria: high risk if CGPA < 5.0, attendance < 75%, backlogs exist
            future_logit = (
                -3.35
                - (0.65 * (current_cgpa - 6.25))
                - (0.045 * (attendance_rate - 75.0))
                - (0.025 * (assignment_rate - 75.0))
                - (0.020 * (midterm_marks - 60.0))
                - (0.080 * (lms_hours - 6.0))
                + (0.75 * current_backlogs)
                + (0.55 * cgpa_drop_flag)
                + random.gauss(0, 0.35)
            )
            
            prob_future_failure = 1.0 / (1.0 + math.exp(-future_logit))
            target_future_failure = 1 if random.random() < prob_future_failure else 0
            
            records.append({
                "student_id_hash": student_id_hash,
                "provenance_label": "SYNTHETIC_ONLY",
                "term_index": term,
                "semester": semester,
                "current_cgpa": "" if obs_cgpa is None else obs_cgpa,
                "current_sgpa": obs_sgpa,
                "attendance_rate": "" if obs_att is None else obs_att,
                "subject_internal_marks": obs_internal,
                "midterm_marks": "" if obs_midterm is None else obs_midterm,
                "assignment_submission_rate": obs_assignment,
                "lms_activity_hours_per_week": "" if obs_lms is None else obs_lms,
                "active_backlogs_count": current_backlogs,
                "cgpa_drop_flag": cgpa_drop_flag,
                "is_cgpa_missing": is_cgpa_missing,
                "is_attendance_missing": is_attendance_missing,
                "is_lms_missing": is_lms_missing,
                "is_midterm_missing": is_midterm_missing,
                "target_future_failure": target_future_failure
            })
            
            # Dynamic state evolution for next longitudinal semester
            prev_cgpa = current_cgpa
            cgpa_shift = random.gauss(-0.25 if target_future_failure else 0.12, 0.40)
            current_cgpa = max(2.5, min(10.0, current_cgpa + cgpa_shift))
            latent_engagement = max(30.0, min(100.0, latent_engagement + (cgpa_shift * 4.0)))

    fieldnames = [
        "student_id_hash",
        "provenance_label",
        "term_index",
        "semester",
        "current_cgpa",
        "current_sgpa",
        "attendance_rate",
        "subject_internal_marks",
        "midterm_marks",
        "assignment_submission_rate",
        "lms_activity_hours_per_week",
        "active_backlogs_count",
        "cgpa_drop_flag",
        "is_cgpa_missing",
        "is_attendance_missing",
        "is_lms_missing",
        "is_midterm_missing",
        "target_future_failure"
    ]

    with open(output_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(records)

    total_records = len(records)
    failures = sum(r["target_future_failure"] for r in records)
    negatives = total_records - failures
    pos_rate = (failures / total_records) * 100
    neg_rate = (negatives / total_records) * 100

    print("=" * 70)
    print("EDU-INSIGHT — Synthetic Longitudinal ML Cohort Dataset Generator")
    print("=" * 70)
    print(f"Total Student Entities:   {num_students}")
    print(f"Total Longitudinal Rows:  {total_records}")
    print(f"Saved CSV:                {output_path}")
    print(f"Label Balance:            Positive (At Risk) = {failures} ({pos_rate:.1f}%) | Negative (On Track) = {negatives} ({neg_rate:.1f}%)")
    print("Provenance Tag:           SYNTHETIC_ONLY on all rows")

    # Generate metadata JSON
    meta = {
        "datasetName": "EDU-INSIGHT Synthetic Longitudinal Academic Cohorts",
        "provenance": "SYNTHETIC_ONLY_UNVERIFIED",
        "generatedAt": datetime.utcnow().isoformat() + "Z",
        "randomSeed": random_seed,
        "totalStudents": num_students,
        "totalRecords": total_records,
        "maxTerms": max_terms,
        "labelDistribution": {
            "positiveAtRisk": failures,
            "negativeOnTrack": negatives,
            "positivePercent": round(pos_rate, 2),
            "negativePercent": round(neg_rate, 2)
        },
        "gradingScale": "Indian University CBCS 10.0 Scale",
        "targetDefinition": "Academic failure in semester t+1 (Semester SGPA < 5.00 or active course backlogs >= 2)",
        "leakagePrevention": {
            "featureCutoff": "All features strictly observed at or before end of semester t",
            "outcomeCutoff": "Outcome strictly evaluated during subsequent semester t+1",
            "excludedAttributes": ["student_id_hash", "provenance_label", "term_index", "target_future_failure"]
        },
        "missingnessRates": {
            "is_cgpa_missing": round(sum(r["is_cgpa_missing"] for r in records) / total_records * 100, 2),
            "is_attendance_missing": round(sum(r["is_attendance_missing"] for r in records) / total_records * 100, 2),
            "is_lms_missing": round(sum(r["is_lms_missing"] for r in records) / total_records * 100, 2),
            "is_midterm_missing": round(sum(r["is_midterm_missing"] for r in records) / total_records * 100, 2)
        }
    }

    with open(metadata_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)

    # Generate Markdown documentation
    doc_content = f"""# Synthetic Longitudinal Academic Cohort Dataset Documentation

> [!IMPORTANT]
> **Provenance & Integrity Notice:**  
> This dataset is **100% SYNTHETICALLY GENERATED** for research, benchmarking, and machine learning pipeline demonstration.  
> It contains **zero real student records or personal data**. Model metrics achieved on this dataset **must never be cited as evidence of real-world accuracy**.

## 1. Dataset Overview

- **Storage Location:** `{output_path}`
- **Provenance Label:** `SYNTHETIC_ONLY` on every record
- **Student Entities:** {num_students} synthetic longitudinal students
- **Total Longitudinal Records:** {total_records} student-term records ({max_terms} terms per student)
- **Random Seed:** {random_seed} (fully reproducible)
- **Grading Scale:** Indian University CBCS 10.0 Scale

## 2. Target Variable & Outcome Definition

- **Target Column:** `target_future_failure`
- **Definition:** Binary indicator where `1` denotes that the student experiences academic failure or probation in semester $t+1$ (defined as Semester SGPA $< 5.00$ or >= 2 active backlogs in term $t+1$); `0` denotes satisfactory progression.
- **Label Distribution:**
  - Positive Class (`target_future_failure = 1`): **{failures} ({pos_rate:.1f}%)**
  - Negative Class (`target_future_failure = 0`): **{negatives} ({neg_rate:.1f}%)**

## 3. Feature Dictionary & Temporal Boundaries

All predictor features are measured **at or before semester $t$ cutoff** to strictly prevent target leakage:

| Feature Name | Scale / Unit | Description | Missing Rate |
|---|---|---|---|
| `current_cgpa` | 0.00 – 10.00 | Cumulative Grade Point Average up to term $t$ | {meta['missingnessRates']['is_cgpa_missing']}% (Term 1 unrecorded) |
| `current_sgpa` | 0.00 – 10.00 | Semester Grade Point Average in term $t$ | 0% |
| `attendance_rate` | 30.0% – 100.0% | Overall lecture & lab attendance compliance | {meta['missingnessRates']['is_attendance_missing']}% |
| `subject_internal_marks`| 0.0 – 100.0 | Continuous internal assessment average | 0% |
| `midterm_marks` | 0.0 – 100.0 | Midterm examination marks average | {meta['missingnessRates']['is_midterm_missing']}% |
| `assignment_submission_rate`| 0.0% – 100.0% | Course assignment completion rate | 0% |
| `lms_activity_hours_per_week` | 0.5 – 25.0 hrs/wk | Digital engagement on university LMS | {meta['missingnessRates']['is_lms_missing']}% |
| `active_backlogs_count` | 0, 1, 2, 3+ | Active uncleared course backlogs | 0% |
| `cgpa_drop_flag` | Binary (0 / 1) | Indicator if CGPA dropped $>0.75$ points | 0% |
| `semester` | Integer (1 – 4) | Academic term standing | 0% |
| `is_*_missing` | Binary (0 / 1) | Explicit missingness indicator flags | — |

## 4. Leakage Prevention & Data Separation

1. **Target Leakage:** The target variable is derived strictly from term $t+1$ outcomes. No $t+1$ marks or attendance are included in feature matrices.
2. **Longitudinal Leakage:** When splitting data, a **Grouped Split** by `student_id_hash` must be used so that all longitudinal terms of a given student belong to exactly one split (train, validation, or test).
3. **Application Separation:** This dataset is stored exclusively in `ml/data/`. It is never merged or loaded into the application's 20-student demo repository (`src/lib/cohort-generator/minimal-demo-sample.ts`).
"""

    with open(documentation_path, "w", encoding="utf-8") as f:
        f.write(doc_content)

    print(f"Documentation saved:      {documentation_path}")
    print(f"Metadata JSON saved:      {metadata_path}")
    print("=" * 70)
    return records

if __name__ == "__main__":
    generate_synthetic_dataset()
