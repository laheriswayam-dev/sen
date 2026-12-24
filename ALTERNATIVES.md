# EDU-INSIGHT Architectural Alternatives

This record captures significant choices visible in the current code and the alternatives that remain open.

| Concern | Current choice | Alternative | Trade-off / status |
|---|---|---|---|
| Demo persistence | Process-global in-memory `DemoRepository` | Disposable local database or isolated test database | Current choice is dependency-free and fast, but non-durable and process-local. |
| Live persistence | MongoDB via Mongoose | Relational database or managed service abstraction | Current schemas and indexes fit document-shaped records; migration cost and live proof remain unresolved. |
| Risk assessment | Deterministic `rule-v1.0` | ML-first classifier | Current choice is explainable and configurable; it may miss patterns that a validated model could learn. |
| ML role | Experimental auxiliary model | No ML until institutionally labeled history exists | Current choice supports diagnostics but requires strict non-punitive use and synthetic-data disclosure. |
| Authentication | Signed HS256 JWT in HTTP-only cookie | External identity provider or server session store | Current choice is self-contained; secret fallback and revocation/multi-instance behavior require hardening. |
| Rate limiting | Process-local `Map` | Shared Redis or platform edge limiter | Current choice avoids a dependency; it is not globally consistent across instances. |
| AI provider | Server-side Gemini REST call | Provider adapter or self-hosted model | Current choice is direct and small; model availability, quotas, and provider dependency remain operational risks. |
| ERP integration | Provider interface with simulated and REST connectors | One vendor-specific integration | Current choice is extensible and testable; connector security and live contracts still need evidence. |
| CSV export | Local RFC 4180 serializer with formula-prefix sanitization | External reporting/export service | Current choice keeps data in the application; large-report performance and retention remain open. |
| Governance layout | Focused root documents plus subsystem defense notes | Single README governance chapter | Focused files meet the field guide and reduce topic drift at the cost of more cross-references. |

No alternative was selected for application implementation in this documentation phase.
