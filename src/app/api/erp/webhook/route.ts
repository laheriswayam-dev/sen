import { NextRequest, NextResponse } from "next/server";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { decryptCredential } from "@/lib/erp/crypto";
import { verifyERPWebhook } from "@/lib/erp/webhook";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const institutionId = req.headers.get("x-institution-id");
    if (!institutionId) {
      return NextResponse.json(
        { success: false, error: "Missing required 'X-Institution-ID' header." },
        { status: 400 }
      );
    }

    const signature = req.headers.get("x-erp-signature") || req.headers.get("x-hub-signature-256");
    const timestamp = req.headers.get("x-erp-timestamp");
    const rawBody = await req.text();

    const config = await SupabaseRepository.getInstitutionERPConfig(institutionId);

    if (!config || !config.webhookSecretEncrypted) {
      return NextResponse.json(
        { success: false, error: "Webhooks are not configured or active for this institution." },
        { status: 401 }
      );
    }

    let webhookSecret: string;
    try {
      webhookSecret = decryptCredential(config.webhookSecretEncrypted);
    } catch {
      return NextResponse.json(
        { success: false, error: "Failed to load webhook security secret." },
        { status: 500 }
      );
    }

    const verification = verifyERPWebhook(rawBody, signature, timestamp, webhookSecret, 300);

    if (!verification.isValid) {
      // Record failed security attempt
      await SupabaseRepository.recordAuditLog({
        institutionId,
        actorId: "system-webhook",
        actorEmail: "webhook@external-erp",
        actorRole: "SYSTEM",
        action: "ERP_WEBHOOK_REJECTED",
        resourceType: "ERP_CONFIG",
        resourceId: institutionId,
        details: {
          error: verification.error,
          hasSignature: Boolean(signature),
          timestamp,
        },
      });

      return NextResponse.json(
        { success: false, error: verification.error || "Webhook signature verification failed." },
        { status: 401 }
      );
    }

    let payload: any = {};
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { success: false, error: "Malformed JSON payload body." },
        { status: 400 }
      );
    }

    // Record verified audit log
    await SupabaseRepository.recordAuditLog({
      institutionId,
      actorId: "system-webhook",
      actorEmail: "webhook@external-erp",
      actorRole: "SYSTEM",
      action: "ERP_WEBHOOK_ACCEPTED",
      resourceType: "ERP_CONFIG",
      resourceId: institutionId,
      details: {
        eventType: payload.event || payload.action || "SYNC_NOTIFICATION",
        recordCount: Array.isArray(payload.data) ? payload.data.length : undefined,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Webhook authenticated and queued for processing.",
      institutionId,
      receivedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error during webhook processing.",
        details: err?.message,
      },
      { status: 500 }
    );
  }
}
