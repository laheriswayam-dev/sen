# EDU-INSIGHT Data Model and Access

## Storage modes

### Demo mode — verified

`DemoRepository` initializes a process-global store with:

- `students`
- `academicRecords`
- `interventions`
- mutable risk `thresholds`
- `activeAcademicTerm`

The store is generated from `generateSynthetic1000Cohort()` and is retained only within the current server runtime. It is not durable, not a MongoDB transaction, and not suitable as an institutional system of record.

### Live mode — code path verified, deployment unresolved

Mongoose models use MongoDB collections and include institution-scoped indexes. Current live persistence and deployment connectivity were not independently verified in this phase.

## Main entities

| Entity | Source | Important fields | Access purpose |
|---|---|---|---|
| User | `src/models/User.ts` | institution, email, role, department, password hash, status | Authentication and staff authorization |
| Student | `src/models/Student.ts` | institution, student ID, identity, department, semester, metrics, risk, mentor, provenance | Roster, risk, scope, and dashboard data |
| AcademicRecord | `src/models/AcademicRecord.ts` | institution, student, term, course, scores, grade, credits, provenance | Coursework and SGPA/CGPA derivation |
| RiskPrediction | `src/models/RiskPrediction.ts` | institution, student, term, engine, score, level, explanation, coverage | Explainable assessment history |
| Intervention | `src/models/Intervention.ts` | institution, student, assignment, lifecycle status, notes, follow-ups, snapshots | Human support workflow |
| InstitutionConfig | `src/models/InstitutionConfig.ts` | institution, active term, risk thresholds, updated-by | Institution risk and term configuration |
| AuditLog | `src/models/AuditLog.ts` | institution, actor, action, resource, details, timestamp | Security and compliance trail |
| InstitutionERPConfig | `src/models/InstitutionERPConfig.ts` | institution, provider, endpoint/auth metadata | ERP connector configuration |
| ERPSyncLog | `src/models/ERPSyncLog.ts` | institution, job, provider, status, mode, counts, diagnostics | ERP operation evidence |

## Provenance

The code recognizes four states in `src/lib/academic/provenance.ts` and the Student/AcademicRecord schemas:

- `SYNTHETIC_DEMO` — generated demonstration data.
- `IMPORTED_UNVERIFIED` — CSV or ERP data awaiting institutional verification.
- `VERIFIED_INSTITUTIONAL` — formally certified institutional data.
- `UNKNOWN` — untagged or unresolved provenance, treated as unverified.

The provenance resolver prioritizes explicit verification, explicit synthetic markers, explicit imports, documented seed IDs, and then an unknown fallback.

## Authorization and access patterns

- Every live core record carries `institutionId` and live query scopes begin with the session institution.
- Admin roles can see all records in their institution; department roles are department-scoped; mentor roles are assigned-student scoped according to `src/lib/auth/rbac.ts`.
- Academic records and interventions are linked to students by institution plus student identifier, with ObjectId references where available.
- Audit and ERP logs are institution-indexed.
- Demo scope behavior is not yet equivalent to the live scope contract; see `THREAT.md` and `HANDOVER.md`.

## Validation and invariants

- Student identifiers are trimmed and uppercased; emails are normalized to lowercase.
- Student metrics and course metrics have Mongoose range constraints in live schemas and Zod/API validation in route handlers.
- Student uniqueness is institution plus student ID and institution plus email in the live Student model.
- Academic record uniqueness is institution plus student plus academic term plus course code.
- Risk scores are bounded from 0 to 100 and risk levels are Critical, Moderate, or Low.
- Intervention statuses and types are enumerated; follow-up text has length limits.

## Scale assumptions and limits

- Verified synthetic demo scale: 1,000 students, with the takeover-audit baseline distribution of 153 Critical, 247 Moderate, and 600 Low.
- The demo store is an array-based process-local structure. Filtering and sorting are in-memory; restart and multi-instance durability are not provided.
- Live indexes cover common institution, student, risk, status, department, mentor, term, and audit queries.
- Live data volume, retention, backup recovery point, concurrent write behavior, and audit-log retention are unresolved.

## Sensitive data handling

Student identity, academic performance, attendance, interventions, staff identity, and audit metadata are sensitive institutional data. Documentation contains schemas and paths only; it does not contain environment values, credentials, real student records, or API keys.
