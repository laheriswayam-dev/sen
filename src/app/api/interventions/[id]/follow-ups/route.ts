import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { InterventionService } from "@/lib/services/intervention-service";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { invalidateTenantCache } from "@/lib/cache/tenant-cache";

export const dynamic = "force-dynamic";

const followUpSchema = z.object({
  actionTaken: z.string().trim().min(3, "Action taken must be at least 3 characters").max(2000),
  observations: z.string().trim().min(3, "Observations must be at least 3 characters").max(3000),
  outcome: z.string().trim().max(2000).optional(),
  nextSteps: z.string().trim().max(2000).optional(),
  nextFollowUpDate: z.string().or(z.date()).optional().nullable(),
  updateStatusTo: z
    .enum(["IN_PROGRESS", "FOLLOW_UP_REQUIRED", "RESOLVED", "COMPLETED"])
    .optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to add follow-up notes." },
        { status: 401 }
      );
    }

    const { id } = await params;

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parseResult = followUpSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parseResult.data;

    // Delegates to InterventionService.addFollowUp which invokes PostgreSQL RPC fn_append_intervention_follow_up
    const followUpEntry = await InterventionService.addFollowUp(id, data, session);
    const updatedIntervention = await InterventionService.getInterventionById(id, session);

    invalidateTenantCache(session.institutionId);

    // Audit logging via SupabaseRepository
    await SupabaseRepository.recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "INTERVENTION_FOLLOW_UP_ADDED",
      resourceType: "INTERVENTION",
      resourceId: id,
      details: {
        studentId: updatedIntervention?.studentId,
        followUpId: followUpEntry.id,
        actionTaken: data.actionTaken.substring(0, 100),
        status: updatedIntervention?.status,
      },
    });

    return NextResponse.json({
      success: true,
      isDemoData: false,
      followUp: followUpEntry,
      intervention: updatedIntervention,
    });
  } catch (err: any) {
    const status = err?.statusCode || 500;
    return NextResponse.json(
      { error: "Failed to add follow-up entry", message: err?.message },
      { status }
    );
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to view follow-ups." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const intervention = await InterventionService.getInterventionById(id, session);
    if (!intervention) {
      return NextResponse.json(
        { error: "Not Found", message: "Intervention record not found or inaccessible." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      isDemoData: false,
      followUps: intervention.followUps || [],
    });
  } catch (err: any) {
    const status = err?.statusCode || 500;
    return NextResponse.json(
      { error: "Failed to retrieve follow-up entries", message: err?.message },
      { status }
    );
  }
}
