import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { DEFAULT_INSTITUTION_POLICY, type IInstitutionPolicy } from "@/lib/academic/institution-policy";

export const dynamic = "force-dynamic";

const gradingPolicySchema = z.object({
  schemeId: z.string().trim().min(1).optional(),
  schemeName: z.string().trim().min(1).optional(),
  version: z.string().trim().optional(),
  maxGradePoint: z.number().min(4.0).max(10.0).optional(),
  minPassingGradePoint: z.number().min(0.0).max(10.0).optional(),
  passingMarksThreshold: z.number().min(20.0).max(60.0).optional(),
  includeFailInGpa: z.boolean().optional(),
  isDemoScheme: z.boolean().optional(),
  verified: z.boolean().optional(),
  verificationNotes: z.string().optional(),
});

const attendancePolicySchema = z.object({
  minAttendanceRate: z.number().min(40.0).max(100.0).optional(),
  criticalAttendanceRate: z.number().min(30.0).max(95.0).optional(),
  attendanceWatchRate: z.number().min(50.0).max(100.0).optional(),
  debarmentThreshold: z.number().min(40.0).max(90.0).optional(),
  condonationAllowed: z.boolean().optional(),
  condonationMinRate: z.number().min(30.0).max(90.0).optional(),
});

const backlogPolicySchema = z.object({
  maxActiveBacklogsWarning: z.number().min(0).max(10).optional(),
  maxActiveBacklogsProbation: z.number().min(1).max(20).optional(),
  maxReExamAttempts: z.number().min(1).max(10).optional(),
  backlogStandingRule: z.enum(["ANY_BACKLOG_WARNING", "THRESHOLD_BASED"]).optional(),
});

const updatePolicySchema = z.object({
  gradingPolicy: gradingPolicySchema.optional(),
  attendancePolicy: attendancePolicySchema.optional(),
  backlogPolicy: backlogPolicySchema.optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to view institutional policies." },
        { status: 401 }
      );
    }

    const config = await SupabaseRepository.getInstitutionConfig(session.institutionId);
    const policy: IInstitutionPolicy = (config as any)?.institutionPolicy || {
      ...DEFAULT_INSTITUTION_POLICY,
      institutionId: session.institutionId,
    };

    return NextResponse.json({
      isDemoData: false,
      institutionId: session.institutionId,
      policy,
      updatedAt: (config as any)?.updatedAt,
      updatedBy: (config as any)?.updatedBy,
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
        { error: "Unauthorized", message: "Authentication required to update institutional policies." },
        { status: 401 }
      );
    }

    // Only institution or super admins may update institutional policy
    if (session.role !== "INSTITUTION_ADMIN" && session.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Forbidden", message: "Only institutional administrators may configure academic policies." },
        { status: 403 }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON", message: "Malformed request payload" },
        { status: 400 }
      );
    }

    const parseResult = updatePolicySchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const existing = await SupabaseRepository.getInstitutionConfig(session.institutionId);
    const updatedConfig = await SupabaseRepository.upsertInstitutionConfig({
      institutionId: session.institutionId,
      activeAcademicTerm: existing?.activeAcademicTerm,
      riskThresholds: existing?.riskThresholds || {},
      institutionPolicy: parseResult.data,
      updatedBy: session.email,
    });

    await SupabaseRepository.recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "SYSTEM_CONFIG_CHANGED",
      resourceType: "SYSTEM_CONFIG",
      resourceId: session.institutionId,
      details: {
        updatedSections: Object.keys(parseResult.data),
      },
    });

    return NextResponse.json({
      success: true,
      isDemoData: false,
      institutionId: session.institutionId,
      policy: updatedConfig.institutionPolicy,
      message: "Institutional policy updated successfully.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Database error", message: err?.message },
      { status: 500 }
    );
  }
}
