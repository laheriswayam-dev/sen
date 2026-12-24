/**
 * EDU-INSIGHT — Secure CSV Export & Formula Injection Sanitizer
 * Implements RFC 4180 compliant CSV serialization with defense against formula injection.
 */

export interface CSVExportMetadata {
  reportTitle: string;
  reportType: string;
  generatedAt: string;
  generatedByEmail: string;
  generatedByRole: string;
  institutionId: string;
  appliedFilters: Record<string, any>;
  totalRows: number;
  metricDefinitions?: Record<string, string>;
  confidentialityNotice?: string;
  provenance?: string;
}

export interface CSVColumn<T = any> {
  header: string;
  accessor: (row: T) => string | number | boolean | null | undefined;
}

/**
 * Neutralizes potential CSV formula injection payloads.
 * Targets strings starting with =, +, -, @, tab (\t), carriage return (\r), pipe (|), or percent (%),
 * including instances preceded by whitespace or non-printable control characters.
 * Properly escapes quotes, commas, newlines, and preserves valid numbers and Unicode.
 */
export function sanitizeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "boolean") {
    return String(value);
  }

  if (typeof value === "number") {
    return isNaN(value) ? "" : String(value);
  }

  // Strip non-printable ASCII control characters (0x00-0x08, 0x0B, 0x0C, 0x0E-0x1F, 0x7F)
  const str = String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  const trimmed = str.trim();

  if (!trimmed) {
    return "";
  }

  // If it's a pure number passed as string (e.g. "42", "3.14", "-5.2", "+1.0"), keep as clean number
  if (/^[+-]?\d+(?:\.\d+)?$/.test(trimmed)) {
    return trimmed;
  }

  // Check if value starts with dangerous formula triggering characters,
  // even if preceded by whitespace, tabs, or newlines
  const dangerousPrefixRegex = /^[\s\t\r\n]*[=+\-@\t\r|%]/;

  let sanitized = str;
  if (dangerousPrefixRegex.test(str)) {
    sanitized = `'${str}`;
  }

  // RFC 4180 escaping: If string contains quotes, commas, or newlines, quote the field
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }

  return sanitized;
}

/**
 * Builds a complete RFC 4180 compliant CSV string.
 * Emits UTF-8 BOM (\uFEFF) for spreadsheet compatibility, followed immediately
 * by the column header row, CRLF delimiters, and sanitized data rows.
 * Institutional provenance and metadata are carried via HTTP headers and audit logs.
 */
export function buildCsvString<T = any>(
  data: T[],
  columns: CSVColumn<T>[],
  metadata?: CSVExportMetadata
): string {
  const lines: string[] = [];

  // Column Headers (Line 1 after BOM)
  const headerLine = columns.map((col) => sanitizeCsvCell(col.header)).join(",");
  lines.push(headerLine);

  // Data Rows
  for (const row of data) {
    const rowLine = columns.map((col) => sanitizeCsvCell(col.accessor(row))).join(",");
    lines.push(rowLine);
  }

  // Return strict RFC 4180 CSV with UTF-8 BOM (\uFEFF) and CRLF line endings
  return "\uFEFF" + lines.join("\r\n");
}

