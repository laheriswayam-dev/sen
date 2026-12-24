import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { InterventionService } from "@/lib/services/intervention-service";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { invalidateTenantCache } from "@/lib/cache/tenant-cache";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  status: z.string().optional(),
  priority: z.string().optional(),
  type: z.string().optional(),
  studentId: z.string().optional(),
  ownerEmail: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(50).default(10),
});

const createInterventionSchema = z.object({
  studentId: z.string().trim().min(1, "Student ID is required").toUpperCase(),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
  interventionType: z.enum([
    "ACADEMIC_TUTORING",
    "ATTENDANCE_COUNSELING",
    "WELLNESS_CHECK",
    "ADVISING_SESSION",
  ]),
  priority: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
  sessionDate: z.string().or(z.date()).optional(),
  dueDate: z.string().or(z.date()).optional(),
  assignedStaffEmail: z.string().trim().email().optional(),
  assignedStaffName: z.string().trim().optional(),
  notes: z.string().trim().min(5, "Session notes must be at least 5 characters").max(5000),
  actionItems: z.array(z.string().trim()).default([]),
  nextFollowUpDate: z.string().or(z.date()).optional(),
  linkedRiskScore: z.number().min(0).max(100).optional(),
  linkedRiskLevel: z.string().optional(),
  triggerReason: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to view interventions." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const parseResult = querySchema.safeParse(Object.fromEntries(searchParams));
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Invalid query parameters", details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const result = await InterventionService.listInterventions(parseResult.data, session);
    return NextResponse.json(result);
  } catch (err: any) {
    const statusCode = err?.statusCode || 500;
    return NextResponse.json(
      { error: "Failed to list interventions", message: err?.message },
      { status: statusCode }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to create an intervention." },
        { status: 401 }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parseResult = createInterventionSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const intervention = await InterventionService.createIntervention(parseResult.data, session);

    invalidateTenantCache(session.institutionId);

    // Audit logging via SupabaseRepository
    await SupabaseRepository.recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "INTERVENTION_CREATED",
      resourceType: "INTERVENTION",
      resourceId: intervention.id,
      details: {
        studentId: intervention.studentId,
        title: intervention.title,
        interventionType: intervention.interventionType,
        priority: intervention.priority,
      },
    });

    return NextResponse.json(
      {
        success: true,
        isDemoData: false,
        intervention,
        message: "Intervention recorded successfully.",
      },
      { status: 201 }
    );
  } catch (err: any) {
    const statusCode = err?.statusCode || 500;
    return NextResponse.json(
      { error: "Failed to create intervention", message: err?.message },
      { status: statusCode }
    );
  }
}
