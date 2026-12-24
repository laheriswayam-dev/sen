import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { AcademicRecordService } from "@/lib/services/academic-record-service";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/students/[id]/academic-records - Retrieve coursework history & credit calculations for a student
export async function GET(req: NextRequest, { params }: RouteParams) {
  const session = await getServerSession(req);
  const { id } = await params;

  if (!session || !session.institutionId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required to view academic records." },
      { status: 401 }
    );
  }

  if (!hasPermission(session.role, "academic_records:view")) {
    return NextResponse.json(
      { error: "Forbidden", message: "You do not have permission to view academic records." },
      { status: 403 }
    );
  }

  try {
    const result = await AcademicRecordService.listRecordsByStudent(id, session);

    return NextResponse.json({
      isDemoData: false,
      studentId: result.studentId,
      academicStanding: result.academicStanding,
      records: result.records,
      calculatedAcademicSummary: result.calculatedAcademicSummary,
    });
  } catch (err: any) {
    const statusCode = err?.statusCode || 500;
    return NextResponse.json(
      { error: "Failed to retrieve records", message: err?.message || "An unexpected error occurred." },
      { status: statusCode }
    );
  }
}
