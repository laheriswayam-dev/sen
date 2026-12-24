/**
 * EDU-INSIGHT 2.0 — Academic Document Chunker
 *
 * Module: src/lib/ai/knowledge/document-chunker.ts
 * Classification: Semantic Paragraph Chunking & Provenance Metadata Binding
 */

import crypto from "crypto";
import type { KnowledgeChunk, SourceStatus, SourceType } from "./types";
import type { ParsedSection } from "./document-parser";
import { TextCleaner } from "./text-cleaner";

export interface ChunkOptions {
  documentId: string;
  documentTitle: string;
  sourceType: SourceType;
  sourceStatus: SourceStatus;
  subjectCode?: string;
  department?: string;
  maxChunkChars?: number;
  minChunkChars?: number;
}

export class DocumentChunker {
  private static readonly DEFAULT_MAX_CHUNK_CHARS = 750;
  private static readonly DEFAULT_MIN_CHUNK_CHARS = 180;

  /**
   * Generates a deterministic SHA-256 hash of a string.
   */
  static hashContent(content: string): string {
    return crypto.createHash("sha256").update(content.trim(), "utf8").digest("hex");
  }

  /**
   * Chunks parsed sections into logically cohesive KnowledgeChunk objects.
   */
  static chunkSections(sections: ParsedSection[], options: ChunkOptions): KnowledgeChunk[] {
    const {
      documentId,
      documentTitle,
      sourceType,
      sourceStatus,
      subjectCode,
      department,
      maxChunkChars = this.DEFAULT_MAX_CHUNK_CHARS,
      minChunkChars = this.DEFAULT_MIN_CHUNK_CHARS,
    } = options;

    const chunks: KnowledgeChunk[] = [];
    let chunkCounter = 1;

    const isOfficial = sourceStatus === "VERIFIED_OFFICIAL";
    const disclaimer = isOfficial
      ? "Official MIT-ADT University Academic Knowledge."
      : "ILLUSTRATIVE DEMONSTRATION DOCUMENT — NOT AN OFFICIAL MIT-ADT UNIVERSITY POLICY.";

    for (const section of sections) {
      const sectionCleaned = TextCleaner.clean(section.content);
      if (!sectionCleaned) continue;

      // If the section is already small enough, create a single cohesive chunk
      if (sectionCleaned.length <= maxChunkChars) {
        const chunkText = sectionCleaned;
        const chunkId = `${documentId}-c${String(chunkCounter++).padStart(3, "0")}`;
        chunks.push({
          chunkId,
          documentId,
          documentTitle,
          sourceType,
          sourceStatus,
          subjectCode,
          department,
          sectionHeading: section.heading,
          pageNumber: section.pageNumber,
          content: chunkText,
          contentHash: this.hashContent(chunkText),
          tokenCountEstimate: Math.ceil(chunkText.length / 4),
          isOfficial,
          disclaimer,
        });
        continue;
      }

      // If the section is long, split by double-newline paragraphs
      const paragraphs = sectionCleaned.split(/\n\s*\n/);
      let currentBuffer = "";

      for (const para of paragraphs) {
        const trimmedPara = para.trim();
        if (!trimmedPara) continue;

        if (currentBuffer.length + trimmedPara.length + 2 <= maxChunkChars) {
          currentBuffer = currentBuffer ? `${currentBuffer}\n\n${trimmedPara}` : trimmedPara;
        } else {
          // Flush current buffer if large enough
          if (currentBuffer.length >= minChunkChars) {
            const chunkId = `${documentId}-c${String(chunkCounter++).padStart(3, "0")}`;
            chunks.push({
              chunkId,
              documentId,
              documentTitle,
              sourceType,
              sourceStatus,
              subjectCode,
              department,
              sectionHeading: section.heading,
              pageNumber: section.pageNumber,
              content: currentBuffer,
              contentHash: this.hashContent(currentBuffer),
              tokenCountEstimate: Math.ceil(currentBuffer.length / 4),
              isOfficial,
              disclaimer,
            });
            currentBuffer = trimmedPara;
          } else {
            // If currentBuffer is tiny, append even if slightly above max to preserve semantic context
            currentBuffer = currentBuffer ? `${currentBuffer}\n\n${trimmedPara}` : trimmedPara;
            const chunkId = `${documentId}-c${String(chunkCounter++).padStart(3, "0")}`;
            chunks.push({
              chunkId,
              documentId,
              documentTitle,
              sourceType,
              sourceStatus,
              subjectCode,
              department,
              sectionHeading: section.heading,
              pageNumber: section.pageNumber,
              content: currentBuffer,
              contentHash: this.hashContent(currentBuffer),
              tokenCountEstimate: Math.ceil(currentBuffer.length / 4),
              isOfficial,
              disclaimer,
            });
            currentBuffer = "";
          }
        }
      }

      // Flush remaining buffer
      if (currentBuffer.trim().length > 0) {
        const chunkId = `${documentId}-c${String(chunkCounter++).padStart(3, "0")}`;
        chunks.push({
          chunkId,
          documentId,
          documentTitle,
          sourceType,
          sourceStatus,
          subjectCode,
          department,
          sectionHeading: section.heading,
          pageNumber: section.pageNumber,
          content: currentBuffer.trim(),
          contentHash: this.hashContent(currentBuffer.trim()),
          tokenCountEstimate: Math.ceil(currentBuffer.trim().length / 4),
          isOfficial,
          disclaimer,
        });
      }
    }

    return chunks;
  }
}
