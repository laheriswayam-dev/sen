import { NextRequest, NextResponse } from "next/server";
import { getServerSession, removeSessionCookie } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/auth/audit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || undefined;

  if (session) {
    await recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "AUTH_LOGOUT",
      resourceType: "USER",
      resourceId: session.userId,
      ipAddress: ip,
      userAgent,
    });
  }

  const response = NextResponse.json({ success: true, message: "Logged out successfully" });
  removeSessionCookie(response);
  return response;
}
