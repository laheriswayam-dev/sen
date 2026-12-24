# EDU-INSIGHT Failure Modes

| Failure mode | Current behavior | Detection | Recovery / operator action |
|---|---|---|---|
| Missing live MongoDB URI | Live routes generally return configuration/service errors; connection helper rejects placeholders | Route status and sanitized error | Configure the approved environment or remain in explicit demo mode; do not infer demo mode from a missing URI. |
| MongoDB connection failure | Connection helper resets the cached promise and sanitizes the error; routes return service/database errors | `/api/health/db`, route response, server log | Check approved network/configuration ownership; do not modify Atlas from this workflow. |
| Demo process restart | In-memory mutations and threshold/term changes are lost and regenerated from baseline | Restart or cold-instance observation | Reset/reseed only the local demo runtime; never describe it as durable persistence. |
| Multi-instance demo divergence | Process-local stores can differ between instances | Compare requests across instances | Treat demo as local preview until an approved shared boundary exists. |
| Audit write failure | `recordAuditLog()` catches errors and does not block business operations | Sanitized `[Audit Logging Error]` log | Preserve the business result but record the audit gap; production policy must decide whether critical operations should fail closed. |
| AI key absent | Gemini returns `MISSING_KEY`; assistant maps it to HTTP 503 | Response code and server logs | Configure the server secret through approved secret management or disable the workflow. |
| AI timeout | Bounded request and abort controller return `TIMEOUT`; route maps to 504 | Response code, correlation log | Retry through normal user action after provider health recovers; avoid unbounded retries. |
| AI quota/provider errors | Selected 404/429/503 errors trigger fallback attempts; final error is returned if exhausted | Provider status and correlation ID | Review provider quota/model configuration; do not expose the API key. |
| Empty or blocked AI response | Gemini returns `INVALID_RESPONSE` | Route response | Show unavailable state and preserve the user request as non-executed. |
| Invalid student/academic input | Zod and schema validation reject malformed or out-of-range values | HTTP 400/422 and validation details | Correct the request; do not bypass validation. |
| Duplicate student or course record | Demo and live paths perform duplicate checks; live schemas also have unique indexes for core records | HTTP 409 or database constraint error | Resolve the source duplicate and retry only the intended record. |
| Unauthorized record access | Live routes return 401/403 or a 404 security fallback depending on route | Status code and audit/security logs | Keep scope server-derived; investigate attempted access. |
| Stale demo dataset returned | Some routes read legacy `DEMO_*` constants instead of the repository | Cross-endpoint metric comparison and targeted regression test | Do not use the result as authoritative until the approved consistency phase is implemented. |
| Incorrect academic term input | `resolveAcademicTerm()` falls back to the default term for unknown text | Unexpected term selection in response | Confirm term configuration before changing data; term validation is planned work. |
| CSV export misuse | Permission check and 500-row cap apply; cells are sanitized | Export audit event and file inspection | Revoke access or investigate distribution; no automatic deletion of downloaded copies is possible. |
