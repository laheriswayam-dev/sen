import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { AcademicEvidenceService } from "@/lib/ai/academic-evidence-service";
import { GeminiAdvisorClient } from "@/lib/ai/gemini-advisor-client";
import { recordAuditLog } from "@/lib/auth/audit";
import { checkRateLimit } from "@/lib/auth/rate-limit";

export const dynamic = "force-dynamic";

const explainRiskSchema = z.object({
  studentId: z.string().trim().min(1, "Student ID is required"),
  focusArea: z.enum(["general", "attendance", "academics", "intervention_plan"]).default("general"),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { success: false, error: "Authentication and institution scope required to access student risk explanations." },
        { status: 401 }
      );
    }

    const rateLimitKey = `ai-explain:${session.userId}`;
    const rateCheck = checkRateLimit(rateLimitKey, { maxAttempts: 20, windowMs: 60 * 1000 });
    if (!rateCheck.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Too many risk explanation requests. Please wait a moment before trying again.",
          code: "RATE_LIMITED",
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request payload." },
        { status: 400 }
      );
    }

    const validation = explainRiskSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { studentId, focusArea } = validation.data;

    // 1. Gather verified, strictly-scoped minimal evidence DTO (Enforces Auth, RBAC, Zero PII)
    let evidence;
    try {
      evidence = await AcademicEvidenceService.buildStudentAdvisingEvidence(studentId, session);
    } catch (evidenceErr: any) {
      const statusCode = evidenceErr.statusCode || 500;
      return NextResponse.json(
        { success: false, error: evidenceErr.message || "Failed to retrieve authorized academic evidence." },
        { status: statusCode }
      );
    }

    // 2. Generate grounded advising plan via decoupled GeminiAdvisorClient
    const advisingResult = await GeminiAdvisorClient.generateAdvisingPlan(evidence, focusArea);

    // 3. Record compliance audit log (non-blocking)
    await recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "AI_RISK_EXPLAINED",
      resourceType: "STUDENT",
      resourceId: studentId,
      details: {
        model: advisingResult.provenance.model,
        isFallback: advisingResult.provenance.isFallback,
        focusArea,
        riskLevel: advisingResult.ruleEngineFindings.deterministicRiskLevel,
        latencyMs: advisingResult.provenance.latencyMs,
      },
    });

    // 4. Return structured response with strict fact/suggestion separation
    return NextResponse.json({
      success: true,
      advisoryPlan: advisingResult,
      explanation: advisingResult.aiGeneratedSuggestions.supportiveAdvisingSummary,
      observedFacts: advisingResult.observedFacts,
      ruleEngineFindings: advisingResult.ruleEngineFindings,
      aiGeneratedSuggestions: advisingResult.aiGeneratedSuggestions,
      dataLimitations: advisingResult.dataLimitations,
      provenance: advisingResult.provenance,
      model: advisingResult.provenance.model,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error occurred while analyzing student risk.",
        details: err?.message || "Unknown error",
      },
      { status: 500 }
    );
  }
}
