# EDU-INSIGHT Assumptions and Open Questions

## Verified facts used by the documentation

- The workspace contains a Next.js App Router project and the source paths named in these documents.
- Demo mode is explicitly enabled by `ENABLE_DEMO_MODE="true"`.
- The synthetic cohort generator and demo repository are present.
- The current rule engine and model registry describe the deterministic and experimental ML roles.
- Environment files and credentials must be treated as private; values were not copied into these documents.
- The workspace is not a Git repository at the inspected root.

## Working assumptions

- The supplied `Defend What You Ship — AI Field Guide v2` is the governing review standard for this phase.
- The local workspace is a synthetic demonstration/preview environment, not a verified production clone.
- `inst-mitadt-pune` is the intended synthetic cohort institution because it is the institution ID attached by the cohort generator and demo repository.
- Existing historical reports describe earlier work but are not independent proof of current or production behavior.
- Documentation should be versioned with the application if a repository is later established, subject to the owner's change-control policy.

## Unresolved questions

- Is `inst-metro-tech` still an intentionally supported demo tenant, or should all demo accounts map to the synthetic MIT-ADT tenant?
- Which route is the authoritative source for dashboard, analytics, AI grounding, and export metrics?
- What is the required persistence and retention policy for audit events in demo, preview, staging, and production?
- Should missing audit persistence block high-impact mutations in live mode?
- What is the approved production Gemini model/fallback list and who owns provider quota monitoring?
- Are the documented MongoDB Atlas, Vercel, and ERP deployment claims still current and authorized?
- What operational owner approves student-data export, backup retention, restore drills, and incident response?
- Which academic-term labels are accepted inputs, and should unknown labels be rejected rather than defaulted?
