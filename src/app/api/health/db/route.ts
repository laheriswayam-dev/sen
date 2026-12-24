import { NextResponse } from "next/server";
import { getSupabaseClient, isSupabaseConfigured, extractProjectRef } from "@/lib/db/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const schemaReadiness = {
    status: "pending_remote_migration",
    migrationVersion: "20261104_academic_structure_and_gemma_snapshots.sql",
    authoredLocally: true,
    appliedRemotely: false,
    details: "Database migration 20261104 is authored locally and pending remote deployment in Phase B.",
  };

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        status: "unhealthy",
        database: "unconfigured",
        provider: "supabase-postgresql",
        configuration: {
          configured: false,
          provider: "supabase-postgresql",
          projectRef: null,
          message: "Supabase connection configuration is missing or placeholder.",
        },
        connectivity: {
          reachable: false,
          latencyMs: null,
        },
        schemaReadiness,
        services: {
          operational: false,
        },
        message: "Supabase connection configuration is missing or placeholder.",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }

  const startTime = Date.now();
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from("institution_configs")
      .select("*", { count: "exact", head: true });

    if (error) {
      throw new Error(`Supabase query failed: ${error.message} (${error.code})`);
    }

    const latencyMs = Date.now() - startTime;
    return NextResponse.json(
      {
        status: "ok",
        database: "connected",
        provider: "supabase-postgresql",
        projectRef: extractProjectRef(process.env.SUPABASE_URL),
        latencyMs,
        configuration: {
          configured: true,
          provider: "supabase-postgresql",
          projectRef: extractProjectRef(process.env.SUPABASE_URL),
        },
        connectivity: {
          reachable: true,
          latencyMs,
        },
        schemaReadiness,
        services: {
          operational: true,
        },
        message: "Supabase PostgreSQL reachable and operational.",
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (err: any) {
    const safeError = (err?.message || String(err)).replace(
      /[a-zA-Z0-9_-]{20,}/g,
      "[REDACTED_KEY]"
    );
    console.error(`[Database Health Check Failed]: ${safeError}`);

    return NextResponse.json(
      {
        status: "degraded",
        database: "disconnected",
        provider: "supabase-postgresql",
        configuration: {
          configured: true,
          provider: "supabase-postgresql",
          projectRef: extractProjectRef(process.env.SUPABASE_URL),
        },
        connectivity: {
          reachable: false,
          latencyMs: null,
          error: safeError,
        },
        schemaReadiness,
        services: {
          operational: false,
        },
        message: "Supabase PostgreSQL service unavailable or unreachable.",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
