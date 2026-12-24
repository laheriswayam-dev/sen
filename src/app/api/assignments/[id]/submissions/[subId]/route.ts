// src/app/api/assignments/[id]/submissions/[subId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; subId: string }> }
) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { subId } = await params;
    const submission = await SupabaseRepository.getSubmissionById(subId, session);

    if (!submission) {
      return NextResponse.json({ error: "Submission not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      submission,
    });
  } catch (err: any) {
    console.error("[GET /api/assignments/[id]/submissions/[subId]] Error:", err);
    const status = err.message.includes("Forbidden") ? 403 : 500;
    return NextResponse.json(
      { error: err.message || "Failed to retrieve submission" },
      { status }
    );
  }
}

