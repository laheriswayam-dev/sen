import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { previewERPSync } from "@/lib/erp/sync-engine";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { success: false, error: "Authentication required to preview ERP synchronization." },
        { status: 401 }
      );
    }

    if (!hasPermission(session, "institution:configure")) {
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden: You do not have permission to preview ERP synchronization.",
        },
        { status: 403 }
      );
    }

    const preview = await previewERPSync(session);

    return NextResponse.json({
      success: true,
      preview,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: "Failed to generate ERP synchronization preview.",
        details: err?.message,
      },
      { status: 500 }
    );
  }
}
