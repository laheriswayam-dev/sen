import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import {
  buildTenantCacheKey,
  getTenantCache,
  setTenantCache,
} from "@/lib/cache/tenant-cache";
import { AnalyticsService } from "@/lib/services";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(req);

    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to access analytics." },
        { status: 401 }
      );
    }

    // Parse Query Parameters
    const { searchParams } = new URL(req.url);
    const departmentParam = searchParams.get("department");
    const cohortParam = searchParams.get("cohort");
    const semesterParam = searchParams.get("semester");
    const statusParam = searchParams.get("status");

    // Check tenant cache first (30s TTL)
    const cacheKey = buildTenantCacheKey({
      institutionId: session.institutionId,
      role: session.role,
      userId: session.userId,
      department: session.department || departmentParam || undefined,
      endpoint: "analytics_summary",
      queryParams: {
        dept: departmentParam || "",
        cohort: cohortParam || "",
        sem: semesterParam || "",
        status: statusParam || "",
      },
    });

    const cachedData = getTenantCache<any>(cacheKey, session.institutionId);
    if (cachedData) {
      return NextResponse.json(cachedData);
    }

    const summary = await AnalyticsService.getAnalyticsSummary(
      {
        department: departmentParam || undefined,
        cohort: cohortParam || undefined,
        semester: semesterParam ? parseInt(semesterParam, 10) : undefined,
        status: statusParam || undefined,
      },
      session
    );

    setTenantCache({
      key: cacheKey,
      institutionId: session.institutionId,
      value: summary,
      ttlSeconds: 30,
      tag: "analytics",
    });

    return NextResponse.json(summary);
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to retrieve analytics summary", message: err?.message },
      { status: 500 }
    );
  }
}
