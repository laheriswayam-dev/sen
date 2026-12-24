/**
 * EDU-INSIGHT 2.0 — Phase 2B.1 Precision Retrieval & No-Source Hardening Test Suite
 *
 * Test File: tests/rag-precision-hardening.test.mjs
 * Targets:
 *   1. Unrelated medical question -> NO_RELEVANT_SOURCES
 *   2. Spacecraft and orbital mechanics question -> NO_RELEVANT_SOURCES
 *   3. Unrelated finance question -> NO_RELEVANT_SOURCES
 *   4. Query containing the generic word "diagnostic" -> NO_RELEVANT_SOURCES
 *   5. Query with exact course code 23CS501 -> SUCCESS (Core Algorithms)
 *   6. Query about algorithm complexity -> SUCCESS (Core Algorithms)
 *   7. Query about faculty mentoring -> SUCCESS (Multi-Role Mentoring Framework)
 *   8. Query with overlapping but irrelevant keywords -> NO_RELEVANT_SOURCES
 *   9. Zero-source responses generate zero Cloudflare API calls (mock provider check)
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// Load server environment variables for client setup
if (fs.existsSync(".env.local")) {
  const envContent = fs.readFileSync(".env.local", "utf8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#")) {
      const idx = trimmed.indexOf("=");
      if (idx > 0) process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }
}

import { KeywordRetrievalEngine } from "../src/lib/ai/knowledge/keyword-retrieval.ts";
import { AcademicKnowledgeService } from "../src/lib/ai/knowledge/knowledge-service.ts";
import { DEMO_KNOWLEDGE_CHUNKS } from "./fixtures/demo-knowledge-catalog.ts";
import { CloudflareAdvisorClient } from "../src/lib/ai/cloudflare-advisor-client.ts";
import { SYNTHETIC_DEMO_STUDENTS, getBaselineForDemoStudent } from "./fixtures/demo-students.ts";

test("Phase 2B.1 — Precision Test 1: Unrelated medical question yields NO_RELEVANT_SOURCES", () => {
  const query = "What are the clinical diagnostic criteria for acute myocardial infarction and cardiology protocols?";
  const result = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: query,
  });

  assert.equal(result.status, "NO_RELEVANT_SOURCES");
  assert.equal(result.chunks.length, 0);
});

test("Phase 2B.1 — Precision Test 2: Spacecraft and orbital mechanics yields NO_RELEVANT_SOURCES", () => {
  const query = "What are the propulsion thrust equations and orbital transfer trajectories for deep space satellites?";
  const result = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: query,
  });

  assert.equal(result.status, "NO_RELEVANT_SOURCES");
  assert.equal(result.chunks.length, 0);
});

test("Phase 2B.1 — Precision Test 3: Unrelated finance question yields NO_RELEVANT_SOURCES", () => {
  const query = "Explain corporate equity valuation models, discounted cash flow methods, and capital asset pricing.";
  const result = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: query,
  });

  assert.equal(result.status, "NO_RELEVANT_SOURCES");
  assert.equal(result.chunks.length, 0);
});

test("Phase 2B.1 — Precision Test 4: Query containing generic word 'diagnostic' alone yields NO_RELEVANT_SOURCES", () => {
  const query = "What general diagnostic procedures should be used?";
  const result = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: query,
  });

  assert.equal(result.status, "NO_RELEVANT_SOURCES");
  assert.equal(result.chunks.length, 0);
});

test("Phase 2B.1 — Precision Test 5: Query with exact course code 23CS501 retrieves Core Algorithms", () => {
  const query = "Explain course topics in 23CS501";
  const result = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: query,
    subjectCode: "23CS501",
  });

  assert.equal(result.status, "SUCCESS");
  assert.ok(result.chunks.length > 0);
  const topChunk = result.chunks[0];
  assert.equal(topChunk.chunk.documentId, "DOC-SYNTH-CS-CURR-01");
  assert.ok(topChunk.chunk.sectionHeading.includes("23CS501"));
  assert.ok(topChunk.score >= 10.0);
});

test("Phase 2B.1 — Precision Test 6: Query about algorithm complexity retrieves Core Algorithms", () => {
  const query = "Explain time complexity analysis and asymptotic bounds in algorithms";
  const result = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: query,
  });

  assert.equal(result.status, "SUCCESS");
  assert.ok(result.chunks.length > 0);
  const topChunk = result.chunks[0];
  assert.equal(topChunk.chunk.documentId, "DOC-SYNTH-CS-CURR-01");
  assert.ok(topChunk.chunk.sectionHeading.includes("23CS501") || topChunk.chunk.content.includes("complexity"));
  assert.ok(topChunk.score >= KeywordRetrievalEngine.DEFAULT_MIN_SCORE_THRESHOLD);
});

test("Phase 2B.1 — Precision Test 7: Query about faculty mentoring retrieves Mentoring Framework", () => {
  const query = "What supportive intervention approaches are described in the faculty mentoring guide?";
  const result = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: query,
  });

  assert.equal(result.status, "SUCCESS");
  assert.ok(result.chunks.length > 0);
  const topChunk = result.chunks[0];
  assert.equal(topChunk.chunk.documentId, "DOC-SYNTH-FAC-SUPPORT-01");
  assert.ok(topChunk.chunk.sectionHeading.includes("Multi-Role Supportive Intervention Framework"));
  assert.ok(topChunk.score >= KeywordRetrievalEngine.DEFAULT_MIN_SCORE_THRESHOLD);
});

test("Phase 2B.1 — Precision Test 8: Query with overlapping but irrelevant keywords yields NO_RELEVANT_SOURCES", () => {
  const query = "Continuous internal evaluation of cardiovascular clinical patients in hospital intensive care wards";
  const result = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: query,
  });

  // Cardiovascular clinical hospital wards has zero CS or university academic domain terms
  assert.equal(result.status, "NO_RELEVANT_SOURCES");
  assert.equal(result.chunks.length, 0);
});

test("Phase 2B.1 — Zero-source short-circuit generates ZERO Cloudflare API calls and consumes 0 neurons", async () => {
  const student = SYNTHETIC_DEMO_STUDENTS[0];
  const baseline = getBaselineForDemoStudent(student);
  const unrelatedQuery = "What are the propulsion thrust equations and orbital transfer trajectories for deep space satellites?";

  // Spy on global fetch to verify it is NEVER invoked
  let providerFetchCount = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    providerFetchCount++;
    return originalFetch(url, options);
  };

  try {
    const advisory = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student,
      baseline,
      facultyQuestion: unrelatedQuery,
    });

    // Invariants for NO_RELEVANT_SOURCES short-circuit:
    assert.equal(providerFetchCount, 0, "Provider fetch MUST NOT be invoked for no-source queries.");
    assert.equal(advisory.status, "NO_RELEVANT_SOURCES");
    assert.equal(advisory.isNoRelevantSources, true);
    assert.equal(advisory.neuronsUsed, 0, "Neurons used must be strictly 0.");
    assert.equal(advisory.latencyMs, 0, "Latency must be 0 for instantaneous short-circuit.");
    assert.equal(advisory.citations?.length || 0, 0, "Citations must be strictly empty.");
    assert.ok(advisory.conversationalAnswer?.includes("insufficient relevant material"));
    assert.equal(advisory.retrievedChunks?.length || 0, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

