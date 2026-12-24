# EDU-INSIGHT Request Flows

This document records the request paths visible in the current source. It distinguishes intended controls from known gaps.

## Login and session flow

1. `POST /api/auth/login` parses `{ email, password, institutionId? }` with Zod.
2. The process-local rate limiter applies a five-attempt, fifteen-minute window keyed by IP and email.
3. If demo mode is enabled, the handler checks the in-source demo-account map and signs a JWT on success without querying MongoDB.
4. Otherwise it connects to MongoDB, finds an active `User`, verifies the bcrypt password hash, and signs a JWT.
5. The JWT contains user ID, email, name, role, optional department, and institution ID.
6. The token is set in the `edu_insight_session` HTTP-only, SameSite=Lax cookie; it is Secure when `NODE_ENV=production`.
7. Live authentication events call `recordAuditLog()`; demo successful logins return without an audit call in this handler.

## Protected data flow

1. A route calls `getServerSession()`.
2. The session token is verified with HS256 and the configured secret or development fallback.
3. Live routes use `hasPermission()`, `canAccessStudent()`, or `buildStudentQueryScope()` as appropriate.
4. Demo routes commonly call `DemoRepository`, but some use legacy constants or skip the live authorization branch.
5. The route returns an `isDemoData` marker in many demo responses.

## Dashboard flow

- Demo: `GET /api/dashboard/stats` calls `DemoRepository.getMetrics()` with request/session filters.
- Live: it creates a tenant cache key, connects to MongoDB, builds a scoped student filter, aggregates student and intervention metrics, and caches the result.
- Known gap: the demo branch accepts an absent session and passes the session institution only when present.

## Student and academic-record flow

- `GET /api/students` and `POST /api/students` select demo repository or live MongoDB behavior.
- Live student queries use server-built role and institution scope; create/update/archive operations validate and audit.
- `GET /api/students/[id]/academic-records` uses the demo repository in demo mode and Mongoose plus `canAccessStudent()` in live mode.
- Live academic history groups records by academic term and calculates cumulative CGPA.
- Known gap: the demo academic-history branch falls back to `DEMO_ACADEMIC_RECORDS["stu-101"]` when the requested student has no repository records.

## Risk flow

1. A student risk route authenticates and locates a scoped student.
2. It gathers current student metrics and, where applicable, current-term course records.
3. `calculateStudentRisk()` evaluates coverage, thresholds, contributing factors, recommendations, and confidence.
4. Live reassessment persists a `RiskPrediction`, updates the student, invalidates cache, and records an audit event.
5. Demo threshold updates call `DemoRepository.updateThresholds()`, recalculate all non-withdrawn synthetic students, and retain the state in memory.
6. The ML route uses the auxiliary model and records a generation event; it is not the primary risk classifier.

## Intervention flow

- `GET /api/interventions` lists cases using live role scope or demo repository data.
- `POST /api/interventions` validates a case, checks student access in live code, captures or links risk context, and audits the event.
- `GET/PATCH /api/interventions/[id]` retrieves or mutates a case; live mode checks the institution and student access and validates status reopening rules.
- `POST /api/interventions/[id]/follow-ups` appends actor metadata and follow-up content.
- `GET /api/interventions/analytics` computes scoped case statistics.
- Known gap: demo detail, update, and follow-up methods do not consistently enforce institution and role scope inside `DemoRepository`.

## AI assistant flow

1. `POST /api/ai/assistant` authenticates and applies a 20-query-per-minute process-local user rate limit.
2. It validates a two-to-2,000-character prompt.
3. Live mode builds a tenant-scoped, de-identified evidence context through MongoDB aggregation; demo mode returns fixed evidence values from `src/lib/ai/grounding.ts`.
4. `generateGeminiContent()` bounds the prompt, sends the server-side API key in `x-goog-api-key`, applies a timeout, and can try fallback models for selected provider errors.
5. The route attempts an audit event and returns the answer, model, context, usage, and latency or a sanitized provider error.
6. Known gap: `recordAuditLog()` still attempts MongoDB persistence in demo mode.

## ERP flow

1. Authenticated ERP routes select a connector for the session institution.
2. The connector tests connectivity or fetches raw student data.
3. The mapper normalizes identifiers, academic status, metrics, and provenance.
4. The validator rejects invalid bounds and canonical records.
5. Preview mode detects collisions and returns a no-write preview.
6. Sync mode applies the selected insert/update mode, recalculates deterministic risk, writes sync and audit records in live mode, and reports diagnostics.
7. The simulated connector represents a local demo gateway; actual external ERP connectivity is unresolved.

## Health and export flows

- `GET /api/health/db` calls `testDatabaseHealth()` and then formats connected, unconfigured, or disconnected status. The current call order can attempt database health work before demo output is selected.
- `GET /api/reports/export` authenticates, checks `students:export_reports`, bounds output to 500 rows, applies CSV formula-injection sanitization, and attempts `REPORT_EXPORTED` audit logging. Demo export currently reads legacy `DEMO_STUDENTS`.
