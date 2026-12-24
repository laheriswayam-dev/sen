import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Application process health endpoint for deployment orchestrators (e.g., Railway, Kubernetes).
 * Confirms that the Next.js HTTP server is up and accepting incoming connections.
 * For database-specific connectivity, query /api/health/db.
 */
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "edu-insight",
      version: "0.1.0",
      environment: process.env.NODE_ENV || "production",
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}

