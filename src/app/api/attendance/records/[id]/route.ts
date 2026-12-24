// src/app/api/attendance/records/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

const correctRecordSchema = z.object({
  status: z.enum(["PRESENT", "ABSENT"]),
  notes: z.string().trim().optional(),
  reason: z.string().trim().min(5, "A specific correction reason (at least 5 characters) is mandatory"),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(
  req: NextRequest,
  { params }: RouteParams
) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allowedRoles = ["FACULTY_MEMBER", "DEPARTMENT_HEAD", "INSTITUTION_ADMIN"];
  if (!allowedRoles.includes(session.role)) {
    return NextResponse.json(
      { error: "Forbidden: You lack permission to modify attendance records" },
      { status: 403 }
    );
  }

  try {
    const { id: recordId } = await params;
    const body = await req.json();
    const parseResult = correctRecordSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Invalid request payload",
          details: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { status, notes, reason } = parseResult.data;
    const updated = await SupabaseRepository.correctAttendanceRecord(
      recordId,
      { status, notes, reason },
      session
    );

    return NextResponse.json({
      success: true,
      message: "Attendance record corrected successfully",
      record: updated,
    });
  } catch (err: any) {
    console.error("[PATCH /api/attendance/records/[id]] Error:", err);
    const code = err.message?.startsWith("Forbidden") ? 403 : err.message?.includes("not found") ? 404 : 500;
    return NextResponse.json(
      { error: err.message || "Failed to correct attendance record" },
      { status: code }
    );
  }
}
