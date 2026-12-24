// src/app/api/assignments/[id]/submissions/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

const submitAssignmentSchema = z.object({
  submittedText: z.string().trim().optional(),
  attachments: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      size: z.number(),
      type: z.string(),
      storagePath: z.string(),
      url: z.string().optional(),
    })
  ).optional().default([]),
  resubmissionReason: z.string().trim().optional(),
  isDraft: z.boolean().optional().default(false),
  // Optional overrides for admin test harness:
  studentId: z.string().optional(),
  studentPrn: z.string().optional(),
  studentName: z.string().optional(),
  studentEmail: z.string().email().optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || undefined;
    const studentId = searchParams.get("studentId") || undefined;

    const submissions = await SupabaseRepository.listSubmissions(
      id,
      { status, studentId },
      session
    );

    return NextResponse.json({
      success: true,
      count: submissions.length,
      submissions,
    });
  } catch (err: any) {
    console.error("[GET /api/assignments/[id]/submissions] Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to list submissions" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await req.json();
    const parseResult = submitAssignmentSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parseResult.error.flatten() },
        { status: 400 }
      );
    }

    const data = parseResult.data;

    let studentId = session.userId || session.id || "";
    let studentPrn = session.studentId || "";
    let studentName = session.name;
    let studentEmail = session.email;

    // Admin or Faculty override for automated verification/testing
    if ((session.role === "INSTITUTION_ADMIN" || session.role === "FACULTY_MEMBER") && data.studentId) {
      studentId = data.studentId;
      studentPrn = data.studentPrn || studentPrn;
      studentName = data.studentName || studentName;
      studentEmail = data.studentEmail || studentEmail;
    }

    if (!data.isDraft && (!data.submittedText && data.attachments.length === 0)) {
      return NextResponse.json(
        { error: "Cannot submit empty work. Please provide written text or attach a file." },
        { status: 400 }
      );
    }

    const submission = await SupabaseRepository.submitAssignment(
      {
        assignmentId: id,
        studentId,
        studentPrn,
        studentName,
        studentEmail,
        submittedText: data.submittedText,
        attachments: data.attachments,
        resubmissionReason: data.resubmissionReason,
        isDraft: data.isDraft,
      },
      session
    );

    return NextResponse.json(
      {
        success: true,
        message: data.isDraft ? "Draft saved successfully" : "Assignment submitted successfully",
        submission,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("[POST /api/assignments/[id]/submissions] Error:", err);
    const status = err.message.includes("deadline") || err.message.includes("closed") ? 400 : 500;
    return NextResponse.json(
      { error: err.message || "Failed to submit assignment" },
      { status }
    );
  }
}
