import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { StudentService } from "@/lib/services/student-service";
import { recordAuditLog } from "@/lib/auth/audit";
import { cohortValidationSchema } from "@/lib/academic/cohort-validator";

export const dynamic = "force-dynamic";

const studentQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(1000).default(10),
  search: z.string().trim().max(150).optional(),
  department: z.string().trim().max(100).optional(),
  academicYear: z.enum(["ALL", "FY", "SY", "TY", "LY", "Final Year"]).default("ALL"),
  division: z.enum(["ALL", "1", "2", "A", "B", "C", "D", "E"]).default("ALL"),
  classId: z.string().trim().optional(),
  class: z.string().trim().optional(),
  academicTerm: z.string().trim().optional(),
  cohort: z.string().trim().optional(),
  semester: z.coerce.number().int().min(1).max(16).optional(),
  status: z.enum(["ALL", "ENROLLED", "ON_LEAVE", "WITHDRAWN", "GRADUATED", "ARCHIVED"]).default("ENROLLED"),
  riskLevel: z.enum(["ALL", "CRITICAL", "MODERATE", "LOW"]).default("ALL"),
  sortBy: z.enum(["riskScore", "currentGpa", "currentCgpa", "currentSgpa", "attendanceRate", "lastName", "studentId"]).default("riskScore"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

const createStudentSchema = z.object({
  studentId: z.string().trim().min(1, "Student identifier is required").max(32).toUpperCase(),
  firstName: z.string().trim().min(1, "First name is required").max(60),
  lastName: z.string().trim().min(1, "Last name is required").max(60),
  email: z.string().trim().email("Invalid email format").toLowerCase(),
  department: z.string().trim().min(1, "Department is required"),
  cohort: cohortValidationSchema,
  semester: z.coerce.number().int().min(1, "Semester must be >= 1").max(16, "Semester must be <= 16"),
  status: z.enum(["ENROLLED", "ON_LEAVE", "WITHDRAWN", "GRADUATED"]).default("ENROLLED"),
  academicYear: z.enum(["FY", "SY", "TY", "LY", "Final Year"]).optional(),
  division: z.enum(["1", "2", "A", "B", "C", "D", "E"]).default("1"),
  classId: z.string().trim().optional(),
  specialization: z.string().trim().optional(),
  program: z.string().trim().default("B.Tech Computer Science and Engineering"),
  currentGpa: z.coerce.number().min(0.0).max(10.0).optional(),
  currentCgpa: z.coerce.number().min(0.0).max(10.0).optional(),
  currentSgpa: z.coerce.number().min(0.0).max(10.0).optional(),
  totalCreditsEarned: z.coerce.number().min(0.0).optional(),
  totalCreditsRegistered: z.coerce.number().min(0.0).optional(),
  academicStanding: z.enum(["GOOD_STANDING", "ACADEMIC_WARNING", "ACADEMIC_PROBATION", "NOT_EVALUATED"]).optional(),
  attendanceRate: z.coerce.number().min(0.0).max(100.0).default(100.0),
  assignmentSubmissionRate: z.coerce.number().min(0.0).max(100.0).default(100.0),
  lmsActivityHoursPerWeek: z.coerce.number().min(0.0).default(0.0),
  assignedMentorName: z.string().trim().optional(),
  assignedMentorEmail: z.string().trim().email("Invalid mentor email").toLowerCase().optional().or(z.literal("")),
});

export async function GET(req: NextRequest) {
  const session = await getServerSession(req);

  if (!session || !session.institutionId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required to view student records." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const queryParams: Record<string, string> = {};
  searchParams.forEach((val, key) => {
    queryParams[key] = val;
  });

  const parseResult = studentQuerySchema.safeParse(queryParams);
  if (!parseResult.success) {
    return NextResponse.json(
      {
        error: "Invalid query parameters",
        details: parseResult.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const {
    page,
    limit,
    search,
    department,
    academicYear,
    division,
    classId: rawClassId,
    class: classAlias,
    status,
    riskLevel,
    sortBy,
    sortOrder,
  } = parseResult.data;

  const classId = rawClassId || classAlias;

  try {
    const result = await StudentService.listStudents(
      {
        page,
        limit,
        search,
        department,
        academicYear,
        division,
        classId,
        status,
        riskLevel,
        sortBy,
        sortOrder,
      },
      session
    );

    return NextResponse.json({
      isDemoData: false,
      data: result.data,
      pagination: result.pagination,
    });
  } catch (err: any) {
    const statusCode = err?.statusCode || 500;
    return NextResponse.json(
      { error: "Database error", message: err?.message || "Failed to retrieve student directory." },
      { status: statusCode }
    );
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || undefined;

  if (!session || !session.institutionId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required to create student records." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parseResult = createStudentSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { error: "Validation error", details: parseResult.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const newStudent = await StudentService.createStudent(parseResult.data, session);

    await recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "STUDENT_CREATED",
      resourceType: "STUDENT",
      resourceId: newStudent.studentId,
      details: {
        studentId: newStudent.studentId,
        department: newStudent.department,
        classId: newStudent.classId,
      },
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json(
      {
        success: true,
        student: newStudent,
        message: "Student record created successfully.",
      },
      { status: 201 }
    );
  } catch (err: any) {
    const statusCode = err?.statusCode || (err?.message?.includes("already exists") ? 409 : 500);
    return NextResponse.json(
      { error: "Failed to create student", message: err?.message || "An unexpected error occurred." },
      { status: statusCode }
    );
  }
}
