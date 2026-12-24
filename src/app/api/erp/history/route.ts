import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { success: false, error: "Authentication required to view ERP sync history." },
        { status: 401 }
      );
    }

    if (!hasPermission(session, "institution:configure")) {
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden: You do not have permission to view ERP synchronization logs.",
        },
        { status: 403 }
      );
    }

    const history = await SupabaseRepository.listERPSyncLogs(session.institutionId, 25);

    return NextResponse.json({
      success: true,
      history,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: "Failed to retrieve ERP synchronization history.",
        details: err?.message,
      },
      { status: 500 }
    );
  }
}
