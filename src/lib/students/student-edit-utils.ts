/**
 * EDU-INSIGHT — Student Profile Edit State, Dirty-Field PATCH Diffing,
 * Strict Zod Partial-Update Validation & Human-Readable Error Formatting
 *
 * Module: src/lib/students/student-edit-utils.ts
 */

import { z } from "zod";
import {
  cohortValidationSchema,
  normalizeDepartment,
} from "../academic/cohort-validator";

export const CANONICAL_ACADEMIC_STANDINGS = [
  "GOOD_STANDING",
  "ACADEMIC_WARNING",
  "ACADEMIC_PROBATION",
  "NOT_EVALUATED",
] as const;

export type CanonicalAcademicStanding =
  (typeof CANONICAL_ACADEMIC_STANDINGS)[number];

export function isCanonicalAcademicStanding(
  value: unknown
): value is CanonicalAcademicStanding {
  return (
    typeof value === "string" &&
    (CANONICAL_ACADEMIC_STANDINGS as readonly string[]).includes(value)
  );
}

/**
 * Strict nullable number preprocessor for partial PATCH validation.
 * Unlike `z.coerce.number()`, this preserves `undefined` as omitted and `null` / `""`
 * as intentional `null` (never silently coercing `null` or `""` to `0`).
 * Non-numeric strings (e.g. "abc") are passed through so Zod rejects them strictly.
 */
function strictNullableNumber(numSchema: z.ZodNumber) {
  return z.preprocess((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (trimmed === "") return null;
      const parsed = Number(trimmed);
      return Number.isFinite(parsed) ? parsed : val;
    }
    return val;
  }, numSchema.nullable().optional());
}

/**
 * Strict non-null integer preprocessor for required numeric columns (e.g. semester).
 * Rejects `null`, `""`, non-integers, and out-of-range numbers.
 */
function strictRequiredInt(numSchema: z.ZodNumber) {
  return z.preprocess((val) => {
    if (val === undefined) return undefined;
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (trimmed === "") return val;
      const parsed = Number(trimmed);
      return Number.isFinite(parsed) ? parsed : val;
    }
    return val;
  }, numSchema.optional());
}

/**
 * Strict nullable trimmed string preprocessor.
 * Converts explicit `""` or whitespace-only string to `null` (intentional clearing),
 * while preserving `undefined` as omitted.
 */
function strictNullableTrimmedString(maxLen?: number) {
  const base = maxLen
    ? z.string().trim().max(maxLen)
    : z.string().trim();
  return z.preprocess((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val === "string" && val.trim() === "") return null;
    return val;
  }, base.nullable().optional());
}

/**
 * Authoritative strict Zod schema for PATCH /api/students/[id].
 * Validates partial updates without weakening enum, email, cohort, or range checks,
 * while preserving explicit `null` updates on nullable columns.
 */
export const updateStudentSchema = z.object({
  firstName: z.string().trim().min(1, "First name cannot be empty").max(60, "First name must be 60 characters or fewer").optional(),
  lastName: z.string().trim().min(1, "Last name cannot be empty").max(60, "Last name must be 60 characters or fewer").optional(),
  email: z.string().trim().email("Invalid institutional email address").toLowerCase().optional(),
  department: z.string().trim().min(1, "Department is required").max(100).optional(),
  cohort: cohortValidationSchema.optional(),
  academicYear: z.enum(["FY", "SY", "TY", "LY", "Final Year"]).optional(),
  division: z.enum(["1", "2", "A", "B", "C", "D", "E"]).optional(),
  classId: strictNullableTrimmedString(100),
  specialization: strictNullableTrimmedString(100),
  program: strictNullableTrimmedString(100),
  semester: strictRequiredInt(
    z
      .number()
      .int("Semester must be a whole number")
      .min(1, "Semester must be between 1 and 16")
      .max(16, "Semester must be between 1 and 16")
  ),
  status: z.enum(["ENROLLED", "ON_LEAVE", "WITHDRAWN", "GRADUATED", "ARCHIVED"]).optional(),
  currentGpa: strictNullableNumber(
    z.number().min(0.0, "GPA must be between 0.0 and 10.0").max(10.0, "GPA must be between 0.0 and 10.0")
  ),
  currentCgpa: strictNullableNumber(
    z.number().min(0.0, "Cumulative CGPA must be between 0.0 and 10.0").max(10.0, "Cumulative CGPA must be between 0.0 and 10.0")
  ),
  currentSgpa: strictNullableNumber(
    z.number().min(0.0, "Current SGPA must be between 0.0 and 10.0").max(10.0, "Current SGPA must be between 0.0 and 10.0")
  ),
  totalCreditsEarned: strictNullableNumber(
    z.number().int("Credits earned must be a whole number").min(0, "Credits earned cannot be negative")
  ),
  totalCreditsRegistered: strictNullableNumber(
    z.number().int("Credits registered must be a whole number").min(0, "Credits registered cannot be negative")
  ),
  academicStanding: z.enum(CANONICAL_ACADEMIC_STANDINGS).optional(),
  attendanceRate: strictNullableNumber(
    z.number().min(0.0, "Attendance rate must be between 0 and 100").max(100.0, "Attendance rate must be between 0 and 100")
  ),
  assignmentSubmissionRate: strictNullableNumber(
    z.number().min(0.0, "Assignment submission rate must be between 0 and 100").max(100.0, "Assignment submission rate must be between 0 and 100")
  ),
  lmsActivityHoursPerWeek: strictNullableNumber(
    z.number().min(0.0, "LMS activity hours cannot be negative")
  ),
  assignedMentorName: strictNullableTrimmedString(120),
  assignedMentorEmail: z.preprocess(
    (val) => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      if (typeof val === "string" && val.trim() === "") return null;
      return val;
    },
    z.string().trim().email("Invalid mentor email address").toLowerCase().nullable().optional()
  ),
});

export type UpdateStudentPayload = z.infer<typeof updateStudentSchema>;

export interface StudentFormState {
  studentId: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  academicYear: string;
  program: string;
  specialization: string;
  cohort: string;
  semester: string;
  status: string;
  currentCgpa: string;
  currentSgpa: string;
  totalCreditsEarned: string;
  totalCreditsRegistered: string;
  academicStanding: string;
  attendanceRate: string;
  assignmentSubmissionRate: string;
  lmsActivityHoursPerWeek: string;
  assignedMentorName: string;
  assignedMentorEmail: string;
}

function toNumericString(value: unknown, createFallback?: number): string {
  if (value !== null && value !== undefined && value !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return String(n);
  }
  return createFallback !== undefined ? String(createFallback) : "";
}

function parseFormNullableNumber(raw: string): number | null | string {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : trimmed;
}

/**
 * Builds controlled form state for both Create and Edit modes.
 * CRITICAL DATA INTEGRITY INVARIANT:
 * - In Edit mode (`initialData` provided), NEVER substitute fabricated defaults
 *   (e.g., 8.0, 85.0, 90.0) for `null`/`undefined` numeric metrics, and NEVER
 *   silently remap legacy `academicStanding` values or drop `LY` / `Business Administration`.
 */
export function buildInitialStudentFormState(
  initialData?: any,
  options?: { userDepartment?: string; isDepartmentHead?: boolean }
): StudentFormState {
  const isEditing = Boolean(initialData);

  if (!isEditing) {
    const defaultDept =
      options?.isDepartmentHead && options?.userDepartment
        ? normalizeDepartment(options.userDepartment) || options.userDepartment
        : "Computer Science & Engineering";

    return {
      studentId: "",
      firstName: "",
      lastName: "",
      email: "",
      department: defaultDept,
      academicYear: "FY",
      program: "B.Tech Computer Science and Engineering",
      specialization: "Common Engineering Foundation",
      cohort: "2024-2028",
      semester: "1",
      status: "ENROLLED",
      currentCgpa: "",
      currentSgpa: "",
      totalCreditsEarned: "0",
      totalCreditsRegistered: "0",
      academicStanding: "NOT_EVALUATED",
      attendanceRate: "",
      assignmentSubmissionRate: "",
      lmsActivityHoursPerWeek: "",
      assignedMentorName: "",
      assignedMentorEmail: "",
    };
  }

  const rawDept = typeof initialData.department === "string" ? initialData.department.trim() : "";
  const normalizedDept = rawDept
    ? normalizeDepartment(
        rawDept,
        initialData.program,
        initialData.classId,
        initialData.studentId,
        initialData.email
      ) || rawDept
    : options?.isDepartmentHead && options?.userDepartment
    ? normalizeDepartment(options.userDepartment) || options.userDepartment
    : "";

  const resolvedYear =
    initialData.academicYear && String(initialData.academicYear).trim() !== ""
      ? String(initialData.academicYear).trim()
      : initialData.semester <= 2
      ? "FY"
      : initialData.semester <= 4
      ? "SY"
      : initialData.semester <= 6
      ? "TY"
      : "Final Year";

  return {
    studentId: initialData.studentId ? String(initialData.studentId) : "",
    firstName: initialData.firstName ? String(initialData.firstName) : "",
    lastName: initialData.lastName ? String(initialData.lastName) : "",
    email: initialData.email ? String(initialData.email).toLowerCase().trim() : "",
    department: normalizedDept,
    academicYear: resolvedYear,
    program: initialData.program !== null && initialData.program !== undefined ? String(initialData.program) : "",
    specialization:
      initialData.specialization !== null && initialData.specialization !== undefined
        ? String(initialData.specialization)
        : "",
    cohort: initialData.cohort ? String(initialData.cohort) : "",
    semester: toNumericString(initialData.semester, 1),
    status: initialData.status ? String(initialData.status) : "ENROLLED",
    // Strictly preserve null/unrecorded telemetry as "" (never fabricate 8.0 / 85.0 / 90.0)
    currentCgpa: toNumericString(initialData.currentCgpa ?? initialData.currentGpa),
    currentSgpa: toNumericString(initialData.currentSgpa),
    totalCreditsEarned: toNumericString(initialData.totalCreditsEarned),
    totalCreditsRegistered: toNumericString(initialData.totalCreditsRegistered),
    // Preserve exact stored academicStanding (including legacy grade-card strings) without remapping
    academicStanding:
      initialData.academicStanding !== null && initialData.academicStanding !== undefined
        ? String(initialData.academicStanding)
        : "NOT_EVALUATED",
    attendanceRate: toNumericString(initialData.attendanceRate),
    assignmentSubmissionRate: toNumericString(initialData.assignmentSubmissionRate),
    lmsActivityHoursPerWeek: toNumericString(initialData.lmsActivityHoursPerWeek),
    assignedMentorName:
      initialData.assignedMentorName !== null && initialData.assignedMentorName !== undefined
        ? String(initialData.assignedMentorName)
        : "",
    assignedMentorEmail:
      initialData.assignedMentorEmail !== null && initialData.assignedMentorEmail !== undefined
        ? String(initialData.assignedMentorEmail).toLowerCase().trim()
        : "",
  };
}

/**
 * Computes a minimal dirty-field PATCH payload comparing `currentState` against `initialState`.
 * - Excludes immutable `studentId`.
 * - Omits untouched legacy `academicStanding` values and untouched `null` metrics.
 * - Converts numeric strings to numbers and intentional clearings of nullable fields to `null`.
 */
export function buildStudentPatchPayload(
  initialState: StudentFormState,
  currentState: StudentFormState
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};

  // Required trimmed string fields
  const requiredStringFields = [
    "firstName",
    "lastName",
    "department",
    "academicYear",
    "cohort",
    "status",
    "academicStanding",
  ] as const;

  for (const key of requiredStringFields) {
    const initialVal = initialState[key].trim();
    const currentVal = currentState[key].trim();
    if (currentVal !== initialVal) {
      patch[key] = currentVal;
    }
  }

  // Required institutional email (normalized lowercase)
  const initialEmail = initialState.email.trim().toLowerCase();
  const currentEmail = currentState.email.trim().toLowerCase();
  if (currentEmail !== initialEmail) {
    patch.email = currentEmail;
  }

  // Nullable trimmed string fields (empty string clears to null when previously non-empty)
  const nullableStringFields = [
    "program",
    "specialization",
    "assignedMentorName",
  ] as const;

  for (const key of nullableStringFields) {
    const initialVal = initialState[key].trim() === "" ? null : initialState[key].trim();
    const currentVal = currentState[key].trim() === "" ? null : currentState[key].trim();
    if (currentVal !== initialVal) {
      patch[key] = currentVal;
    }
  }

  // Nullable mentor email (normalized lowercase; empty string clears to null)
  const initialMentorEmail =
    initialState.assignedMentorEmail.trim() === ""
      ? null
      : initialState.assignedMentorEmail.trim().toLowerCase();
  const currentMentorEmail =
    currentState.assignedMentorEmail.trim() === ""
      ? null
      : currentState.assignedMentorEmail.trim().toLowerCase();
  if (currentMentorEmail !== initialMentorEmail) {
    patch.assignedMentorEmail = currentMentorEmail;
  }

  // Required integer semester
  const initialSem = parseFormNullableNumber(initialState.semester);
  const currentSem = parseFormNullableNumber(currentState.semester);
  if (currentSem !== initialSem) {
    patch.semester = currentSem;
  }

  // Nullable numeric metrics & credit counts
  const nullableNumericFields = [
    "currentCgpa",
    "currentSgpa",
    "totalCreditsEarned",
    "totalCreditsRegistered",
    "attendanceRate",
    "assignmentSubmissionRate",
    "lmsActivityHoursPerWeek",
  ] as const;

  for (const key of nullableNumericFields) {
    const initialVal = parseFormNullableNumber(initialState[key]);
    const currentVal = parseFormNullableNumber(currentState[key]);
    if (currentVal !== initialVal) {
      patch[key] = currentVal;
    }
  }

  return patch;
}

/**
 * Builds payload for POST /api/students (Create mode).
 */
export function buildStudentCreatePayload(state: StudentFormState): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    studentId: state.studentId.trim().toUpperCase(),
    firstName: state.firstName.trim(),
    lastName: state.lastName.trim(),
    email: state.email.trim().toLowerCase(),
    department: state.department.trim(),
    academicYear: state.academicYear.trim() || undefined,
    program: state.program.trim() || undefined,
    specialization: state.specialization.trim() || undefined,
    cohort: state.cohort.trim(),
    semester: parseFormNullableNumber(state.semester),
    status: state.status.trim() || "ENROLLED",
    academicStanding: state.academicStanding.trim() || "NOT_EVALUATED",
    assignedMentorName: state.assignedMentorName.trim() || undefined,
    assignedMentorEmail: state.assignedMentorEmail.trim().toLowerCase(),
  };

  const optionalNumbers = [
    "currentCgpa",
    "currentSgpa",
    "totalCreditsEarned",
    "totalCreditsRegistered",
    "attendanceRate",
    "assignmentSubmissionRate",
    "lmsActivityHoursPerWeek",
  ] as const;

  for (const key of optionalNumbers) {
    const parsed = parseFormNullableNumber(state[key]);
    if (parsed !== null) {
      payload[key] = parsed;
    }
  }

  return payload;
}

const FIELD_LABELS: Record<string, string> = {
  studentId: "Student ID / PRN",
  firstName: "First Name",
  lastName: "Last Name",
  email: "Institutional Email",
  department: "Department",
  academicYear: "Academic Year",
  program: "Degree Program",
  specialization: "Specialization Track",
  cohort: "Cohort Batch",
  semester: "Semester",
  status: "Enrollment Status",
  currentCgpa: "Cumulative CGPA",
  currentSgpa: "Current SGPA",
  currentGpa: "GPA",
  totalCreditsEarned: "Credits Earned",
  totalCreditsRegistered: "Credits Registered",
  academicStanding: "Academic Standing",
  attendanceRate: "Attendance Rate (%)",
  assignmentSubmissionRate: "Assignments Done (%)",
  lmsActivityHoursPerWeek: "LMS Activity (Hrs/Wk)",
  assignedMentorName: "Mentor Name",
  assignedMentorEmail: "Mentor Institutional Email",
  division: "Division",
  classId: "Class",
};

export interface FormattedStudentValidationError {
  summary: string;
  fieldErrors: Record<string, string>;
  errorList: string[];
}

/**
 * Formats API validation responses (`{ error, message, details }`) into human-readable
 * per-field error messages and a concise summary for StudentFormModal.
 */
export function formatStudentApiError(
  data: any,
  fallback = "Failed to save student record."
): FormattedStudentValidationError {
  const fieldErrors: Record<string, string> = {};
  const errorList: string[] = [];

  if (data && data.details && typeof data.details === "object") {
    for (const [field, rawMsgs] of Object.entries(data.details as Record<string, unknown>)) {
      const msgs = Array.isArray(rawMsgs)
        ? rawMsgs.filter((m): m is string => typeof m === "string" && m.trim().length > 0)
        : typeof rawMsgs === "string" && rawMsgs.trim().length > 0
        ? [rawMsgs.trim()]
        : [];
      if (msgs.length > 0) {
        const label = FIELD_LABELS[field] || field;
        fieldErrors[field] = msgs[0];
        errorList.push(`${label}: ${msgs[0]}`);
      }
    }
  }

  if (errorList.length > 0) {
    return {
      summary:
        errorList.length === 1
          ? `Validation failed — ${errorList[0]}`
          : `Please fix the following ${errorList.length} validation errors:`,
      fieldErrors,
      errorList,
    };
  }

  return {
    summary: data?.message || data?.error || fallback,
    fieldErrors,
    errorList,
  };
}
