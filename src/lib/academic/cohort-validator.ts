/**
 * EDU-INSIGHT — Canonical Academic Cohort Definition & Normalization
 *
 * Provides single source of truth for cohort validation, canonical mapping,
 * and academic year correlation across manual creation, CSV import, and migrations.
 */

import { z } from "zod";

export const CANONICAL_COHORTS = [
  "2024-2028",
  "2023-2027",
  "2022-2026",
  "2021-2025",
] as const;

export type CanonicalCohort = typeof CANONICAL_COHORTS[number];

export const COHORT_TO_YEAR_MAP: Record<string, "FY" | "SY" | "TY" | "Final Year"> = {
  "2024-2028": "FY",
  "2023-2027": "SY",
  "2022-2026": "TY",
  "2021-2025": "Final Year",
};

import { resolveCanonicalDepartmentName } from "@/lib/search/search-normalizer";

export const CANONICAL_DEPARTMENTS = [
  "Computer Science & Engineering",
  "Information Technology",
  "Electronics & Telecommunication",
  "Mechanical Engineering",
  "Civil Engineering",
  "Applied Sciences",
  "Business Administration",
] as const;

export function normalizeDepartment(
  input: string,
  program?: string | null,
  classId?: string | null,
  studentIdOrPrn?: string | null,
  email?: string | null
): string {
  if (!input || typeof input !== "string") return "";
  return resolveCanonicalDepartmentName(input, program, classId, studentIdOrPrn, email);
}

export const YEAR_TO_COHORT_MAP: Record<string, CanonicalCohort> = {
  FY: "2024-2028",
  SY: "2023-2027",
  TY: "2022-2026",
  LY: "2021-2025",
  "Final Year": "2021-2025",
};

/**
 * Normalizes input cohort string to canonical "YYYY-YYYY" format.
 * Accepts:
 * - "2024-2028", "2024 - 2028"
 * - "Class of 2028" (case-insensitive)
 *
 * Returns null if the value is missing, empty, or not a recognized academic cohort.
 */
export function normalizeCohort(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  const upper = trimmed.toUpperCase();

  // Direct canonical matches
  if (upper === "2024-2028" || upper === "CLASS OF 2028") return "2024-2028";
  if (upper === "2023-2027" || upper === "CLASS OF 2027") return "2023-2027";
  if (upper === "2022-2026" || upper === "CLASS OF 2026") return "2022-2026";
  if (upper === "2021-2025" || upper === "CLASS OF 2025") return "2021-2025";

  // Regex matching for 4-year undergraduate spans: YYYY-YYYY or YYYY - YYYY
  const spanMatch = trimmed.match(/^(\d{4})\s*[-–/]\s*(\d{4})$/);
  if (spanMatch) {
    const start = parseInt(spanMatch[1], 10);
    const end = parseInt(spanMatch[2], 10);
    if (end - start === 4 && start >= 2020 && start <= 2030) {
      return `${start}-${end}`;
    }
  }

  // Regex matching "Class of YYYY"
  const classMatch = trimmed.match(/^class\s+of\s+(\d{4})$/i);
  if (classMatch) {
    const gradYear = parseInt(classMatch[1], 10);
    if (gradYear >= 2024 && gradYear <= 2034) {
      return `${gradYear - 4}-${gradYear}`;
    }
  }

  return null;
}

/**
 * Validates whether a cohort string is valid.
 */
export function isValidCohort(input: unknown): boolean {
  return normalizeCohort(input) !== null;
}

/**
 * Derives academic year from canonical cohort string.
 */
export function deriveAcademicYearFromCohort(cohort: string): "FY" | "SY" | "TY" | "Final Year" | null {
  const normalized = normalizeCohort(cohort);
  if (!normalized) return null;
  return COHORT_TO_YEAR_MAP[normalized] || null;
}

/**
 * Reusable Zod validator for cohort fields across API endpoints and forms.
 */
export const cohortValidationSchema = z
  .string()
  .trim()
  .min(1, "Cohort is required")
  .refine(
    (val) => isValidCohort(val),
    {
      message: "Invalid cohort designation. Valid formats: '2024-2028' (FY), '2023-2027' (SY), '2022-2026' (TY), '2021-2025' (Final Year), or 'Class of 2028/2027/2026/2025'.",
    }
  )
  .transform((val) => normalizeCohort(val)!);

/**
 * Maps raw CSV header variations (case, whitespace, delimiters) to canonical camelCase field names.
 */
export function canonicalizeHeader(h: string): string {
  const clean = h.trim().toLowerCase().replace(/[\s_\-]+/g, "");
  if (clean === "studentid" || clean === "rollno" || clean === "id") return "studentId";
  if (clean === "firstname" || clean === "fname") return "firstName";
  if (clean === "lastname" || clean === "lname") return "lastName";
  if (clean === "email" || clean === "emailaddress" || clean === "emailid") return "email";
  if (clean === "department" || clean === "dept") return "department";
  if (clean === "cohort" || clean === "batch" || clean === "class" || clean === "academiccohort") return "cohort";
  if (clean === "semester" || clean === "sem") return "semester";
  if (clean === "academicyear" || clean === "year") return "academicYear";
  if (clean === "program" || clean === "degree") return "program";
  if (clean === "specialization") return "specialization";
  if (clean === "status") return "status";
  if (clean === "currentcgpa" || clean === "cgpa") return "currentCgpa";
  if (clean === "currentsgpa" || clean === "sgpa") return "currentSgpa";
  if (clean === "currentgpa" || clean === "gpa") return "currentGpa";
  if (clean === "attendancerate" || clean === "attendance" || clean === "attendancepercentage" || clean === "attendancepercent") return "attendanceRate";
  if (clean === "assignmentsubmissionrate" || clean === "assignmentrate") return "assignmentSubmissionRate";
  if (clean === "lmsactivityhoursperweek" || clean === "lmshours" || clean === "lmsactivity") return "lmsActivityHoursPerWeek";
  if (clean === "phone" || clean === "phonenumber" || clean === "mobile") return "phone";
  if (clean === "assignedmentorname" || clean === "mentorname") return "assignedMentorName";
  if (clean === "assignedmentoremail" || clean === "mentoremail") return "assignedMentorEmail";
  return h.trim();
}
