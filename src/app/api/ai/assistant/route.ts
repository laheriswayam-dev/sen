import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { AcademicEvidenceService } from "@/lib/ai/academic-evidence-service";
import { GeminiAdvisorClient } from "@/lib/ai/gemini-advisor-client";
import { recordAuditLog } from "@/lib/auth/audit";
import { checkRateLimit } from "@/lib/auth/rate-limit";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  prompt: z.string().trim().min(2, "Prompt must be at least 2 characters").max(2000, "Prompt cannot exceed 2000 characters"),
  studentId: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { success: false, error: "Authentication and institution scope required to access the Academic AI Assistant." },
        { status: 401 }
      );
    }

    const rateLimitKey = `ai:${session.userId}`;
    const rateCheck = checkRateLimit(rateLimitKey, { maxAttempts: 20, windowMs: 60 * 1000 });
    if (!rateCheck.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Too many AI analysis queries. Please wait a moment before sending another request.",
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

    const validation = querySchema.safeParse(body);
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

    const { prompt, studentId: explicitStudentId } = validation.data;

    // Detect if a student is referenced explicitly or within the prompt
    let targetStudentId = explicitStudentId;
    if (!targetStudentId) {
      const match = prompt.match(/\b(ADT\d{2}[A-Z]{2,4}\d{4}|stu-[a-zA-Z0-9_-]+)\b/i);
      if (match) {
        targetStudentId = match[1];
      }
    }

    // If a student is identified, enforce server authorization for that student
    if (targetStudentId) {
      let studentEvidence;
      try {
        studentEvidence = await AcademicEvidenceService.buildStudentAdvisingEvidence(targetStudentId, session);
      } catch (evidenceErr: any) {
        const statusCode = evidenceErr.statusCode || 500;
        return NextResponse.json(
          { success: false, error: evidenceErr.message || "Failed to retrieve authorized student evidence." },
          { status: statusCode }
        );
      }

      // Generate student-grounded response
      const geminiRes = await GeminiAdvisorClient.generateStudentAssistantResponse(
        prompt,
        studentEvidence
      );

      await recordAuditLog({
        institutionId: session.institutionId,
        actorId: session.userId,
        actorEmail: session.email,
        actorRole: session.role,
        action: "AI_QUERY_EXECUTED",
        resourceType: "STUDENT",
        resourceId: targetStudentId,
        details: {
          promptLength: prompt.length,
          model: geminiRes.model,
          isFallback: geminiRes.isFallback,
          latencyMs: geminiRes.latencyMs,
        },
      });

      return NextResponse.json({
        success: true,
        answer: geminiRes.content,
        model: geminiRes.model,
        studentContext: studentEvidence,
        isFallback: geminiRes.isFallback,
        latencyMs: geminiRes.latencyMs,
      });
    }

    // 1. Build authorized, strictly-scoped cohort evidence context through AcademicEvidenceService
    let cohortEvidence;
    try {
      cohortEvidence = await AcademicEvidenceService.buildCohortGroundedEvidence(session);
    } catch (evidenceErr: any) {
      const statusCode = evidenceErr.statusCode || 500;
      return NextResponse.json(
        { success: false, error: evidenceErr.message || "Failed to retrieve authorized cohort evidence." },
        { status: statusCode }
      );
    }

    // 2. Invoke decoupled GeminiAdvisorClient
    const geminiRes = await GeminiAdvisorClient.generateAssistantResponse(
      validation.data.prompt,
      cohortEvidence
    );

    // 3. Record compliance audit log (non-blocking)
    await recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "AI_QUERY_EXECUTED",
      resourceType: "REPORT",
      details: {
        promptLength: validation.data.prompt.length,
        model: geminiRes.model,
        isFallback: geminiRes.isFallback,
        latencyMs: geminiRes.latencyMs,
      },
    });

    return NextResponse.json({
      success: true,
      answer: geminiRes.content,
      model: geminiRes.model,
      groundedContext: cohortEvidence,
      isFallback: geminiRes.isFallback,
      latencyMs: geminiRes.latencyMs,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error occurred while processing AI request.",
        details: err?.message || "Unknown error",
      },
      { status: 500 }
    );
  }
}
