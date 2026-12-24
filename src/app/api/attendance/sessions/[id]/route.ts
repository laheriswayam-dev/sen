// src/app/api/attendance/sessions/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { getSupabaseClient } from "@/lib/db/supabase";
import { recordAuditLog } from "@/lib/auth/audit";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(
  req: NextRequest,
  { params }: RouteParams
) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: sessionId } = await params;
    const sessionDetails = await SupabaseRepository.getAttendanceSessionById(sessionId, session);

    if (!sessionDetails) {
      return NextResponse.json({ error: "Attendance session not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      session: sessionDetails.session,
      records: sessionDetails.records,
    });
  } catch (err: any) {
    console.error("[GET /api/attendance/sessions/[id]] Error:", err);
    const status = err.message?.startsWith("Forbidden") ? 403 : 500;
    return NextResponse.json(
      { error: err.message || "Failed to get attendance session" },
      { status }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: RouteParams
) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Only FACULTY_MEMBER, DEPARTMENT_HEAD, or INSTITUTION_ADMIN
  const allowedRoles = ["FACULTY_MEMBER", "DEPARTMENT_HEAD", "INSTITUTION_ADMIN"];
  if (!allowedRoles.includes(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { id: sessionId } = await params;
    const body = await req.json();
    const supabase = getSupabaseClient();

    // Verify session exists and RBAC
    const existing = await SupabaseRepository.getAttendanceSessionById(sessionId, session);
    if (!existing) {
      return NextResponse.json({ error: "Attendance session not found" }, { status: 404 });
    }

    const updates: Record<string, any> = {};
    if (body.topic !== undefined) updates.topic = body.topic;
    if (body.sessionStatus !== undefined) {
      if (!["SCHEDULED", "IN_PROGRESS", "FINALIZED", "CANCELLED"].includes(body.sessionStatus)) {
        return NextResponse.json({ error: "Invalid sessionStatus" }, { status: 400 });
      }
      updates.session_status = body.sessionStatus;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No fields provided to update" }, { status: 400 });
    }

    updates.updated_at = new Date().toISOString();

    const { data: updated, error } = await supabase
      .from("attendance_sessions")
      .update(updates)
      .eq("id", sessionId)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update session: ${error.message}`);
    }

    await recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: body.sessionStatus === "CANCELLED" ? "ATTENDANCE_SESSION_CANCELLED" : "ATTENDANCE_SESSION_UPDATED",
      resourceType: "ATTENDANCE_SESSION",
      resourceId: sessionId,
      details: {
        updates,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Attendance session updated successfully",
      session: updated,
    });
  } catch (err: any) {
    console.error("[PATCH /api/attendance/sessions/[id]] Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to update attendance session" },
      { status: 500 }
    );
  }
}
