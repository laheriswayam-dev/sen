import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { recordAuditLog } from "@/lib/auth/audit";

export const dynamic = "force-dynamic";

const patchParamsSchema = z
  .object({
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
    password: z.string().min(8, "Password must be at least 8 characters").optional(),
  })
  .refine((data) => data.status !== undefined || data.password !== undefined, {
    message: "Either status or password must be provided.",
  });

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(
  req: NextRequest,
  context: RouteParams
) {
  const { id: userId } = await context.params;
  const session = await getServerSession(req);
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || undefined;

  if (!session || !session.institutionId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required to modify user accounts." },
      { status: 401 }
    );
  }

  if (session.role !== "SUPER_ADMIN" && session.role !== "INSTITUTION_ADMIN") {
    return NextResponse.json(
      { error: "Forbidden", message: "Only institution administrators can modify user status or deactivate staff." },
      { status: 403 }
    );
  }

  if (!userId) {
    return NextResponse.json({ error: "Validation error", message: "User ID is required." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parseResult = patchParamsSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { error: "Validation error", details: parseResult.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { status, password } = parseResult.data;

  // Self-deactivation protection
  if ((userId === session.userId || userId === (session as any).id) && status === "INACTIVE") {
    return NextResponse.json(
      { error: "Forbidden", message: "Cannot deactivate your own active administrator account." },
      { status: 403 }
    );
  }

  try {
    let targetUser = await SupabaseRepository.findUserById(userId, session.institutionId);
    if (!targetUser) {
      targetUser = await SupabaseRepository.findUserByEmail(userId, session.institutionId);
    }

    if (!targetUser) {
      return NextResponse.json({ error: "Not Found", message: "User account not found." }, { status: 404 });
    }

    if (targetUser.email.toLowerCase() === session.email.toLowerCase() && status === "INACTIVE") {
      return NextResponse.json(
        { error: "Forbidden", message: "Cannot deactivate your own active administrator account." },
        { status: 403 }
      );
    }

    const updates: any = {};
    if (status !== undefined) updates.status = status;
    if (password !== undefined) updates.passwordHash = await hashPassword(password);

    const updatedUser = await SupabaseRepository.updateUser(targetUser.id, updates, session.institutionId);
    const action = status === "INACTIVE" ? "USER_DEACTIVATED" : password ? "USER_PASSWORD_RESET" : "USER_STATUS_CHANGED";

    await recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: action as any,
      resourceType: "USER",
      resourceId: targetUser.id,
      details: {
        targetEmail: targetUser.email,
        targetRole: targetUser.role,
        targetDepartment: targetUser.department,
        previousStatus: targetUser.status,
        newStatus: status || targetUser.status,
        passwordUpdated: Boolean(password),
      },
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({
      success: true,
      message: "User account successfully updated.",
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        department: updatedUser.department,
        status: updatedUser.status,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Database error", message: err?.message || "Failed to update user account." },
      { status: 500 }
    );
  }
}
