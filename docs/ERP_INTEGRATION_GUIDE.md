# EDU-INSIGHT — Multi-College ERP & SIS Integration Guide

## 1. Architecture Overview
EDU-INSIGHT provides a secure, provider-agnostic ERP & Student Information System (SIS) integration framework designed to connect external university management systems with the EDU-INSIGHT early intervention platform.

The architecture isolates third-party protocols behind a unified TypeScript provider interface (`IERPConnector`), converting external data formats into canonical EDU-INSIGHT schemas while enforcing strict multi-tenant isolation, dry-run diffing, and deterministic `rule-v1.0` risk recalculation.

---

## 2. Common Connector Interface (`IERPConnector`)

All external ERP connectors implement the common interface defined in `src/lib/erp/types.ts`:

```typescript
export interface IERPConnector {
  readonly providerId: string;
  readonly providerName: string;
  readonly isSimulated: boolean;

  /** Pings gateway to verify network reachability and credentials */
  testConnection(): Promise<ERPConnectionTestResult>;

  /** Fetches student cohort payload from ERP */
  fetchRawStudents(): Promise<ERPRawStudent[]>;

  /** Optional: Fetches course-level marks and attendance */
  fetchRawAcademicRecords?(): Promise<ERPRawAcademicRecord[]>;
}
```

---

## 3. Supported & Future ERP Adapters

| Provider Adapter | Target Enterprise Systems | Integration Method |
|---|---|---|
| **SimulatedMITADTERPConnector** | PBL Prototype / Demo Mode | Local simulated gateway fixtures |
| **GenericRestConnector** | Custom University REST APIs | API Key / Bearer OAuth2.0 Token |
| **EllucianBannerConnector** | Ellucian Banner 9 / Ethos | Ethos API / Cursor Pagination |
| **PeopleSoftConnector** | Oracle Campus Solutions (PeopleSoft) | Integration Broker REST/JSON |
| **CsvFallbackConnector** | Legacy SIS without APIs | File-based preview and commit |

---

## 4. Normalization and Field Mapping Rules

The mapper (`src/lib/erp/mapper.ts`) translates varying external names into verified EDU-INSIGHT fields:

1. **Student Identifiers**: Cleaned, uppercase alphanumeric strings (`ADT24SOCB5001`). External ERP IDs (`ERP-ADT24SOCB501`) are preserved in `externalSourceId`.
2. **Academic Standing**:
   - `1`, `1st`, `First Year` $\rightarrow$ `FY`
   - `2`, `2nd`, `Second Year` $\rightarrow$ `SY`
   - `3`, `3rd`, `Third Year` $\rightarrow$ `TY`
   - `4`, `4th`, `Fourth Year`, `Final Year` $\rightarrow$ `Final Year`
3. **Enrollment Status**:
   - `ACTIVE`, `REGULAR` $\rightarrow$ `ENROLLED`
   - `LEAVE`, `SUSPENDED` $\rightarrow$ `ON_LEAVE`
   - `DROPPED`, `INACTIVE` $\rightarrow$ `WITHDRAWN`
   - `ALUMNI`, `COMPLETED` $\rightarrow$ `GRADUATED`
4. **Metrics Clamping**:
   - GPA clamped to $[0.0, 4.0]$
   - Attendance & Assignments clamped to $[0.0, 100.0]$
   - LMS engagement hours $\ge 0.0$

---

## 5. Security & Multi-Tenant Guardrails

- **Institution Scoping**: `institutionId` is derived exclusively from verified JWT server sessions (`session.institutionId`). Payloads cannot forge or expand tenant access.
- **RBAC Enforcement**: Connector testing, dry-runs, and sync commits require the `institution:configure` permission (`INSTITUTION_ADMIN`).
- **Non-Destructive Guarantee**: Missing records in the ERP stream are **never automatically deleted**.
- **Idempotency**: Repeated sync executions detect existing records in MongoDB Atlas and skip them safely without duplicate creation.
- **Audit Trail**: Every dry-run preview and sync commit is immutably recorded in `AuditLog` and `ERPSyncLog`.
