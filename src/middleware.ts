import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE_NAME = "edu_insight_session";

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  const DEV_DEFAULT_SECRET = "edu_insight_development_jwt_secret_key_minimum_32_bytes_long_safe";

  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "FATAL: In production, AUTH_SECRET or NEXTAUTH_SECRET must be configured with at least 32 characters."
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
 * Sanitizes redirect destination to prevent open redirect vulnerabilities
 */
function sanitizeRedirectUrl(urlStr: string | null): string {
  if (!urlStr) return "/";
  // Must be a relative path starting with a single '/' and not '//' or '/\'
  if (urlStr.startsWith("/") && !urlStr.startsWith("//") && !urlStr.startsWith("/\\")) {
    return urlStr;
  }
  return "/";
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1. Explicitly public static and internal assets
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/static") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  // 2. Explicitly public API endpoints (webhook authenticates via HMAC signatures)
  if (
    pathname === "/api/auth/login" ||
    pathname === "/api/auth/logout" ||
    pathname === "/api/health" ||
    pathname === "/api/health/db" ||
    pathname === "/api/erp/webhook"
  ) {
    return NextResponse.next();
  }

  // 3. Extract session token from cookie or Authorization header
  let token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    const authHeader = req.headers.get("authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    }
  }

  // 4. Verify token if present
  let isAuthenticated = false;
  if (token) {
    try {
      const secretKey = getJwtSecretKey();
      await jwtVerify(token, secretKey, { algorithms: ["HS256"] });
      isAuthenticated = true;
    } catch {
      isAuthenticated = false;
    }
  }

  // 5. Handle Login page navigation
  if (pathname === "/login") {
    if (isAuthenticated) {
      // If already logged in, redirect to dashboard or safe return URL
      const fromParam = req.nextUrl.searchParams.get("from");
      const destination = sanitizeRedirectUrl(fromParam);
      return NextResponse.redirect(new URL(destination, req.url));
    }
    // If unauthenticated, allow viewing login page
    return NextResponse.next();
  }

  // 6. Enforce authentication on all other routes
  if (!isAuthenticated) {
    // If it's an API route, return 401 JSON instead of HTML redirect
    if (pathname.startsWith("/api/")) {
      const response = NextResponse.json(
        {
          error: "Unauthorized",
          message: "Authentication session required to access this endpoint.",
        },
        { status: 401 }
      );
      if (token) {
        response.cookies.set(SESSION_COOKIE_NAME, "", { path: "/", maxAge: 0 });
      }
      return response;
    }

    // Protected page: redirect to /login with sanitized return URL
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("from", sanitizeRedirectUrl(pathname));

    const response = NextResponse.redirect(loginUrl);
    if (token) {
      response.cookies.set(SESSION_COOKIE_NAME, "", { path: "/", maxAge: 0 });
    }
    return response;
  }

  // 7. Authenticated request: proceed to destination
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
