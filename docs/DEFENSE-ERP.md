# Defense Note — ERP/SIS Integration

**Subsystem:** Provider abstraction, mapping, validation, preview, sync, webhook  
**Primary paths:** `src/lib/erp/`, `src/app/api/erp/`, `src/models/ERPSyncLog.ts`, `docs/ERP_INTEGRATION_GUIDE.md`

## Why this implementation

The `IERPConnector` abstraction isolates provider-specific transport from canonical student data. Mapping and validation allow dry-run review before writes, while sync logs and audit events provide operation evidence.

## Data and access structure

- Raw student and academic record shapes are defined in `src/lib/erp/types.ts`.
- The mapper normalizes IDs, status, academic year, metrics, and external source IDs.
- Provider metadata declares simulation, authentication, pagination, incremental sync, academic-record, and webhook capabilities.
- `ERPSyncLog` stores job status, sync mode, counts, diagnostics, provider, actor, and duration.

## Abuse cases and controls

- Malformed or extreme ERP values: raw-bound and canonical validation.
- Duplicate insertion: collision detection by student ID, email, and external source identity.
- Accidental overwrite: preview and explicit sync modes; existing records are preserved on collision in the documented flow.
- SSRF or credential misuse: connector/config/SSRF helpers and authenticated routes exist.
- Known gap: live endpoint authorization, network policy, webhook operations, and actual provider contracts need environment-specific verification.

## Failure and recovery

Preview should be no-write and return diagnostics. Sync reports partial/failed counts and writes logs in live code paths. A live sync rollback procedure is not established; missing records are not automatically deletable according to the existing ERP guide.

## Verification

The existing ERP guide and phase ERP scripts are the evidence sources. No external ERP network call was made in this documentation phase.
