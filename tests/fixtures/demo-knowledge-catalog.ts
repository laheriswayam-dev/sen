/**
 * EDU-INSIGHT 2.0 — Initial Synthetic Knowledge Library Catalog
 *
 * Module: src/lib/ai/knowledge/demo-knowledge-catalog.ts
 * Classification: Synthetic Academic Reference Materials (Zero Official Policy)
 *
 * GOVERNANCE RULES:
 * 1. All documents in this catalog are FICTIONAL DEMONSTRATION MATERIALS.
 * 2. Zero invented MIT-ADT ordinance numbers, clause numbers, or official policy references.
 * 3. All documents visibly identify as:
 *    "ILLUSTRATIVE DEMONSTRATION DOCUMENT — NOT AN OFFICIAL MIT-ADT UNIVERSITY POLICY."
 */

import { DocumentIngestionService } from "../../src/lib/ai/knowledge/document-ingestion.ts";
import type { KnowledgeDocument } from "../../src/lib/ai/knowledge/types.ts";

/**
 * Raw Content A: Synthetic Computer Science Curriculum Guide
 */
const CS_CURRICULUM_GUIDE_TEXT = `
# Synthetic Computer Science Curriculum Guide
<!-- page 1 -->
[SECTION: Administrative Notice]
ILLUSTRATIVE DEMONSTRATION DOCUMENT — NOT AN OFFICIAL MIT-ADT UNIVERSITY POLICY.
This document is a synthetic pedagogical reference designed for demonstrating retrieval-augmented AI advisory capabilities in EDU-INSIGHT 2.0. Specific curriculum structures, course codes, and prerequisite linkages herein are illustrative models.

[SECTION: Core Algorithms (23CS501)]
Course Code: 23CS501 — Design and Analysis of Algorithms.
The Algorithms curriculum focuses on asymptotic time and space complexity, divide-and-conquer strategies, greedy paradigms, dynamic programming, and graph algorithms.
Students struggling with 23CS501 commonly experience difficulties in:
1. Dynamic Programming: Formulating overlapping subproblems, memoization tables, and recurrence relations (e.g., Knapsack, Longest Common Subsequence).
2. Asymptotic Bounds: Deriving Big-O, Big-Omega, and Big-Theta bounds using the Master Theorem and recursion trees.
3. Graph Traversals: Practical implementations of Breadth-First Search (BFS) and Depth-First Search (DFS) for shortest paths and cycle detection.

<!-- page 2 -->
[SECTION: Data Structures Prerequisite Foundation (23CS301)]
Course Code: 23CS301 — Data Structures and Program Design.
Data Structures serves as the foundational illustrative prerequisite for 23CS501 Design and Analysis of Algorithms.
Students who experience deficits in Algorithms frequently exhibit unresolved gaps in:
- Pointer manipulations, dynamic memory allocation, and linked data structures.
- Tree structures: Binary search trees, balanced AVL trees, and min/max heap invariants.
- Hash tables and collision resolution strategies (chaining vs open addressing).
Diagnostic Recommendation: When a student encounters a backlog in 23CS501, mentors should first verify fundamental mastery of 23CS301 concepts, particularly recursion and tree traversals, before assigning advanced dynamic programming problem sets.

[SECTION: Operating Systems Architecture (23CS502)]
Course Code: 23CS502 — Operating Systems Architecture.
The Operating Systems curriculum covers process management, CPU scheduling, synchronization primitives, memory virtualization, and file systems.
Primary diagnostic deficiency areas include:
1. Concurrency & Deadlocks: Thread race conditions, semaphores, mutexes, dining philosophers problem, and deadlock prevention algorithms (Banker's Algorithm).
2. Memory Virtualization: Paging, page table structures, translation lookaside buffers (TLB), page replacement policies (LRU, FIFO), and thrashing diagnosis.
3. System Calls & Kernel Traps: Context switching overhead, inter-process communication (IPC), and user vs kernel space transitions.

<!-- page 3 -->
[SECTION: Database Engineering & Web Systems (23CS504)]
Course Code: 23CS504 — Database Engineering & Web Systems.
Covers relational schema design, functional dependencies, Boyce-Codd Normal Form (BCNF), 3NF decomposition, SQL query optimization, transaction management, and the ACID properties (Atomicity, Consistency, Isolation, Durability).
Key student learning barriers:
- Identifying transitive dependencies and decomposing schemas without loss of dependency preservation.
- Concurrency control: Serializability, two-phase locking (2PL), and isolation levels (Read Committed, Repeatable Read).
- Indexing mechanics: B+ Tree index structures vs hash indexing for high-throughput range queries.

[SECTION: Software Engineering & Agile Methodologies (23CS503)]
Course Code: 23CS503 — Software Engineering & Agile Methodologies.
Covers software development life cycles (SDLC), Scrum sprints, continuous integration/continuous deployment (CI/CD), software architectural patterns, unit testing frameworks, and Git version control workflows.
Core student competencies focus on requirement engineering, test-driven development (TDD), and refactoring legacy modules into cohesive, loosely coupled micro-components.
`.trim();

/**
 * Raw Content B: Synthetic Academic Assessment and Grading Guide
 */
const ASSESSMENT_GUIDE_TEXT = `
# Synthetic Academic Assessment and Grading Guide
<!-- page 1 -->
[SECTION: Administrative Notice]
ILLUSTRATIVE DEMONSTRATION DOCUMENT — NOT AN OFFICIAL MIT-ADT UNIVERSITY POLICY.
This document outlines illustrative assessment models, grade point averages (SGPA/CGPA), and academic performance interpretation benchmarks. These benchmarks are synthetic research models and do NOT represent official university progression or ATKT examination ordinances.

[SECTION: Academic Performance Interpretation & Momentum]
Semester Grade Point Average (SGPA) measures term performance across registered credits, while Cumulative Grade Point Average (CGPA) reflects cumulative academic standing across all completed terms.
Illustrative Benchmark Classifications:
1. Normal Academic Standing: CGPA >= 6.75 with zero uncleared backlogs. Student demonstrates strong conceptual mastery across core technical and elective courses.
2. Borderline Cumulative Watch: CGPA between 5.00 and 5.50. Even with zero active backlogs, students in this band are vulnerable to academic deceleration when transitioning to upper-division subjects.
3. Sub-Passing Term Standing: Term SGPA below 5.00 indicates acute conceptual hurdles, personal challenges, or poor exam preparation during the semester.
4. Multi-Backlog Risk: Carrying 2 or more active backlogs concurrently severely impedes term progression and demands structured multi-role interventions.

<!-- page 2 -->
[SECTION: Continuous Internal Evaluation vs End-Semester Assessment]
Academic performance comprises two distinct evaluation components:
- Continuous Internal Evaluation (CIE): Mid-term quizzes, laboratory assignments, and milestone project reviews.
- End-Semester Examination (ESE): Comprehensive written and practical examinations testing complete course syllabi.
Interpretation Principle:
A course backlog (Grade F) in the end-semester exam does NOT provide question-level granular evidence of topic weaknesses. When internal question-level marks are unrecorded in the institutional database, faculty advisors must frame subject weaknesses as diagnostic inquiry areas rather than confirmed permanent deficiencies.

[SECTION: Progression and ATKT Status Disclaimer]
All course promotion, credit eligibility, and Allowed-To-Keep-Term (ATKT) rules are subject to official university academic ordinances and approved examination board resolutions.
Faculty mentors and advisors must never cite illustrative threshold models as legally binding university rules. When advising students on academic standing, explicitly advise them to consult their department head and official examination ordinance documents.
`.trim();

/**
 * Raw Content C: Synthetic Faculty Academic Support Guide
 */
const FACULTY_SUPPORT_GUIDE_TEXT = `
# Synthetic Faculty Academic Support Guide
<!-- page 1 -->
[SECTION: Administrative Notice]
ILLUSTRATIVE DEMONSTRATION DOCUMENT — NOT AN OFFICIAL MIT-ADT UNIVERSITY POLICY.
This pedagogical support guide provides actionable recommendations for faculty mentors, course instructors, and department heads conducting remedial interventions for students carrying academic backlogs.

[SECTION: Multi-Role Supportive Intervention Framework]
Early academic remediation requires coordinated empathetic action across three distinct institutional roles:
1. Faculty Mentor Role:
   - Primary Responsibility: Conduct structured 1-on-1 supportive counseling sessions within the first two weeks of semester resumption.
   - Diagnostic Objective: Identify non-academic barriers (stress, time management, health) and evaluate student study habits.
   - Deliverable: Agree on a balanced study schedule that allocates dedicated weekly hours for backlog clearance alongside regular term subjects.
2. Course Instructor Role:
   - Primary Responsibility: Provide targeted remedial tutorial sheets and hands-on laboratory diagnostic sessions.
   - Pedagogical Focus: Focus specifically on identified prerequisite gaps (e.g. recursion before dynamic programming, pointer management before memory virtualization).
   - Deliverable: Bi-weekly verification of student problem sheets with constructive formative feedback.
3. Head of Department (HOD) Role:
   - Primary Responsibility: Oversee departmental backlog trends, review cohort-level intervention progress, and ensure timely communication with student parents or guardians.

<!-- page 2 -->
[SECTION: Structuring the Four-Week Remediation Roadmap]
An effective student improvement roadmap spans four structured weekly milestones:
- Week 1: Diagnostic Assessment & Foundational Review.
  Focus: Pinpoint foundational prerequisite gaps (e.g., review 23CS301 Data Structures for algorithms backlogs). Student completes a self-assessment concept checklist.
- Week 2: Targeted Core Problem Solving.
  Focus: Work through structured problem sets on core theoretical failure areas (e.g., dynamic programming recurrence relations, semaphore synchronization problems).
- Week 3: Hands-On Implementation & Laboratory Verification.
  Focus: Practical lab implementation of key algorithms and system architectures to reinforce theoretical comprehension with live debugging.
- Week 4: Timed Mock Assessment & Final Exam Preparedness.
  Focus: Complete a simulated timed examination paper modeled on the end-semester exam pattern. Mentor reviews performance against passing standards.

[SECTION: Attendance and LMS Engagement Transparency]
When attendance percentages or Learning Management System (LMS) engagement hours are unrecorded in the platform, faculty mentors must not presume student absenteeism. Mentors must verify physical classroom attendance records with subject teachers during the initial diagnostic counseling interview.
`.trim();

/**
 * Raw Content D: Synthetic Superseded Curriculum Guide (for testing versioning and status filtering)
 */
const SUPERSEDED_CURRICULUM_GUIDE_TEXT = `
# Synthetic Computer Science Curriculum Guide (Legacy AY2022)
[SECTION: Administrative Notice]
ILLUSTRATIVE DEMONSTRATION DOCUMENT — SUPERSEDED VERSION.
This is a legacy curriculum guide retained for historical provenance and versioning tests.

[SECTION: Legacy Algorithms Syllabus]
Course Code: 23CS501 — Legacy Course Information.
This version has been superseded by the current curriculum guide (DOC-SYNTH-CS-CURR-01).
Do not cite for current academic advisories.
`.trim();

/**
 * Builds and returns the static initial synthetic knowledge library.
 */
export function buildDemoKnowledgeCatalog(): KnowledgeDocument[] {
  // Reset registry to ensure clean ingestion
  DocumentIngestionService._resetRegistryForTesting();

  const docA = DocumentIngestionService.ingestDocument({
    documentId: "DOC-SYNTH-CS-CURR-01",
    documentTitle: "Synthetic Computer Science Curriculum Guide",
    fileName: "cs-curriculum-guide.md",
    fileContent: CS_CURRICULUM_GUIDE_TEXT,
    sourceType: "CURRICULUM_GUIDE",
    sourceStatus: "SIMULATED_DEMO",
    department: "Computer Science & Engineering",
    version: "2.1.0",
    effectiveDate: "2024-07-01",
    description: "Pedagogical curriculum guide detailing CSE core subjects, prerequisites, and common conceptual deficit areas.",
  });

  const docB = DocumentIngestionService.ingestDocument({
    documentId: "DOC-SYNTH-ACAD-EVAL-01",
    documentTitle: "Synthetic Academic Assessment and Grading Guide",
    fileName: "academic-assessment-guide.md",
    fileContent: ASSESSMENT_GUIDE_TEXT,
    sourceType: "ASSESSMENT_GUIDE",
    sourceStatus: "SIMULATED_DEMO",
    department: "Academic Governance · Simulated",
    version: "1.4.0",
    effectiveDate: "2024-06-15",
    description: "Synthetic evaluation guide on SGPA/CGPA momentum, continuous assessment interpretation, and ATKT policy disclaimers.",
  });

  const docC = DocumentIngestionService.ingestDocument({
    documentId: "DOC-SYNTH-FAC-SUPPORT-01",
    documentTitle: "Synthetic Faculty Academic Support Guide",
    fileName: "faculty-academic-support-guide.md",
    fileContent: FACULTY_SUPPORT_GUIDE_TEXT,
    sourceType: "SUPPORT_GUIDE",
    sourceStatus: "SIMULATED_DEMO",
    department: "Faculty Mentorship & Student Guidance · Simulated",
    version: "2.0.0",
    effectiveDate: "2024-08-01",
    description: "Multi-role supportive intervention strategies, 4-week roadmap structure, and mentorship guidelines.",
  });

  const docD = DocumentIngestionService.ingestDocument({
    documentId: "DOC-SYNTH-CS-CURR-V0",
    documentTitle: "Synthetic Computer Science Curriculum Guide (Legacy AY2022)",
    fileName: "cs-curriculum-legacy.md",
    fileContent: SUPERSEDED_CURRICULUM_GUIDE_TEXT,
    sourceType: "CURRICULUM_GUIDE",
    sourceStatus: "SUPERSEDED",
    department: "Computer Science & Engineering",
    version: "1.0.0",
    effectiveDate: "2022-07-01",
    description: "Historical curriculum document, superseded by DOC-SYNTH-CS-CURR-01.",
  });

  return [docA, docB, docC, docD];
}

export const DEMO_KNOWLEDGE_DOCUMENTS: KnowledgeDocument[] = buildDemoKnowledgeCatalog();
export const DEMO_KNOWLEDGE_CHUNKS = DEMO_KNOWLEDGE_DOCUMENTS.flatMap((d) => d.chunks);
