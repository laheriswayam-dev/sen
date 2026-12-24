// src/app/api/faculty/route.ts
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
    const departmentCode = searchParams.get("departmentCode") || undefined;
    const status = searchParams.get("status") || undefined;

    const faculty = await SupabaseRepository.listFacultyProfiles({
      departmentCode,
      status,
    });

    return NextResponse.json({
      success: true,
      count: faculty.length,
      faculty,
    });
  } catch (err: any) {
    console.error("[GET /api/faculty] Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to list faculty profiles" },
      { status: 500 }
    );
  }
}

