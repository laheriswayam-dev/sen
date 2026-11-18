/**
 * EDU-INSIGHT 2.0 — Knowledge Text Cleaner & Normalizer
 *
 * Module: src/lib/ai/knowledge/text-cleaner.ts
 * Classification: Text Preprocessing & Encoding Hygiene
 */

export class TextCleaner {
  /**
   * Normalizes document text encoding, whitespace, and newlines.
   */
  static clean(text: string): string {
    if (!text || typeof text !== "string") return "";

    return text
      // Strip UTF-8 Byte Order Mark
      .replace(/^\uFEFF/, "")
      // Normalize Unicode to canonical form
      .normalize("NFKC")
      // Normalize line endings to LF
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      // Remove invisible / unusual control characters except standard whitespace
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, "")
      // Normalize non-breaking spaces
      .replace(/\u00A0/g, " ")
      // Replace excessive blank lines (more than 2 consecutive newlines)
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  /**
   * Tokenizes text into lowercase normalized alphanumeric keywords for deterministic retrieval.
   */
  static tokenize(text: string): string[] {
    const cleaned = this.clean(text).toLowerCase();
    // Match alphanumeric words, including course codes with numbers (e.g. 23cs501)
    const matches = cleaned.match(/[a-z0-9_\-]+/g);
    if (!matches) return [];

    // Filter common English stop words
    const stopWords = new Set([
      "a", "about", "above", "after", "again", "against", "all", "am", "an", "and",
      "any", "are", "as", "at", "be", "because", "been", "before", "being", "below",
      "between", "both", "but", "by", "could", "did", "do", "does", "doing", "down",
      "during", "each", "few", "for", "from", "further", "had", "has", "have", "having",
      "he", "her", "here", "hers", "herself", "him", "himself", "his", "how", "i",
      "if", "in", "into", "is", "it", "its", "itself", "just", "me", "more", "most",
      "my", "myself", "no", "nor", "not", "now", "of", "off", "on", "once", "only",
      "or", "other", "ought", "our", "ours", "ourselves", "out", "over", "own", "same",
      "she", "should", "so", "some", "such", "than", "that", "the", "their", "theirs",
      "them", "themselves", "then", "there", "these", "they", "this", "those", "through",
      "to", "too", "under", "until", "up", "very", "was", "we", "were", "what", "when",
      "where", "which", "while", "who", "whom", "why", "with", "would", "you", "your",
      "yours", "yourself", "yourselves",
      // Common query framing and instructional boilerplate
      "explain", "explains", "describe", "describes", "described", "tell", "show",
      "shows", "give", "gives", "regarding", "concerning", "please", "provide", "provides",
    ]);

    return matches.filter((w) => (w.length >= 2 || w === "c") && !stopWords.has(w));
  }

  /**
   * Extracts exact course codes present in text as complete tokens.
   * Supports MIT-ADT year-prefixed codes (e.g. 23CSE1101, 23CSE1102R, 23ASH1103, 25MBDM2701,
   * 25MBHR2701, 23CSE2007, 23CS501, 21BTIT502) and standard subject codes (CS301, IT301, BBA101).
   * Rejects partial substrings inside student IDs (e.g. ADT25SOCB0072), document IDs, or numbers.
   */
  static extractCourseCodes(text: string): string[] {
    if (!text || typeof text !== "string") return [];
    const upper = text.toUpperCase();
    const pattern =
      /(?<![A-Z0-9_-])(?:[0-9]{2}[A-Z]{2,4}[0-9]{3,4}R?|(?:CS|CSE|IT|BBA|ASH|SHD|SVS|ECE|ENTC|MECH|CIV)[0-9]{3,4}R?)(?![A-Z0-9_-])/g;
    const matches = upper.match(pattern);
    return matches ? Array.from(new Set(matches)) : [];
  }

  /**
   * Generates a safe excerpt of text for display.
   */
  static truncate(text: string, maxLength = 240): string {
    const cleaned = this.clean(text);
    if (cleaned.length <= maxLength) return cleaned;
    return cleaned.slice(0, maxLength).trim() + "...";
  }
}

