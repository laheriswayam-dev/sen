# Defense Note — AI Academic Assistant

**Subsystem:** Grounded Gemini assistant and risk explanation  
**Primary paths:** `src/app/api/ai/assistant/route.ts`, `src/app/api/ai/explain-risk/route.ts`, `src/lib/ai/grounding.ts`, `src/lib/ai/gemini.ts`

## Why this implementation

The provider call is server-side, prompts are bounded, evidence context is assembled before generation, and fallback models are attempted for selected transient provider errors. This keeps credentials off the client and provides graceful provider failure behavior without making AI the risk authority.

## Data and access structure

- Live grounding uses session-scoped student and intervention aggregations.
- Demo grounding currently returns fixed synthetic evidence values.
- User prompts are validated and capped at 2,000 characters.
- Gemini response includes model, latency, optional usage, and a sanitized error category.
- AI actions attempt compliance audit events.

## Abuse cases and controls

- Prompt injection: system instructions treat user text as untrusted and ignore override attempts.
- API-key exposure: the key is sent in a server-side header, not a URL or client response.
- Quota/outage: timeout and selected fallback cascade.
- High-impact automation: system guidance requires human review and non-punitive support.
- Known gaps: demo audit logging may reach MongoDB; demo evidence is hardcoded rather than derived from the mutable authoritative demo repository; provider model labels are inconsistent across files.

## Failure and recovery

Missing key, timeout, quota, provider, and invalid-response categories are returned to the route. Operators should review provider configuration and quota without exposing secrets. No production AI availability or retention guarantee is verified.

## Verification

The takeover audit recorded a successful real Gemini response using `gemini-flash-lite-latest`. Current model labels and environment configuration still require alignment before deployment claims are made.
