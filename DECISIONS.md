# EDU-INSIGHT Decisions

## D-2026-10-27-01 — Documentation-only phase

**Decision:** Create the governance baseline without modifying application code, dependencies, configuration, databases, deployment, or Git remotes.

**Reason:** The approved scope is governance documentation, and the field guide requires evidence before implementation. This keeps the audit reversible and avoids turning identified risks into unreviewed behavior changes.

**Rejected alternative:** Fix demo isolation while writing the documents. That would mix two approval scopes and make verification less attributable.

## D-2026-10-27-02 — Preserve existing ERP documentation

**Decision:** Keep `docs/ERP_INTEGRATION_GUIDE.md` as the ERP-specific reference and link to it from the new governance documents.

**Reason:** It already documents connector interfaces, mappings, and ERP guardrails. Duplicating it would create conflicting sources of truth.

**Rejected alternative:** Copy the ERP guide into `ARCHITECTURE.md`. That would increase drift and obscure the architecture summary.

## D-2026-10-27-03 — Treat demo mode as synthetic, process-local, and non-durable

**Decision:** Governance documents describe `DemoRepository` as the demo persistence boundary but do not call it production persistence.

**Reason:** The code uses a global in-memory store initialized from a synthetic cohort.

**Trade-off:** This accurately describes the current local demo while making restart and multi-instance limitations explicit.

## D-2026-10-27-04 — Rule engine remains primary; ML remains auxiliary

**Decision:** Document `rule-v1.0` as the deterministic primary assessment and the ML artifact as experimental decision support.

**Reason:** This is stated in the model registry, README, and risk/ML code paths and supports human review.

**Rejected alternative:** Present the ML probability as the institutional decision. That would contradict the current code's stated ethical and operational guardrails.

## D-2026-10-27-05 — Mark historical evidence separately

**Decision:** Takeover-audit results are labeled as prior or reported evidence unless re-executed during this phase.

**Reason:** A historical report is not independent current proof, especially without Git metadata or verified production access.
