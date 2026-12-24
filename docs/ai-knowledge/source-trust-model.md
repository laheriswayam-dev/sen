# EDU-INSIGHT 2.0 — Source Trust & Provenance Model

## 1. Five-Tier Source Status Classification

The knowledge system implements a strict five-tier provenance model to govern document trust:

| Source Status | Trust Level | Description & Usage Boundary | System Treatment |
|---|---|---|---|
| **`VERIFIED_OFFICIAL`** | **Authoritative** | Authenticated university documents (approved syllabi, Senate regulations, official examination ordinances). | Eligible to support regulatory assertions and official progression rules. |
| **`SIMULATED_DEMO`** | **Demonstration** | Synthetic reference guides used exclusively for demonstrating retrieval and citation capabilities. | Must display: *"ILLUSTRATIVE SOURCE — NOT OFFICIAL UNIVERSITY POLICY."* |
| **`UNVERIFIED_EXTERNAL`** | **Informational** | External academic literature, textbook summaries, or web resources. | Permitted for general pedagogical explanations; prohibited from asserting university policies. |
| **`SUPERSEDED`** | **Deprecated** | Prior document versions replaced by newer approved editions. | Excluded from retrieval by default; retained for historical version audits. |
| **`REJECTED`** | **Prohibited** | Material that failed validation, was deemed untrustworthy, or was rejected by campus administration. | Never indexed or retrieved for AI generation. |

## 2. Invariant Rules of Trust

1. **No Automatic Elevation:** A document cannot be converted to `VERIFIED_OFFICIAL` through ingestion or inference. Promotion requires formal institutional administrative verification.
2. **Citation Verification Invariant:** Gemma 4 citations must match chunks retrieved during the active query. Fabricated citations trigger validation errors.
3. **Mandatory Regulation Disclaimer:** If an advisory asserts a claim about an institutional regulation without a supporting `VERIFIED_OFFICIAL` document, the system mandates the statement:
   *"An authoritative university source has not been verified for this statement."*

