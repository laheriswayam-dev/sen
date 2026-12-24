# Defense Note — Interventions and Human Support Workflow

**Subsystem:** Intervention cases, follow-ups, status lifecycle, audit events  
**Primary paths:** `src/app/api/interventions/`, `src/models/Intervention.ts`, `src/lib/demo-repository.ts`

## Why this implementation

The case model stores assignment, lifecycle, notes, follow-ups, baseline metrics, and post-outcome snapshots so staff can review support actions over time. Status transitions and reopening restrictions are encoded in the detail route.

## Data and access structure

- Case status: `OPEN`, `IN_PROGRESS`, `FOLLOW_UP_REQUIRED`, `RESOLVED`, `COMPLETED`, `CANCELLED`.
- Intervention types include tutoring, attendance counseling, wellness checks, and advising.
- Cases are institution- and student-linked and indexed by status, due date, department, owner, and priority.
- Live access checks the student through `canAccessStudent()`; demo access uses repository methods.

## Abuse cases and controls

- Unauthorized case viewing or mutation: live session and student checks.
- Improper reopening: completed/resolved reopening is limited to institution admins and department heads; cancelled reactivation is limited to institution admins.
- Sensitive notes leakage: route and schema length limits; audit detail sanitization.
- Known gap: demo detail/update/follow-up operations do not consistently enforce tenant and role scope inside the repository.

## Failure and recovery

Invalid transitions return a forbidden or validation response. Audit failure is non-blocking. Live case recovery depends on database backups and is not verified; demo recovery means resetting the process-local store.

## Verification

Lifecycle behavior is covered by the existing phase/intervention scripts listed in `TESTING.md`; current execution status must be recorded before implementation work is approved.
