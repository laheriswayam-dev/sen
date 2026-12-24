import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/auth/audit";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { isCanonicalDepartmentMatch } from "@/lib/search/search-normalizer";

export const dynamic = "force-dynamic";

const assignTeacherSchema = z.object({
  action: z.literal("ASSIGN_TEACHER"),
  classId: z.string().trim().min(1, "Class ID is required"),
  teacherId: z.string().trim().min(1, "Teacher identifier is required"),
});

const createClassSchema = z.object({
  action: z.literal("CREATE_CLASS").default("CREATE_CLASS"),
  programCode: z.string().trim().min(1, "Program code is required"),
  academicYear: z.enum(["FY", "SY", "TY", "LY", "Final Year"]),
  division: z.enum(["1", "2", "A", "B", "C", "D", "E"]),
  primaryTeacherId: z.string().trim().optional(),
});

const requestSchema = z.discriminatedUnion("action", [
  assignTeacherSchema,
  createClassSchema,
]);

// GET /api/classes - List all classes for caller's institution
export async function GET(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    let classes = await SupabaseRepository.listClasses(session.institutionId);

    // If caller is Faculty Member, restrict to assigned class if assigned
    if (session.role === "FACULTY_MEMBER" && session.assignedClassId) {
      classes = classes.filter(
        (c) => c.classCode === session.assignedClassId || c.id === session.assignedClassId
      );
    } else if (session.role === "DEPARTMENT_HEAD" && session.department) {
      classes = classes.filter((c) =>
        isCanonicalDepartmentMatch(c.departmentCode, session.department)
      );
    }

    return NextResponse.json({
      isDemoData: false,
      classes,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Database error", message: err?.message || "Failed to list classes." },
      { status: 500 }
    );
  }
}

// POST /api/classes - Admin workflow to create class or assign/reassign class teacher
export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || undefined;

  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Only institution administrators, super administrators, or department heads can manage class assignments
  const isAdmin = session.role === "SUPER_ADMIN" || session.role === "INSTITUTION_ADMIN";
  const isHod = session.role === "DEPARTMENT_HEAD";
  if (!isAdmin && !isHod) {
    return NextResponse.json(
      { error: "Forbidden", message: "Only administrators or department heads can configure class teacher assignments." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parseResult = requestSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { error: "Validation error", details: parseResult.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (parseResult.data.action === "CREATE_CLASS" && !isAdmin) {
    return NextResponse.json(
      { error: "Forbidden", message: "Only institution administrators can create new class divisions." },
      { status: 403 }
    );
  }

  try {
    if (parseResult.data.action === "ASSIGN_TEACHER") {
      const { classId, teacherId } = parseResult.data;

      // Execute atomic assignment via SupabaseRepository and PostgreSQL RPC
      const result = await SupabaseRepository.assignFacultyToClass(
        classId,
        teacherId,
        session.institutionId
      );

      await recordAuditLog({
        institutionId: session.institutionId,
        actorId: session.userId,
        actorEmail: session.email,
        actorRole: session.role,
        action: "FACULTY_ASSIGNED_TO_CLASS",
        resourceType: "CLASS",
        resourceId: classId,
        details: {
          classId,
          assignedFacultyId: teacherId,
        },
        ipAddress: ip,
        userAgent,
      });

      return NextResponse.json({
        success: true,
        message: "Faculty assigned to class successfully.",
        class: result,
      });
    }

    if (parseResult.data.action === "CREATE_CLASS") {
      const { programCode, academicYear, division, primaryTeacherId } = parseResult.data;

      const created = await SupabaseRepository.createClass({
        institutionId: session.institutionId,
        programCode,
        academicYear,
        division,
        capacity: 40,
        primaryTeacherId,
      });

      await recordAuditLog({
        institutionId: session.institutionId,
        actorId: session.userId,
        actorEmail: session.email,
        actorRole: session.role,
        action: "CLASS_CREATED",
        resourceType: "CLASS",
        resourceId: created.id,
        details: {
          programCode,
          academicYear,
          division,
        },
        ipAddress: ip,
        userAgent,
      });

      return NextResponse.json({
        success: true,
        message: "Class division created successfully.",
        class: created,
      }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    const statusCode = err?.message?.includes("not found") ? 404 : err?.message?.includes("already") ? 409 : 500;
    return NextResponse.json(
      { error: "Operation failed", message: err?.message || "Failed to complete class operation." },
      { status: statusCode }
    );
  }
}
