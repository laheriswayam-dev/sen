import { z } from "zod";
import type { ERPRawStudent } from "./types.ts";

const canonicalStudentValidationSchema = z.object({
  studentId: z
    .string()
    .trim()
    .min(1, "Student ID is required")
    .max(32, "Student ID cannot exceed 32 characters")
    .regex(/^[A-Za-z0-9_-]+$/, "Student ID must be alphanumeric"),
  firstName: z.string().trim().min(1, "First name is required").max(60),
  lastName: z.string().trim().min(1, "Last name is required").max(60),
  email: z.string().trim().email("Invalid institutional email format").toLowerCase(),
  department: z.string().trim().min(1, "Department is required"),
  academicYear: z.enum(["FY", "SY", "TY", "Final Year"]),
  cohort: z.string().trim().min(1, "Cohort is required"),
  semester: z.number().int().min(1).max(16),
  status: z.enum(["ENROLLED", "ON_LEAVE", "WITHDRAWN", "GRADUATED"]),
  program: z.string().trim().min(1),
  specialization: z.string().trim().optional(),
  currentGpa: z.number().min(0.0).max(10.0),
  attendanceRate: z.number().min(0.0).max(100.0),
  assignmentSubmissionRate: z.number().min(0.0).max(100.0),
  lmsActivityHoursPerWeek: z.number().min(0.0),
  sourceSystem: z.string().min(1),
  externalSourceId: z.string().min(1),
});

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Validates a mapped student record against database and business constraints.
 */
export function validateCanonicalStudent(mappedStudent: Record<string, any>): ValidationResult {
  const result = canonicalStudentValidationSchema.safeParse(mappedStudent);
  if (result.success) {
    return { isValid: true, errors: [] };
  }

  const errors: string[] = [];
  const fieldErrors = result.error.flatten().fieldErrors;
  for (const [field, errs] of Object.entries(fieldErrors)) {
    if (errs && errs.length > 0) {
      errors.push(`${field}: ${errs.join(", ")}`);
    }
  }

  return { isValid: false, errors };
}

/**
 * Validates raw ERP payload bounds before mapping.
 */
export function validateRawERPRawBounds(raw: ERPRawStudent): string[] {
  const issues: string[] = [];

  if (!raw.student_id && !raw.external_student_id) {
    issues.push("Missing student identifier");
  }

  if (raw.institutional_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.institutional_email)) {
    issues.push(`Malformed email format: '${raw.institutional_email}'`);
  }

  if (raw.current_gpa !== undefined && raw.current_gpa !== null) {
    const gpa = Number(raw.current_gpa);
    if (isNaN(gpa) || gpa < 0.0 || gpa > 10.0) {
      issues.push(`CGPA out of range [0.0 - 10.0]: ${raw.current_gpa}`);
    }
  }

  if (raw.attendance_rate !== undefined && raw.attendance_rate !== null) {
    const att = Number(raw.attendance_rate);
    if (isNaN(att) || att < 0.0 || att > 100.0) {
      issues.push(`Attendance percentage out of range [0.0 - 100.0]: ${raw.attendance_rate}`);
    }
  }

  return issues;
}
