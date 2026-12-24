# EDU-INSIGHT — Academic Early Warning & Intervention Platform

**EDU-INSIGHT** is an academic monitoring, early-risk assessment, and faculty intervention platform for higher-education institutions following the Indian CBCS 10-point grading system. It combines a deterministic risk engine (`rule-v2.0`), staff role-based access control, historical risk persistence, cohort analytics, intervention tracking, and a grounded AI academic advisor.

---

## Technology Stack

- **Framework**: Next.js 15 (App Router, `output: "standalone"`)
- **Language**: TypeScript (Strict Mode) & React 18
- **Styling & Motion**: Tailwind CSS, Framer Motion, Lucide React
- **Data Visualization**: Recharts
- **Database**: Supabase PostgreSQL via server-side HTTPS (`@supabase/supabase-js`)
- **Validation & Security**: Zod schemas, HTTP-only HS256 JWT session cookies (`jose`), `bcryptjs` password hashing, rate-limited login
- **AI Advisory**: Cloudflare Workers AI (`@cf/google/gemma-4-26b-a4b-it`) with grounded RAG curriculum retrieval and optional Gemini provider support
- **Experimental ML Pipeline**: Python / scikit-learn prototype (`ml/`)

---

## Prerequisites

- **Node.js**: Version `18.17.0` or higher (Node 20+ recommended)
- **npm**: Version `9.x` or higher
- **Supabase Project**: PostgreSQL schema migrated from `supabase/migrations/`
- **Python 3** (optional): Only required for regenerating or training the experimental ML prototype in `ml/`

---

## Local Setup & Development

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and populate the required values:
```bash
cp .env.example .env.local
```

| Variable Name | Required | Description |
|---|:---:|---|
| `SUPABASE_URL` | **Yes** | Supabase project HTTPS URL (`https://<project-ref>.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | Server-side Supabase service role key (never expose to client bundles) |
| `AUTH_SECRET` | **Yes** | Cryptographically random secret (`>= 32` characters) used to sign session JWTs (required in production) |
| `CLOUDFLARE_ACCOUNT_ID` | Optional | Cloudflare account ID for AI Academic Advisor inference |
| `CLOUDFLARE_API_TOKEN` | Optional | Cloudflare Workers AI token |
| `CLOUDFLARE_AI_MODEL` | Optional | Workers AI model identifier (defaults to `@cf/google/gemma-4-26b-a4b-it`) |
| `GEMINI_API_KEY` | Optional | Google Gemini API key if using Gemini advisor endpoints |
| `GEMINI_MODEL` | Optional | Gemini model name |
| `ERP_ENCRYPTION_SECRET` | Optional | Key for encrypting saved ERP integration credentials |
| `NODE_ENV` | **Yes** | `"development"` locally; `"production"` in deployment |

> [!CAUTION]
> Never commit `.env`, `.env.local`, certificates, or credentials to version control.

### 3. Apply Database Migrations
Apply the SQL migrations in `supabase/migrations/` to your Supabase PostgreSQL database in chronological order:
- `20261029_initial_schema.sql`
- `20261102_risk_score_nullable.sql`
- `20261104_academic_structure_and_gemma_snapshots.sql`
- `20261105_attendance_and_data_completion.sql`
- `20261105_production_cohort_and_29_classes_alignment.sql`
- `20261118_risk_predictions_persistence.sql`

### 4. Create a Local Demo User
After configuring `.env.local` (with `NODE_ENV="development"`) and applying the migrations, create a local staff demo account with a password you choose locally:
```bash
npm run setup:demo-user
```
The interactive prompt asks for an email address, display name, staff role (default: `INSTITUTION_ADMIN`), institution ID (default: `inst-local-demo`), and a hidden password of at least 8 characters.

For automated local setup without interactive prompts, pass environment variables in your shell session:
```bash
DEMO_USER_EMAIL="demo.admin@example.edu" DEMO_USER_PASSWORD="[CHOSEN_LOCAL_PASSWORD]" npm run setup:demo-user
```

**Safety guardrails built into `setup:demo-user`:**
- Refuses to run when `NODE_ENV=production`, in Vercel/Railway/CI environments, or when `.env.production.local` is present.
- Does not ship or default to any shared/hardcoded password.
- Refuses to overwrite an existing user account if the email already exists.
- Hashes the chosen password with `bcryptjs` (12 salt rounds) so normal login and role-based access protections remain unchanged.

### 5. Run and Sign In Locally
```bash
npm run dev
```
1. Open [http://localhost:3000/login](http://localhost:3000/login).
2. Sign in with the email and password you configured in step 4.
3. Once signed in as `INSTITUTION_ADMIN`, you can manage users in `/admin`, import or add students in `/students`, and explore `/analytics`, `/reports`, `/interventions`, and `/ai-advisor`.

To verify type checking, linting, and production standalone builds:
```bash
npm run typecheck
npm run lint
npm run build
npm run start:standalone
```

---

## Application Routes

| Route | Description |
|---|---|
| `/` | Institutional / department / class / mentor overview dashboard |
| `/login` | Staff authentication portal with rate limiting |
| `/students` | Paginated student directory with filtering, profile creation, and CSV import |
| `/students/[id]` | Student academic profile with risk explainability, CBCS history, attendance tab, and interventions |
| `/analytics` | Cohort performance explorer, explainable risk breakdown, and intervention outcomes |
| `/reports` | Institutional reports and formula-injection-safe CSV exports |
| `/interventions` | Mentoring & intervention workflow management |
| `/ai-advisor` | Grounded AI academic intelligence workspace (student, subject, knowledge, faculty assistant, cohort, progress) |
| `/faculty` | Faculty roster and class assignment overview |
| `/admin` | Staff user management, institutional thresholds, and audit logs |
| `/erp-integration` | External SIS/ERP connector configuration and sync preview |
| `/settings` | Institutional policy & alert preferences |
| `/system-status` | Database health diagnostics (`/api/health`, `/api/health/db`) |

*(Standalone `/attendance` and `/assignments` routes redirect to `/`; attendance and academic metrics remain accessible inside student profiles and analytics.)*

---

## Deterministic Risk Engine (`rule-v2.0`)

The authoritative risk score (`0`–`100`) evaluates four pillars using Indian CBCS 10-point thresholds (configurable per institution):

1. **Attendance (up to 35 pts)**: Critical `< 70.0%`, Warning `70.0%–74.9%`, Watch `75.0%–79.9%`
2. **Academic Performance (up to 35 pts)**: CGPA Critical `< 5.00`, Warning `5.00–6.24`, Watch `6.25–6.99`, plus midterm/course risk factors
3. **Coursework Compliance (up to 18 pts)**: Critical `< 60.0%`, Warning `60.0%–74.9%`, Watch `75.0%–84.9%`
4. **LMS Engagement (up to 12 pts)**: Critical `< 2.0 hrs/week`, Warning `2.0–3.9 hrs/week`

- **Risk Levels**: `CRITICAL` (`>= 60`), `MODERATE` (`30–59.9`), `LOW` (`< 30`), or `INSUFFICIENT_DATA` when both GPA and attendance are absent.
- **Zero-Penalty Missing Data**: Unrecorded metrics are never treated as zero; completeness and confidence are tracked separately, and deterministic predictions persist `predicted_risk_score` to `public.risk_predictions` while keeping `predicted_failure_probability` `NULL` unless an independent calibrated probability is supplied.

---

## Role-Based Access Control (Staff Only)

EDU-INSIGHT is strictly a staff-only platform (`SUPER_ADMIN`, `INSTITUTION_ADMIN`, `DEPARTMENT_HEAD`, `FACULTY_MEMBER`, `FACULTY_MENTOR`):

- **Super Admin / Institution Admin**: Institution-wide oversight, user provisioning, policy configuration, audit log access, and full cohort analytics.
- **Department Head**: Scoped to assigned department students, classes, interventions, and departmental report exports.
- **Faculty Member**: Scoped to assigned department/class rosters, academic record creation, and class-level monitoring.
- **Faculty Mentor**: Scoped to assigned mentee caseload, intervention tracking, and student risk reviews.

---

## Experimental ML Pipeline (`ml/`)

The `ml/` directory contains a research prototype (`ml-v1.0-logistic`) trained on synthetic longitudinal cohorts (`ml/generate_dataset.py`, `ml/train.py`, `ml/evaluate.py`). It is flagged `isOperational: false` and serves strictly as an experimental reference alongside the authoritative `rule-v2.0` engine.
