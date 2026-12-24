// src/app/api/assignments/[id]/submissions/[subId]/grade/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

const gradeSubmissionSchema = z.object({
  marksObtained: z.number().min(0, "Marks obtained cannot be negative"),
  feedback: z.string().trim().optional(),
  rubricBreakdown: z.array(
    z.object({
      criterion: z.string(),
      maxMarks: z.number(),
      marksObtained: z.number().optional(),
      feedback: z.string().optional(),
    })
  ).optional().default([]),
  revisionRequested: z.boolean().default(false),
  revisionInstructions: z.string().trim().optional(),
  isPublished: z.boolean().default(true),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; subId: string }> }
) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allowedRoles = ["FACULTY_MEMBER", "DEPARTMENT_HEAD", "INSTITUTION_ADMIN", "SUPER_ADMIN"];
  if (!allowedRoles.includes(session.role)) {
    return NextResponse.json(
      { error: "Forbidden: You lack permission to evaluate student submissions" },
      { status: 403 }
    );
  }

  try {
    const { subId } = await params;
    const body = await req.json();
    const parseResult = gradeSubmissionSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parseResult.error.flatten() },
        { status: 400 }
      );
    }

    const data = parseResult.data;
    const evaluatorId = session.userId || session.id || "FAC-EVAL";

    const grade = await SupabaseRepository.gradeSubmission(
      {
        submissionId: subId,
        marksObtained: data.marksObtained,
        facultyEvaluatorId: evaluatorId,
        facultyEvaluatorName: session.name,
        facultyEvaluatorEmail: session.email,
        feedback: data.feedback,
        rubricBreakdown: data.rubricBreakdown,
        revisionRequested: data.revisionRequested,
        revisionInstructions: data.revisionInstructions,
        isPublished: data.isPublished,
      },
      session
    );

    return NextResponse.json({
      success: true,
      message: data.revisionRequested ? "Revision requested successfully" : "Submission graded successfully",
      grade,
    });
  } catch (err: any) {
    console.error("[POST /api/assignments/[id]/submissions/[subId]/grade] Error:", err);
    const status = err.message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json(
      { error: err.message || "Failed to grade submission" },
      { status }
    );
  }
}

export async function PUT(
  req: NextRequest,
  ctx: { params: Promise<{ id: string; subId: string }> }
) {
  return POST(req, ctx);
}
