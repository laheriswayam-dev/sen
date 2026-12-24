import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { InterventionService } from "@/lib/services/intervention-service";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { invalidateTenantCache } from "@/lib/cache/tenant-cache";
import type { InterventionStatus } from "@/types/domain";

export const dynamic = "force-dynamic";

const patchInterventionSchema = z.object({
  status: z
    .enum(["OPEN", "IN_PROGRESS", "FOLLOW_UP_REQUIRED", "RESOLVED", "COMPLETED", "CANCELLED"])
    .optional(),
  priority: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]).optional(),
  title: z.string().trim().min(3).max(200).optional(),
  dueDate: z.string().or(z.date()).optional().nullable(),
  nextFollowUpDate: z.string().or(z.date()).optional().nullable(),
  notes: z.string().trim().max(5000).optional(),
  actionItems: z.array(z.string().trim()).optional(),
  assignedStaffEmail: z.string().trim().email().optional(),
  completionNotes: z.string().trim().max(3000).optional(),
  finalOutcome: z
    .enum(["RECOVERED", "IMPROVED", "MAINTAINED", "UNRESOLVED", "TRANSFERRED", "WITHDRAWN"])
    .optional(),
  reopenJustification: z.string().trim().optional(),
});

function validateStatusTransition(
  currentStatus: InterventionStatus,
  targetStatus: InterventionStatus,
  userRole: string
): { allowed: boolean; reason?: string } {
  if (currentStatus === targetStatus) return { allowed: true };

  if (currentStatus === "RESOLVED" || currentStatus === "COMPLETED") {
    if (userRole !== "INSTITUTION_ADMIN" && userRole !== "SUPER_ADMIN" && userRole !== "DEPARTMENT_HEAD") {
      return {
        allowed: false,
        reason: "Only an Administrator or Department Head can reopen a completed or resolved intervention.",
      };
    }
    if (targetStatus === "IN_PROGRESS" || targetStatus === "FOLLOW_UP_REQUIRED" || targetStatus === "OPEN") {
      return { allowed: true };
    }
    return { allowed: false, reason: `Invalid transition from ${currentStatus} to ${targetStatus}.` };
  }

  if (currentStatus === "CANCELLED") {
    if (userRole !== "INSTITUTION_ADMIN" && userRole !== "SUPER_ADMIN") {
      return {
        allowed: false,
        reason: "Only an Administrator can reactivate a cancelled intervention.",
      };
    }
    return { allowed: true };
  }

  return { allowed: true };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to view intervention." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const intervention = await InterventionService.getInterventionById(id, session);
    if (!intervention) {
      return NextResponse.json(
        { error: "Not Found", message: "Intervention not found or inaccessible." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      isDemoData: false,
      intervention,
    });
  } catch (err: any) {
    const status = err?.statusCode || 500;
    return NextResponse.json(
      { error: "Failed to retrieve intervention", message: err?.message },
      { status }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to update intervention." },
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

    const parseResult = patchInterventionSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parseResult.data;
    const existing = await InterventionService.getInterventionById(id, session);
    if (!existing) {
      return NextResponse.json(
        { error: "Not Found", message: "Intervention not found or inaccessible." },
        { status: 404 }
      );
    }

    if (data.status) {
      const transition = validateStatusTransition(existing.status, data.status, session.role);
      if (!transition.allowed) {
        return NextResponse.json(
          { error: "Forbidden", message: transition.reason },
          { status: 403 }
        );
      }
    }

    let updated;
    if (data.finalOutcome) {
      updated = await InterventionService.updateInterventionOutcome(
        id,
        {
          finalOutcome: data.finalOutcome,
          completionNotes: data.completionNotes,
        },
        session
      );
    } else {
      updated = await InterventionService.updateIntervention(id, data, session);
    }

    invalidateTenantCache(session.institutionId);

    await SupabaseRepository.recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "INTERVENTION_STATUS_UPDATED",
      resourceType: "INTERVENTION",
      resourceId: id,
      details: {
        studentId: existing.studentId,
        previousStatus: existing.status,
        newStatus: data.status || existing.status,
        finalOutcome: data.finalOutcome,
      },
    });

    return NextResponse.json({
      success: true,
      isDemoData: false,
      intervention: updated,
    });
  } catch (err: any) {
    const status = err?.statusCode || 500;
    return NextResponse.json(
      { error: "Failed to update intervention", message: err?.message },
      { status }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to cancel intervention." },
        { status: 401 }
      );
    }

    if (
      session.role !== "SUPER_ADMIN" &&
      session.role !== "INSTITUTION_ADMIN" &&
      session.role !== "DEPARTMENT_HEAD"
    ) {
      return NextResponse.json(
        { error: "Forbidden", message: "Only administrators and department heads may cancel interventions." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const existing = await InterventionService.getInterventionById(id, session);
    if (!existing) {
      return NextResponse.json(
        { error: "Not Found", message: "Intervention not found or inaccessible." },
        { status: 404 }
      );
    }

    const updated = await InterventionService.updateIntervention(id, { status: "CANCELLED" }, session);

    invalidateTenantCache(session.institutionId);

    await SupabaseRepository.recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "INTERVENTION_STATUS_UPDATED",
      resourceType: "INTERVENTION",
      resourceId: id,
      details: {
        studentId: existing.studentId,
        previousStatus: existing.status,
        newStatus: "CANCELLED",
      },
    });

    return NextResponse.json({
      success: true,
      message: "Intervention cancelled successfully.",
      intervention: updated,
    });
  } catch (err: any) {
    const status = err?.statusCode || 500;
    return NextResponse.json(
      { error: "Failed to cancel intervention", message: err?.message },
      { status }
    );
  }
}
