# Defense Note — Authentication and Tenant Authorization

**Subsystem:** Login, session, RBAC, tenant scope  
**Primary paths:** `src/app/api/auth/login/route.ts`, `src/lib/auth/jwt.ts`, `src/lib/auth/session.ts`, `src/lib/auth/rbac.ts`

## Why this implementation

The application uses a self-contained signed JWT and HTTP-only cookie rather than introducing an identity-provider dependency. This fits the current single-application prototype and keeps route authorization server-side. The trade-off is that secret rotation, revocation, and distributed rate limiting require explicit operational design.

## Data and access structure

- Session payload: user ID, email, name, role, optional department, institution ID.
- Live users: Mongoose `User` model with institution/email uniqueness and role/department indexes.
- Scope: `buildStudentQueryScope()` builds institution-first filters; `canAccessStudent()` checks individual records.
- Roles: `SUPER_ADMIN`, `INSTITUTION_ADMIN`, `DEPARTMENT_HEAD`, `FACULTY_MEMBER`, `FACULTY_MENTOR`, `MENTOR`.

## Abuse cases and controls

- Anonymous brute force: five-attempt process-local login window.
- Forged/expired JWT: HS256 verification and eight-hour expiry.
- Cross-tenant query: live route scope starts with session institution and rejects mismatched students.
- Session theft: HTTP-only, SameSite=Lax cookie; Secure in production.
- Known gap: absent secrets activate a development fallback; demo branches do not uniformly apply live role/tenant checks.

## Failure and recovery

Missing or invalid credentials return authentication errors; database failures are sanitized. A future production rollout must verify a non-default secret, key rotation procedure, session revocation policy, and multi-instance rate-limit behavior.

## Verification

Relevant evidence is in `TESTING.md`; takeover audit evidence includes `npm run test:auth-guard` — 40/40. This phase does not claim new auth behavior or fix the identified gaps.
