// src/app/api/assignments/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

const updateAssignmentSchema = z.object({
  title: z.string().trim().min(3).optional(),
  description: z.string().trim().min(5).optional(),
  instructions: z.string().trim().optional(),
  maxMarks: z.number().positive().max(100).optional(),
  dueDate: z.string().optional(),
  submissionDeadline: z.string().optional(),
  allowLateSubmissions: z.boolean().optional(),
  latePenaltyPercentage: z.number().min(0).max(100).optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "CLOSED", "ARCHIVED"]).optional(),
  attachments: z.array(z.any()).optional(),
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
    const assignment = await SupabaseRepository.getAssignmentById(id, session);

    if (!assignment) {
      return NextResponse.json({ error: "Assignment not found" }, { status: 404 });
    }

    // If caller is student, also attach their submission if exists
    let mySubmission = null;
    if (session.role === "STUDENT") {
      const subs = await SupabaseRepository.listSubmissions(id, {}, session);
      if (subs.length > 0) {
        mySubmission = subs[0];
      }
    }

    return NextResponse.json({
      success: true,
      assignment,
      mySubmission,
    });
  } catch (err: any) {
    console.error("[GET /api/assignments/[id]] Error:", err);
    const status = err.message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json(
      { error: err.message || "Failed to retrieve assignment" },
      { status }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allowedRoles = ["FACULTY_MEMBER", "DEPARTMENT_HEAD", "INSTITUTION_ADMIN", "SUPER_ADMIN"];
  if (!allowedRoles.includes(session.role)) {
    return NextResponse.json(
      { error: "Forbidden: You lack permission to update assignments" },
      { status: 403 }
    );
  }

  try {
    const { id } = await params;
    const body = await req.json();
    const parseResult = updateAssignmentSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parseResult.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await SupabaseRepository.updateAssignment(id, parseResult.data, session);

    return NextResponse.json({
      success: true,
      message: "Assignment updated successfully",
      assignment: updated,
    });
  } catch (err: any) {
    console.error("[PATCH /api/assignments/[id]] Error:", err);
    const status = err.message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json(
      { error: err.message || "Failed to update assignment" },
      { status }
    );
  }
}
