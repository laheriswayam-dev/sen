import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import {
  buildTenantCacheKey,
  getTenantCache,
  setTenantCache,
} from "@/lib/cache/tenant-cache";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(req);

    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to view dashboard statistics." },
        { status: 401 }
      );
    }

    // Check tenant-scoped cache first
    const cacheKey = buildTenantCacheKey({
      institutionId: session.institutionId,
      role: session.role,
      userId: session.userId,
      department: session.department,
      endpoint: "dashboard_stats",
    });

    const cachedResult = getTenantCache<any>(cacheKey, session.institutionId);
    if (cachedResult) {
      return NextResponse.json(cachedResult);
    }

    const stats = await SupabaseRepository.getDashboardStats(session);

    setTenantCache({
      key: cacheKey,
      institutionId: session.institutionId,
      value: stats,
      ttlSeconds: 15,
      tag: "stats",
    });

    return NextResponse.json(stats);
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to retrieve dashboard statistics", message: err?.message },
      { status: 500 }
    );
  }
}
