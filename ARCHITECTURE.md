# EDU-INSIGHT Architecture

**Status:** Current-codebase description  
**Verified against:** `package.json`, `src/app`, `src/lib`, `src/models`, `ml/`, and `docs/ERP_INTEGRATION_GUIDE.md` on 2026-10-27.

## System shape

EDU-INSIGHT is a single Next.js App Router application with server-side route handlers, React pages/components, TypeScript domain libraries, optional MongoDB/Mongoose persistence, an in-memory synthetic demo repository, a deterministic risk engine, an auxiliary ML artifact, and server-side Gemini integration.

```text
Browser / QA client
        |
        v
Next.js pages and API route handlers
        |
        +--> session/JWT + RBAC + rate limiting
        +--> demo boundary --> global in-memory DemoRepository
        +--> live boundary --> Mongoose models --> MongoDB
        +--> rule-v1.0 risk engine
        +--> experimental ML model metadata/predictor
        +--> Gemini REST provider
        +--> ERP connectors, mapper, validator, sync engine
        +--> audit and tenant cache services
```

The diagram describes code references, not a claim that every route currently enforces every boundary consistently.

## Application layers

### Presentation

- App Router pages and UI components are under `src/app/` and `src/components/`.
- Pages call internal API routes for dashboard, students, academic records, interventions, analytics, reports, ERP, settings, and AI functions.

### API boundary

- Route handlers are under `src/app/api/**/route.ts`.
- Zod is used in multiple request handlers for body and query validation.
- `getServerSession()` reads and verifies the JWT session from the HTTP-only cookie or a Bearer header.
- Route handlers choose demo or live behavior using `ENABLE_DEMO_MODE`.

### Identity and authorization

- JWT signing and verification are in `src/lib/auth/jwt.ts` using HS256 and an eight-hour expiry.
- Cookie handling is in `src/lib/auth/session.ts`.
- Role permissions and institution/department/mentor scope are in `src/lib/auth/rbac.ts`.
- Login brute-force limits are process-local in `src/lib/auth/rate-limit.ts`.

### Domain services

- `src/lib/risk-engine/` calculates explainable deterministic risk scores.
- `src/lib/academic/` handles terms, grading, SGPA/CGPA, and provenance.
- `src/lib/demo-repository.ts` owns mutable synthetic demo state.
- `src/lib/ai/` builds evidence context and calls Gemini.
- `src/lib/erp/` maps, validates, previews, and synchronizes external student data.
- `src/lib/cache/tenant-cache.ts` provides process-local tenant-keyed caching.

### Persistence

- Mongoose models are in `src/models/`.
- `src/lib/db/connection.ts` caches one Mongoose connection/promise globally and sanitizes database errors.
- Live collections represented in code include students, users, academic records, risk predictions, interventions, institution configuration, ERP configuration, ERP sync logs, and audit logs.
- Demo state is process-memory and is reset by `DemoRepository.reset()` or process restart; it is not durable storage.

### External providers

- Gemini is called through `https://generativelanguage.googleapis.com/v1beta/models/...:generateContent` from the server.
- ERP adapters include a simulated connector and a generic REST connector; provider types also name Banner, PeopleSoft, and CSV fallback options.
- MongoDB URI configuration is external to the source tree and must remain private.

## Primary invariants documented by the code

- Student and related records carry `institutionId` in both live models and demo structures.
- Live query scope is built from the verified session rather than trusting arbitrary client institution parameters.
- The deterministic `rule-v1.0` engine remains the primary risk assessment path.
- ML status is `EXPERIMENTAL` and its ethical guidance prohibits automated penalties or exclusions.
- Academic data has explicit provenance states; synthetic and unverified data are not official examination records.
- CSV output sanitizes formula-like cell prefixes.
- Database errors are sanitized before being returned or logged by the database helper.

## Known architectural inconsistencies

The following are current findings, not design goals:

- Demo routes do not all use `DemoRepository`; several still import legacy `DEMO_*` constants.
- The demo repository permits the fixed synthetic institution through for non-matching institution IDs in some filters.
- Some demo routes bypass the live authorization checks performed by their live branches.
- Audit logging is unconditionally database-backed even when a caller is operating in demo mode.
- The database health route calls the database helper before deciding how to describe demo status.
- Analytics, grounding, and export constants do not share one authoritative mutable demo dataset.

## Scale boundary

The verified synthetic demo cohort is 1,000 students. Live scale, concurrency, multi-instance cache behavior, and durable audit throughput are unresolved. The in-memory rate limiter and tenant cache are process-local and therefore do not provide a global serverless control plane.
