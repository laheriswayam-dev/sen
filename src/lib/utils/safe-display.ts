/**
 * EDU-INSIGHT — Safe Display Formatting Utilities (Priority 6)
 *
 * Guarantees zero "null", "undefined", "NaN", "Invalid Date", or unexplained blanks
 * across the UI while strictly distinguishing numeric zero (0) from unrecorded/unavailable data.
 */

export type MissingDataReason =
  | "Not recorded"
  | "Not assigned"
  | "Awaiting results"
  | "Data unavailable";

export function isMissingValue(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === "number" && Number.isNaN(val)) return true;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return true;
    const lower = trimmed.toLowerCase();
    if (lower === "null" || lower === "undefined" || lower === "nan" || lower === "invalid date") {
      return true;
    }
  }
  return false;
}

/**
 * Formats CGPA / SGPA safely without converting missing values to 0.
 * Semester 1 students whose end-semester exams are pending display "Awaiting results".
 */
export function formatSafeCgpa(
  cgpa: unknown,
  options?: {
    semester?: number | null;
    academicYear?: string | null;
    includeScale?: boolean;
    suffix?: string;
    fallback?: MissingDataReason;
  }
): string {
  const suffix = options?.suffix ?? (options?.includeScale ? " / 10" : "");
  if (typeof cgpa === "number" && !Number.isNaN(cgpa) && cgpa >= 0) {
    return `${cgpa.toFixed(2)}${suffix}`;
  }
  if (typeof cgpa === "string" && cgpa.trim() !== "" && !isMissingValue(cgpa)) {
    const parsed = Number(cgpa);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      return `${parsed.toFixed(2)}${suffix}`;
    }
  }
  const isFirstSem = options?.semester === 1 || options?.academicYear === "FY";
  const reason: MissingDataReason =
    options?.fallback || (isFirstSem ? "Awaiting results" : "Not recorded");
  return reason;
}

/**
 * Formats attendance percentage safely.
 * Distinguishes 0.0% (recorded zero attendance) from null/undefined ("Not recorded").
 */
export function formatSafeAttendance(
  attendance: unknown,
  options?: { decimals?: number; fallback?: MissingDataReason }
): string {
  const decimals = options?.decimals ?? 1;
  if (typeof attendance === "number" && !Number.isNaN(attendance) && attendance >= 0) {
    return `${attendance.toFixed(decimals)}%`;
  }
  if (typeof attendance === "string" && attendance.trim() !== "" && !isMissingValue(attendance)) {
    const parsed = Number(attendance);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      return `${parsed.toFixed(decimals)}%`;
    }
  }
  return options?.fallback || "Not recorded";
}

/**
 * Formats active backlogs safely.
 * Strictly preserves 0 as "0" (zero backlogs) and only displays "Not recorded" when null/undefined/NaN.
 */
export function formatSafeBacklogs(
  backlogs: unknown,
  options?: { suffix?: string; fallback?: MissingDataReason }
): string {
  if (typeof backlogs === "number" && !Number.isNaN(backlogs) && backlogs >= 0) {
    const count = Math.round(backlogs);
    return options?.suffix ? `${count} ${options.suffix}` : `${count}`;
  }
  if (typeof backlogs === "string" && backlogs.trim() !== "" && !isMissingValue(backlogs)) {
    const parsed = Number(backlogs);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      const count = Math.round(parsed);
      return options?.suffix ? `${count} ${options.suffix}` : `${count}`;
    }
  }
  return options?.fallback || "Not recorded";
}

/**
 * Formats a date safely, never returning "Invalid Date".
 */
export function formatSafeDate(
  dateInput: unknown,
  fallback: MissingDataReason = "Not recorded",
  localeOptions: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" }
): string {
  if (isMissingValue(dateInput)) return fallback;
  const d = dateInput instanceof Date ? dateInput : new Date(String(dateInput));
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleDateString("en-IN", localeOptions);
}

/**
 * Formats general text or identity attributes safely.
 */
export function formatSafeValue(
  value: unknown,
  fallback: MissingDataReason | string = "Not recorded"
): string {
  if (isMissingValue(value)) return fallback;
  return String(value).trim();
}

/**
 * Safely formats an intervention type string for UI presentation.
 * Supports canonical `interventionType` and legacy `type` fields.
 * Defaults to "GENERAL_ADVISING" only when neither field contains a valid value.
 * Guarantees the formatting operation cannot throw.
 */
export function formatSafeInterventionType(
  item?: { interventionType?: string | null; type?: string | null } | null
): string {
  try {
    const rawType =
      (typeof item?.interventionType === "string" && item.interventionType.trim().length > 0)
        ? item.interventionType.trim()
        : (typeof item?.type === "string" && item.type.trim().length > 0)
        ? item.type.trim()
        : "GENERAL_ADVISING";

    return rawType.replace(/_/g, " ");
  } catch {
    return "GENERAL ADVISING";
  }
}

