# EDU-INSIGHT 2.0 — Academic Document Ingestion Specification

## 1. Supported Document Formats & Limits

- **Supported File Types:** `.md` (Markdown), `.txt` (Plain text), `.pdf` (Portable Document Format text-stream), `.docx` (Microsoft Word text-stream).
- **Max File Size:** 5 MB per document.
- **Minimum Content Length:** 50 characters of cleaned text.

## 2. Ingestion Pipeline Stages

1. **File Metadata Validation:** Verifies filename extension and validates file byte length.
2. **Text Normalization:**
   - Strips UTF-8 Byte Order Marks (`\uFEFF`).
   - Normalizes Unicode to canonical form (`NFKC`).
   - Standardizes newlines to `\n`.
   - Removes non-printable control characters.
3. **Structural Section Extraction:**
   - Identifies Markdown headings (`#`, `##`, `###`).
   - Extracts explicit section markers (`[SECTION: Heading Name]`).
   - Detects page numbering comments (`<!-- page X -->`, `[Page X]`).
4. **Cohesive Paragraph Chunking:**
   - Evaluates section length. Sections <= 750 characters remain single cohesive chunks.
   - Long sections are partitioned across paragraph boundaries (`\n\n`) with minimum chunk length of 180 characters.
   - Computes deterministic SHA-256 content hashes for each chunk.
5. **Deduplication Check:**
   - Computes SHA-256 hash of entire cleaned document text.
   - Rejects identical content hashes to prevent document duplication.
   - Rejects duplicate `documentId` values.
6. **Provenance & Source Trust Binding:**
   - Invariant: Never automatically promote a document to `VERIFIED_OFFICIAL`.
   - Attaches explicit disclaimers:
     - `SIMULATED_DEMO`: `"ILLUSTRATIVE SOURCE — NOT OFFICIAL UNIVERSITY POLICY."`
     - `VERIFIED_OFFICIAL`: `"Official MIT-ADT University Academic Knowledge."`

