import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { StudentService } from "@/lib/services/student-service";
import { recordAuditLog } from "@/lib/auth/audit";
import {
  updateStudentSchema,
  formatStudentApiError,
} from "@/lib/students/student-edit-utils";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/students/[id] - Retrieve single student profile
export async function GET(req: NextRequest, { params }: RouteParams) {
  const session = await getServerSession(req);
  const { id } = await params;

  if (!session || !session.institutionId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required to view student record." },
      { status: 401 }
    );
  }

  try {
    const student = await StudentService.getStudentById(id, session);
    if (!student) {
      // Check if student exists in institution to distinguish 404 from 403
      const existsInInst = await StudentService.getStudentInInstitution(id, session.institutionId);
      if (!existsInInst) {
        return NextResponse.json(
          { error: "Not Found", message: `Student '${id}' was not found in your institution.` },
          { status: 404 }
        );
      }
      return NextResponse.json(
        { error: "Forbidden", message: "You do not have permission to access this student record." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      isDemoData: false,
      student,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Database error", message: err?.message || "Failed to retrieve student record." },
      { status: 500 }
    );
  }
}

// PATCH /api/students/[id] - Update student record or reassign class
export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const session = await getServerSession(req);
  const { id } = await params;
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || undefined;

  if (!session || !session.institutionId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required to update student records." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parseResult = updateStudentSchema.safeParse(body);
  if (!parseResult.success) {
    const fieldErrors = parseResult.error.flatten().fieldErrors;
    const formatted = formatStudentApiError({ details: fieldErrors }, "Validation error");
    return NextResponse.json(
      {
        error: "Validation error",
        message: formatted.summary,
        details: fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parseResult.data;

  try {
    let updatedStudent;

    // If reassigning to a new class, use reassignClass with capacity enforcement
    if (data.classId) {
      const existing = await StudentService.getStudentById(id, session);
      if (existing && existing.classId !== data.classId) {
        await StudentService.reassignClass(id, data.classId, session);
      }
    }

    updatedStudent = await StudentService.updateStudent(id, data, session);

    await recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "STUDENT_UPDATED",
      resourceType: "STUDENT",
      resourceId: updatedStudent.studentId,
      details: {
        updatedFields: Object.keys(data),
      },
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({
      success: true,
      student: updatedStudent,
      message: "Student record updated successfully.",
    });
  } catch (err: any) {
    const statusCode = err?.statusCode || 500;
    return NextResponse.json(
      { error: "Update failed", message: err?.message || "Failed to update student record." },
      { status: statusCode }
    );
  }
}

// DELETE /api/students/[id] - Soft-delete / Archive student record
export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const session = await getServerSession(req);
  const { id } = await params;
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || undefined;

  if (!session || !session.institutionId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required to archive student records." },
      { status: 401 }
    );
  }

  try {
    const archivedStudent = await StudentService.archiveStudent(id, session);

    await recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "STUDENT_ARCHIVED",
      resourceType: "STUDENT",
      resourceId: archivedStudent.studentId,
      details: {
        studentId: archivedStudent.studentId,
        previousStatus: archivedStudent.status,
      },
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({
      success: true,
      message: `Student '${archivedStudent.studentId}' successfully archived.`,
    });
  } catch (err: any) {
    const statusCode = err?.statusCode || 500;
    return NextResponse.json(
      { error: "Archival failed", message: err?.message || "Failed to archive student record." },
      { status: statusCode }
    );
  }
}
