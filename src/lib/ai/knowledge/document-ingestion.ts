/**
 * EDU-INSIGHT 2.0 — Academic Document Ingestion Pipeline
 *
 * Module: src/lib/ai/knowledge/document-ingestion.ts
 * Classification: Reusable Ingestion Pipeline & Provenance Hardening
 */

import crypto from "crypto";
import type { KnowledgeDocument, SourceStatus, SourceType } from "./types";
import { DocumentParser } from "./document-parser";
import { DocumentChunker } from "./document-chunker";
import { TextCleaner } from "./text-cleaner";

export interface IngestDocumentParams {
  documentId: string;
  documentTitle: string;
  fileName: string;
  fileContent: string | Buffer;
  sourceType: SourceType;
  sourceStatus: SourceStatus;
  subjectCode?: string;
  department?: string;
  version?: string;
  effectiveDate?: string;
  description?: string;
}

export class DocumentIngestionService {
  // In-memory set of seen document content hashes to prevent duplicates
  private static readonly ingestedContentHashes: Set<string> = new Set();
  private static readonly ingestedDocumentIds: Set<string> = new Set();

  /**
   * Resets the duplicate hash registry (used strictly for unit testing).
   */
  static _resetRegistryForTesting(): void {
    this.ingestedContentHashes.clear();
    this.ingestedDocumentIds.clear();
  }

  /**
   * Ingests, validates, cleans, chunks, and structures an academic document.
   */
  static ingestDocument(params: IngestDocumentParams): KnowledgeDocument {
    const {
      documentId,
      documentTitle,
      fileName,
      fileContent,
      sourceType,
      sourceStatus,
      subjectCode,
      department,
      version = "1.0.0",
      effectiveDate,
      description = "",
    } = params;

    // 1. Validate file metadata
    const sizeBytes = Buffer.isBuffer(fileContent)
      ? fileContent.length
      : Buffer.byteLength(fileContent, "utf8");

    const fileValidation = DocumentParser.validateFile(fileName, sizeBytes);
    if (!fileValidation.valid) {
      throw new Error(`Ingestion Validation Failed: ${fileValidation.error}`);
    }

    // 2. Validate or generate documentId
    const effectiveDocId =
      documentId || `DOC-INGEST-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    if (!/^[A-Z0-9_\-]+$/i.test(effectiveDocId)) {
      throw new Error(`Invalid documentId "${effectiveDocId}". Must be alphanumeric with hyphens or underscores.`);
    }

    // 3. Extract and parse document sections
    const parseResult = DocumentParser.parse(fileName, fileContent, documentTitle);
    const cleanedFullText = TextCleaner.clean(parseResult.rawText);

    if (cleanedFullText.length < 50) {
      throw new Error(`Ingestion Rejected: Document "${documentTitle}" has insufficient content (${cleanedFullText.length} chars).`);
    }

    // 4. Compute deterministic SHA-256 document content hash
    const contentHash = crypto.createHash("sha256").update(cleanedFullText, "utf8").digest("hex");

    // 5. Reject duplicate document content or duplicate documentId
    if (this.ingestedContentHashes.has(contentHash)) {
      throw new Error(`Duplicate Document Content Rejected: Document with content hash "${contentHash.slice(0, 16)}..." already exists in knowledge library.`);
    }

    if (this.ingestedDocumentIds.has(effectiveDocId)) {
      throw new Error(`Duplicate Document ID Rejected: Document with ID "${effectiveDocId}" already ingested.`);
    }

    // 6. Enforce Strict Source Status Invariants:
    // "Never automatically convert a document into VERIFIED_OFFICIAL."
    // External and uploaded documents cannot claim VERIFIED_OFFICIAL without verified institutional provenance.
    if (sourceStatus === "VERIFIED_OFFICIAL") {
      throw new Error(
        "Automatic promotion to VERIFIED_OFFICIAL is strictly prohibited without verified institutional provenance."
      );
    }

    const finalStatus: SourceStatus = sourceStatus;
    const isOfficial = false;

    const disclaimer =
      "ILLUSTRATIVE DEMONSTRATION DOCUMENT — NOT AN OFFICIAL MIT-ADT UNIVERSITY POLICY.";

    // 7. Divide into chunks
    const chunks = DocumentChunker.chunkSections(parseResult.sections, {
      documentId: effectiveDocId,
      documentTitle: parseResult.title || documentTitle,
      sourceType,
      sourceStatus: finalStatus,
      subjectCode,
      department,
    });

    if (chunks.length === 0) {
      throw new Error(`Ingestion Error: Document produced 0 chunks.`);
    }

    // Register hashes in in-memory catalog registry
    this.ingestedContentHashes.add(contentHash);
    this.ingestedDocumentIds.add(effectiveDocId);

    const doc: KnowledgeDocument = {
      documentId: effectiveDocId,
      documentTitle: parseResult.title || documentTitle,
      sourceType,
      sourceStatus: finalStatus,
      subjectCode,
      department,
      version,
      effectiveDate,
      description,
      rawContent: cleanedFullText,
      contentHash,
      ingestionTimestamp: new Date().toISOString(),
      isOfficial,
      disclaimer,
      chunks,
    };

    return doc;
  }
}
