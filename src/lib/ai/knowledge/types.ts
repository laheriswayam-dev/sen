/**
 * EDU-INSIGHT 2.0 — Academic Knowledge & RAG Intelligence Subsystem Types
 *
 * Module: src/lib/ai/knowledge/types.ts
 * Classification: Document-Grounded Academic Knowledge & Retrieval Engine
 * Mode: Synthetic-Data Cloud Demonstration (Evidence-Constrained RAG)
 */

export type SourceStatus =
  | "VERIFIED_OFFICIAL"
  | "SIMULATED_DEMO"
  | "UNVERIFIED_EXTERNAL"
  | "SUPERSEDED"
  | "REJECTED";

export type SourceType =
  | "CURRICULUM_GUIDE"
  | "ASSESSMENT_GUIDE"
  | "SUPPORT_GUIDE"
  | "COURSE_SYLLABUS"
  | "REGULATION_REFERENCE";

export interface KnowledgeDocument {
  documentId: string;
  documentTitle: string;
  sourceType: SourceType;
  sourceStatus: SourceStatus;
  classification?: string; // e.g. "GENERATED_ACADEMIC_RESOURCE"
  subjectCode?: string; // e.g. "23CS501", "23CS301", "23CS502"
  department?: string; // e.g. "Computer Science & Engineering"
  version: string;
  effectiveDate?: string;
  description: string;
  rawContent: string;
  contentHash: string; // SHA-256
  ingestionTimestamp: string;
  isOfficial: boolean; // Strictly true ONLY if sourceStatus === "VERIFIED_OFFICIAL"
  disclaimer: string;
  chunks: KnowledgeChunk[];
}

export interface KnowledgeChunk {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  sourceType: SourceType;
  sourceStatus: SourceStatus;
  subjectCode?: string;
  department?: string;
  sectionHeading: string;
  pageNumber?: number;
  content: string;
  contentHash: string; // SHA-256 of cleaned chunk text
  tokenCountEstimate: number;
  isOfficial: boolean;
  disclaimer: string;
}

export interface RetrievalQuery {
  text: string;
  subjectCode?: string;
  department?: string;
  allowedStatuses?: SourceStatus[];
  maxChunks?: number;
  minScoreThreshold?: number;
}

export interface ScoredChunk {
  chunk: KnowledgeChunk;
  score: number;
  matchHighlights: string[];
  rankingReason: string;
}

export interface RetrievalResult {
  query: RetrievalQuery;
  chunks: ScoredChunk[];
  totalChunksSearched: number;
  retrievalLatencyMs: number;
  status: "SUCCESS" | "NO_RELEVANT_SOURCES" | "ERROR";
  errorMessage?: string;
}

export interface CitationItem {
  chunkId?: string;
  documentId: string;
  documentTitle: string;
  sourceStatus: SourceStatus;
  classification?: string;
  sectionHeading: string;
  pageNumber?: number;
  supportingExcerpt: string;
  isVerifiedOfficial: boolean;
  disclaimer: string;
}

export interface CitationVerificationResult {
  isValid: boolean;
  citations: CitationItem[];
  unsupportedClaims: string[];
  fabricatedCitations: string[];
  hasUnofficialSources: boolean;
  policyDisclaimerRequired: boolean;
}

