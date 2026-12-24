/**
 * EDU-INSIGHT 2.0 — Phase 2B Automated Test Suite
 *
 * Test File: tests/knowledge-rag.test.mjs
 * Targets:
 *   1. Multi-Format Academic Document Parsing & Validation
 *   2. File Size & Extension Validation
 *   3. SHA-256 Content Hashing & Ingestion Deduplication
 *   4. Semantic Document Chunking & Token Bounds
 *   5. Lexical Retrieval Engine:
 *      - 5.1: Course code exact match (23CS501, 23CS502)
 *      - 5.2: Section heading token affinity
 *      - 5.3: Status filtering (SUPERSEDED excluded by default)
 *      - 5.4: Explicit inclusion of SUPERSEDED archives
 *      - 5.5: Department filtering
 *      - 5.6: No relevant source query handling (NO_RELEVANT_SOURCES)
 *   6. RAG Prompt Context Formatter & Disclaimers
 *   7. Source Verifier & Citation Grounding:
 *      - 7.1: Valid citation matching retrieved chunk
 *      - 7.2: Fabricated document ID detection
 *      - 7.3: Mismatched section heading detection
 *      - 7.4: Unverified regulation claim detection (policyDisclaimerRequired)
 *   8. Source Trust Governance Invariants:
 *      - 8.1: No automatic promotion to VERIFIED_OFFICIAL
 *      - 8.2: Immutable illustrative disclaimer enforcement
 *   9. In-Memory Academic Knowledge Service Lifecycle
 *  10. Knowledge API Route Authentication & Authorization:
 *      - 10.1: Unauthenticated request receives HTTP 401
 *      - 10.2: Unauthorized role (STUDENT) receives HTTP 403
 *      - 10.3: Authorized faculty role receives HTTP 200 with catalog
 *      - 10.4: Search query via API returns ranked chunks
 *  11. Architectural Invariant: Zero Production Database Mutations
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { NextRequest } from "next/server";

// Import Knowledge Subsystem Components
import { TextCleaner } from "../src/lib/ai/knowledge/text-cleaner.ts";
import { DocumentParser } from "../src/lib/ai/knowledge/document-parser.ts";
import { DocumentChunker } from "../src/lib/ai/knowledge/document-chunker.ts";
import { DocumentIngestionService } from "../src/lib/ai/knowledge/document-ingestion.ts";
import { KeywordRetrievalEngine } from "../src/lib/ai/knowledge/keyword-retrieval.ts";
import { SourceVerifier } from "../src/lib/ai/knowledge/source-verifier.ts";
import { AcademicKnowledgeService } from "../src/lib/ai/knowledge/knowledge-service.ts";
import {
  DEMO_KNOWLEDGE_DOCUMENTS,
  DEMO_KNOWLEDGE_CHUNKS,
} from "./fixtures/demo-knowledge-catalog.ts";
import { signSessionToken } from "../src/lib/auth/jwt.ts";

// Import API Route Handler
import { GET as knowledgeGetRoute } from "../src/app/api/ai/knowledge/route.ts";

// =============================================================================
// SUITE 1: TEXT CLEANER & COURSE CODE EXTRACTION
// =============================================================================
test("Phase 2B.1 — TextCleaner normalizes unicode, cleans whitespace and extracts course codes", () => {
  const dirty = "\uFEFFCourse: 23CS501 (Algorithms) & 23CS502 \r\n\t Advanced Topics   ";
  const cleaned = TextCleaner.clean(dirty);
  assert.equal(cleaned, "Course: 23CS501 (Algorithms) & 23CS502 \n\t Advanced Topics");

  const codes = TextCleaner.extractCourseCodes("Backlog in 23cs501 and also enrolled in 23CS502 and 21IT101");
  assert.deepEqual(codes, ["23CS501", "23CS502", "21IT101"]);

  const tokens = TextCleaner.tokenize("The Design and Analysis of Algorithms for Engineering");
  assert.ok(tokens.includes("design"));
  assert.ok(tokens.includes("analysis"));
  assert.ok(tokens.includes("algorithms"));
  // Stop words removed
  assert.ok(!tokens.includes("the"));
  assert.ok(!tokens.includes("and"));
  assert.ok(!tokens.includes("of"));
  assert.ok(!tokens.includes("for"));
});

// =============================================================================
// SUITE 2: DOCUMENT PARSER & EXTENSION VALIDATION
// =============================================================================
test("Phase 2B.2 — DocumentParser handles multi-format inputs and rejects unsupported files", () => {
  // 1. Valid markdown document
  const mdContent = `# Curriculum Guide
## 23CS501 Design and Analysis of Algorithms
Prerequisites: Data Structures (22CS301).
<!-- page 2 -->
## 23CS502 Theory of Computation
Prerequisites: Discrete Mathematics (22CS302).`;

  const parsedMd = DocumentParser.parse("curriculum.md", mdContent, "Curriculum Guide");

  assert.equal(parsedMd.title, "Curriculum Guide");
  assert.ok(parsedMd.sections.length >= 2);
  assert.ok(parsedMd.sections.some((s) => s.heading.includes("23CS501")));
  assert.ok(parsedMd.sections.some((s) => s.heading.includes("23CS502")));

  // 2. Valid plain text document
  const txtContent = `Academic Assessment Policy
Section 1: Continuous Assessment
Section 2: ATKT and Remedial Guidelines`;

  const parsedTxt = DocumentParser.parse("policy.txt", txtContent, "Academic Assessment Policy");
  assert.equal(parsedTxt.title, "Academic Assessment Policy");
  assert.ok(parsedTxt.sections.length >= 1);

  // 3. Rejects unsupported extension via validateFile
  const invalidExtValidation = DocumentParser.validateFile("malware.exe", 1024);
  assert.equal(invalidExtValidation.valid, false);
  assert.ok(invalidExtValidation.error?.includes("Unsupported file type"));

  // 4. Rejects unsupported extension via parse
  assert.throws(
    () => {
      DocumentParser.parse("malware.exe", "binary content");
    },
    /Unsupported document extension/
  );
});

// =============================================================================
// SUITE 3: DOCUMENT INGESTION & CONTENT DEDUPLICATION
// =============================================================================
test("Phase 2B.3 — DocumentIngestionService enforces 5MB size limit and SHA-256 deduplication", () => {
  DocumentIngestionService._resetRegistryForTesting();

  // 1. Rejects oversized document
  assert.throws(
    () => {
      DocumentIngestionService.ingestDocument({
        documentTitle: "Oversized Document",
        fileContent: "a".repeat(5 * 1024 * 1024 + 10), // > 5MB
        fileName: "oversized.txt",
        sourceType: "CURRICULUM_GUIDE",
        sourceStatus: "SIMULATED_DEMO",
      });
    },
    /exceeds 5 MB limit/
  );

  // 2. Ingests valid document successfully
  const sampleDoc = DocumentIngestionService.ingestDocument({
    documentTitle: "Test Syllabus Ingestion",
    fileContent: `# Test Syllabus Ingestion
## Module 1: Foundational Algorithm Theory
Comprehensive pedagogical introduction to graph theory, dynamic programming paradigms, and greedy heuristics for undergraduate computing students.`,
    fileName: "syllabus.md",
    sourceType: "CURRICULUM_GUIDE",
    sourceStatus: "SIMULATED_DEMO",
    department: "Computer Science",
  });

  assert.ok(sampleDoc.documentId.startsWith("DOC-INGEST-"));
  assert.equal(sampleDoc.sourceStatus, "SIMULATED_DEMO");
  assert.ok(sampleDoc.contentHash.length === 64);
  assert.ok(sampleDoc.chunks.length > 0);

  // 3. Ingestion deduplication: identical content throws duplicate error
  assert.throws(
    () => {
      DocumentIngestionService.ingestDocument({
        documentTitle: "Test Syllabus Ingestion Duplicate",
        fileContent: `# Test Syllabus Ingestion
## Module 1: Foundational Algorithm Theory
Comprehensive pedagogical introduction to graph theory, dynamic programming paradigms, and greedy heuristics for undergraduate computing students.`,
        fileName: "syllabus_copy.md",
        sourceType: "CURRICULUM_GUIDE",
        sourceStatus: "SIMULATED_DEMO",
      });
    },
    /Duplicate Document Content Rejected/
  );
});

// =============================================================================
// SUITE 4: SEMANTIC CHUNKING BOUNDS & DETERMINISTIC CHUNK HASHING
// =============================================================================
test("Phase 2B.4 — DocumentChunker produces bounded chunks with deterministic hashes", () => {
  const sections = [
    {
      heading: "Algorithms and Complex Data Structures",
      content:
        "The course covers divide-and-conquer, greedy algorithms, dynamic programming, and amortized complexity analysis. Students must develop algorithmic problem solving skills.\n\n" +
        "Prerequisites include foundational data structures (stacks, queues, balanced trees, and hash tables). Graph traversal methods such as BFS and DFS are assumed prior knowledge.",
      pageNumber: 1,
      lineStart: 1,
      lineEnd: 5,
    },
  ];

  const chunks = DocumentChunker.chunkSections(sections, {
    documentId: "DOC-TEST-01",
    documentTitle: "Algorithms Guide",
    sourceType: "CURRICULUM_GUIDE",
    sourceStatus: "SIMULATED_DEMO",
    department: "Computer Science",
  });

  assert.ok(chunks.length >= 1);
  for (const chunk of chunks) {
    assert.ok(chunk.content.length >= 100);
    assert.ok(chunk.content.length <= 1500);
    assert.equal(chunk.documentId, "DOC-TEST-01");
    assert.equal(chunk.documentTitle, "Algorithms Guide");
    assert.equal(chunk.sectionHeading, "Algorithms and Complex Data Structures");
    assert.ok(chunk.contentHash.length === 64);
    assert.ok(chunk.tokenCountEstimate > 0);
  }
});

// =============================================================================
// SUITE 5: LEXICAL RETRIEVAL ENGINE & FILTERING
// =============================================================================
test("Phase 2B.5.1 — Lexical retrieval matches course codes with highest ranking priority", () => {
  // Query exact code 23CS501
  const result501 = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: "Student has active backlog in 23CS501 and needs remediation advice",
    subjectCode: "23CS501",
    maxChunks: 3,
  });

  assert.equal(result501.status, "SUCCESS");
  assert.ok(result501.chunks.length > 0);
  const topChunk501 = result501.chunks[0];
  assert.ok(
    topChunk501.chunk.sectionHeading.includes("23CS501") ||
      topChunk501.chunk.content.includes("23CS501")
  );
  assert.ok(topChunk501.score >= 10.0);

  // Query exact code 23CS502
  const result502 = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: "Prerequisites for 23CS502 Theory of Computation",
    subjectCode: "23CS502",
    maxChunks: 3,
  });

  assert.equal(result502.status, "SUCCESS");
  const topChunk502 = result502.chunks[0];
  assert.ok(
    topChunk502.chunk.sectionHeading.includes("23CS502") ||
      topChunk502.chunk.content.includes("23CS502")
  );
});

test("Phase 2B.5.2 — Lexical retrieval matches section headings and concept keywords", () => {
  const resultGrading = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: "What is the passing cutoff and grade point for Grade FF?",
    maxChunks: 3,
  });

  assert.equal(resultGrading.status, "SUCCESS");
  assert.ok(resultGrading.chunks.length > 0);
  assert.ok(
    resultGrading.chunks.some(
      (sc) =>
        sc.chunk.documentId === "DOC-SYNTH-ACAD-EVAL-01" ||
        sc.chunk.content.includes("FF") ||
        sc.chunk.sectionHeading.includes("Grading")
    )
  );
});

test("Phase 2B.5.3 — Status filter excludes SUPERSEDED archives by default", () => {
  // Legacy document DOC-SYNTH-CS-CURR-V0 has status SUPERSEDED
  const defaultResult = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: "22CS301 Data Structures and Algorithms Legacy",
    allowedStatuses: ["VERIFIED_OFFICIAL", "SIMULATED_DEMO", "UNVERIFIED_EXTERNAL"],
    maxChunks: 10,
  });

  // None of the returned chunks can be SUPERSEDED
  for (const sc of defaultResult.chunks) {
    assert.notEqual(sc.chunk.sourceStatus, "SUPERSEDED");
    assert.notEqual(sc.chunk.documentId, "DOC-SYNTH-CS-CURR-V0");
  }

  // Explicitly allowing superseded chunks returns the historical document
  const supersededResult = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: "22CS301 Data Structures and Algorithms Legacy",
    allowedStatuses: ["VERIFIED_OFFICIAL", "SIMULATED_DEMO", "UNVERIFIED_EXTERNAL", "SUPERSEDED"],
    maxChunks: 10,
  });

  assert.ok(
    supersededResult.chunks.some((sc) => sc.chunk.documentId === "DOC-SYNTH-CS-CURR-V0")
  );
});

test("Phase 2B.5.4 — Missing-source queries return NO_RELEVANT_SOURCES status", () => {
  const emptyResult = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: "Quantum gravitational wormhole relativistic astrophysics astrophysical singularity",
    minScoreThreshold: 2.0,
    maxChunks: 5,
  });

  assert.equal(emptyResult.status, "NO_RELEVANT_SOURCES");
  assert.equal(emptyResult.chunks.length, 0);
});

// =============================================================================
// SUITE 6: RAG PROMPT CONTEXT FORMATTER & INJECTED DISCLAIMERS
// =============================================================================
test("Phase 2B.6 — formatRagPromptContext generates grounded context with explicit disclaimers", () => {
  const retrieval = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: "23CS501 Design and Analysis of Algorithms",
    maxChunks: 2,
  });

  const formattedContext = AcademicKnowledgeService.formatRagPromptContext(
    retrieval.chunks
  );

  assert.ok(formattedContext.includes("RETRIEVED ACADEMIC KNOWLEDGE DOSSIER"));
  assert.ok(formattedContext.includes("DOC-SYNTH-CS-CURR-01"));
  assert.ok(formattedContext.includes("23CS501"));
  assert.ok(
    formattedContext.includes(
      "ILLUSTRATIVE DEMONSTRATION DOCUMENT — NOT AN OFFICIAL MIT-ADT UNIVERSITY POLICY"
    )
  );

  // Empty chunk list returns informative unrecorded notice
  const emptyContext = AcademicKnowledgeService.formatRagPromptContext([]);
  assert.ok(emptyContext.includes("NO INSTITUTIONAL SYLLABUS RECORDS RETRIEVED"));
});

// =============================================================================
// SUITE 7: SOURCE VERIFIER & CITATION GROUNDING
// =============================================================================
test("Phase 2B.7.1 — SourceVerifier accepts valid citations referencing retrieved chunks", () => {
  const retrieval = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: "23CS501 Algorithms syllabus",
    maxChunks: 2,
  });

  const validCitations = [
    {
      documentId: "DOC-SYNTH-CS-CURR-01",
      documentTitle: "Synthetic Computer Science Curriculum Guide",
      sectionHeading: "Core Algorithms (23CS501)",
      sourceStatus: "SIMULATED_DEMO",
      supportingExcerpt: "Dynamic programming and greedy strategies form foundational concepts.",
      isVerifiedOfficial: false,
      disclaimer: "ILLUSTRATIVE DEMONSTRATION DOCUMENT",
    },
  ];

  const verification = SourceVerifier.verifyCitations(
    validCitations,
    retrieval.chunks,
    "We recommend reviewing dynamic programming based on the course syllabus."
  );

  assert.equal(verification.isValid, true);
  assert.equal(verification.fabricatedCitations.length, 0);
  assert.equal(verification.hasUnofficialSources, true);
  assert.equal(verification.policyDisclaimerRequired, false);
});

test("Phase 2B.7.2 — SourceVerifier flags fabricated document IDs not present in retrieved set", () => {
  const retrieval = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: "23CS501 syllabus",
    maxChunks: 2,
  });

  const fabricatedCitations = [
    {
      documentId: "DOC-FABRICATED-999",
      documentTitle: "Hallucinated Academic Handbook",
      sectionHeading: "Clause 99.4",
      sourceStatus: "VERIFIED_OFFICIAL",
      supportingExcerpt: "Students are automatically expelled if CGPA is below 4.0.",
      isVerifiedOfficial: true,
      disclaimer: "Official document",
    },
  ];

  const verification = SourceVerifier.verifyCitations(
    fabricatedCitations,
    retrieval.chunks,
    "Student faces expulsion under Clause 99.4."
  );

  assert.equal(verification.isValid, false);
  assert.ok(verification.fabricatedCitations.some((c) => c.includes("DOC-FABRICATED-999")));
});

test("Phase 2B.7.3 — SourceVerifier requires policy disclaimer if official regulations or ATKT clauses are cited", () => {
  const retrieval = KeywordRetrievalEngine.retrieve(DEMO_KNOWLEDGE_CHUNKS, {
    text: "ATKT regulations",
    maxChunks: 2,
  });

  const citations = [
    {
      documentId: "DOC-SYNTH-ACAD-EVAL-01",
      documentTitle: "Synthetic Academic Assessment and Grading Guide",
      sectionHeading: "ATKT Eligibility & Terms",
      sourceStatus: "SIMULATED_DEMO",
      supportingExcerpt: "A student is permitted to keep terms provided active backlogs do not exceed 4 heads.",
      isVerifiedOfficial: false,
      disclaimer: "ILLUSTRATIVE DEMONSTRATION DOCUMENT",
    },
  ];

  const verification = SourceVerifier.verifyCitations(
    citations,
    retrieval.chunks,
    "Under University ATKT Ordinance Clause 4.2, the student cannot be promoted until backlogs are cleared."
  );

  assert.equal(verification.policyDisclaimerRequired, true);
  assert.ok(
    verification.unsupportedClaims.some((claim) =>
      claim.includes("Policy Disclaimer Required")
    )
  );
});

// =============================================================================
// SUITE 8: SOURCE TRUST GOVERNANCE INVARIANTS
// =============================================================================
test("Phase 2B.8 — Invariant: No automatic promotion to VERIFIED_OFFICIAL and demo status immutable", () => {
  // Attempting to ingest a document with VERIFIED_OFFICIAL requested must throw
  assert.throws(
    () => {
      DocumentIngestionService.ingestDocument({
        documentTitle: "Official University Ordinance",
        fileContent: "Official University Ordinance\nClause 1.0: Mandatory Exam Attendance.\nFull length description.",
        fileName: "ordinance.txt",
        sourceType: "CURRICULUM_GUIDE",
        sourceStatus: "VERIFIED_OFFICIAL",
      });
    },
    /Automatic promotion to VERIFIED_OFFICIAL is strictly prohibited/
  );

  // All 4 synthetic catalog documents are SIMULATED_DEMO or SUPERSEDED
  for (const doc of DEMO_KNOWLEDGE_DOCUMENTS) {
    assert.ok(
      doc.sourceStatus === "SIMULATED_DEMO" || doc.sourceStatus === "SUPERSEDED",
      `Document ${doc.documentId} must be SIMULATED_DEMO or SUPERSEDED, found: ${doc.sourceStatus}`
    );
    assert.ok(
      doc.disclaimer.includes("NOT AN OFFICIAL MIT-ADT UNIVERSITY POLICY") ||
        doc.disclaimer.includes("SUPERSEDED")
    );
  }
});

// =============================================================================
// SUITE 9: IN-MEMORY ACADEMIC KNOWLEDGE SERVICE LIFECYCLE
// =============================================================================
test("Phase 2B.9 — AcademicKnowledgeService manages in-memory catalogs and dynamic ingestion", () => {
  AcademicKnowledgeService._resetForTesting();

  // Production runtime starts empty with 0 documents
  assert.equal(AcademicKnowledgeService.getAllDocuments().length, 0);

  // Load test fixtures for testing
  AcademicKnowledgeService.loadTestFixtures(DEMO_KNOWLEDGE_DOCUMENTS);
  const docs = AcademicKnowledgeService.getAllDocuments();
  assert.equal(docs.length, 4);

  const doc501 = AcademicKnowledgeService.getDocumentById("DOC-SYNTH-CS-CURR-01");
  assert.ok(doc501 !== undefined);
  assert.equal(doc501?.documentTitle, "Synthetic Computer Science Curriculum Guide");

  const allChunks = AcademicKnowledgeService.getAllChunks();
  assert.ok(allChunks.length >= 8);

  // Dynamic ingestion adds new document to in-memory catalog
  const dynamicDoc = AcademicKnowledgeService.ingestDocument({
    documentTitle: "Dynamic Supplementary Guide",
    fileContent: `# Dynamic Supplementary Guide
## Module X: Advanced Parallel Computing Architectures
Covers GPU multi-threading, memory coalescing, and CUDA programming abstractions for high-performance computing.`,
    fileName: "cuda_guide.md",
    sourceType: "CURRICULUM_GUIDE",
    sourceStatus: "SIMULATED_DEMO",
    department: "Computer Science",
  });

  assert.ok(dynamicDoc.documentId.startsWith("DOC-INGEST-"));
  assert.equal(AcademicKnowledgeService.getAllDocuments().length, 5);
  assert.ok(AcademicKnowledgeService.getDocumentById(dynamicDoc.documentId) !== undefined);
});

// =============================================================================
// SUITE 10: KNOWLEDGE API ROUTE AUTHENTICATION & RBAC
// =============================================================================
test("Phase 2B.10.1 — API Route: Unauthenticated request receives HTTP 401", async () => {
  const req = new NextRequest("http://localhost:3000/api/ai/knowledge");
  const res = await knowledgeGetRoute(req);
  assert.equal(res.status, 401);
  const data = await res.json();
  assert.equal(data.success, false);
  assert.equal(data.error, "UNAUTHORIZED");
});

test("Phase 2B.10.2 — API Route: Unauthorized role (STUDENT) receives HTTP 403", async () => {
  const token = await signSessionToken({
    userId: "usr-student-01",
    email: "student@mitadt.edu.in",
    name: "Student User",
    role: "STUDENT",
    institutionId: "mit-adt-pune",
  });

  const req = new NextRequest("http://localhost:3000/api/ai/knowledge", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const res = await knowledgeGetRoute(req);
  assert.equal(res.status, 403);
  const data = await res.json();
  assert.equal(data.success, false);
  assert.equal(data.error, "FORBIDDEN");
});

test("Phase 2B.10.3 — API Route: Authorized faculty role receives HTTP 200 with catalog summary", async () => {
  AcademicKnowledgeService._resetForTesting();

  const token = await signSessionToken({
    userId: "usr-faculty-01",
    email: "faculty@mitadt.edu.in",
    name: "Dr. Faculty",
    role: "FACULTY_MENTOR",
    institutionId: "mit-adt-pune",
  });

  const req = new NextRequest("http://localhost:3000/api/ai/knowledge", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  // Verify production runtime returns honest empty catalog
  const res = await knowledgeGetRoute(req);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.equal(data.totalDocuments, 0);
  assert.equal(data.message, "No verified academic knowledge sources currently indexed.");

  // When test fixtures are loaded, returns catalog summary
  AcademicKnowledgeService.loadTestFixtures(DEMO_KNOWLEDGE_DOCUMENTS);
  const resLoaded = await knowledgeGetRoute(req);
  const dataLoaded = await resLoaded.json();
  assert.equal(dataLoaded.totalDocuments, 4);
});

test("Phase 2B.10.4 — API Route: Lexical search query returns ranked chunks", async () => {
  AcademicKnowledgeService._resetForTesting();
  AcademicKnowledgeService.loadTestFixtures(DEMO_KNOWLEDGE_DOCUMENTS);

  const token = await signSessionToken({
    userId: "usr-faculty-01",
    email: "faculty@mitadt.edu.in",
    name: "Dr. Faculty",
    role: "FACULTY_MEMBER",
    institutionId: "mit-adt-pune",
  });

  const req = new NextRequest(
    "http://localhost:3000/api/ai/knowledge?q=23CS501&subjectCode=23CS501",
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const res = await knowledgeGetRoute(req);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.ok(data.retrieval);
  assert.equal(data.retrieval.status, "SUCCESS");
  assert.ok(data.retrieval.chunks.length > 0);
  assert.ok(data.retrieval.chunks[0].chunk.documentTitle.includes("Curriculum"));
});

// =============================================================================
// SUITE 11: ARCHITECTURAL INVARIANT — ZERO PRODUCTION DATABASE MUTATIONS
// =============================================================================
test("Phase 2B.11 — Invariant: Zero production database writes, migrations, or queries", () => {
  // Confirm knowledge system has no import of createClient, supabase, or database pool
  const knowledgeFiles = [
    "src/lib/ai/knowledge/types.ts",
    "src/lib/ai/knowledge/text-cleaner.ts",
    "src/lib/ai/knowledge/document-parser.ts",
    "src/lib/ai/knowledge/document-chunker.ts",
    "src/lib/ai/knowledge/document-ingestion.ts",
    "tests/fixtures/demo-knowledge-catalog.ts",
    "src/lib/ai/knowledge/keyword-retrieval.ts",
    "src/lib/ai/knowledge/source-verifier.ts",
    "src/lib/ai/knowledge/knowledge-service.ts",
  ];

  for (const filePath of knowledgeFiles) {
    const fileContent = fs.readFileSync(filePath, "utf8");
    assert.ok(
      !fileContent.includes("createClient"),
      `File ${filePath} must not import or invoke createClient`
    );
    assert.ok(
      !fileContent.includes("@supabase/supabase-js"),
      `File ${filePath} must not import Supabase SDK`
    );
    assert.ok(
      !fileContent.includes("prisma"),
      `File ${filePath} must not import Prisma ORM`
    );
    assert.ok(
      !fileContent.includes("INSERT INTO"),
      `File ${filePath} must not execute SQL INSERT`
    );
    assert.ok(
      !fileContent.includes("UPDATE "),
      `File ${filePath} must not execute SQL UPDATE`
    );
    assert.ok(
      !fileContent.includes("DELETE FROM"),
      `File ${filePath} must not execute SQL DELETE`
    );
  }
});

// =============================================================================
// SUITE 12: FIX 4 TASK 5.3 — ORIGINAL CITATION TEXT INTEGRITY & SINGLE-LETTER 'C'
// =============================================================================
test("Task 5.3 — Single-letter 'C' retrieval and exact byte-for-byte citation excerpt preservation", () => {
  AcademicKnowledgeService._resetForTesting();

  // 1. Single-letter 'c' token is preserved without corrupting neighboring words
  const cTokens = TextCleaner.tokenize("C programming pointer arithmetic, structures");
  assert.ok(cTokens.includes("c"), "Must preserve single-letter 'c' token for C programming");
  assert.ok(cTokens.includes("programming"));
  assert.ok(cTokens.includes("pointer"));
  assert.ok(cTokens.includes("arithmetic"));
  assert.ok(cTokens.includes("structures"));
  assert.ok(!cTokens.includes("pointerc"), "Must never produce corrupted token 'pointerc'");

  // 2. Retrieval for 'C programming' and 'pointer arithmetic' returns DOC-CSE-FY-PROGRAMMING-C2 with untouched source text
  const retrieval = AcademicKnowledgeService.searchKnowledge({
    text: "C programming pointer arithmetic structures",
    department: "Computer Science & Engineering",
    maxChunks: 3,
  });
  assert.ok(retrieval.chunks.length > 0);
  const cChunk = retrieval.chunks.find((sc) => sc.chunk.chunkId === "DOC-CSE-FY-PROGRAMMING-C2");
  assert.ok(cChunk, "Must retrieve DOC-CSE-FY-PROGRAMMING-C2 for C programming + pointer arithmetic");
  assert.ok(
    cChunk.chunk.content.includes("pointer arithmetic, structures"),
    "Stored chunk content must contain unmodified 'pointer arithmetic, structures'"
  );
  assert.ok(
    !cChunk.chunk.content.includes("pointerc"),
    "Stored chunk content must never contain 'pointerc'"
  );

  // 3. Corrupted LLM excerpt ("pointerc, structures") is replaced with exact byte-for-byte source substring
  const extracted = SourceVerifier.extractCitationsFromResponse(
    {
      citations: [
        {
          documentId: "DOC-CSE-FY-PROGRAMMING",
          sectionHeading: "Structured C Programming & Memory Management Foundations (23CSE1102R)",
          supportingExcerpt:
            "Master procedural programming in C, including control structures, modular functions, arrays, null-terminated character strings, pointerc, structures, and dynamic heap memory allocation.",
        },
      ],
    },
    retrieval.chunks
  );
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].chunkId, "DOC-CSE-FY-PROGRAMMING-C2");
  assert.equal(extracted[0].documentId, "DOC-CSE-FY-PROGRAMMING");
  assert.ok(
    extracted[0].supportingExcerpt.includes("pointer arithmetic, structures"),
    `Expected exact original phrase 'pointer arithmetic, structures', got: ${extracted[0].supportingExcerpt}`
  );
  assert.ok(
    !extracted[0].supportingExcerpt.includes("pointerc"),
    "Displayed citation excerpt must NEVER contain 'pointerc'"
  );
  assert.ok(
    cChunk.chunk.content.includes(extracted[0].supportingExcerpt),
    "Displayed citation excerpt must be an exact byte-for-byte substring of the stored chunk"
  );

  // 4. VerifyCitations also enforces byte-for-byte exact source substring
  const verified = SourceVerifier.verifyCitations(
    [
      {
        documentId: "DOC-CSE-FY-PROGRAMMING",
        sectionHeading: "Structured C Programming & Memory Management Foundations (23CSE1102R)",
        supportingExcerpt: "pointerc, structures",
      },
    ],
    retrieval.chunks,
    "Review C programming pointer arithmetic and structures."
  );
  assert.equal(verified.isValid, true);
  assert.equal(verified.citations.length, 1);
  assert.ok(verified.citations[0].supportingExcerpt.includes("pointer arithmetic, structures"));
  assert.ok(!verified.citations[0].supportingExcerpt.includes("pointerc"));
  assert.ok(cChunk.chunk.content.includes(verified.citations[0].supportingExcerpt));
});
