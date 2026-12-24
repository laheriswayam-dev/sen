# EDU-INSIGHT — University Deployment Preparation Guide

> **Target Institutional Infrastructure:** MIT Art, Design and Technology University (MIT-ADT), Pune  
> **Governance Context:** Phase 5 Deployment Preparation  
> **Mode Status:** Isolated Preview Demo Mode (`ENABLE_DEMO_MODE="true"`)  
> **Production Deployment Status:** **PREPARED — PENDING SEPARATE PRODUCTION AUTHORIZATION**

---

## 1. Architectural Separation & Deployment Boundaries

EDU-INSIGHT is architected with strict physical and logical boundaries between presentation, business services, database persistence, and external ERP integration:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       CLIENT LAYER (Browser / Devices)                      │
│   Next.js 15 Server-Rendered & Client Components (Tailwind CSS, Recharts)   │
│   Zero secrets exposed | Zero Direct DB connections | RFC 4180 Sanitization │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ HTTPS / TLS 1.3
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                    APPLICATION SERVER (Next.js 15 Runtime)                  │
│                                                                             │
│  ┌───────────────────────┐ ┌──────────────────────┐ ┌────────────────────┐  │
│  │   Auth / RBAC Guard   │ │     Risk Engine      │ │   Academic Domain  │  │
│  │ (Jose JWT / Middleware│ │ (Rule-v2.0, Bounds   │ │ (CBCS 10-Pt Grade, │  │
│  │   8h Exp / Scoping)   │ │  0-100, Factors)     │ │  SGPA/CGPA, Credits│  │
│  └───────────────────────┘ └──────────────────────┘ └────────────────────┘  │
│                                      │                                      │
│                ┌─────────────────────┴─────────────────────┐                │
│                ▼                                           ▼                │
│     ┌─────────────────────┐                     ┌─────────────────────┐     │
│     │   Demo Repository   │                     │  Mongoose Services  │     │
│     │ (In-Memory Cohort,  │                     │ (Production Schema, │     │
│     │  Tenant-Isolated)   │                     │  Compound Unique Id)│     │
│     └─────────────────────┘                     └─────────────────────┘     │
└───────────────────┬───────────────────────────────────────────┬─────────────┘
                    │                                           │
                    │ ENABLE_DEMO_MODE="true"                   │ ENABLE_DEMO_MODE="false"
                    ▼                                           ▼
┌──────────────────────────────────────┐    ┌─────────────────────────────────┐
│        ISOLATED DEMO SANDBOX         │    │      MONGODB ATLAS CLUSTER      │
│  - Zero Database Connections         │    │  - Replica Set Failover (3-Node)│
│  - Synthetic MIT-ADT Cohort          │    │  - Encrypted At Rest & In Transit│
│  - In-Memory Mutation Isolation      │    │  - IP Whitelisted Server Access │
│  - Zero External API Egress          │    │  - Compound Tenancy Indexes     │
└──────────────────────────────────────┘    └─────────────────────────────────┘
```

---

## 2. Configuration Separation & Environment Matrix

Configuration is strictly partitioned across environment variables. Secrets must never be committed to source control or hardcoded in client-side bundles.

| Environment Variable | Classification | Required In | Default / Example Value | Purpose / Operational Safeguards |
| :--- | :--- | :--- | :--- | :--- |
| `NODE_ENV` | Runtime Flag | All | `production` / `development` | Dictates security policy: enforces `Secure` cookies and fail-closed secret validation. |
| `ENABLE_DEMO_MODE` | Isolation Gate | All | `"true"` (Demo) / `"false"` (Prod) | When `"true"`, completely disables MongoDB network calls and uses isolated repository. |
| `AUTH_SECRET` | Cryptographic Secret | Production | Minimum 32-character hex/base64 string | Primary HMAC secret key for signing and verifying session JWTs. Fails closed if missing. |
| `NEXTAUTH_SECRET` | Cryptographic Secret | Production | Minimum 32-character hex/base64 string | Secondary fallback secret accepted for session JWT verification. |
| `NEXTAUTH_URL` | Application URL | Production | `https://edu-insight.mituniversity.ac.in` | Canonical public URL used for absolute redirections and CORS validation. |
| `MONGODB_URI` | Database Secret | Production (Live) | `mongodb+srv://user:pass@cluster.mongodb.net/edu_insight?retryWrites=true&w=majority` | Replica-set connection string. Disallowed in demo mode. |
| `GEMINI_API_KEY` | External API Key | Production (AI) | Cloud Provider API Key | Server-side key for Google Gemini model inference; never sent to browser. |
| `GEMINI_MODEL` | Configuration | Production (AI) | `gemini-2.5-flash` | Selected inference model. Defaults gracefully if unavailable. |

---

## 3. Secret Management & Injection Guidelines

1. **Local Development:** Developers copy `.env.example` to `.env.local`. Git strictly ignores `.env`, `.env*.local`, `.env*`, and `atlas-credentials.env`.
2. **Production Secrets Injection:**
   - In production cloud/server infrastructure (e.g. AWS Secrets Manager, HashiCorp Vault, or Vercel Environment Variables), inject `AUTH_SECRET`, `NEXTAUTH_SECRET`, `MONGODB_URI`, and `GEMINI_API_KEY` as encrypted deployment secrets.
   - **Production Fail-Closed Secret Guard:** `src/lib/auth/jwt.ts` and `src/middleware.ts` enforce that if `NODE_ENV === "production"`, neither missing secrets nor secrets under 32 characters are permitted. The application terminates/rejects rather than using fallback keys.
3. **Client-Side Leakage Prevention:**
   - No secret variable may be prefixed with `NEXT_PUBLIC_`.
   - Verified via automated static scanner: zero occurrences of database credentials, JWT secrets, or API keys in `src/app` or `src/components`.

---

## 4. MongoDB Atlas Setup & Replica-Set Failover Resilience

For live deployment (`ENABLE_DEMO_MODE="false"`), MongoDB Atlas must be provisioned with high availability and resilience:

1. **Topology:** Minimum 3-node replica set (Primary-Secondary-Secondary) across distinct availability zones.
2. **Connection Parameters:**
   ```typescript
   const opts: mongoose.ConnectOptions = {
     bufferCommands: false,
     serverSelectionTimeoutMS: 5000, // 5s timeout on primary election / node failover
     connectTimeoutMS: 10000,        // 10s initial connection timeout
     socketTimeoutMS: 45000,         // 45s socket keep-alive timeout
     maxPoolSize: 10,                // Connection pool cap per serverless/container instance
     appName: "EduInsight-Production"
   };
   ```
3. **Network Security:**
   - **Atlas IP Access List:** University datacenter and egress server static IPs must be explicitly added to the Atlas Access List. Wildcard `0.0.0.0/0` access is strictly prohibited in production.
   - **TLS/SSL:** TLS 1.3 encryption in transit enforced by default via `mongodb+srv://`.
4. **Credential Redaction in Logs:**
   - `src/lib/db/connection.ts` provides `sanitizeDbError()` to strip usernames, passwords, and cluster addresses from all log streams and client-facing API responses.

---

## 5. Database Migration & Schema Readiness

1. **Compound Multi-Tenancy Uniqueness Indexes:**
   All core collections enforce tenant isolation at the database index layer:
   - `User`: `{ institutionId: 1, email: 1 }` (unique)
   - `Student`: `{ institutionId: 1, studentId: 1 }` (unique)
   - `AcademicRecord`: `{ institutionId: 1, studentId: 1, semester: 1, academicYear: 1 }`
   - `Intervention`: `{ institutionId: 1, studentId: 1, createdAt: -1 }`
   - `AuditLog`: `{ institutionId: 1, timestamp: -1 }`
2. **Safe Migration Protocol:**
   - Migrations located in `scripts/` (e.g. `scripts/migrate-indian-grading-system.mjs`).
   - Every migration script supports dry-run mode:
     ```bash
     npm run migrate:indian-grading:dry-run
     ```
   - Pre-migration backups are automatically executed before applying changes:
     ```bash
     node scripts/backup-pre-migration.mjs
     ```
   - Rollback scripts are verified and available:
     ```bash
     node scripts/rollback-indian-grading-migration.mjs
     ```

---

## 6. Backup, Recovery & Disaster Recovery Runbook

1. **Local & Deployment Checkpoint Baselines:**
   - Checkpoints are saved outside the workspace in `C:\Users\LENOVO\AppData\Local\Temp\opencode\Edu_insight-*`.
   - Each checkpoint includes an immutable SHA-256 manifest (`manifest.sha256`).
   - Verified historical lineage across all completed phases (Phase 1, Phase 2, Phase 3 Modules 3.1-3.4, Phase 4, Phase 5).
2. **Atlas Continuous Cloud Backups (Live Mode):**
   - In production, enable Atlas Continuous Cloud Backups with point-in-time recovery (PITR) up to 7 days.
   - Scheduled daily snapshots retained for 30 days.
3. **Disaster Recovery Steps:**
   - **Step 1:** If a deployment failure occurs, initiate immediate application rollback to the prior verified artifact.
   - **Step 2:** For data-level incidents, restore MongoDB Atlas to the point-in-time immediately preceding the migration window.
   - **Step 3:** Re-run verification test suite (`npm run test:phase5-deployment-readiness`) against the restored cluster before reopening user access.

---

## 7. Health Checks, Monitoring & Operational Runbook

1. **Database Health Endpoint:**
   - Route: `/api/health/db`
   - **Demo Mode Behavior (`ENABLE_DEMO_MODE="true"`):** Returns HTTP 200:
     ```json
     {
       "status": "ok",
       "database": "unconfigured",
       "message": "Preview Demo Mode: Database disabled by design. Operating with isolated synthetic cohort.",
       "demoMode": true
     }
     ```
   - **Live Production Behavior (`ENABLE_DEMO_MODE="false"`):**
     - When connected: Returns HTTP 200 with connection state and round-trip latency (`latencyMs`).
     - When unconfigured: Returns HTTP 503 (`unhealthy`).
     - When cluster disconnected: Returns HTTP 503 with sanitized error message (`degraded`).
2. **Logging Standards:**
   - Sensitive student PII (phone numbers, addresses, personal emails) must never be emitted to stdout.
   - Error messages must pass through `sanitizeDbError` before logging.

---

## 8. Preserved Governance & Academic Invariants

Throughout deployment preparation, all existing academic and governance safeguards are preserved:
- **Multi-Tenant Isolation:** All queries, caches, and repository access scoped to `institutionId`.
- **Role-Based Access Control (RBAC):** Hierarchical permissions (`SUPER_ADMIN`, `INSTITUTION_ADMIN`, `DEPARTMENT_HEAD`, `FACULTY_MEMBER`, `FACULTY_MENTOR`, `MENTOR`).
- **Audit Logging:** Administrative actions, role assignments, student imports, and report exports record audit events.
- **Indian Academic CBCS Conventions:** 10-point scale (`O`, `A+`, `A`, `B+`, `B`, `C`, `P`, `F`), course attempt reconciliation, and decimal-safe SGPA/CGPA calculations.
- **Explainable Risk Assessments:** Deterministic bounded [0, 100] risk scores with explicit contributing factors.
- **Missing-Data Safeguards:** Insufficient data displays `-- / 100` badge rather than assuming zero risk.
- **Provisional Policy Labels:** MIT-ADT attendance debarment (75%) and backlog probation thresholds remain explicitly marked as provisional simulation policies.

---

## 9. Unresolved Institutional Decisions & External Prerequisites

Before an actual production deployment or live university release may proceed, the following external items must be formally addressed by university authorities:

| Prerequisite / Institutional Decision | Current State | Required University Action | Blocker Status |
| :--- | :--- | :--- | :--- |
| **MIT-ADT Academic Council Policy Ratification** | Provisional defaults (75% debarment, 3+ backlog probation) | Formal academic council minutes approving exact grading boundaries & condonation rules. | **Informational / Prerequisite for Live Promotion** |
| **Direct Campus ERP Connector Certification** | Simulated ERP connector active (`SIMULATED_MOCK`) | University IT to provide official REST/SOAP API credentials, webhook endpoints, and data schema contracts. | **External Dependency** |
| **Production MongoDB Atlas Cluster Provisioning** | Configuration prepared, demo mode active | University IT/cloud team to provision dedicated production cluster and whitelist static server IPs. | **Prerequisite for Production Cutover** |
| **Production Secret Management Provisioning** | Validated via template and environment variables | University operations team to generate and store high-entropy `AUTH_SECRET`, `NEXTAUTH_SECRET`, and `GEMINI_API_KEY` in production key vault. | **Prerequisite for Production Cutover** |
| **Live Student Data Governance & FERPA/DPDP Compliance** | Synthetic 1,000-student demo cohort | University Data Protection Officer (DPO) sign-off on Digital Personal Data Protection (DPDP) Act compliance. | **Compliance Gate** |

---

## 10. Operational Summary

EDU-INSIGHT Phase 5 deployment preparation is complete. The application is fully prepared with:
- Configuration separation and production fail-closed secret safeguards.
- Sanitized database error handling and replica-set failover timeout options.
- Health check endpoints distinguishing preview demo mode from live infrastructure.
- Reversible migration scripts and automated disaster recovery checkpoint manifests.
- Safe demo mode operational boundary (`ENABLE_DEMO_MODE="true"`).

**Next Step:** Proceed to **Phase 6: Final Acceptance & Authorized University Release** according to the authoritative roadmap upon review.
