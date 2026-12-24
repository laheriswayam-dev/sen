# EDU-INSIGHT — Persistent Database Configuration Guide

**Audience:** Authorized Systems Engineers, Database Administrators, and DevOps Operators.  
**Notice:** Do not connect to real institutional production data or deploy infrastructure without separate explicit university authorization.

---

## 1. Overview

EDU-INSIGHT is designed with a strict two-tier storage architecture:
1. **Demo / Sandbox Isolation (`ENABLE_DEMO_MODE="true"`)**:
   - All persistence operates in-memory via `DemoRepository` with a minimal, clearly-labelled 20-student demonstration cohort.
   - Outbound network requests to live databases, MongoDB Atlas clusters, or institutional ERP systems are strictly short-circuited and disabled at the connection layer.
2. **Persistent Production Database (`ENABLE_DEMO_MODE="false"`)**:
   - Data persists directly in MongoDB (e.g. MongoDB Atlas replica set).
   - Enforces multi-tenant isolation, compound indexes, ACID transactional guarantees where required, and server-side RBAC scoping.

---

## 2. Environment Variables & Secret Provisioning

Configure the following variables in server environment managers (e.g., AWS Secrets Manager, Vercel Environment Variables, Kubernetes Secrets). **Never commit real values into `.env` or version control.**

```env
# Application Runtime
NODE_ENV="production"
ENABLE_DEMO_MODE="false"

# MongoDB Atlas Connection
# Format: mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority
MONGODB_URI="mongodb+srv://[REDACTED_USER]:[REDACTED_PASSWORD]@cluster0.example.mongodb.net/edu_insight_prod?retryWrites=true&w=majority"

# Authentication & Session Token Signing
# Generate a cryptographically random 64-character secret using: openssl rand -base64 48
NEXTAUTH_SECRET="[REDACTED_64_CHAR_SECRET]"
NEXTAUTH_URL="https://eduinsight.mitadt.edu.in"

# AI Advisory Engine (Server-side Only)
GEMINI_API_KEY="[REDACTED_GEMINI_KEY]"
GEMINI_MODEL="gemini-3.8-flash"
```

---

## 3. Required Collections and Schema Indexes

When connecting to an authorized MongoDB instance, ensure the following unique compound indexes are created:

### 3.1 `users` Collection
| Index Fields | Options | Purpose |
|---|---|---|
| `{ institutionId: 1, email: 1 }` | `unique: true` | Enforces unique email per institution tenant |
| `{ institutionId: 1, role: 1 }` | `background: true` | Fast role-based queries |
| `{ assignedClassId: 1 }` | `sparse: true` | Quick lookup for class teachers |

### 3.2 `classes` Collection
| Index Fields | Options | Purpose |
|---|---|---|
| `{ institutionId: 1, programCode: 1, academicYear: 1, division: 1 }` | `unique: true` | Prevents duplicate divisions A–E per year/program |
| `{ institutionId: 1, primaryTeacherId: 1 }` | `sparse: true` | Lookup classes by primary teacher |

### 3.3 `students` Collection
| Index Fields | Options | Purpose |
|---|---|---|
| `{ institutionId: 1, studentId: 1 }` | `unique: true` | Prevents duplicate registration numbers |
| `{ institutionId: 1, email: 1 }` | `unique: true` | Enforces unique student email |
| `{ institutionId: 1, department: 1, academicYear: 1, division: 1 }` | `background: true` | Fast class and teacher query scoping |
| `{ institutionId: 1, classId: 1 }` | `background: true` | Scoping by canonical class ID |
| `{ institutionId: 1, currentRiskLevel: 1 }` | `background: true` | Early warning dashboard filtering |

### 3.4 `academicrecords` Collection
| Index Fields | Options | Purpose |
|---|---|---|
| `{ institutionId: 1, studentId: 1, courseCode: 1, academicTerm: 1, attemptNumber: 1 }` | `unique: true` | Prevents duplicate coursework entries per term |
| `{ institutionId: 1, studentId: 1 }` | `background: true` | Fast student transcript retrieval |

### 3.5 `interventions` Collection
| Index Fields | Options | Purpose |
|---|---|---|
| `{ institutionId: 1, studentId: 1, status: 1 }` | `background: true` | Active student intervention tracking |
| `{ institutionId: 1, assignedStaffEmail: 1 }` | `background: true` | Advisor caseload management |

### 3.6 `auditlogs` Collection
| Index Fields | Options | Purpose |
|---|---|---|
| `{ institutionId: 1, timestamp: -1 }` | `background: true` | Immutable regulatory compliance logging |
| `{ institutionId: 1, actorId: 1 }` | `background: true` | User activity tracking |

---

## 4. Security & Network Hardening

1. **IP Allowlisting:**
   - Configure Atlas Network Access to allow inbound traffic only from the static egress IP addresses of the application hosting tier. Never use `0.0.0.0/0` in production.
2. **Least Privilege Principle:**
   - The application database user must possess only `readWrite` access to the dedicated application database (`edu_insight_prod`).
   - Do not grant `atlasAdmin`, `dbAdminAnyDatabase`, or `root` roles to application connection strings.
3. **Secret Redaction:**
   - All errors pass through `sanitizeDbError` in `src/lib/db/connection.ts` which automatically strips passwords, usernames, and cluster URLs from logs and client responses.
4. **Health Verification:**
   - Probe database health via `GET /api/health/db`.
   - The endpoint reports status (`connected`, `disconnected`, `unconfigured`) and latency without exposing credentials.

