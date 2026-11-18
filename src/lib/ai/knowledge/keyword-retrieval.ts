/**
 * EDU-INSIGHT 2.0 — Deterministic Lexical Knowledge Retrieval Engine
 *
 * Module: src/lib/ai/knowledge/keyword-retrieval.ts
 * Classification: Lexical Multi-Factor Retrieval (Course-Code, Heading, Token Relevance)
 *
 * GOVERNANCE & TRANSPARENCY:
 * - Deterministic, explainable, and 100% reproducible ranking.
 * - This is LEXICAL retrieval (exact course-code matching + keyword frequency + heading affinity).
 * - NOT embedding-based semantic vector search; zero external cloud embedding APIs are invoked.
 * - Excludes SUPERSEDED and REJECTED sources by default to maintain provenance trust.
 */

import type {
  KnowledgeChunk,
  RetrievalQuery,
  RetrievalResult,
  ScoredChunk,
  SourceStatus,
} from "./types";
import { TextCleaner } from "./text-cleaner";

// Low-information generic terms across domains that should NOT establish relevance on their own
const GENERIC_LOW_INFORMATION_TERMS: ReadonlySet<string> = new Set([
  // Instructional and query phrasing
  "explain", "explains", "describe", "describes", "described", "description",
  "detail", "details", "give", "tell", "show", "provide", "question", "questions",
  "important", "topic", "topics", "regarding", "concerning", "information",
  "summary", "approach", "approaches", "general", "overview", "notice",
  "administrative", "document", "documents", "guide", "guides", "library",
  "demonstration", "synthetic",
  // Ambiguous cross-domain terms (frequently appear in medicine, law, finance, etc.)
  "diagnostic", "criteria", "evaluation", "assessment", "review",
  "framework", "frameworks", "method", "methods", "methodology",
  "protocol", "protocols", "process", "processes", "guideline", "guidelines",
  "system", "systems", "model", "models", "concept", "concepts", "analysis",
  "practice", "practices", "standard", "standards", "procedure", "procedures",
]);

// Verified academic and technical domain keywords for Computer Science, Information Technology, Business & Academic Governance
const DOMAIN_ACADEMIC_TERMS: ReadonlySet<string> = new Set([
  // Computer Science & Engineering Core & First-Year Programming Concepts
  "algorithm", "algorithms", "complexity", "asymptotic", "divide", "conquer",
  "greedy", "dynamic", "programming", "graph", "graphs", "traversal", "traversals",
  "bfs", "dfs", "knapsack", "recurrence", "recursion", "tree", "trees",
  "pointer", "pointers", "heap", "heaps", "hashing", "hash", "operating",
  "deadlock", "deadlocks", "concurrency", "semaphore", "semaphores", "mutex",
  "paging", "virtualization", "kernel", "database", "databases", "sql",
  "normalization", "bcnf", "acid", "transaction", "transactions", "software",
  "agile", "scrum", "sprint", "testing", "computational", "thinking",
  "flowchart", "pseudocode", "loop", "loops", "array", "arrays", "struct",
  "structs", "malloc", "calloc", "functions", "oop", "inheritance",
  "polymorphism", "encapsulation", "abstraction", "c", "java", "python",
  "compiler", "debugging", "git", "tdd", "sdlc",
  // First-Year Engineering Sciences (Mathematics, Physics, Electrical & Electronics)
  "mathematics", "mathematical", "calculus", "linear", "algebra", "matrix",
  "matrices", "eigenvalue", "eigenvalues", "eigenvector", "differential",
  "integral", "physics", "optics", "quantum", "semiconductor", "semiconductors",
  "laser", "lasers", "diffraction", "interference", "schrodinger", "electrical",
  "electronics", "circuit", "circuits", "kirchhoff", "thevenin", "norton",
  "phasor", "transformer", "diode", "transistor", "bjt", "mosfet",
  // Information Technology, Web Development & Networking Concepts
  "network", "networks", "networking", "security", "cryptography", "cloud",
  "storage", "web", "incident", "itil", "socket", "client", "server",
  "distributed", "middleware", "cyber", "cybersecurity", "html", "html5",
  "css", "css3", "javascript", "typescript", "react", "node", "nodejs",
  "express", "rest", "restful", "api", "apis", "frontend", "backend",
  "fullstack", "dom", "responsive", "container", "containers", "docker",
  "kubernetes", "raid", "san", "nas", "rto", "rpo", "pki", "firewall",
  "encryption", "owasp", "tcp", "udp", "osi", "subnet", "subnetting",
  "cidr", "vlsm", "routing", "ospf", "bgp", "dns", "http", "tls",
  // Business Administration & Management Concepts
  "management", "marketing", "accounting", "finance", "financial", "economics",
  "economic", "microeconomics", "macroeconomics", "organizational", "organization",
  "leadership", "analytics", "quantitative", "strategy", "strategic",
  "communication", "corporate", "hrm", "consumer", "behavior", "depreciation",
  "ledger", "journal", "balance", "ratio", "ratios", "liquidity", "solvency",
  "npv", "irr", "dcf", "elasticity", "monopoly", "oligopoly", "segmentation",
  "positioning", "posdcorb", "regression", "anova", "hypothesis",
  // Academic Performance, Progression, Regulations, Attendance, Coursework, Study & Mentoring
  "academic", "sgpa", "cgpa", "backlog", "backlogs", "atkt", "cie", "ese", "term", "terms",
  "semester", "semesters", "grade", "grades", "grading", "cutoff", "credits",
  "credit", "prerequisite", "prerequisites", "curriculum", "syllabus", "mentor",
  "mentoring", "mentorship", "counselor", "counseling", "remedial", "remediation",
  "support", "supportive", "intervention", "interventions", "faculty", "instructor",
  "hod", "department", "roadmap", "milestone", "milestones", "attendance", "absenteeism",
  "lms", "pedagogical", "recovery", "formula", "consecutive", "deficit", "debarment",
  "condonation", "restoration", "threshold", "thresholds", "coursework", "assignment",
  "assignments", "submission", "submissions", "laboratory", "lab", "labs", "practical",
  "practicals", "midterm", "midterms", "examination", "examinations", "exam", "exams",
  "preparation", "revision", "schedule", "scheduling", "planning", "study", "studies",
  "spaced", "repetition", "pomodoro", "recall", "flashcards", "quiz", "quizzes",
]);

// Broad cross-subject terms that cannot alone qualify a curriculum chunk belonging to an unrequested course
const BROAD_CROSS_SUBJECT_TERMS: ReadonlySet<string> = new Set([
  "programming", "engineering", "computer", "computing", "science", "technology",
  "information", "management", "business", "design", "fundamentals", "introduction",
  "principles", "study", "studies", "course", "subject", "semester", "academic",
]);

export class KeywordRetrievalEngine {
  // Configurable minimum relevance threshold
  public static readonly DEFAULT_MIN_SCORE_THRESHOLD = 3.5;

  // Scoring Weights for Explainable Lexical Ranking
  private static readonly WEIGHTS = {
    HEADING_COURSE_CODE: 15.0, // Course code specifically in section heading
    EXACT_COURSE_CODE: 10.0, // Match in chunk body or subjectCode
    DOMAIN_HEADING_KEYWORD: 4.0, // Domain-specific keyword in section heading
    EXACT_PHRASE: 4.0, // Exact multi-word query phrase in chunk body
    DOMAIN_BODY_KEYWORD: 1.5, // Standard domain keyword occurrence in body
    GENERIC_HEADING_KEYWORD: 0.5, // Discounted generic cross-domain term in heading
    GENERIC_BODY_KEYWORD: 0.2, // Heavily discounted generic cross-domain term in body
    METADATA_DEPT_BOOST: 1.0, // Department match bonus
  };

  /**
   * Retrieves and ranks the most relevant knowledge chunks using deterministic lexical retrieval.
   * NOTE: This is deterministic lexical matching, NOT embedding-based semantic vector search.
   */
  static retrieve(chunks: KnowledgeChunk[], query: RetrievalQuery): RetrievalResult {
    const start = Date.now();
    const {
      text,
      subjectCode,
      department,
      allowedStatuses = ["VERIFIED_OFFICIAL", "SIMULATED_DEMO", "UNVERIFIED_EXTERNAL"],
      maxChunks = 4,
      minScoreThreshold = KeywordRetrievalEngine.DEFAULT_MIN_SCORE_THRESHOLD,
    } = query;

    const allowedStatusSet = new Set<SourceStatus>(allowedStatuses);

    // Filter candidate chunks by source status and optional department
    const candidates = chunks.filter((c) => {
      // Prohibit SUPERSEDED or REJECTED unless explicitly allowed
      if (!allowedStatusSet.has(c.sourceStatus)) return false;

      // Department filter (if provided and specified)
      // Note: Universal institutional, general academic, first-year common engineering, and cross-department
      // guidance documents are never excluded by a student-specific department filter.
      if (department && c.department && department.trim().length > 0) {
        const cDept = c.department.toLowerCase();
        const qDept = department.toLowerCase();
        const isUniversal =
          cDept === "all departments" ||
          cDept === "institutional policy" ||
          cDept === "general academic" ||
          cDept === "academic governance" ||
          cDept.includes("first-year") ||
          cDept.includes("common engineering") ||
          cDept.includes("institutional") ||
          cDept.includes("general") ||
          cDept.includes("governance") ||
          cDept.includes("all");

        if (!isUniversal) {
          const directMatch = cDept.includes(qDept) || qDept.includes(cDept);
          const isCseMatch =
            (cDept.includes("computer") || cDept.includes("cse")) &&
            (qDept.includes("computer") || qDept.includes("cse"));
          const isItMatch =
            (cDept.includes("information technology") || cDept.includes(" it") || cDept === "it") &&
            (qDept.includes("information technology") || qDept.includes(" it") || qDept === "it");
          const isSharedComputingForIt =
            (qDept.includes("information technology") || qDept.includes(" it") || qDept === "it") &&
            (cDept.includes("school of computing") || cDept.includes("computer"));
          const isMgtMatch =
            (cDept.includes("management") || cDept.includes("bba") || cDept.includes("business")) &&
            (qDept.includes("management") || qDept.includes("bba") || qDept.includes("business"));

          if (!directMatch && !isCseMatch && !isItMatch && !isSharedComputingForIt && !isMgtMatch) {
            return false;
          }
        }
      }

      return true;
    });

    if (candidates.length === 0 || !text || text.trim().length === 0) {
      return {
        query,
        chunks: [],
        totalChunksSearched: candidates.length,
        retrievalLatencyMs: Date.now() - start,
        status: "NO_RELEVANT_SOURCES",
      };
    }

    // Extract query signals
    const queryTokens = TextCleaner.tokenize(text);
    const queryCourseCodes = TextCleaner.extractCourseCodes(text);
    if (subjectCode && !queryCourseCodes.includes(subjectCode.toUpperCase())) {
      queryCourseCodes.push(subjectCode.toUpperCase());
    }

    // Partition query tokens into domain-specific vs generic/low-information tokens
    const domainQueryTokens = queryTokens.filter((t) => DOMAIN_ACADEMIC_TERMS.has(t));
    const genericQueryTokens = queryTokens.filter((t) => GENERIC_LOW_INFORMATION_TERMS.has(t));

    const cleanQueryText = text.toLowerCase().trim();
    const scoredList: ScoredChunk[] = [];

    for (const chunk of candidates) {
      let score = 0;
      const reasons: string[] = [];
      const highlights: string[] = [];

      const chunkBodyLower = chunk.content.toLowerCase();
      const chunkHeadingLower = chunk.sectionHeading.toLowerCase();
      const chunkCourseCodes = TextCleaner.extractCourseCodes(
        `${chunk.sectionHeading} ${chunk.content} ${chunk.subjectCode || ""}`
      );

      // Check whether this chunk matches any course code
      let matchedCourseCode = false;
      for (const code of queryCourseCodes) {
        if (chunkHeadingLower.includes(code.toLowerCase())) {
          score += this.WEIGHTS.HEADING_COURSE_CODE;
          reasons.push(`Course code ${code} in heading (+${this.WEIGHTS.HEADING_COURSE_CODE})`);
          highlights.push(code);
          matchedCourseCode = true;
        } else if (chunkCourseCodes.includes(code)) {
          score += this.WEIGHTS.EXACT_COURSE_CODE;
          reasons.push(`Course code ${code} in content (+${this.WEIGHTS.EXACT_COURSE_CODE})`);
          highlights.push(code);
          matchedCourseCode = true;
        }
      }

      // COURSE-CODE CONFLICT GUARD:
      // When the query explicitly targets specific course code(s) and this chunk explicitly
      // identifies a different course code, do not return this chunk for a mismatched subject.
      if (queryCourseCodes.length > 0 && chunkCourseCodes.length > 0 && !matchedCourseCode) {
        continue;
      }

      // Check domain keyword matches in heading and body
      const matchedDomainHeadingTokens: string[] = [];
      for (const token of domainQueryTokens) {
        const headingRegex = new RegExp(`\\b${token}\\b`, "i");
        if (headingRegex.test(chunkHeadingLower)) {
          score += this.WEIGHTS.DOMAIN_HEADING_KEYWORD;
          matchedDomainHeadingTokens.push(token);
          highlights.push(token);
        }
      }
      if (matchedDomainHeadingTokens.length > 0) {
        reasons.push(
          `Domain heading keywords [${matchedDomainHeadingTokens.join(", ")}] (+${(matchedDomainHeadingTokens.length * this.WEIGHTS.DOMAIN_HEADING_KEYWORD).toFixed(1)})`
        );
      }

      let matchedDomainBodyCount = 0;
      const matchedDomainBodyTokens: string[] = [];
      for (const token of domainQueryTokens) {
        const regex = new RegExp(`\\b${token}\\b`, "gi");
        const matches = chunk.content.match(regex);
        if (matches && matches.length > 0) {
          matchedDomainBodyCount++;
          matchedDomainBodyTokens.push(token);
          const tokenScore = this.WEIGHTS.DOMAIN_BODY_KEYWORD * (1 + Math.log2(matches.length));
          score += tokenScore;
          highlights.push(token);
        }
      }
      if (matchedDomainBodyCount > 0) {
        reasons.push(`Domain body matched ${matchedDomainBodyCount}/${domainQueryTokens.length} keywords`);
      }

      // Multi-Word Exact Phrase Matching (only credited if phrase contains domain term or course code)
      if (
        cleanQueryText.length > 8 &&
        chunkBodyLower.includes(cleanQueryText) &&
        (matchedCourseCode || domainQueryTokens.length > 0)
      ) {
        score += this.WEIGHTS.EXACT_PHRASE;
        reasons.push(`Exact phrase match (+${this.WEIGHTS.EXACT_PHRASE})`);
      }

      // HARDENING GATEKEEPER:
      // 1. Generic / low-information terms alone can NEVER qualify a chunk without at least one
      //    exact course code or domain-specific technical keyword.
      // 2. Course-specific curriculum chunks (chunkCourseCodes.length > 0) without a course-code match
      //    must match at least one specific technical keyword beyond broad cross-subject words
      //    (such as "programming", "engineering", "computer", "semester").
      const specificNonBroadMatches = Array.from(
        new Set([...matchedDomainHeadingTokens, ...matchedDomainBodyTokens])
      ).filter((t) => !BROAD_CROSS_SUBJECT_TERMS.has(t));

      const hasSubstantiveDomainAnchor =
        matchedCourseCode ||
        (chunkCourseCodes.length === 0
          ? matchedDomainHeadingTokens.length > 0 || matchedDomainBodyCount > 0
          : specificNonBroadMatches.length > 0);

      if (!hasSubstantiveDomainAnchor) {
        continue;
      }

      // Add discounted generic terms only as secondary reinforcement
      for (const token of genericQueryTokens) {
        if (chunkHeadingLower.includes(token)) {
          score += this.WEIGHTS.GENERIC_HEADING_KEYWORD;
        }
        if (chunkBodyLower.includes(token)) {
          score += this.WEIGHTS.GENERIC_BODY_KEYWORD;
        }
      }

      // Metadata Department Affinity (reinforcement bonus when chunk's primary department matches query department)
      if (department && chunk.department) {
        const cDept = chunk.department.toLowerCase();
        const qDept = department.toLowerCase();
        const isPrimaryDeptMatch =
          cDept.includes(qDept) ||
          qDept.includes(cDept) ||
          ((cDept.includes("computer") || cDept.includes("cse")) &&
            (qDept.includes("computer") || qDept.includes("cse"))) ||
          ((cDept.includes("information technology") || cDept === "it") &&
            (qDept.includes("information technology") || qDept === "it")) ||
          ((cDept.includes("management") || cDept.includes("bba")) &&
            (qDept.includes("management") || qDept.includes("bba") || qDept.includes("business")));

        if (isPrimaryDeptMatch) {
          score += this.WEIGHTS.METADATA_DEPT_BOOST;
          reasons.push(`Department match (+${this.WEIGHTS.METADATA_DEPT_BOOST})`);
        }
      }

      // Filter by configurable minimum relevance threshold
      if (score >= minScoreThreshold) {
        scoredList.push({
          chunk,
          score: Math.round(score * 100) / 100,
          matchHighlights: Array.from(new Set(highlights)),
          rankingReason: reasons.join("; ") || "Lexical domain relevance",
        });
      }
    }

    // Sort descending by score
    scoredList.sort((a, b) => b.score - a.score);

    const topChunks = scoredList.slice(0, maxChunks);
    const latencyMs = Date.now() - start;

    return {
      query,
      chunks: topChunks,
      totalChunksSearched: candidates.length,
      retrievalLatencyMs: latencyMs,
      status: topChunks.length > 0 ? "SUCCESS" : "NO_RELEVANT_SOURCES",
    };
  }
}

