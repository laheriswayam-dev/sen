import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { getERPConnectorForInstitution, instantiateConnectorFromConfig } from "@/lib/erp/connectors/factory";
import { validateOutboundUrl } from "@/lib/erp/ssrf";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { success: false, error: "Authentication required to test ERP gateway." },
        { status: 401 }
      );
    }

    if (!hasPermission(session, "institution:configure")) {
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden: You do not have permission to test ERP connector configuration.",
        },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    let connector;

    if (body && body.endpointUrl) {
      // Ad-hoc configuration test
      const ssrfCheck = validateOutboundUrl(body.endpointUrl);
      if (!ssrfCheck.isValid) {
        return NextResponse.json(
          {
            success: false,
            error: `SSRF Violation: ${ssrfCheck.error}`,
          },
          { status: 400 }
        );
      }

      connector = instantiateConnectorFromConfig({
        providerType: body.providerType || "GENERIC_REST",
        providerName: body.providerName || "Test ERP Gateway",
        endpointUrl: body.endpointUrl,
        authType: body.authType || "NONE",
        rawCredentials: body.credentials,
      });
    } else {
      // Test active institution connector loaded from SupabaseRepository
      connector = await getERPConnectorForInstitution(session.institutionId);
    }

    const testResult = await connector.testConnection();

    await SupabaseRepository.recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "ERP_CONNECTION_TESTED",
      resourceType: "ERP_CONFIG",
      resourceId: session.institutionId,
      details: {
        providerId: connector.providerId,
        isSimulated: connector.isSimulated,
        success: testResult.success,
        latencyMs: testResult.latencyMs,
      },
    });

    return NextResponse.json({
      success: true,
      result: testResult,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error during ERP connection test.",
        details: err?.message,
      },
      { status: 500 }
    );
  }
}
