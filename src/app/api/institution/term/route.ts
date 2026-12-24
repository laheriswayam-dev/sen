import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import {
  INSTITUTION_ACADEMIC_TERMS,
  resolveAcademicTerm,
  DEFAULT_ACTIVE_TERM_ID,
} from "@/lib/academic/terms";
import { invalidateTenantCache } from "@/lib/cache/tenant-cache";

export const dynamic = "force-dynamic";

const updateTermSchema = z.object({
  term: z.string().trim().min(1, "Academic term identifier or label is required"),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to view academic calendar terms." },
        { status: 401 }
      );
    }

    const config = await SupabaseRepository.getInstitutionConfig(session.institutionId);
    const activeTermId = config?.activeAcademicTerm || DEFAULT_ACTIVE_TERM_ID;
    const activeTerm = resolveAcademicTerm(activeTermId);

    return NextResponse.json({
      isDemoData: false,
      institutionId: session.institutionId,
      activeTerm,
      terms: INSTITUTION_ACADEMIC_TERMS,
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
        { error: "Unauthorized", message: "Authentication required to modify academic term settings." },
        { status: 401 }
      );
    }

    if (
      session.role !== "SUPER_ADMIN" &&
      session.role !== "INSTITUTION_ADMIN" &&
      session.role !== "DEPARTMENT_HEAD"
    ) {
      return NextResponse.json(
        { error: "Forbidden", message: "Your role is not authorized to modify institutional term settings." },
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

    const parseResult = updateTermSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const resolvedTerm = resolveAcademicTerm(parseResult.data.term);
    if (!resolvedTerm) {
      return NextResponse.json(
        { error: "Validation error", message: `Unknown academic term '${parseResult.data.term}'.` },
        { status: 400 }
      );
    }

    const existing = await SupabaseRepository.getInstitutionConfig(session.institutionId);
    const updatedConfig = await SupabaseRepository.upsertInstitutionConfig({
      institutionId: session.institutionId,
      activeAcademicTerm: resolvedTerm.id,
      riskThresholds: existing?.riskThresholds || {},
      institutionPolicy: existing?.institutionPolicy,
      updatedBy: session.email,
    });

    invalidateTenantCache(session.institutionId);

    await SupabaseRepository.recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "SYSTEM_CONFIG_CHANGED",
      resourceType: "SYSTEM_CONFIG",
      resourceId: session.institutionId,
      details: {
        updatedField: "activeAcademicTerm",
        previousTerm: existing?.activeAcademicTerm,
        newTerm: resolvedTerm.id,
      },
    });

    return NextResponse.json({
      success: true,
      isDemoData: false,
      institutionId: session.institutionId,
      activeTerm: resolveAcademicTerm(updatedConfig.activeAcademicTerm),
      message: `Active academic term switched to ${resolvedTerm.name}.`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Database error", message: err?.message },
      { status: 500 }
    );
  }
}
