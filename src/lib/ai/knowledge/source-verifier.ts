/**
 * EDU-INSIGHT 2.0 — Academic Source & Citation Verifier
 *
 * Module: src/lib/ai/knowledge/source-verifier.ts
 * Classification: Citation Provenance & Grounding Verification
 */

import type {
  CitationItem,
  CitationVerificationResult,
  KnowledgeChunk,
  ScoredChunk,
} from "./types";
import { TextCleaner } from "./text-cleaner";

export class SourceVerifier {
  /**
   * Slices an exact byte-for-byte substring from `source` without mutating characters
   * or appending synthetic punctuation, ensuring `source.includes(result) === true`.
   */
  private static sliceExactSubstring(
    source: string,
    startIndex: number,
    desiredLength: number,
    maxLength: number
  ): string {
    if (!source || startIndex < 0 || startIndex >= source.length) return "";
    const effectiveLength = Math.min(desiredLength, source.length - startIndex);
    if (effectiveLength <= maxLength) {
      return source.slice(startIndex, startIndex + effectiveLength);
    }

    const windowStr = source.slice(startIndex, startIndex + maxLength);
    // Prefer ending cleanly at a sentence boundary within window
    const sentenceMatches = Array.from(windowStr.matchAll(/[.!?](?=\s|$)/g));
    if (sentenceMatches.length > 0) {
      const lastEnd = (sentenceMatches[sentenceMatches.length - 1].index ?? 0) + 1;
      if (lastEnd >= 60) {
        return source.slice(startIndex, startIndex + lastEnd);
      }
    }

    // Otherwise end cleanly at the last whitespace boundary
    const lastSpace = windowStr.lastIndexOf(" ");
    if (lastSpace >= 40) {
      return source.slice(startIndex, startIndex + lastSpace);
    }

    return windowStr;
  }

  /**
   * Extracts exact line and sentence spans `[start, end)` from original chunk content
   * without altering the underlying text.
   */
  private static extractExactSpans(source: string): Array<{ start: number; end: number; text: string }> {
    const spans: Array<{ start: number; end: number; text: string }> = [];
    let lineStart = 0;

    while (lineStart < source.length) {
      let lineEnd = source.indexOf("\n", lineStart);
      if (lineEnd === -1) lineEnd = source.length;

      // Trim leading/trailing spaces by adjusting indices (preserving exact substring)
      let trimmedStart = lineStart;
      let trimmedEnd = lineEnd;
      while (trimmedStart < trimmedEnd && /\s/.test(source[trimmedStart])) trimmedStart++;
      while (trimmedEnd > trimmedStart && /\s/.test(source[trimmedEnd - 1])) trimmedEnd--;

      if (trimmedEnd > trimmedStart) {
        const lineText = source.slice(trimmedStart, trimmedEnd);
        spans.push({ start: trimmedStart, end: trimmedEnd, text: lineText });

        // Also index individual sentences for multi-sentence lines
        const sentenceRegex = /[^.!?]+[.!?]?/g;
        let match: RegExpExecArray | null;
        while ((match = sentenceRegex.exec(lineText)) !== null) {
          let sStart = trimmedStart + match.index;
          let sEnd = sStart + match[0].length;
          while (sStart < sEnd && /\s/.test(source[sStart])) sStart++;
          while (sEnd > sStart && /\s/.test(source[sEnd - 1])) sEnd--;
          if (sEnd - sStart >= 25 && (sStart !== trimmedStart || sEnd !== trimmedEnd)) {
            spans.push({ start: sStart, end: sEnd, text: source.slice(sStart, sEnd) });
          }
        }
      }

      lineStart = lineEnd + 1;
    }

    return spans;
  }

  /**
   * Resolves a displayed citation excerpt strictly as an exact, byte-for-byte substring
   * of `originalChunkContent`. Normalized tokens are used ONLY for matching/scoring,
   * never for constructing or mutating displayed text.
   */
  static resolveExactSourceExcerpt(
    claimedExcerpt: string | undefined | null,
    originalChunkContent: string,
    maxLength = 240
  ): string {
    if (!originalChunkContent || typeof originalChunkContent !== "string") {
      return "";
    }

    const rawClaim = typeof claimedExcerpt === "string" ? claimedExcerpt.trim() : "";

    // 1. Direct exact verbatim match in original stored chunk content
    if (rawClaim.length > 0) {
      const exactIdx = originalChunkContent.indexOf(rawClaim);
      if (exactIdx !== -1) {
        return this.sliceExactSubstring(originalChunkContent, exactIdx, rawClaim.length, maxLength);
      }

      // Case-insensitive exact match — slice directly from originalChunkContent to preserve original casing
      const lowerIdx = originalChunkContent.toLowerCase().indexOf(rawClaim.toLowerCase());
      if (lowerIdx !== -1) {
        return this.sliceExactSubstring(originalChunkContent, lowerIdx, rawClaim.length, maxLength);
      }
    }

    // 2. Claimed excerpt was paraphrased, corrupted, or omitted:
    //    locate the best-matching exact span from originalChunkContent using normalized tokens for scoring ONLY.
    const spans = this.extractExactSpans(originalChunkContent);
    if (spans.length === 0) {
      return this.sliceExactSubstring(originalChunkContent, 0, originalChunkContent.length, maxLength);
    }

    if (rawClaim.length > 0) {
      const claimTokens = TextCleaner.tokenize(rawClaim);
      if (claimTokens.length > 0) {
        let bestSpan = spans[0];
        let bestScore = -1;

        for (const span of spans) {
          const spanTokens = new Set(TextCleaner.tokenize(span.text));
          if (spanTokens.size === 0) continue;

          let overlap = 0;
          for (const ct of claimTokens) {
            if (spanTokens.has(ct)) {
              overlap += ct.length >= 4 ? 2.0 : 1.0;
            } else if (ct.length >= 5) {
              // Resilient prefix match when a streamed word was truncated/corrupted (e.g. "pointerc" -> "pointer")
              const spanTokenList = Array.from(spanTokens);
              for (let j = 0; j < spanTokenList.length; j++) {
                const st = spanTokenList[j];
                if (st.length >= 5 && (ct.startsWith(st) || st.startsWith(ct.slice(0, 5)))) {
                  overlap += 1.0;
                  break;
                }
              }
            }
          }

          // Slightly prefer complete lines/sentences that fit cleanly within maxLength
          const fitBonus = span.text.length <= maxLength && span.text.length >= 40 ? 0.5 : 0;
          const totalScore = overlap + fitBonus;
          if (totalScore > bestScore) {
            bestScore = totalScore;
            bestSpan = span;
          }
        }

        if (bestScore > 0) {
          return this.sliceExactSubstring(
            originalChunkContent,
            bestSpan.start,
            bestSpan.end - bestSpan.start,
            maxLength
          );
        }
      }
    }

    // 3. Fallback: pick first substantive line from originalChunkContent (preferring body over pure Course Code header)
    const preferredSpan =
      spans.find((s) => s.text.length >= 40 && !/^Course Code:/i.test(s.text)) || spans[0];
    return this.sliceExactSubstring(
      originalChunkContent,
      preferredSpan.start,
      preferredSpan.end - preferredSpan.start,
      maxLength
    );
  }

  /**
   * Resolves a claimed citation to an exact retrieved KnowledgeChunk without overwriting
   * multiple chunks belonging to the same document.
   * Matches by:
   * 1. Exact chunkId
   * 2. Exact (documentId + sectionHeading) or substring sectionHeading match within the same document
   * 3. Supporting excerpt overlap within the same document
   * 4. Unambiguous single-chunk document match (only when sectionHeading is omitted or matches)
   */
  private static resolveRetrievedChunk(
    claimed: Partial<CitationItem> & { chunkId?: string },
    retrievedChunks: ScoredChunk[]
  ): KnowledgeChunk | null {
    const rawId = String(claimed.chunkId || claimed.documentId || "").trim();
    const rawDocId = String(claimed.documentId || "").trim();
    const rawHeading = String(claimed.sectionHeading || "").trim().toLowerCase();
    const rawExcerpt = String(claimed.supportingExcerpt || "").trim().toLowerCase();

    if (!rawId && !rawDocId) return null;

    // 1. Exact chunkId match (either in claimed.chunkId or passed via claimed.documentId)
    const exactChunkMatch = retrievedChunks.find(
      (sc) =>
        sc.chunk.chunkId.toUpperCase() === rawId.toUpperCase() ||
        (rawDocId && sc.chunk.chunkId.toUpperCase() === rawDocId.toUpperCase())
    );
    if (exactChunkMatch) {
      // If sectionHeading was also explicitly supplied, ensure it does not contradict another section
      if (rawHeading) {
        const chunkHeadingLower = exactChunkMatch.chunk.sectionHeading.toLowerCase();
        if (
          !chunkHeadingLower.includes(rawHeading) &&
          !rawHeading.includes(chunkHeadingLower.slice(0, Math.min(20, chunkHeadingLower.length)))
        ) {
          // Check if another chunk of the same document matches the heading instead
          const docChunks = retrievedChunks.filter(
            (sc) => sc.chunk.documentId.toUpperCase() === exactChunkMatch.chunk.documentId.toUpperCase()
          );
          const headingMatch = docChunks.find((sc) => {
            const h = sc.chunk.sectionHeading.toLowerCase();
            return h === rawHeading || h.includes(rawHeading) || rawHeading.includes(h);
          });
          if (headingMatch) return headingMatch.chunk;
        }
      }
      return exactChunkMatch.chunk;
    }

    // Collect all retrieved chunks belonging to the claimed documentId (never overwriting earlier chunks)
    const docChunks = retrievedChunks
      .map((sc) => sc.chunk)
      .filter((c) => c.documentId.toUpperCase() === rawDocId.toUpperCase());

    if (docChunks.length === 0) {
      return null;
    }

    // 2. Match by (documentId + sectionHeading)
    if (rawHeading) {
      const exactHeadingMatch = docChunks.find(
        (c) => c.sectionHeading.trim().toLowerCase() === rawHeading
      );
      if (exactHeadingMatch) return exactHeadingMatch;

      const partialHeadingMatch = docChunks.find((c) => {
        const h = c.sectionHeading.trim().toLowerCase();
        return h.includes(rawHeading) || rawHeading.includes(h);
      });
      if (partialHeadingMatch) return partialHeadingMatch;

      // If multiple chunks exist for this document and the claimed sectionHeading matches none of them,
      // check if supportingExcerpt uniquely identifies one of the retrieved chunks; otherwise reject.
      if (rawExcerpt.length >= 15) {
        const excerptProbe = rawExcerpt.slice(0, Math.min(40, rawExcerpt.length));
        const excerptMatch = docChunks.find((c) =>
          c.content.toLowerCase().includes(excerptProbe)
        );
        if (excerptMatch) return excerptMatch;
      }

      return null;
    }

    // 3. When sectionHeading is omitted, try matching by supportingExcerpt across the document's retrieved chunks
    if (rawExcerpt.length >= 15) {
      const excerptProbe = rawExcerpt.slice(0, Math.min(40, rawExcerpt.length));
      const excerptMatch = docChunks.find((c) =>
        c.content.toLowerCase().includes(excerptProbe)
      );
      if (excerptMatch) return excerptMatch;
    }

    // 4. Fallback to first retrieved chunk of that document only when no conflicting heading was supplied
    return docChunks[0];
  }

  /**
   * Validates citations emitted in AI response against the chunks actually retrieved for the query.
   * Deduplicates citations by chunkId and rejects any unresolved or fabricated citations.
   */
  static verifyCitations(
    claimedCitations: Partial<CitationItem>[],
    retrievedChunks: ScoredChunk[],
    fullResponseText: string
  ): CitationVerificationResult {
    const validCitations: CitationItem[] = [];
    const unsupportedClaims: string[] = [];
    const fabricatedCitations: string[] = [];
    const seenChunkIds = new Set<string>();

    for (const claimed of claimedCitations) {
      const docId = (claimed.documentId || claimed.chunkId || "").trim();
      const matchChunk = this.resolveRetrievedChunk(claimed, retrievedChunks);

      if (!matchChunk) {
        fabricatedCitations.push(
          `Cited source "${docId}"${claimed.sectionHeading ? ` (Section: "${claimed.sectionHeading}")` : ""} (${claimed.documentTitle || "Untitled"}) could not be resolved to any retrieved chunk in the current query context.`
        );
        continue;
      }

      // Deduplicate by exact chunk identity
      if (seenChunkIds.has(matchChunk.chunkId)) {
        continue;
      }
      seenChunkIds.add(matchChunk.chunkId);

      const isOfficial = matchChunk.sourceStatus === "VERIFIED_OFFICIAL" && matchChunk.isOfficial === true;
      const classification =
        matchChunk.sourceStatus === "SIMULATED_DEMO"
          ? "GENERATED_ACADEMIC_RESOURCE"
          : matchChunk.sourceStatus === "UNVERIFIED_EXTERNAL"
          ? "IMPORTED_UNVERIFIED_RESOURCE"
          : "VERIFIED_INSTITUTIONAL_RESOURCE";
      const disclaimer = isOfficial
        ? "Official MIT-ADT University Academic Knowledge."
        : matchChunk.disclaimer ||
          "ILLUSTRATIVE ACADEMIC RESOURCE — NOT AN OFFICIAL UNIVERSITY ORDINANCE.";

      // Preserve exact byte-for-byte supporting excerpt directly from the stored chunk content
      const supportingExcerpt = this.resolveExactSourceExcerpt(
        claimed.supportingExcerpt,
        matchChunk.content,
        240
      );

      validCitations.push({
        chunkId: matchChunk.chunkId,
        documentId: matchChunk.documentId,
        documentTitle: matchChunk.documentTitle,
        sourceStatus: matchChunk.sourceStatus,
        classification,
        sectionHeading: matchChunk.sectionHeading,
        pageNumber: matchChunk.pageNumber,
        supportingExcerpt,
        isVerifiedOfficial: isOfficial,
        disclaimer,
      });
    }

    // Inspect full response text for ungrounded institutional rule or ordinance claims
    const textLower = fullResponseText.toLowerCase();
    const claimsUniversityRule =
      textLower.includes("ordinance") ||
      textLower.includes("regulation") ||
      textLower.includes("atkt") ||
      textLower.includes("statute") ||
      textLower.includes("passing standard") ||
      textLower.includes("promotion policy") ||
      /clause\s+\d+/i.test(fullResponseText);

    const hasOfficialSource = validCitations.some((c) => c.isVerifiedOfficial);
    let policyDisclaimerRequired = false;

    if (claimsUniversityRule && !hasOfficialSource) {
      policyDisclaimerRequired = true;
      unsupportedClaims.push(
        "Policy Disclaimer Required: An authoritative university source has not been verified for this statement."
      );
    }

    const hasUnofficialSources = validCitations.some((c) => !c.isVerifiedOfficial);
    const isValid = fabricatedCitations.length === 0;

    return {
      isValid,
      citations: validCitations,
      unsupportedClaims,
      fabricatedCitations,
      hasUnofficialSources,
      policyDisclaimerRequired,
    };
  }

  /**
   * Extracts and resolves citations strictly from the model's structured citations output.
   * Never attaches forced fallback citations when the model returns no citations.
   * Deduplicates by chunk identity and preserves original document title, section heading, and provenance.
   */
  static extractCitationsFromResponse(
    parsedAiResponse: any,
    retrievedChunks: ScoredChunk[]
  ): CitationItem[] {
    const citations: CitationItem[] = [];
    const seenChunkIds = new Set<string>();

    if (!parsedAiResponse || !Array.isArray(parsedAiResponse.citations)) {
      return citations;
    }

    for (const item of parsedAiResponse.citations) {
      if (!item || typeof item !== "object") continue;
      const matchChunk = this.resolveRetrievedChunk(item, retrievedChunks);
      if (!matchChunk) continue;

      if (seenChunkIds.has(matchChunk.chunkId)) {
        continue;
      }
      seenChunkIds.add(matchChunk.chunkId);

      const isOfficial = matchChunk.sourceStatus === "VERIFIED_OFFICIAL" && matchChunk.isOfficial === true;
      const classification =
        matchChunk.sourceStatus === "SIMULATED_DEMO"
          ? "GENERATED_ACADEMIC_RESOURCE"
          : matchChunk.sourceStatus === "UNVERIFIED_EXTERNAL"
          ? "IMPORTED_UNVERIFIED_RESOURCE"
          : "VERIFIED_INSTITUTIONAL_RESOURCE";

      citations.push({
        chunkId: matchChunk.chunkId,
        documentId: matchChunk.documentId,
        documentTitle: matchChunk.documentTitle,
        sourceStatus: matchChunk.sourceStatus,
        classification,
        sectionHeading: matchChunk.sectionHeading,
        pageNumber: matchChunk.pageNumber,
        supportingExcerpt: this.resolveExactSourceExcerpt(
          item.supportingExcerpt,
          matchChunk.content,
          240
        ),
        isVerifiedOfficial: isOfficial,
        disclaimer:
          matchChunk.disclaimer ||
          "ILLUSTRATIVE ACADEMIC RESOURCE — NOT AN OFFICIAL UNIVERSITY ORDINANCE.",
      });
    }

    return citations;
  }
}
