import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { encryptCredential } from "@/lib/erp/crypto";
import { validateOutboundUrl } from "@/lib/erp/ssrf";

export const dynamic = "force-dynamic";

const erpConfigSchema = z.object({
  providerType: z.enum([
    "GENERIC_REST",
    "BANNER_SIS",
    "PEOPLESOFT_SIS",
    "CSV_FALLBACK",
  ]),
  providerName: z.string().trim().min(1, "Provider name is required").max(100),
  endpointUrl: z.string().trim().optional(),
  authType: z.enum(["NONE", "API_KEY", "BEARER", "BASIC", "OAUTH2"]).default("NONE"),
  credentials: z
    .object({
      apiKey: z.string().optional(),
      apiKeyHeader: z.string().optional(),
      bearerToken: z.string().optional(),
      username: z.string().optional(),
      password: z.string().optional(),
    })
    .optional(),
  webhookSecret: z.string().optional(),
  syncMode: z.enum(["INSERT_ONLY", "UPDATE_METRICS_ONLY", "FULL_SYNC"]).default("INSERT_ONLY"),
  isActive: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { success: false, error: "Authentication required to view ERP configuration." },
        { status: 401 }
      );
    }

    if (!hasPermission(session, "institution:configure")) {
      return NextResponse.json(
        { success: false, error: "Forbidden: You do not have permission to view ERP configuration." },
        { status: 403 }
      );
    }

    const config = await SupabaseRepository.getInstitutionERPConfig(session.institutionId);

    if (!config) {
      return NextResponse.json({
        success: true,
        isConfigured: false,
        config: null,
      });
    }

    return NextResponse.json({
      success: true,
      isConfigured: true,
      config: {
        institutionId: config.institutionId,
        providerType: config.providerType,
        providerName: config.providerName,
        endpointUrl: config.endpointUrl,
        authType: config.authType,
        hasCredentials: Boolean(config.encryptedCredentials),
        syncMode: config.syncMode,
        isActive: config.isActive,
        isSupported: config.providerType !== "SIMULATED_MOCK",
        isSimulated: config.providerType === "SIMULATED_MOCK",
        warning: config.providerType === "SIMULATED_MOCK"
          ? "SIMULATED_MOCK is deprecated and unsupported for operational sync. Please configure a genuine Generic REST, Banner SIS, or PeopleSoft SIS gateway."
          : undefined,
        lastSyncAt: config.lastSyncAt,
        lastSyncStatus: config.lastSyncStatus,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: "Failed to load ERP configuration.", details: err?.message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { success: false, error: "Authentication required to update ERP configuration." },
        { status: 401 }
      );
    }

    if (!hasPermission(session, "institution:configure")) {
      return NextResponse.json(
        { success: false, error: "Forbidden: You do not have permission to update ERP configuration." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = erpConfigSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // SSRF Validation for live REST endpoints
    if (data.endpointUrl && data.providerType !== "CSV_FALLBACK") {
      const ssrfCheck = validateOutboundUrl(data.endpointUrl);
      if (!ssrfCheck.isValid) {
        return NextResponse.json(
          {
            success: false,
            error: `SSRF Violation: ${ssrfCheck.error}`,
          },
          { status: 400 }
        );
      }
    }

    const updateFields: Record<string, any> = {
      institutionId: session.institutionId,
      providerType: data.providerType,
      providerName: data.providerName,
      endpointUrl: data.endpointUrl,
      authType: data.authType,
      syncMode: data.syncMode,
      isActive: data.isActive,
      updatedByEmail: session.email,
    };

    if (data.credentials && Object.keys(data.credentials).length > 0) {
      updateFields.encryptedCredentials = encryptCredential(JSON.stringify(data.credentials));
    }

    if (data.webhookSecret) {
      updateFields.webhookSecretEncrypted = encryptCredential(data.webhookSecret);
    }

    const updatedConfig = await SupabaseRepository.upsertInstitutionERPConfig(
      updateFields
    );

    await SupabaseRepository.recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "ERP_CONFIG_UPDATED",
      resourceType: "ERP_CONFIG",
      resourceId: session.institutionId,
      details: {
        providerType: data.providerType,
        providerName: data.providerName,
        syncMode: data.syncMode,
      },
    });

    return NextResponse.json({
      success: true,
      message: "ERP connector configuration saved successfully.",
      config: {
        institutionId: updatedConfig.institutionId,
        providerType: updatedConfig.providerType,
        providerName: updatedConfig.providerName,
        endpointUrl: updatedConfig.endpointUrl,
        authType: updatedConfig.authType,
        syncMode: updatedConfig.syncMode,
        isActive: updatedConfig.isActive,
        isSupported: updatedConfig.providerType !== "SIMULATED_MOCK",
        isSimulated: updatedConfig.providerType === "SIMULATED_MOCK",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: "Failed to update ERP configuration.", details: err?.message },
      { status: 500 }
    );
  }
}
