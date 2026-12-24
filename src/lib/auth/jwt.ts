import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import type { UserRole } from "@/types/domain";

export type { UserRole };

export interface SessionUserPayload {
  userId: string;
  id?: string;
  email: string;
  name: string;
  role: UserRole;
  department?: string;
  institutionId: string;
  studentId?: string;
  classCode?: string;
  assignedClassId?: string;
  assignedDivision?: string;
  assignedAcademicYear?: string;
  assignedProgram?: string;
}

export interface AuthTokenPayload extends SessionUserPayload, JWTPayload {
  jti: string;
}

const SESSION_EXPIRY = "8h"; // 8 hours duration

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  const DEV_DEFAULT_SECRET = "edu_insight_development_jwt_secret_key_minimum_32_bytes_long_safe";

  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "FATAL: In production, AUTH_SECRET or NEXTAUTH_SECRET must be configured with a secure key of at least 32 characters."
      );
    }
    return new TextEncoder().encode(DEV_DEFAULT_SECRET);
  }
  if (process.env.NODE_ENV === "production") {
    if (secret === DEV_DEFAULT_SECRET || secret.length < 32) {
      throw new Error(
        "FATAL: In production, AUTH_SECRET or NEXTAUTH_SECRET must be configured with a secure, non-default secret of at least 32 characters."
      );
    }
  }
  return new TextEncoder().encode(secret);
}

/**
 * Signs a session JWT for an authenticated user.
 */
export async function signSessionToken(user: SessionUserPayload): Promise<string> {
  const secretKey = getJwtSecretKey();
  const jti = typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).substring(2) + Date.now().toString(36);

  return new SignJWT({
    userId: user.userId,
    email: user.email,
    name: user.name,
    role: user.role,
    department: user.department,
    institutionId: user.institutionId,
    studentId: user.studentId,
    classCode: user.classCode,
    assignedClassId: user.assignedClassId,
    assignedDivision: user.assignedDivision,
    assignedAcademicYear: user.assignedAcademicYear,
    assignedProgram: user.assignedProgram,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime(SESSION_EXPIRY)
    .setJti(jti)
    .sign(secretKey);
}

/**
 * Verifies a session JWT and returns the parsed payload, or null if invalid or expired.
 */
export async function verifySessionToken(token: string): Promise<AuthTokenPayload | null> {
  if (!token) return null;
  try {
    const secretKey = getJwtSecretKey();
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
    });

    return payload as unknown as AuthTokenPayload;
  } catch {
    return null;
  }
}
