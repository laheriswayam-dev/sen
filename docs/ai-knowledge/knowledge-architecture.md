# EDU-INSIGHT 2.0 — Academic Knowledge & RAG Architecture

## 1. Overview & Objectives

EDU-INSIGHT 2.0 transforms the AI Academic Advisor from a prompt-only assistant into a **retrieval-augmented academic intelligence system (RAG)**.

Before generating pedagogical recommendations, the system retrieves relevant curriculum specifications, prerequisite guides, and faculty mentorship frameworks from an isolated knowledge library.

## 2. Architectural Boundaries & Data Flow

```
[ Faculty User / Client ]
           │
           ▼
[ POST /api/ai/demo/advisory ]
  ├── 1. Session Auth & RBAC Check (SuperAdmin / InstAdmin / HOD / Faculty / Mentor)
  ├── 2. Tenant & Cross-Institution Scope Check
  ├── 3. Synthetic Student Profile Resolution
  ├── 4. Deterministic Baseline Risk Evaluation
  │
  ├── 5. Academic Knowledge Retrieval (KnowledgeService)
  │      ├── Query extraction (student backlog codes + faculty prompt)
  │      ├── Deterministic Lexical Ranking (KeywordRetrievalEngine)
  │      └── Source Status Filter (Excludes SUPERSEDED / REJECTED)
  │
  ├── 6. Cloudflare Workers AI Inference (Google Gemma 4 26B-A4B MoE)
  │      ├── Injected RAG Context (Top Scored Chunks)
  │      ├── Grounding Instructions (No invented clauses / disclaimers required)
  │      └── Stripping private reasoning_content
  │
  ├── 7. Multi-Layer Verification
  │      ├── EvidenceVerifier (11 transcript-grounding rules)
  │      └── SourceVerifier (Validates citations against retrieved chunks)
  │
  └── 8. HTTP JSON Response with Advisory + Retrieved Chunks + Citations
```

## 3. Strict Safety Invariants

- **Zero Real Student PII:** Only verified synthetic demonstration profiles are evaluated.
- **Zero Database Writes:** Knowledge documents and chunks reside in an in-memory catalogue with zero Supabase schema mutations.
- **Strict Free-Tier Boundary:** Cloudflare Workers AI Free Tier (10,000 neurons/day allowance; paid billing permanently disabled).
- **Explainable Lexical Retrieval:** No black-box embeddings or external embedding APIs.
- **Provenance Trust Hierarchy:** Unverified or synthetic materials are prominently flagged as non-official.

