// src/app/api/attendance/sessions/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

const createSessionSchema = z.object({
  classId: z.string().trim().min(1, "Class identifier is required"),
  courseCode: z.string().trim().min(1, "Course code is required"),
  courseName: z.string().trim().min(1, "Course name is required"),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "sessionDate must be in YYYY-MM-DD format"),
  lectureNumber: z.number().int().min(1).max(12),
  topic: z.string().trim().optional(),
  conductedByEmail: z.string().email().optional(),
  conductedByName: z.string().trim().optional(),
  records: z.array(
    z.object({
      studentId: z.string().trim().min(1, "Student ID is required"),
      studentRef: z.string().trim().optional(),
      status: z.enum(["PRESENT", "ABSENT"]),
      notes: z.string().trim().optional(),
    })
  ).min(1, "At least one student record must be marked"),
});

export async function GET(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const classId = searchParams.get("classId") || undefined;
    const courseCode = searchParams.get("courseCode") || undefined;
    const startDate = searchParams.get("startDate") || undefined;
    const endDate = searchParams.get("endDate") || undefined;
    const status = searchParams.get("status") || undefined;

    const sessions = await SupabaseRepository.listAttendanceSessions(
      { classId, courseCode, startDate, endDate, status },
      session
    );

    return NextResponse.json({
      success: true,
      count: sessions.length,
      sessions,
    });
  } catch (err: any) {
    console.error("[GET /api/attendance/sessions] Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to list attendance sessions" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Only FACULTY_MEMBER, DEPARTMENT_HEAD, or INSTITUTION_ADMIN can mark attendance
  const allowedRoles = ["FACULTY_MEMBER", "DEPARTMENT_HEAD", "INSTITUTION_ADMIN"];
  if (!allowedRoles.includes(session.role)) {
    return NextResponse.json(
      { error: "Forbidden: You lack permission to create attendance sessions" },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parseResult = createSessionSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Invalid request payload",
          details: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const payload = parseResult.data;
    const result = await SupabaseRepository.createAttendanceSession(
      {
        institutionId: session.institutionId,
        classId: payload.classId,
        courseCode: payload.courseCode,
        courseName: payload.courseName,
        sessionDate: payload.sessionDate,
        lectureNumber: payload.lectureNumber,
        topic: payload.topic,
        conductedByEmail: payload.conductedByEmail,
        conductedByName: payload.conductedByName,
        records: payload.records,
      },
      session
    );

    return NextResponse.json(
      {
        success: true,
        message: "Attendance session recorded successfully",
        session: result.session,
        recordsCreated: result.recordsCreated,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("[POST /api/attendance/sessions] Error:", err);
    const status = err.message?.startsWith("Forbidden") ? 403 : err.message?.startsWith("Duplicate") ? 409 : 500;
    return NextResponse.json(
      { error: err.message || "Failed to create attendance session" },
      { status }
    );
  }
}

