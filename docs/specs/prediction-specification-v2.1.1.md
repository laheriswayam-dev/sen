# EDU-INSIGHT 2.0 — RESEARCH PREDICTION SPECIFICATION (VERSION 2.1.1)

**Specification Identifier:** `EDU-INSIGHT-SPEC-PRED-V2.1.1`  
**Status:** Approved Research Specification (Offline / Pre-Implementation)  
**Effective Date:** November 2026  
**Supersedes:** Version 2.0.0, Version 2.1.0  

---

## 1. OBJECTIVE & CONCEPTUAL BOUNDARIES

This specification defines the formal input, output, and validation contract for AI-assisted academic risk assessments in EDU-INSIGHT 2.0.

### 1.1 Critical Semantic Correction: Risk Index vs Probability
1. **Target Formalization:** The standardized target identifier is:
   $$\text{predictionTarget} = \text{"NEW\_BACKLOG\_RISK\_INDEX\_NEXT\_TERM"}$$
   *(The previous identifier `NEW_BACKLOG_PROBABILITY_NEXT_TERM` is strictly deprecated and removed).*
2. **Strict Separation of Heuristic Intensity from Statistical Probability:**
   - A **Risk Index** ($0 - 100$) is an ordinal intensity indicator derived from grounded academic evidence (active backlogs, prerequisite chains, credit load, and term SGPA).
   - A **Probability of Failure** ($p \in [0.0, 1.0]$) represents a frequentist or Bayesian likelihood calibrated against empirical multi-semester ground truth.
   - **MANDATORY POLICY:** An index score of $75$ does **NOT** indicate a $75\%$ probability of failure.
   - `calibratedFailureProbability` **MUST REMAIN `null`** until longitudinal cohorts spanning sequential semesters are ingested and subjected to formal isotonic or Platt calibration.

---

## 2. STANDARDIZED RISK TIERS & BACKEND INVARIANTS

The backend verification layer strictly enforces the mathematical relationship between the numeric `riskIndex` and the qualitative `riskClassification`:

| Risk Tier | Numeric Range (`riskIndex`) | Definition & Institutional Action |
|---|---|---|
| **`LOW`** | $0 \le \text{riskIndex} \le 29$ | Normal academic progression; standard mentoring check-ins. |
| **`MODERATE`** | $30 \le \text{riskIndex} \le 59$ | Advisory watch; department mentor consultation recommended. |
| **`CRITICAL`** | $60 \le \text{riskIndex} \le 100$ | Priority academic early warning; formal remedial intervention required. |
| **`ASSESSMENT_PENDING`** | `null` | Missing critical academic indicators or assessment frozen by quota ceiling. |

### 2.1 Backend Invariant Enforcement
```typescript
if (riskIndex === null) {
  assert(riskClassification === "ASSESSMENT_PENDING");
} else if (riskIndex >= 0 && riskIndex <= 29) {
  assert(riskClassification === "LOW");
} else if (riskIndex >= 30 && riskIndex <= 59) {
  assert(riskClassification === "MODERATE");
} else if (riskIndex >= 60 && riskIndex <= 100) {
  assert(riskClassification === "CRITICAL");
} else {
  throw new Error(`Invalid riskIndex: ${riskIndex}`);
}

// Invariant: Probability must remain null
assert(calibratedFailureProbability === null);
```

---

## 3. EVIDENCE GROUNDING & ANTI-HALLUCINATION CONTRACT

Every AI-generated assessment must supply deterministic evidence citations:
- **`sourceFactKey`**: Name of the verified database field (e.g. `students.current_sgpa`, `students.active_backlogs_count`).
- **`serverGroundTruthValue`**: The literal string value supplied in the server-side DTO.
- **Verification Rule:** If the AI asserts a numerical claim in `evidenceClaim` that does not match `serverGroundTruthValue` within $\pm 0.01$, the assessment fails deterministic verification and is quarantined.

---

## 4. SCHEMA REGISTRATION

The authoritative JSON Schema is registered at:  
[`docs/specs/prediction-schema-v2.1.1.json`](file:///c:/Users/LENOVO/Desktop/Edu_insight/docs/specs/prediction-schema-v2.1.1.json)

