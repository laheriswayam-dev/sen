import type { ERPRawStudent } from "./types.ts";
import { resolveCanonicalDepartmentName } from "@/lib/search/search-normalizer";

/**
 * Normalizes academic year strings into canonical values: FY, SY, TY, Final Year.
 */
export function normalizeAcademicYear(rawYear?: string): "FY" | "SY" | "TY" | "Final Year" {
  if (!rawYear) return "FY";
  const str = rawYear.trim().toUpperCase();
  if (str === "FY" || str === "1" || str.includes("1ST") || str.includes("FIRST")) return "FY";
  if (str === "SY" || str === "2" || str.includes("2ND") || str.includes("SECOND")) return "SY";
  if (str === "TY" || str === "3" || str.includes("3RD") || str.includes("THIRD")) return "TY";
  if (str === "FINAL YEAR" || str === "4" || str.includes("4TH") || str.includes("FOURTH") || str.includes("FINAL") || str === "LY") {
    return "Final Year";
  }
  return "FY";
}

/**
 * Normalizes enrollment status into canonical schema values.
 */
export function normalizeEnrollmentStatus(
  rawStatus?: string
): "ENROLLED" | "ON_LEAVE" | "WITHDRAWN" | "GRADUATED" {
  if (!rawStatus) return "ENROLLED";
  const str = rawStatus.trim().toUpperCase();
  if (str === "ON_LEAVE" || str === "LEAVE" || str === "SUSPENDED") return "ON_LEAVE";
  if (str === "WITHDRAWN" || str === "INACTIVE" || str === "DROPPED") return "WITHDRAWN";
  if (str === "GRADUATED" || str === "ALUMNI" || str === "COMPLETED") return "GRADUATED";
  return "ENROLLED";
}

/**
 * Maps an external raw ERP student record into the canonical EDU-INSIGHT student structure.
 */
export function mapRawERPStudentToCanonical(raw: ERPRawStudent) {
  const gpa = Number(raw.current_cgpa !== undefined ? raw.current_cgpa : raw.current_gpa);
  const sgpa = raw.current_sgpa !== undefined ? Number(raw.current_sgpa) : undefined;
  const attendance = Number(raw.attendance_rate);
  const assignments = Number(raw.assignment_submission_rate);
  const lms = Number(raw.lms_hours_per_week);
  const semester = Number(raw.semester);

  const boundedGpa = !isNaN(gpa) ? Math.max(0.0, Math.min(gpa, 10.0)) : 0.0;
  const boundedSgpa = sgpa !== undefined && !isNaN(sgpa) ? Math.max(0.0, Math.min(sgpa, 10.0)) : undefined;

  const canonicalDept = resolveCanonicalDepartmentName(
    raw.department,
    raw.program,
    undefined,
    raw.student_id,
    raw.institutional_email
  );

  return {
    studentId: (raw.student_id || "").trim().toUpperCase(),
    firstName: (raw.first_name || "").trim(),
    lastName: (raw.last_name || "").trim(),
    email: (raw.institutional_email || "").trim().toLowerCase(),
    department: canonicalDept,
    academicYear: normalizeAcademicYear(raw.academic_year),
    cohort: (raw.cohort || `Class of ${new Date().getFullYear() + 4}`).trim(),
    semester: !isNaN(semester) && semester >= 1 ? Math.min(semester, 16) : 1,
    status: normalizeEnrollmentStatus(raw.enrollment_status),
    program: (raw.program || "B.Tech Computer Science and Engineering").trim(),
    specialization: (raw.specialization || "General CSE").trim(),
    currentGpa: boundedGpa,
    currentCgpa: boundedGpa,
    currentSgpa: boundedSgpa,
    attendanceRate: !isNaN(attendance) ? Math.max(0.0, Math.min(attendance, 100.0)) : 100.0,
    assignmentSubmissionRate: !isNaN(assignments) ? Math.max(0.0, Math.min(assignments, 100.0)) : 100.0,
    lmsActivityHoursPerWeek: !isNaN(lms) ? Math.max(0.0, lms) : 0.0,
    assignedMentorName: raw.mentor_name ? raw.mentor_name.trim() : undefined,
    assignedMentorEmail: raw.mentor_email ? raw.mentor_email.trim().toLowerCase() : undefined,
    sourceSystem: "SIMULATED_ERP",
    externalSourceId: (raw.external_student_id || raw.student_id || "").trim(),
  };
}
