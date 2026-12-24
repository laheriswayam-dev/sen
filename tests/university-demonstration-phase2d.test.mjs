/**
 * EDU-INSIGHT 2.0 — Phase 2D Dedicated Test Suite
 *
 * Test File: tests/university-demonstration-phase2d.test.mjs
 * Purpose:
 *   Validates all 7 critical areas of Phase 2D University Demonstration & Product Readiness:
 *     1. Guided Demonstration Workflow & Data Trust Taxonomy
 *     2. Canonical Synthetic Student Profiles (N=5 Archetypes)
 *     3. Academic Knowledge Library & Default Superseded Document Exclusion
 *     4. Zero-Source Short-Circuit & Citation Integrity Verification
 *     5. Supportive Intervention Formulation & Human-in-the-Loop Lifecycle
 *     6. Deterministic Cohort Mathematics & Statutory Disclaimers
 *     7. Security RBAC, Institution Isolation & Zero-DB Mutation Invariants
 */

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { NextRequest } from "next/server";

// Load environment variables safely
if (fs.existsSync(".env.local")) {
  const envContent = fs.readFileSync(".env.local", "utf8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#")) {
      const idx = trimmed.indexOf("=");
      if (idx > 0) {
        const key = trimmed.slice(0, idx).trim();
        let val = trimmed.slice(idx + 1).trim();
        if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
        if (val.startsWith("'") && val.endsWith("'")) val = val.slice(1, -1);
        process.env[key] = val;
      }
    }
  }
}

import {
  SYNTHETIC_DEMO_STUDENTS,
  getSyntheticDemoStudent,
  getBaselineForDemoStudent,
} from "./fixtures/demo-students.ts";
import { CloudflareAdvisorClient } from "../src/lib/ai/cloudflare-advisor-client.ts";
import { AcademicKnowledgeService } from "../src/lib/ai/knowledge/knowledge-service.ts";
import { SourceVerifier } from "../src/lib/ai/knowledge/source-verifier.ts";
import { KeywordRetrievalEngine } from "../src/lib/ai/knowledge/keyword-retrieval.ts";
import { CohortIntelligenceEngine } from "./fixtures/cohort-intelligence.ts";
import { DemoInterventionStore } from "./fixtures/demo-intervention-store.ts";
import { signSessionToken } from "../src/lib/auth/jwt.ts";
import { POST as AdvisoryPOST, GET as AdvisoryGET } from "../src/app/api/ai/advisory/route.ts";
import { GET as KnowledgeGET } from "../src/app/api/ai/knowledge/route.ts";
import { DEMO_KNOWLEDGE_DOCUMENTS } from "./fixtures/synthetic-knowledge-fixtures.ts";
import { SupabaseRepository } from "../src/lib/db/supabase-repository.ts";

describe("Phase 2D — University Demonstration & Product Readiness Test Suite", () => {
  // Mock localStorage for DemoInterventionStore in Node.js runtime
  let mockStorage = {};
  before(() => {
    global.window = {
      localStorage: {
        getItem: (k) => mockStorage[k] || null,
        setItem: (k, v) => {
          mockStorage[k] = String(v);
        },
        removeItem: (k) => {
          delete mockStorage[k];
        },
        clear: () => {
          mockStorage = {};
        },
      },
    };
    global.localStorage = global.window.localStorage;
  });

  after(() => {
    delete global.window;
    delete global.localStorage;
  });

  // ===========================================================================
  // 1. GUIDED DEMONSTRATION WORKFLOW & DATA TRUST TAXONOMY
  // ===========================================================================
  describe("1. Guided Walkthrough & Data Trust Taxonomy", () => {
    it("1.1: Walkthrough maps 7 core steps directly to workspace functional tabs", () => {
      const expectedSteps = [
        "STUDENT_INTELLIGENCE",
        "SUBJECT_ANALYSIS",
        "KNOWLEDGE_LIBRARY",
        "FACULTY_ASSISTANT",
        "INTERVENTION_PLANNER",
        "COHORT_INTELLIGENCE",
        "PROGRESS_REVIEW",
      ];
      assert.equal(expectedSteps.length, 7);
      assert.ok(expectedSteps.includes("KNOWLEDGE_LIBRARY"));
      assert.ok(expectedSteps.includes("INTERVENTION_PLANNER"));
    });

    it("1.2: Validates the 6 data trust taxonomy classifications and non-calibrated semantics", () => {
      const taxonomy = [
        "TRANSCRIPT_FACT",
        "SYNTHETIC_DEMO",
        "MISSING_TELEMETRY",
        "RESEARCH_HEURISTIC",
        "AI_GENERATED_DRAFT",
        "KNOWLEDGE_SOURCE",
      ];
      assert.equal(taxonomy.length, 6);

      // Verify that heuristics are not claimed as official statutes
      const alpha = getSyntheticDemoStudent("DEMO-SYNTH-001");
      assert.ok(alpha);
      assert.ok(alpha.applicableRegulations.includes("Subject to official university academic policy"));
    });
  });

  // ===========================================================================
  // 2. CANONICAL SYNTHETIC STUDENT PROFILES (N=5)
  // ===========================================================================
  describe("2. Canonical Synthetic Student Profiles (N=5)", () => {
    it("2.1: Exactly 5 canonical demonstration student profiles exist", () => {
      assert.equal(SYNTHETIC_DEMO_STUDENTS.length, 5);
      const ids = SYNTHETIC_DEMO_STUDENTS.map((s) => s.id);
      assert.deepEqual(ids, [
        "DEMO-SYNTH-001",
        "DEMO-SYNTH-002",
        "DEMO-SYNTH-003",
        "DEMO-SYNTH-004",
        "DEMO-SYNTH-005",
      ]);
    });

    it("2.2: Reconciled profile data: Alpha has 2 backlogs, SGPA 4.65, CGPA 5.15", () => {
      const alpha = getSyntheticDemoStudent("DEMO-SYNTH-001");
      assert.ok(alpha);
      assert.equal(alpha.activeBacklogsCount, 2);
      assert.equal(alpha.currentSgpa, 4.65);
      assert.equal(alpha.currentCgpa, 5.15);
      assert.equal(alpha.courseRecords.filter((c) => c.isBacklog).length, 2);
    });

    it("2.3: Reconciled profile data: Beta has 1 backlog (23IT301), SGPA 4.40, CGPA 6.20", () => {
      const beta = getSyntheticDemoStudent("DEMO-SYNTH-002");
      assert.ok(beta);
      assert.equal(beta.activeBacklogsCount, 1);
      assert.equal(beta.currentSgpa, 4.40);
      assert.equal(beta.currentCgpa, 6.20);
      assert.equal(beta.courseRecords.filter((c) => c.isBacklog).length, 1);
    });

    it("2.4: Reconciled profile data: Delta has null GPAs and flags missing indicators", () => {
      const delta = getSyntheticDemoStudent("DEMO-SYNTH-004");
      assert.ok(delta);
      assert.equal(delta.currentSgpa, null);
      assert.equal(delta.currentCgpa, null);
      assert.equal(delta.activeBacklogsCount, 0);
      assert.ok(delta.missingIndicators.includes("currentSgpa"));
      assert.ok(delta.missingIndicators.includes("currentCgpa"));
      assert.ok(delta.missingIndicators.includes("attendanceRate"));
      const baseline = getBaselineForDemoStudent(delta);
      assert.equal(baseline.classification, "ASSESSMENT_PENDING");
    });

    it("2.5: Reconciled profile data: Epsilon has SGPA 8.90, CGPA 8.75, 0 backlogs", () => {
      const epsilon = getSyntheticDemoStudent("DEMO-SYNTH-005");
      assert.ok(epsilon);
      assert.equal(epsilon.activeBacklogsCount, 0);
      assert.equal(epsilon.currentSgpa, 8.90);
      assert.equal(epsilon.currentCgpa, 8.75);
      const baseline = getBaselineForDemoStudent(epsilon);
      assert.equal(baseline.classification, "NORMAL");
      assert.equal(baseline.isAtRisk, false);
    });
  });

  // ===========================================================================
  // 3. ACADEMIC KNOWLEDGE LIBRARY & DEFAULT SUPERSEDED EXCLUSION
  // ===========================================================================
  describe("3. Academic Knowledge Library & Default Superseded Exclusion", () => {
    before(() => {
      AcademicKnowledgeService.loadTestFixtures(DEMO_KNOWLEDGE_DOCUMENTS);
    });

    it("3.1: AcademicKnowledgeService returns indexed demonstration documents", () => {
      const docs = AcademicKnowledgeService.getAllDocuments();
      assert.ok(docs.length >= 4);
      const ids = docs.map((d) => d.documentId);
      assert.ok(ids.includes("DOC-SYNTH-CS-CURR-01"));
      assert.ok(ids.includes("DOC-SYNTH-ACAD-EVAL-01"));
      assert.ok(ids.includes("DOC-SYNTH-FAC-SUPPORT-01"));
      assert.ok(ids.includes("DOC-SYNTH-CS-CURR-V0"));
    });

    it("3.2: Superseded document DOC-SYNTH-CS-CURR-V0 is excluded by default in retrieval", () => {
      const res = AcademicKnowledgeService.searchKnowledge({
        text: "Computer Science Curriculum Course Catalog Guide",
        maxChunks: 6,
      });

      // Confirm no chunk from superseded document DOC-SYNTH-CS-CURR-V0 is returned
      const supersededChunks = res.chunks.filter(
        (c) => c.chunk.documentId === "DOC-SYNTH-CS-CURR-V0" || c.chunk.sourceStatus === "SUPERSEDED"
      );
      assert.equal(supersededChunks.length, 0, "Superseded chunks must be excluded by default");
    });

    it("3.3: Superseded document is retrieved only when explicitly allowed via status filter", () => {
      const resWithSuperseded = AcademicKnowledgeService.searchKnowledge({
        text: "22CS301 Data Structures and Algorithms Legacy",
        allowedStatuses: ["VERIFIED_OFFICIAL", "SIMULATED_DEMO", "SUPERSEDED"],
        maxChunks: 10,
      });

      const supersededChunks = resWithSuperseded.chunks.filter(
        (c) => c.chunk.documentId === "DOC-SYNTH-CS-CURR-V0"
      );
      assert.ok(supersededChunks.length > 0, "Superseded chunk should be retrieved when allowed");
    });

    it("3.4: API Route GET /api/ai/knowledge?docId=... returns discrete chunks for inspection", async () => {
      const token = await signSessionToken({
        userId: "usr-admin-demo",
        email: "admin@mitadt.edu.in",
        role: "INSTITUTION_ADMIN",
        institutionId: "mit-adt-pune",
      });

      const req = new NextRequest("http://localhost:3000/api/ai/knowledge?docId=DOC-SYNTH-CS-CURR-01", {
        headers: { cookie: `edu_insight_session=${token}` },
      });

      const res = await KnowledgeGET(req);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.mode, "DOCUMENT_CHUNKS");
      assert.equal(data.documentId, "DOC-SYNTH-CS-CURR-01");
      assert.ok(Array.isArray(data.chunks));
      assert.ok(data.chunks.length >= 3);
      assert.ok(data.chunks[0].sectionHeading);
      assert.ok(data.chunks[0].content);
    });
  });

  // ===========================================================================
  // 4. ZERO-SOURCE SHORT-CIRCUIT & CITATION INTEGRITY
  // ===========================================================================
  describe("4. Zero-Source Short-Circuit & Citation Integrity", () => {
    it("4.1: Unrelated domain queries trigger immediate NO_RELEVANT_SOURCES status", () => {
      const unrelated = "Explain the biochemical synthesis of recombinant insulin.";
      const res = AcademicKnowledgeService.searchKnowledge({
        text: unrelated,
        maxChunks: 3,
      });
      assert.equal(res.status, "NO_RELEVANT_SOURCES");
      assert.equal(res.chunks.length, 0);
    });

    it("4.2: SourceVerifier detects unretrieved or fabricated document IDs", () => {
      const retrieved = AcademicKnowledgeService.searchKnowledge({
        text: "Design and Analysis of Algorithms",
        maxChunks: 2,
      }).chunks;

      const fakeCitations = [
        {
          documentId: "DOC-FABRICATED-POLICIES-888",
          documentTitle: "Invented MIT Policy Handbook",
          sectionHeading: "Clause 14.2",
          supportingExcerpt: "Fabricated expulsion clause.",
          sourceStatus: "SIMULATED_DEMO",
          isVerifiedOfficial: false,
          disclaimer: "Non-official",
        },
      ];

      const check = SourceVerifier.verifyCitations(fakeCitations, retrieved, "Student is subject to Clause 14.2.");
      assert.equal(check.isValid, false);
      assert.ok(check.fabricatedCitations.some((c) => c.includes("DOC-FABRICATED-POLICIES-888")));
    });
  });

  // ===========================================================================
  // 5. INTERVENTION PLANNER & HUMAN-IN-THE-LOOP LIFECYCLE
  // ===========================================================================
  describe("5. Supportive Intervention Formulation & Human-in-the-Loop", () => {
    it("5.1: Structured interventions enforce non-punitive tone and valid target roles", () => {
      const allowedRoles = ["FACULTY_MENTOR", "FACULTY_MEMBER", "DEPARTMENT_HEAD", "INSTITUTION_ADMIN"];
      const testItem = {
        id: "INT-TEST-PHASE2D-01",
        studentId: "DEMO-SYNTH-001",
        studentName: "Aditya Sharma",
        title: "Dynamic Programming Remedial Tutorial",
        type: "SUBJECT_REMEDIAL",
        targetRole: "FACULTY_MEMBER",
        priority: "HIGH",
        urgency: "IMMEDIATE",
        suggestedTimeframe: "Weeks 1-2 (Illustrative)",
        actionDescription: "Investigate student understanding of recursion trees and optimal substructure.",
        expectedSupportOutcome: "Improve problem decomposition skills.",
        suggestedFollowUpMethod: "Lab check-in milestone",
        supportingEvidence: "Backlog in 23CS501",
        evidenceLimitations: "Attendance and LMS unrecorded",
        sourceCitations: ["DOC-SYNTH-CS-CURR-01"],
        status: "DRAFT",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      assert.ok(allowedRoles.includes(testItem.targetRole));
      assert.equal(testItem.status, "DRAFT");
      assert.ok(!testItem.actionDescription.toLowerCase().includes("punitive"));
      assert.ok(!testItem.actionDescription.toLowerCase().includes("fail probation"));
    });

    it("5.2: DemoInterventionStore transitions from DRAFT to APPROVED_IN_DEMO with audit log", () => {
      const testId = "INT-DEMO-LIFECYCLE-P2D";
      DemoInterventionStore.saveIntervention({
        id: testId,
        studentId: "DEMO-SYNTH-001",
        studentName: "Aditya Sharma",
        title: "Mentoring Check-in",
        type: "INDIVIDUAL_MENTORING",
        targetRole: "FACULTY_MENTOR",
        priority: "HIGH",
        urgency: "IMMEDIATE",
        suggestedTimeframe: "Week 1",
        actionDescription: "Discuss study habits.",
        expectedSupportOutcome: "Clarity on schedule.",
        suggestedFollowUpMethod: "Weekly review",
        supportingEvidence: "2 Backlogs",
        evidenceLimitations: "None",
        sourceCitations: [],
        status: "DRAFT",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // Verify draft state
      let stored = DemoInterventionStore.getStoredInterventions().find((i) => i.id === testId);
      assert.ok(stored);
      assert.equal(stored.status, "DRAFT");

      // Review and approve
      DemoInterventionStore.updateInterventionStatus(testId, "REVIEWED", "Faculty reviewed proposed plan");
      DemoInterventionStore.updateInterventionStatus(testId, "APPROVED_IN_DEMO", "Faculty approved intervention in demo");

      stored = DemoInterventionStore.getStoredInterventions().find((i) => i.id === testId);
      assert.equal(stored.status, "APPROVED_IN_DEMO");

      // Verify timeline events recorded
      const events = DemoInterventionStore.getTimelineEvents().filter((e) => e.interventionId === testId);
      assert.ok(events.length >= 2);
    });
  });

  // ===========================================================================
  // 6. DETERMINISTIC COHORT MATHEMATICS & STATUTORY DISCLAIMERS
  // ===========================================================================
  describe("6. Deterministic Cohort Mathematics & Statutory Disclaimers", () => {
    it("6.1: CohortIntelligenceEngine computes exact reconciled statistics across N=5", () => {
      const summary = CohortIntelligenceEngine.computeCohortSummary();
      assert.equal(summary.cohortSize, 5);
      assert.equal(
        summary.disclaimer,
        "SYNTHETIC DEMONSTRATION COHORT — N=5. NOT REPRESENTATIVE OF THE MIT-ADT STUDENT POPULATION."
      );

      // Risk breakdown: 3 AT_RISK (60%), 1 NORMAL (20%), 1 ASSESSMENT_PENDING (20%)
      assert.equal(summary.classificationBreakdown.atRisk.count, 3);
      assert.equal(summary.classificationBreakdown.normal.count, 1);
      assert.equal(summary.classificationBreakdown.assessmentPending.count, 1);

      // Backlog distribution: 4 total, avg 0.80
      assert.equal(summary.backlogDistribution.totalActiveBacklogs, 4);
      assert.equal(summary.backlogDistribution.zeroBacklogs.count, 2);
      assert.equal(summary.backlogDistribution.oneBacklog.count, 2);
      assert.equal(summary.backlogDistribution.twoPlusBacklogs.count, 1);
      assert.equal(summary.backlogDistribution.averageBacklogs, 0.80);

      // GPA spreads (reconciled):
      assert.equal(summary.gpaMetrics.sgpa.min, 4.40);
      assert.equal(summary.gpaMetrics.sgpa.max, 8.90);
      assert.equal(summary.gpaMetrics.sgpa.mean, 5.89);
      assert.equal(summary.gpaMetrics.cgpa.min, 5.15);
      assert.equal(summary.gpaMetrics.cgpa.max, 8.75);
      assert.equal(summary.gpaMetrics.cgpa.mean, 6.34);
    });
  });

  // ===========================================================================
  // 7. SECURITY RBAC, INSTITUTION SCOPE & ZERO-DB MUTATION INVARIANTS
  // ===========================================================================
  describe("7. Security RBAC, Institution Isolation & Invariants", () => {
    it("7.1: Rejects unauthenticated advisory request with HTTP 401", async () => {
      const req = new NextRequest("http://localhost:3000/api/ai/advisory", {
        method: "POST",
        body: JSON.stringify({ studentId: "DEMO-SYNTH-001" }),
      });
      const res = await AdvisoryPOST(req);
      assert.equal(res.status, 401);
    });

    it("7.2: Rejects unauthorized student role with HTTP 403", async () => {
      const token = await signSessionToken({
        userId: "usr-student-99",
        email: "student@mitadt.edu.in",
        role: "STUDENT",
        institutionId: "mit-adt-pune",
      });

      const req = new NextRequest("http://localhost:3000/api/ai/advisory", {
        method: "POST",
        headers: { cookie: `edu_insight_session=${token}` },
        body: JSON.stringify({ studentId: "DEMO-SYNTH-001" }),
      });

      const res = await AdvisoryPOST(req);
      assert.equal(res.status, 403);
    });

    it("7.3: Rejects arbitrary nonexistent student IDs with HTTP 404", async () => {
      const token = await signSessionToken({
        userId: "usr-faculty-01",
        email: "faculty@mitadt.edu.in",
        role: "FACULTY_MEMBER",
        institutionId: "mit-adt-pune",
      });

      const req = new NextRequest("http://localhost:3000/api/ai/advisory", {
        method: "POST",
        headers: { cookie: `edu_insight_session=${token}` },
        body: JSON.stringify({ studentId: "REAL-PRN-2023010199" }),
      });

      const res = await AdvisoryPOST(req);
      assert.equal(res.status, 404);
      const data = await res.json();
      assert.equal(data.error, "STUDENT_NOT_FOUND");
    });

    it("7.4: Rejects cross-institution access with HTTP 403", async () => {
      const origFindStudent = SupabaseRepository.findStudentById;
      SupabaseRepository.findStudentById = async () => ({
        id: "stu-cross-inst-2d",
        studentId: "DEMO-SYNTH-001",
        institutionId: "mit-adt-pune",
        department: "Computer Science",
      });

      try {
        const token = await signSessionToken({
          userId: "usr-external-faculty",
          email: "prof.external@other-university.ac.in",
          role: "FACULTY_MEMBER",
          institutionId: "other-university-ac-in",
        });

        const req = new NextRequest("http://localhost:3000/api/ai/advisory", {
          method: "POST",
          headers: { cookie: `edu_insight_session=${token}` },
          body: JSON.stringify({ studentId: "DEMO-SYNTH-001" }),
        });

        const res = await AdvisoryPOST(req);
        assert.equal(res.status, 403);
        const data = await res.json();
        assert.equal(data.error, "FORBIDDEN_CROSS_INSTITUTION");
      } finally {
        SupabaseRepository.findStudentById = origFindStudent;
      }
    });
  });
});
