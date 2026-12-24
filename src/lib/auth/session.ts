import type { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, type AuthTokenPayload, type SessionUserPayload } from "./jwt.ts";

export const SESSION_COOKIE_NAME = "edu_insight_session";
const SESSION_MAX_AGE = 8 * 60 * 60; // 8 hours in seconds

export interface CookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax" | "strict" | "none";
  path: string;
  maxAge: number;
}

export function getSessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  };
}

/**
 * Attaches the session cookie to a NextResponse.
 */
export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
}

/**
 * Clears the session cookie on a NextResponse.
 */
export function removeSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    ...getSessionCookieOptions(),
    maxAge: 0,
  });
}

/**
 * Retrieves and validates the current session user from request cookies or NextRequest.
 */
export async function getServerSession(req?: NextRequest): Promise<AuthTokenPayload | null> {
  let token: string | undefined;

  if (req) {
    token = req.cookies?.get?.(SESSION_COOKIE_NAME)?.value;
    if (!token && typeof req.headers?.get === "function") {
      const cookieHeader = req.headers.get("cookie");
      if (cookieHeader) {
        const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]+)`));
        if (match) token = decodeURIComponent(match[1]);
      }
      if (!token) {
        const authHeader = req.headers.get("authorization");
        if (authHeader && authHeader.startsWith("Bearer ")) {
          token = authHeader.substring(7).trim();
        }
      }
    }
  } else {
    try {
      const { cookies, headers } = await import("next/headers");
      const cookieStore = await cookies();
      token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
      if (!token) {
        const headerList = await headers();
        const authHeader = headerList.get("authorization");
        if (authHeader && authHeader.startsWith("Bearer ")) {
          token = authHeader.substring(7).trim();
        }
      }
    } catch {
      return null;
    }
  }

  if (!token) return null;
  return verifySessionToken(token);
}
