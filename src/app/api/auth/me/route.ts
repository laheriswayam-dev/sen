import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getServerSession(req);

  if (!session) {
    return NextResponse.json(
      { error: "Unauthenticated", message: "No active session found." },
      { status: 401 }
    );
  }

  return NextResponse.json({
    user: {
      userId: session.userId,
      email: session.email,
      name: session.name,
      role: session.role,
      department: session.department,
      institutionId: session.institutionId,
      assignedClassId: session.assignedClassId,
      assignedDivision: session.assignedDivision,
      assignedAcademicYear: session.assignedAcademicYear,
      assignedProgram: session.assignedProgram,
    },
  });
}
