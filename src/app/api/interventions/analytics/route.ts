import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to view intervention analytics." },
        { status: 401 }
      );
    }

    const items = await SupabaseRepository.listInterventions({
      institutionId: session.institutionId,
      department: (session.role === "DEPARTMENT_HEAD" || session.role === "FACULTY_MEMBER") ? session.department : undefined,
      assignedStaffEmail: (session.role === "MENTOR" || session.role === "FACULTY_MENTOR") ? session.email : undefined,
    });

    const total = items.length;
    const openCount = items.filter((i) => i.status === "OPEN").length;
    const inProgressCount = items.filter((i) => i.status === "IN_PROGRESS").length;
    const followUpCount = items.filter((i) => i.status === "FOLLOW_UP_REQUIRED").length;
    const resolvedCount = items.filter((i) => i.status === "RESOLVED").length;
    const completedCount = items.filter((i) => i.status === "COMPLETED").length;
    const cancelledCount = items.filter((i) => i.status === "CANCELLED").length;

    const activeCount = openCount + inProgressCount + followUpCount;
    const resolvedOrCompletedCount = resolvedCount + completedCount;
    const completionRatePercent = total > 0 ? Number(((resolvedOrCompletedCount / total) * 100).toFixed(1)) : 0;

    const now = new Date();
    const overdueCount = items.filter(
      (i) =>
        ["OPEN", "IN_PROGRESS", "FOLLOW_UP_REQUIRED"].includes(i.status) &&
        i.dueDate &&
        new Date(i.dueDate).getTime() < now.getTime()
    ).length;

    const resolvedWithDates = items.filter(
      (i) =>
        (i.status === "RESOLVED" || i.status === "COMPLETED") &&
        (i as any).completedAt &&
        i.createdAt &&
        !isNaN(new Date((i as any).completedAt).getTime()) &&
        !isNaN(new Date(i.createdAt).getTime())
    );

    let avgResolutionDays: number | null = null;
    if (resolvedWithDates.length > 0) {
      const totalDays = resolvedWithDates.reduce((acc, i) => {
        const diff = (new Date((i as any).completedAt).getTime() - new Date(i.createdAt).getTime()) / (1000 * 60 * 60 * 24);
        return acc + Math.max(0, diff);
      }, 0);
      avgResolutionDays = Number((totalDays / resolvedWithDates.length).toFixed(1));
    }

    const withSnapshots = items.filter(
      (i) =>
        (i.status === "RESOLVED" || i.status === "COMPLETED") &&
        (i as any).baselineSnapshot &&
        (i as any).postOutcomeSnapshot &&
        typeof (i as any).baselineSnapshot.gpa === "number" &&
        typeof (i as any).postOutcomeSnapshot.gpa === "number"
    );

    let observedGpaShift: number | null = null;
    let observedAttendanceShift: number | null = null;
    let observedRiskScoreShift: number | null = null;

    if (withSnapshots.length > 0) {
      const gpaDiff = withSnapshots.reduce((acc, i) => acc + ((i as any).postOutcomeSnapshot.gpa - (i as any).baselineSnapshot.gpa), 0);
      const attDiff = withSnapshots.reduce((acc, i) => acc + ((i as any).postOutcomeSnapshot.attendanceRate - (i as any).baselineSnapshot.attendanceRate), 0);
      const riskDiff = withSnapshots.reduce((acc, i) => acc + ((i as any).postOutcomeSnapshot.riskScore - (i as any).baselineSnapshot.riskScore), 0);

      observedGpaShift = Number((gpaDiff / withSnapshots.length).toFixed(2));
      observedAttendanceShift = Number((attDiff / withSnapshots.length).toFixed(1));
      observedRiskScoreShift = Number((riskDiff / withSnapshots.length).toFixed(1));
    }

    // Distribution by Type
    const distributionByType: Record<string, number> = {};
    for (const item of items) {
      if (item.interventionType) {
        distributionByType[item.interventionType] = (distributionByType[item.interventionType] || 0) + 1;
      }
    }

    // Distribution by Priority
    const distributionByPriority: Record<string, number> = {};
    for (const item of items) {
      if (item.priority) {
        distributionByPriority[item.priority] = (distributionByPriority[item.priority] || 0) + 1;
      }
    }

    return NextResponse.json({
      success: true,
      isDemoData: false,
      total,
      open: openCount,
      inProgress: inProgressCount,
      followUpRequired: followUpCount,
      resolved: resolvedCount,
      completed: completedCount,
      cancelled: cancelledCount,
      activeCount,
      resolvedOrCompletedCount,
      completionRatePercent,
      overdueCount,
      upcomingFollowUpsCount: followUpCount,
      avgResolutionDays,
      observedGpaShift,
      observedAttendanceShift,
      observedRiskScoreShift,
      summary: {
        totalInterventions: total,
        openCount,
        inProgressCount,
        followUpCount,
        resolvedCount: resolvedOrCompletedCount,
        cancelledCount,
        overdueCount,
        completionRate: completionRatePercent,
        averageDaysToResolution: avgResolutionDays ?? 0,
      },
      distributionByType,
      distributionByPriority,
      observedMetricChanges: {
        sampleSize: withSnapshots.length,
        averageGpaShift: observedGpaShift,
        averageAttendanceShift: observedAttendanceShift,
        averageRiskScoreShift: observedRiskScoreShift,
        disclaimer:
          "Metric shifts represent observed statistical associations across completed cases and should not be interpreted as proven causal effects.",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to load intervention analytics", message: err?.message },
      { status: 500 }
    );
  }
}
