import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { executeERPSync } from "@/lib/erp/sync-engine";

export const dynamic = "force-dynamic";

const syncRequestSchema = z.object({
  syncMode: z.enum(["INSERT_ONLY", "UPDATE_METRICS_ONLY", "FULL_SYNC"]).default("INSERT_ONLY"),
  selectedExternalIds: z.array(z.string()).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { success: false, error: "Authentication required to execute ERP synchronization." },
        { status: 401 }
      );
    }

    if (!hasPermission(session, "institution:configure")) {
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden: You do not have permission to execute ERP synchronization.",
        },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const validation = syncRequestSchema.safeParse(body);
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

    const result = await executeERPSync(session, validation.data);

    return NextResponse.json({
      success: result.success,
      result,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: "Failed to execute ERP synchronization.",
        details: err?.message,
      },
      { status: 500 }
    );
  }
}
