// src/app/api/assignments/analytics/route.ts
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
    const classId = searchParams.get("classId") || undefined;
    const departmentCode = searchParams.get("departmentCode") || undefined;

    const analytics = await SupabaseRepository.getAssignmentAnalytics(
      { classId, departmentCode },
      session
    );

    return NextResponse.json({
      success: true,
      analytics,
    });
  } catch (err: any) {
    console.error("[GET /api/assignments/analytics] Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to get assignment analytics" },
      { status: 500 }
    );
  }
}

