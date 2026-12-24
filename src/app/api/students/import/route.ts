import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/auth/audit";
import { calculateStudentRisk, DEFAULT_RISK_CONFIG_V2 } from "@/lib/risk-engine/engine";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { getSupabaseClient } from "@/lib/db/supabase";
import {
  cohortValidationSchema,
  deriveAcademicYearFromCohort,
  canonicalizeHeader,
  normalizeDepartment,
} from "@/lib/academic/cohort-validator";

export const dynamic = "force-dynamic";

const MAX_CSV_ROWS = 500;
const MAX_CSV_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const REQUIRED_HEADERS = [
  "studentId",
  "firstName",
  "lastName",
  "email",
  "department",
  "cohort",
  "semester",
];

const csvRowSchema = z.object({
  studentId: z.string().trim().min(1, "Student ID is required").max(32),
  firstName: z.string().trim().min(1, "First name is required").max(60),
  lastName: z.string().trim().min(1, "Last name is required").max(60),
  email: z.string().trim().email("Invalid email format").toLowerCase(),
  department: z.string().trim().min(1, "Department is required"),
  cohort: cohortValidationSchema,
  semester: z.coerce.number().int().min(1, "Semester must be >= 1").max(16, "Semester must be <= 16"),
  academicYear: z.enum(["FY", "SY", "TY", "Final Year"]).optional(),
  specialization: z.string().trim().optional(),
  program: z.string().trim().default("B.Tech Computer Science and Engineering"),
  status: z.enum(["ENROLLED", "ON_LEAVE", "WITHDRAWN", "GRADUATED"]).default("ENROLLED"),
  currentGpa: z.preprocess((val) => (val === "" || val === null || val === undefined ? undefined : Number(val)), z.number().min(0.0, "GPA must be >= 0").max(10.0, "GPA must be <= 10.0").optional()),
  currentCgpa: z.preprocess((val) => (val === "" || val === null || val === undefined ? undefined : Number(val)), z.number().min(0.0, "CGPA must be >= 0").max(10.0, "CGPA must be <= 10.0").optional()),
  currentSgpa: z.preprocess((val) => (val === "" || val === null || val === undefined ? undefined : Number(val)), z.number().min(0.0, "SGPA must be >= 0").max(10.0, "SGPA must be <= 10.0").optional()),
  totalCreditsEarned: z.preprocess((val) => (val === "" || val === null || val === undefined ? undefined : Number(val)), z.number().min(0.0).optional()),
  totalCreditsRegistered: z.preprocess((val) => (val === "" || val === null || val === undefined ? undefined : Number(val)), z.number().min(0.0).optional()),
  attendanceRate: z.preprocess(
    (val) => (val === "" || val === null || val === undefined ? undefined : Number(val)),
    z.number().min(0.0, "Attendance must be >= 0").max(100.0, "Attendance must be <= 100").optional()
  ),
  assignmentSubmissionRate: z.preprocess(
    (val) => (val === "" || val === null || val === undefined ? undefined : Number(val)),
    z.number().min(0.0, "Assignment rate must be >= 0").max(100.0, "Assignment rate must be <= 100").optional()
  ),
  lmsActivityHoursPerWeek: z.preprocess(
    (val) => (val === "" || val === null || val === undefined ? undefined : Number(val)),
    z.number().min(0.0, "LMS activity hours must be >= 0").optional()
  ),
  phone: z.string().trim().optional(),
  assignedMentorName: z.string().trim().optional(),
  assignedMentorEmail: z.string().trim().email("Invalid mentor email").toLowerCase().optional().or(z.literal("")),
});

function sanitizeFormulaInjection(value: any): any {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    if (/^[-+]?\d+(\.\d+)?$/.test(trimmed)) {
      return trimmed;
    }
    return `'${trimmed}`;
  }
  return trimmed;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || undefined;

  if (!session || !session.institutionId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required to import student records." },
      { status: 401 }
    );
  }

  if (!hasPermission(session.role, "students:import_csv") && !hasPermission(session.role, "students:create")) {
    return NextResponse.json(
      { error: "Forbidden", message: "You do not have permission to import student records." },
      { status: 403 }
    );
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json(
      { error: "Bad Request", message: "Missing multipart/form-data payload." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!file || !(file instanceof Blob)) {
    return NextResponse.json(
      { error: "Bad Request", message: "Missing CSV file upload under field 'file'." },
      { status: 400 }
    );
  }

  if (file.size > MAX_CSV_SIZE_BYTES) {
    return NextResponse.json(
      { error: "Payload Too Large", message: `File size exceeds the 5 MB limit (received ${Math.round(file.size / 1024)} KB).` },
      { status: 413 }
    );
  }

  const csvText = await file.text();
  const parseResult = Papa.parse(csvText, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => canonicalizeHeader(h.trim()),
  });

  if (parseResult.errors.length > 0 && parseResult.data.length === 0) {
    return NextResponse.json(
      { error: "Bad Request", message: "Malformed CSV file.", details: parseResult.errors },
      { status: 400 }
    );
  }

  const rows = parseResult.data as Record<string, any>[];

  if (rows.length === 0) {
    return NextResponse.json(
      { error: "Bad Request", message: "CSV file contains no data rows." },
      { status: 400 }
    );
  }

  if (rows.length > MAX_CSV_ROWS) {
    return NextResponse.json(
      { error: "Bad Request", message: `CSV contains ${rows.length} rows, which exceeds the maximum allowed batch size of ${MAX_CSV_ROWS} rows.` },
      { status: 400 }
    );
  }

  const actualHeaders = parseResult.meta.fields || [];
  const missingHeaders = REQUIRED_HEADERS.filter((rh) => !actualHeaders.includes(rh));
  if (missingHeaders.length > 0) {
    return NextResponse.json(
      { error: "Bad Request", message: `Missing required CSV column headers: ${missingHeaders.join(", ")}.` },
      { status: 400 }
    );
  }

  const rowValidationErrors: Array<{ rowNumber: number; studentId?: string; errors: string[] }> = [];
  const validatedRows: any[] = [];
  const seenStudentIds = new Set<string>();
  const seenEmails = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const rowNumber = i + 2;
    const rawRow = rows[i];

    const sanitizedRow: Record<string, any> = {};
    for (const [key, value] of Object.entries(rawRow)) {
      sanitizedRow[key] = sanitizeFormulaInjection(value);
    }

    if (sanitizedRow.department) {
      sanitizedRow.department = normalizeDepartment(sanitizedRow.department);
    }

    if (!sanitizedRow.academicYear && sanitizedRow.cohort) {
      sanitizedRow.academicYear = deriveAcademicYearFromCohort(sanitizedRow.cohort);
    }

    const zodResult = csvRowSchema.safeParse(sanitizedRow);
    if (!zodResult.success) {
      const fieldErrors = zodResult.error.flatten().fieldErrors;
      const formattedErrors = Object.entries(fieldErrors).map(([field, msgs]) => `${field}: ${msgs?.join(", ")}`);
      rowValidationErrors.push({
        rowNumber,
        studentId: sanitizedRow.studentId,
        errors: formattedErrors,
      });
      continue;
    }

    const validData = zodResult.data;
    const stuIdKey = validData.studentId.toUpperCase();
    const emailKey = validData.email.toLowerCase();

    if (seenStudentIds.has(stuIdKey)) {
      rowValidationErrors.push({
        rowNumber,
        studentId: validData.studentId,
        errors: [`Duplicate student ID '${validData.studentId}' appears multiple times within this CSV file.`],
      });
      continue;
    }
    seenStudentIds.add(stuIdKey);

    if (seenEmails.has(emailKey)) {
      rowValidationErrors.push({
        rowNumber,
        studentId: validData.studentId,
        errors: [`Duplicate email address '${validData.email}' appears multiple times within this CSV file.`],
      });
      continue;
    }
    seenEmails.add(emailKey);

    // Initial deterministic risk scoring (rule-v2.0 authoritative)
    const riskResult = calculateStudentRisk({
      studentId: validData.studentId,
      institutionId: session.institutionId,
      firstName: validData.firstName,
      lastName: validData.lastName,
      currentGpa: validData.currentGpa ?? 7.0,
      currentCgpa: validData.currentCgpa ?? validData.currentGpa ?? 7.0,
      currentSgpa: validData.currentSgpa,
      attendanceRate: validData.attendanceRate ?? 85.0,
      assignmentSubmissionRate: validData.assignmentSubmissionRate ?? 85.0,
      lmsActivityHoursPerWeek: validData.lmsActivityHoursPerWeek ?? 4.0,
      semester: validData.semester,
      backlogCount: 0,
      courses: [],
    }, DEFAULT_RISK_CONFIG_V2);

    validatedRows.push({
      ...validData,
      currentRiskLevel: riskResult.riskClassification,
      currentRiskScore: riskResult.riskScore,
    });
  }

  if (rowValidationErrors.length > 0) {
    return NextResponse.json(
      {
        error: "Validation Failed",
        message: `Validation failed on ${rowValidationErrors.length} row(s). Import rejected without database modifications.`,
        details: rowValidationErrors,
      },
      { status: 422 }
    );
  }

  // Check collision against live Supabase records
  try {
    const supabase = getSupabaseClient();
    const { data: existingStudents, error: fetchErr } = await supabase
      .from("students")
      .select("student_id, email")
      .eq("institution_id", session.institutionId);

    if (fetchErr) throw new Error(fetchErr.message);

    const existingIdSet = new Set((existingStudents || []).map((s: any) => s.student_id.toUpperCase()));
    const existingEmailSet = new Set((existingStudents || []).map((s: any) => s.email.toLowerCase()));

    for (const r of validatedRows) {
      if (existingIdSet.has(r.studentId.toUpperCase())) {
        return NextResponse.json(
          { error: "Conflict", message: `Import blocked: Student ID '${r.studentId}' already exists in this institution. Import rejected without partial writes.` },
          { status: 409 }
        );
      }
      if (existingEmailSet.has(r.email.toLowerCase())) {
        return NextResponse.json(
          { error: "Conflict", message: `Import blocked: Email '${r.email}' already exists in this institution. Import rejected without partial writes.` },
          { status: 409 }
        );
      }
    }

    const studentRows = validatedRows.map((r: any) => {
      const effectiveCgpa = r.currentCgpa !== undefined ? r.currentCgpa : r.currentGpa;
      return {
        institution_id: session.institutionId,
        student_id: r.studentId.toUpperCase(),
        first_name: r.firstName,
        last_name: r.lastName,
        email: r.email.toLowerCase(),
        department: r.department,
        program: r.program || "B.Tech Computer Science and Engineering",
        cohort: r.cohort,
        academic_year: r.academicYear,
        specialization: r.specialization,
        semester: r.semester,
        status: r.status || "ENROLLED",
        current_gpa: effectiveCgpa,
        current_cgpa: effectiveCgpa,
        current_sgpa: r.currentSgpa,
        total_credits_earned: r.totalCreditsEarned ?? 0,
        total_credits_registered: r.totalCreditsRegistered ?? 0,
        academic_standing: r.academicStanding || "NOT_EVALUATED",
        attendance_rate: r.attendanceRate,
        assignment_submission_rate: r.assignmentSubmissionRate,
        lms_activity_hours_per_week: r.lmsActivityHoursPerWeek,
        current_risk_level: r.currentRiskLevel || "LOW",
        current_risk_score: r.currentRiskScore || 0,
        assigned_mentor_name: r.assignedMentorName,
        assigned_mentor_email: r.assignedMentorEmail,
        gpa_scale_version: "INDIAN_10_POINT_CBCS",
        last_assessment_date: new Date().toISOString(),
      };
    });

    const { error: insertErr } = await supabase.from("students").insert(studentRows);
    if (insertErr) throw new Error(insertErr.message);

    await recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "CSV_IMPORT_COMPLETED",
      resourceType: "STUDENT",
      details: {
        requestedCount: validatedRows.length,
        insertedCount: validatedRows.length,
      },
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({
      success: true,
      message: `Successfully imported ${validatedRows.length} student records into Supabase.`,
      insertedCount: validatedRows.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Database error", message: err?.message || "Failed to import student records." },
      { status: 500 }
    );
  }
}
