import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/auth/audit";
import { AcademicRecordService } from "@/lib/services/academic-record-service";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

const createAcademicRecordSchema = z.object({
  studentId: z.string().trim().min(1, "Student ID is required").toUpperCase(),
  academicTerm: z.string().trim().min(1, "Academic term is required"),
  semester: z.coerce.number().min(1).max(16).optional(),
  academicYear: z.enum(["FY", "SY", "TY", "Final Year"]).optional(),
  courseCode: z.string().trim().min(1, "Course code is required").toUpperCase(),
  courseName: z.string().trim().min(1, "Course name is required"),
  credits: z.coerce.number().min(1, "Credits must be >= 1").max(16, "Credits must be <= 16"),
  attendancePercentage: z.coerce.number().min(0.0, "Attendance cannot be negative").max(100.0, "Attendance cannot exceed 100%"),
  midtermScore: z.coerce.number().min(0.0).max(100.0).optional().nullable(),
  endSemScore: z.coerce.number().min(0.0).max(100.0).optional().nullable(),
  totalMarks: z.coerce.number().min(0.0).max(100.0).optional().nullable(),
  letterGrade: z.string().trim().toUpperCase().optional().nullable(),
  gradePoint: z.coerce.number().min(0.0).max(10.0).optional().nullable(),
  resultStatus: z.enum(["PASS", "FAIL", "INCOMPLETE", "AUDIT", "ABSENT", "WITHDRAWN", "IN_PROGRESS"]).optional(),
  assessmentType: z.enum(["INTERNAL_ONLY", "FINAL_SEMESTER", "CONTINUOUS_EVALUATION"]).optional(),
  assignmentsCompleted: z.coerce.number().int().min(0, "Assignments completed must be >= 0").default(0),
  totalAssignments: z.coerce.number().int().min(0, "Total assignments must be >= 0").default(0),
  assignmentSubmissionRate: z.coerce.number().min(0.0).max(100.0).optional(),
  lmsActivityHoursPerWeek: z.coerce.number().min(0.0).default(0.0),
  attemptNumber: z.coerce.number().int().min(1).default(1),
  isBacklog: z.boolean().optional(),
  reExamStatus: z.enum(["ELIGIBLE", "REGISTERED", "PASSED", "FAILED", "NOT_APPLICABLE"]).optional(),
  estimatedGrade: z.string().trim().optional(),
  finalGrade: z.string().trim().optional(),
  isCurrentTerm: z.boolean().default(true),
}).refine(
  (data) => data.assignmentsCompleted <= data.totalAssignments,
  {
    message: "Completed assignments cannot exceed total assignments",
    path: ["assignmentsCompleted"],
  }
);

const patchAcademicRecordSchema = z.object({
  id: z.string().trim().min(1, "Record ID is required"),
  attendancePercentage: z.coerce.number().min(0.0).max(100.0).optional(),
  midtermScore: z.coerce.number().min(0.0).max(100.0).optional().nullable(),
  endSemScore: z.coerce.number().min(0.0).max(100.0).optional().nullable(),
  totalMarks: z.coerce.number().min(0.0).max(100.0).optional().nullable(),
  letterGrade: z.string().trim().toUpperCase().optional().nullable(),
  gradePoint: z.coerce.number().min(0.0).max(10.0).optional().nullable(),
  resultStatus: z.enum(["PASS", "FAIL", "INCOMPLETE", "AUDIT", "ABSENT", "WITHDRAWN", "IN_PROGRESS"]).optional(),
  assignmentsCompleted: z.coerce.number().int().min(0).optional(),
  totalAssignments: z.coerce.number().int().min(0).optional(),
  assignmentSubmissionRate: z.coerce.number().min(0.0).max(100.0).optional(),
  lmsActivityHoursPerWeek: z.coerce.number().min(0.0).optional(),
});

// GET /api/academic-records - List academic records for authorized scope
export async function GET(req: NextRequest) {
  const session = await getServerSession(req);

  if (!session || !session.institutionId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required." },
      { status: 401 }
    );
  }

  if (!hasPermission(session.role, "academic_records:view")) {
    return NextResponse.json(
      { error: "Forbidden", message: "You do not have permission to view academic records." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const term = searchParams.get("term") || undefined;
  const courseCode = searchParams.get("courseCode") || undefined;
  const studentId = searchParams.get("studentId") || undefined;
  const semester = searchParams.get("semester") ? Number(searchParams.get("semester")) : undefined;

  try {
    let allowedStudentIds: string[] | undefined = undefined;

    // Faculty members and Department Heads: Resolve allowed student IDs based on role scope
    if (session.role === "FACULTY_MEMBER" || session.role === "DEPARTMENT_HEAD" || session.role === "MENTOR") {
      const scopedStudents = await SupabaseRepository.listStudents({ limit: 2000 }, session);
      allowedStudentIds = (scopedStudents.data || []).map((s: any) => s.studentId);

      // If specific student requested, verify it is inside allowed scope
      if (studentId) {
        if (!allowedStudentIds.includes(studentId.toUpperCase())) {
          return NextResponse.json({
            isDemoData: false,
            records: [],
            total: 0,
          });
        }
        allowedStudentIds = [studentId.toUpperCase()];
      }
    } else if (studentId) {
      allowedStudentIds = [studentId.toUpperCase()];
    }

    const records = await SupabaseRepository.listAcademicRecords({
      institutionId: session.institutionId,
      studentIds: allowedStudentIds,
      courseCode,
      academicTerm: term,
      semester,
    });

    return NextResponse.json({
      isDemoData: false,
      records,
      total: records.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Database error", message: err?.message || "Failed to retrieve academic records." },
      { status: 500 }
    );
  }
}

// POST /api/academic-records - Create new academic record
export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || undefined;

  if (!session || !session.institutionId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required to create academic records." },
      { status: 401 }
    );
  }

  if (!hasPermission(session.role, "academic_records:create")) {
    return NextResponse.json(
      { error: "Forbidden", message: "You do not have permission to create academic records." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parseResult = createAcademicRecordSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { error: "Validation error", details: parseResult.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const newRecord = await AcademicRecordService.createRecord(parseResult.data, session);

    await recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "ACADEMIC_RECORD_CREATED",
      resourceType: "ACADEMIC_RECORD",
      resourceId: newRecord.id,
      details: {
        studentId: newRecord.studentId,
        courseCode: newRecord.courseCode,
        academicTerm: newRecord.academicTerm,
      },
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json(
      {
        success: true,
        record: newRecord,
        message: "Academic record created successfully.",
      },
      { status: 201 }
    );
  } catch (err: any) {
    const statusCode = err?.statusCode || 500;
    return NextResponse.json(
      { error: "Failed to create academic record", message: err?.message || "An unexpected error occurred." },
      { status: statusCode }
    );
  }
}

// PATCH /api/academic-records - Update existing academic record
export async function PATCH(req: NextRequest) {
  const session = await getServerSession(req);
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || undefined;

  if (!session || !session.institutionId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required to update academic records." },
      { status: 401 }
    );
  }

  if (!hasPermission(session.role, "academic_records:create")) {
    return NextResponse.json(
      { error: "Forbidden", message: "You do not have permission to update academic records." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parseResult = patchAcademicRecordSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { error: "Validation error", details: parseResult.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { id, ...updates } = parseResult.data;

  try {
    const updatedRecord = await AcademicRecordService.updateRecord(id, updates, session);

    await recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "ACADEMIC_RECORD_UPDATED",
      resourceType: "ACADEMIC_RECORD",
      resourceId: updatedRecord.id,
      details: {
        recordId: id,
        studentId: updatedRecord.studentId,
        updatedFields: Object.keys(updates),
      },
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({
      success: true,
      record: updatedRecord,
      message: "Academic record updated successfully.",
    });
  } catch (err: any) {
    const statusCode = err?.statusCode || 500;
    return NextResponse.json(
      { error: "Failed to update academic record", message: err?.message || "An unexpected error occurred." },
      { status: statusCode }
    );
  }
}
