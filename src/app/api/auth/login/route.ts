import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { verifyPassword } from "@/lib/auth/password";
import { signSessionToken, type SessionUserPayload } from "@/lib/auth/jwt";
import { setSessionCookie } from "@/lib/auth/session";
import { checkRateLimit, resetRateLimit } from "@/lib/auth/rate-limit";
import { recordAuditLog } from "@/lib/auth/audit";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  email: z.string().trim().email("Invalid email format").toLowerCase(),
  password: z.string().min(1, "Password is required"),
  institutionId: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || undefined;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parseResult = loginSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      {
        error: "Validation error",
        details: parseResult.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { email, password, institutionId } = parseResult.data;
  const rateLimitKey = `${ip}:${email}`;
  const rateCheck = checkRateLimit(rateLimitKey, { maxAttempts: 5, windowMs: 15 * 60 * 1000 });

  if (!rateCheck.success) {
    const minutesLeft = Math.ceil((rateCheck.resetTime - Date.now()) / (60 * 1000));
    return NextResponse.json(
      {
        error: "Too many failed attempts",
        message: `Too many login attempts. Please try again in ${minutesLeft} minutes.`,
      },
      { status: 429 }
    );
  }

  try {
    const user = await SupabaseRepository.findUserByEmail(email, institutionId);

    if (!user || user.status !== "ACTIVE") {
      await recordAuditLog({
        institutionId: user?.institutionId || institutionId || "unknown",
        actorId: "unauthenticated",
        actorEmail: email,
        actorRole: "ANONYMOUS",
        action: "AUTH_LOGIN_FAILED",
        resourceType: "USER",
        details: { reason: "User not found or inactive" },
        ipAddress: ip,
        userAgent,
      });

      return NextResponse.json(
        { error: "Invalid credentials", message: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (!user.passwordHash) {
      return NextResponse.json(
        { error: "Authentication configuration error", message: "User account lacks credential hash." },
        { status: 500 }
      );
    }

    const isValidPassword = await verifyPassword(password, user.passwordHash);
    if (!isValidPassword) {
      await recordAuditLog({
        institutionId: user.institutionId,
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: "AUTH_LOGIN_FAILED",
        resourceType: "USER",
        details: { reason: "Password mismatch" },
        ipAddress: ip,
        userAgent,
      });

      return NextResponse.json(
        { error: "Invalid credentials", message: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Update lastLoginAt timestamp
    try {
      await SupabaseRepository.updateUser(user.id, { lastLoginAt: new Date() }, user.institutionId);
    } catch {
      // Non-fatal if timestamp update fails
    }

    resetRateLimit(rateLimitKey);

    const sessionPayload: SessionUserPayload = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      department: user.department,
      institutionId: user.institutionId,
      assignedClassId: user.assignedClassId,
      assignedDivision: user.assignedDivision,
      assignedAcademicYear: user.assignedAcademicYear,
      assignedProgram: user.assignedProgram,
    };

    const token = await signSessionToken(sessionPayload);

    await recordAuditLog({
      institutionId: user.institutionId,
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "AUTH_LOGIN_SUCCESS",
      resourceType: "USER",
      resourceId: user.id,
      ipAddress: ip,
      userAgent,
    });

    const response = NextResponse.json({
      success: true,
      user: sessionPayload,
    });

    setSessionCookie(response, token);
    return response;
  } catch (err: any) {
    console.error("[Login Error]:", err?.message || err);
    return NextResponse.json(
      { error: "Authentication service error", message: "Unable to complete login at this time." },
      { status: 500 }
    );
  }
}
