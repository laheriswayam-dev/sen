/**
 * EDU-INSIGHT 2.0 — Academic Knowledge Subsystem Service
 *
 * Module: src/lib/ai/knowledge/knowledge-service.ts
 * Classification: Central Knowledge Orchestration & RAG Context Assembly
 *
 * INVARIANTS:
 * - Thread-safe in-memory catalogue with zero production database writes.
 * - Enforces source trust statuses (SUPERSEDED / REJECTED excluded by default).
 * - Compact RAG prompt formatting to conserve token budget for Cloudflare Gemma 4.
 */

import type {
  KnowledgeDocument,
  KnowledgeChunk,
  RetrievalQuery,
  RetrievalResult,
  ScoredChunk,
} from "./types";
import { KeywordRetrievalEngine } from "./keyword-retrieval";
import { DocumentIngestionService, type IngestDocumentParams } from "./document-ingestion";
import { ACADEMIC_KNOWLEDGE_DOCUMENTS } from "./academic-knowledge-base";

export class KnowledgeService {
  private static documents: Map<string, KnowledgeDocument> = new Map();
  private static isInitialized = false;

  /**
   * Initializes the in-memory knowledge catalogue.
   * Auto-populates authoritative educational and institutional guidance resources.
   */
  private static ensureInitialized(): void {
    if (!this.isInitialized) {
      this.isInitialized = true;
      if (this.documents.size === 0) {
        this.populateDefaultKnowledge();
      }
    }
  }

  /**
   * Populates default academic knowledge documents across CSE, IT, BBA,
   * attendance regulations, coursework, and mentoring frameworks.
   */
  private static populateDefaultKnowledge(): void {
    for (const doc of ACADEMIC_KNOWLEDGE_DOCUMENTS) {
      this.documents.set(doc.documentId, doc);
    }
  }

  /**
   * Loads test fixture documents into the catalog (strictly for automated testing).
   */
  static loadTestFixtures(docs: KnowledgeDocument[]): void {
    this.ensureInitialized();
    for (const doc of docs) {
      this.documents.set(doc.documentId, doc);
    }
  }

  /**
   * Resets the knowledge service state (strictly for unit testing).
   */
  static _resetForTesting(): void {
    this.documents.clear();
    this.isInitialized = false;
    DocumentIngestionService._resetRegistryForTesting();
  }

  /**
   * Returns all ingested academic knowledge documents.
   */
  static getAllDocuments(): KnowledgeDocument[] {
    this.ensureInitialized();
    return Array.from(this.documents.values());
  }

  /**
   * Retrieves a single document by its documentId.
   */
  static getDocumentById(documentId: string): KnowledgeDocument | undefined {
    this.ensureInitialized();
    return this.documents.get(documentId);
  }

  /**
   * Returns all chunks across active documents.
   */
  static getAllChunks(): KnowledgeChunk[] {
    this.ensureInitialized();
    const allChunks: KnowledgeChunk[] = [];
    this.documents.forEach((doc) => {
      allChunks.push(...doc.chunks);
    });
    return allChunks;
  }

  /**
   * Dynamically ingests a new document into the in-memory library.
   */
  static ingestDocument(params: IngestDocumentParams): KnowledgeDocument {
    this.ensureInitialized();
    const doc = DocumentIngestionService.ingestDocument(params);
    this.documents.set(doc.documentId, doc);
    return doc;
  }

  /**
   * Searches the knowledge library using explainable lexical retrieval.
   */
  static searchKnowledge(query: RetrievalQuery): RetrievalResult {
    this.ensureInitialized();
    const allChunks = this.getAllChunks();
    return KeywordRetrievalEngine.retrieve(allChunks, query);
  }

  /**
   * Formats retrieved knowledge chunks into a concise, token-efficient prompt payload for Gemma 4.
   */
  static formatRagPromptContext(chunks: ScoredChunk[]): string {
    if (!chunks || chunks.length === 0) {
      return "RETRIEVED ACADEMIC KNOWLEDGE: None found (NO INSTITUTIONAL SYLLABUS RECORDS RETRIEVED). Base recommendations strictly on the student transcript evidence.";
    }

    const lines: string[] = [
      "RETRIEVED ACADEMIC KNOWLEDGE DOSSIER (Illustrative guidance - not official university ordinance):",
      "---",
    ];

    chunks.forEach((sc, idx) => {
      const c = sc.chunk;
      lines.push(
        `[SOURCE ${idx + 1}] ID: ${c.documentId} | ChunkID: ${c.chunkId} | Title: "${c.documentTitle}" | Status: ${c.sourceStatus}`
      );
      lines.push(`Section: "${c.sectionHeading}"${c.pageNumber ? ` | Page ${c.pageNumber}` : ""}`);
      lines.push(`Content:\n"${c.content.trim()}"`);
      lines.push("---");
    });

    return lines.join("\n");
  }
}

export { KnowledgeService as AcademicKnowledgeService };
