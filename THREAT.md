# EDU-INSIGHT Threat Model

**Scope:** Current local codebase and documented deployment boundary.  
**Method:** Whiteboard review of authentication, tenant isolation, student data, risk, interventions, AI, ERP, persistence, and export paths.

## Assets

- Student identity, academic records, attendance, risk assessments, and interventions.
- Staff identities, roles, institution membership, and mentor assignments.
- JWT signing secrets, database credentials, Gemini API key, ERP credentials, and webhook secrets.
- Audit logs and ERP sync logs.
- Risk thresholds, term configuration, model metadata, and exported reports.
- Integrity of provenance labels and the distinction between synthetic and official data.

## Actors

| Actor | Relevant capability | Security objective |
|---|---|---|
| Anonymous user | Sends login, health, and malformed requests | Prevent enumeration, service exhaustion, and secret leakage |
| Authenticated staff user | Reads or mutates records allowed by role | Preserve institution, department, and assigned-mentee scope |
| Malicious tenant user | Tries alternate institution IDs, record IDs, filters, or export parameters | Prevent cross-tenant disclosure or mutation |
| Insider/admin | Has legitimate broad access and can change thresholds, users, ERP, and interventions | Maintain auditability, least privilege, and human review |
| Compromised dependency/provider | Returns malformed, unavailable, or adversarial content | Bound input, sanitize output, preserve fail-closed behavior |
| Operator/deployer | Handles environment and deployment configuration | Prevent secret exposure and demo/live mixing |

## Threats and current controls

| Threat | Current control | Residual gap / evidence needed |
|---|---|---|
| Cross-institution student query | Live `buildStudentQueryScope()` and model filters include institution ID | Demo filters allow the fixed cohort through for other IDs in some paths; add negative isolation tests before claiming closure. |
| Cross-department or mentor overreach | `canAccessStudent()` and role-specific permissions exist | Demo intervention/academic paths do not consistently apply them. |
| Session theft or forged token | HS256 verification, expiry, HTTP-only cookie | JWT secret has a development fallback when env secrets are absent; key rotation and revocation are unresolved. |
| Login brute force | Process-local five-attempt window | Not globally enforced across serverless instances; IP header trust and operational monitoring are unresolved. |
| CSV formula injection | `sanitizeCsvCell()` neutralizes dangerous prefixes | Export route still uses a stale demo dataset; data correctness is a separate risk. |
| AI prompt injection | System prompt says to treat user input as untrusted and ignore override attempts | Provider output and grounding consistency need end-to-end adversarial tests. |
| AI data leakage | Server-side key, role-scoped live aggregation, de-identified context intent | Demo context is fixed and audit persistence may reach DB; prompt/context retention policy is unresolved. |
| Gemini quota/outage | Timeout, bounded prompt, selected 404/429/503 fallback cascade | Fallback model availability and quota behavior need environment-specific evidence. |
| ERP SSRF or credential misuse | Connector abstraction, config validation, SSRF helper exists, auth routes exist | Live endpoint/network policy and webhook authentication require independent deployment review. |
| Audit evasion | Audit model is timestamped/immutable and details are sanitized | Audit write is non-blocking and demo callers may still reach MongoDB; failures are only logged. |
| Demo/live contamination | Explicit `ENABLE_DEMO_MODE`, provenance labels, `isDemoData` response markers | Health, audit, stale constants, and some route scopes can violate the intended boundary. |
| Risk misuse | Rule explanation, confidence/data coverage, ML ethical guidance | Human review and non-punitive use are governance requirements, not independently enforced workflow controls. |
| Sensitive export disclosure | Auth, permission check, tenant scope, max 500 rows, confidentiality metadata | Export content and report types need role/tenant regression coverage in both modes. |

## Abuse-case priorities

1. Authenticate as a demo user for institution A, request an institution B identifier, and compare students, records, interventions, analytics, and exports.
2. Request academic records for an unknown student identifier and verify that no unrelated fallback record is returned.
3. Run AI and audit-producing demo workflows with a configured MongoDB URI and verify no database connection occurs.
4. Attempt AI prompt injection, oversized prompts, quota errors, empty provider output, and timeout behavior.
5. Submit CSV values beginning with `=`, `+`, `-`, `@`, tab, and carriage return and inspect downloaded output.
6. Attempt intervention status reopening and reassignment with each role and across institution boundaries.

## Detection and recovery

- Detection sources are route status codes, sanitized server logs, audit events, ERP sync diagnostics, test scripts, and user-visible `isDemoData` markers.
- Recovery for documentation phase is file-level documentation rollback; application recovery requires a separately approved change and deployment plan.
- No production recovery claim is made because live database and deployment state are unresolved.
