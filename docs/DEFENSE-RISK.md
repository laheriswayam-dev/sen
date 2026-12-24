# Defense Note — Risk Assessment and Academic Explainability

**Subsystem:** Deterministic risk engine, ML auxiliary prediction, provenance  
**Primary paths:** `src/lib/risk-engine/`, `src/app/api/students/[id]/risk/route.ts`, `src/lib/ml-engine/`, `src/lib/academic/provenance.ts`

## Why this implementation

`rule-v1.0` is transparent, deterministic, threshold-configurable, and produces factors, data coverage, confidence, and supportive actions. The ML artifact remains explicitly experimental because the documented training data is synthetic and lacks verified production outcomes.

## Data and access structure

- Inputs include CGPA/GPA, attendance, assignment completion, LMS activity, semester, and course summaries.
- Output is a 0–100 score, `CRITICAL`/`MODERATE`/`LOW` level, factors, recommendations, and coverage.
- Live history is represented by `RiskPrediction`; current summaries are also stored on `Student`.
- Missing CGPA and attendance produce `isInsufficientData`; missing values are not treated as zero.

## Abuse cases and controls

- Manipulated metrics: route/schema validation and bounded engine inputs.
- Unexplained classification: factor details and threshold values are returned.
- Automated punishment: code and model guidance describe human-reviewed supportive use.
- Synthetic data misrepresentation: provenance states and demo markers are available.
- Known gap: provenance and demo consistency must be preserved across every route and export.

## Failure and recovery

Invalid input should produce validation errors; provider-independent rule evaluation remains available when Gemini or ML is unavailable. Threshold changes in demo mode recalculate in-memory students; restart loses those changes. Live recalculation and rollback need environment-specific evidence.

## Verification

Takeover audit evidence includes dynamic threshold recalculation and `npm run test:indian-grading` — 64/64. These documents do not authorize changing thresholds or risk behavior.
