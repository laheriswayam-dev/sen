// src/app/api/attendance/summary/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get("studentId");
    const classId = searchParams.get("classId");

    if (!studentId && !classId) {
      return NextResponse.json(
        { error: "Either studentId or classId query parameter must be provided" },
        { status: 400 }
      );
    }

    if (studentId) {
      const summary = await SupabaseRepository.getStudentAttendanceSummary(studentId, session);
      if (!summary) {
        return NextResponse.json({ error: "Student not found" }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        type: "STUDENT",
        summary,
      });
    }

    if (classId) {
      const summary = await SupabaseRepository.getClassAttendanceSummary(classId, session);
      if (!summary) {
        return NextResponse.json({ error: "Class not found" }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        type: "CLASS",
        summary,
      });
    }
  } catch (err: any) {
    console.error("[GET /api/attendance/summary] Error:", err);
    const status = err.message?.startsWith("Forbidden") ? 403 : 500;
    return NextResponse.json(
      { error: err.message || "Failed to get attendance summary" },
      { status }
    );
  }
}

