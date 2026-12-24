import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { invalidateTenantCache } from "@/lib/cache/tenant-cache";

export const dynamic = "force-dynamic";

const thresholdSchema = z.object({
  minAttendanceRate: z.coerce.number().min(40.0).max(100.0).default(75.0),
  criticalAttendanceRate: z.coerce.number().min(30.0).max(95.0).default(70.0),
  attendanceWatchRate: z.coerce.number().min(50.0).max(100.0).default(80.0),
  midtermPassMark: z.coerce.number().min(30.0).max(80.0).default(50.0),
  minAssignmentCompletionRate: z.coerce.number().min(40.0).max(100.0).default(75.0),
  criticalAssignmentCompletionRate: z.coerce.number().min(20.0).max(90.0).default(60.0),
  assignmentWatchRate: z.coerce.number().min(50.0).max(100.0).default(85.0),
  minCgpaWarning: z.coerce.number().min(3.0).max(9.0).default(6.25),
  criticalCgpa: z.coerce.number().min(2.0).max(8.0).default(5.0),
  cgpaWatch: z.coerce.number().min(4.0).max(9.5).default(7.0),
  applyRecalculation: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to view institutional thresholds." },
        { status: 401 }
      );
    }

    const config = await SupabaseRepository.getInstitutionConfig(session.institutionId);

    const rawThresholds = config?.riskThresholds || {};
    const normalizedThresholds = {
      minAttendanceRate: rawThresholds.minAttendanceRate ?? rawThresholds.attendanceModerateThreshold ?? 75.0,
      criticalAttendanceRate: rawThresholds.criticalAttendanceRate ?? rawThresholds.attendanceCriticalThreshold ?? 70.0,
      attendanceWatchRate: rawThresholds.attendanceWatchRate ?? 80.0,
      midtermPassMark: rawThresholds.midtermPassMark ?? rawThresholds.midtermPassingScore ?? 50.0,
      minAssignmentCompletionRate: rawThresholds.minAssignmentCompletionRate ?? 75.0,
      criticalAssignmentCompletionRate: rawThresholds.criticalAssignmentCompletionRate ?? rawThresholds.assignmentWarningThreshold ?? 60.0,
      assignmentWatchRate: rawThresholds.assignmentWatchRate ?? 85.0,
      minCgpaWarning: rawThresholds.minCgpaWarning ?? rawThresholds.cgpaModerateThreshold ?? 6.25,
      criticalCgpa: rawThresholds.criticalCgpa ?? rawThresholds.cgpaCriticalThreshold ?? 5.0,
      cgpaWatch: rawThresholds.cgpaWatch ?? 7.0,
      attendanceCriticalThreshold: rawThresholds.attendanceCriticalThreshold ?? rawThresholds.criticalAttendanceRate ?? 70.0,
      attendanceModerateThreshold: rawThresholds.attendanceModerateThreshold ?? rawThresholds.minAttendanceRate ?? 75.0,
      cgpaCriticalThreshold: rawThresholds.cgpaCriticalThreshold ?? rawThresholds.criticalCgpa ?? 5.0,
      cgpaModerateThreshold: rawThresholds.cgpaModerateThreshold ?? rawThresholds.minCgpaWarning ?? 6.25,
      midtermPassingScore: rawThresholds.midtermPassingScore ?? rawThresholds.midtermPassMark ?? 40.0,
      assignmentWarningThreshold: rawThresholds.assignmentWarningThreshold ?? rawThresholds.criticalAssignmentCompletionRate ?? 60.0,
      lmsActivityWarningThreshold: rawThresholds.lmsActivityWarningThreshold ?? 4.0,
    };

    return NextResponse.json({
      isDemoData: false,
      institutionId: config?.institutionId || session.institutionId,
      riskThresholds: normalizedThresholds,
      updatedAt: config?.updatedAt,
      updatedBy: config?.updatedBy,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Database error", message: err?.message },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to update institutional thresholds." },
        { status: 401 }
      );
    }

    if (
      session.role !== "SUPER_ADMIN" &&
      session.role !== "INSTITUTION_ADMIN" &&
      session.role !== "DEPARTMENT_HEAD" &&
      session.role !== "FACULTY_MEMBER" &&
      session.role !== "FACULTY_MENTOR"
    ) {
      return NextResponse.json(
        { error: "Forbidden", message: "Your role is not authorized to modify risk thresholds." },
        { status: 403 }
      );
    }

    let body: unknown = {};
    try {
      const text = await req.text();
      if (text) body = JSON.parse(text);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parseResult = thresholdSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { applyRecalculation, ...newThresholds } = parseResult.data;

    if (newThresholds.criticalAttendanceRate > newThresholds.minAttendanceRate) {
      return NextResponse.json(
        {
          error: "Validation error",
          message: "Critical attendance threshold cannot exceed minimum standard attendance.",
        },
        { status: 400 }
      );
    }

    if (newThresholds.criticalAssignmentCompletionRate > newThresholds.minAssignmentCompletionRate) {
      return NextResponse.json(
        {
          error: "Validation error",
          message: "Critical assignment completion threshold cannot exceed minimum standard rate.",
        },
        { status: 400 }
      );
    }

    if (newThresholds.criticalCgpa > newThresholds.minCgpaWarning) {
      return NextResponse.json(
        {
          error: "Validation error",
          message: "Critical CGPA threshold cannot exceed academic warning CGPA.",
        },
        { status: 400 }
      );
    }

    const existing = await SupabaseRepository.getInstitutionConfig(session.institutionId);
    const updatedConfig = await SupabaseRepository.upsertInstitutionConfig({
      institutionId: session.institutionId,
      activeAcademicTerm: existing?.activeAcademicTerm,
      riskThresholds: newThresholds,
      institutionPolicy: existing?.institutionPolicy,
      updatedBy: session.email,
    });

    invalidateTenantCache(session.institutionId);

    await SupabaseRepository.recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "RISK_THRESHOLDS_UPDATED",
      resourceType: "SYSTEM_CONFIG",
      resourceId: session.institutionId,
      details: {
        newThresholds,
        recalculated: applyRecalculation,
      },
    });

    return NextResponse.json({
      success: true,
      isDemoData: false,
      institutionId: session.institutionId,
      riskThresholds: updatedConfig.riskThresholds,
      message: "Risk thresholds updated successfully.",
      recalculated: applyRecalculation,
      recalculatedCount: 0,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Database error", message: err?.message },
      { status: 500 }
    );
  }
}
