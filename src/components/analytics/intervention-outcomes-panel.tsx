"use client";

import * as React from "react";
import { Award, Info, Activity, Clock, CheckCircle, AlertOctagon, HelpCircle } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";

export interface InterventionWorkloadData {
  total?: number;
  totalCases?: number;
  open?: number;
  openCases?: number;
  inProgress?: number;
  inProgressCases?: number;
  followUpRequired?: number;
  followUpRequiredCases?: number;
  upcomingFollowUpsCount?: number;
  resolved?: number;
  resolvedCases?: number;
  completed?: number;
  completedCases?: number;
  cancelled?: number;
  cancelledCases?: number;
  activeCount?: number;
  overdueCount?: number;
  overdueCases?: number;
  completionRate?: number;
  completionRatePercent?: number;
  avgResolutionDays?: number | null;
  averageDaysToResolution?: number | null;
  summary?: {
    totalInterventions?: number;
    openCount?: number;
    inProgressCount?: number;
    followUpCount?: number;
    resolvedCount?: number;
    cancelledCount?: number;
    overdueCount?: number;
    completionRate?: number;
    averageDaysToResolution?: number;
  };
  observedMetricChanges?: {
    sampleSize?: number;
    averageGpaShift?: number | null;
    averageAttendanceShift?: number | null;
    averageRiskScoreShift?: number | null;
    disclaimer?: string;
  };
}

interface InterventionOutcomesPanelProps {
  data?: InterventionWorkloadData | null;
  isLoading?: boolean;
}

export function InterventionOutcomesPanel({
  data,
  isLoading,
}: InterventionOutcomesPanelProps) {
  const total = data?.total ?? data?.totalCases ?? data?.summary?.totalInterventions ?? 0;
  const openCount = data?.open ?? data?.openCases ?? data?.summary?.openCount ?? 0;
  const inProgressCount = data?.inProgress ?? data?.inProgressCases ?? data?.summary?.inProgressCount ?? 0;
  const followUp = data?.followUpRequired ?? data?.followUpRequiredCases ?? data?.summary?.followUpCount ?? data?.upcomingFollowUpsCount ?? 0;
  const overdue = data?.overdueCount ?? data?.overdueCases ?? data?.summary?.overdueCount ?? 0;
  const resRate = data?.completionRatePercent ?? data?.completionRate ?? data?.summary?.completionRate ?? 0;
  const avgDays = data?.avgResolutionDays ?? data?.averageDaysToResolution ?? null;

  const observed = data?.observedMetricChanges;
  const sampleSize = observed?.sampleSize ?? 0;
  const gpaShift = observed?.averageGpaShift;
  const attShift = observed?.averageAttendanceShift;
  const riskShift = observed?.averageRiskScoreShift;

  return (
    <div className="space-y-6">
      {/* 1. Caseload KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] border-l-4 border-l-[#255446] dark:border-l-emerald-400 shadow-xs">
          <CardHeader className="pb-1 pt-3.5 px-4 flex flex-row items-center justify-between">
            <CardTitle className="text-[11px] font-bold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">
              Total Caseload
            </CardTitle>
            <Activity className="w-4 h-4 text-[#255446] dark:text-emerald-400" aria-hidden="true" />
          </CardHeader>
          <CardContent className="px-4 pb-3.5">
            <div className="text-2xl font-bold font-mono text-[#16201B] dark:text-[#E9EFEA]">
              {total}
            </div>
            <p className="text-[11px] text-[#59645E] dark:text-[#95A59C] mt-0.5">
              Active & historical cases in authorized scope
            </p>
          </CardContent>
        </Card>

        <Card className="border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] border-l-4 border-l-amber-600 dark:border-l-amber-400 shadow-xs">
          <CardHeader className="pb-1 pt-3.5 px-4 flex flex-row items-center justify-between">
            <CardTitle className="text-[11px] font-bold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">
              Pending Follow-Ups
            </CardTitle>
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </CardHeader>
          <CardContent className="px-4 pb-3.5">
            <div className="text-2xl font-bold font-mono text-amber-700 dark:text-amber-400">
              {followUp}
            </div>
            <p className="text-[11px] text-[#59645E] dark:text-[#95A59C] mt-0.5">
              Scheduled check-ins requiring faculty review
            </p>
          </CardContent>
        </Card>

        <Card className="border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] border-l-4 border-l-rose-600 dark:border-l-rose-400 shadow-xs">
          <CardHeader className="pb-1 pt-3.5 px-4 flex flex-row items-center justify-between">
            <CardTitle className="text-[11px] font-bold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">
              Overdue Cases
            </CardTitle>
            <AlertOctagon className="w-4 h-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
          </CardHeader>
          <CardContent className="px-4 pb-3.5">
            <div className="text-2xl font-bold font-mono text-rose-600 dark:text-rose-400">
              {overdue}
            </div>
            <p className="text-[11px] text-[#59645E] dark:text-[#95A59C] mt-0.5">
              Open/in-progress cases past due date
            </p>
          </CardContent>
        </Card>

        <Card className="border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] border-l-4 border-l-emerald-600 dark:border-l-emerald-400 shadow-xs">
          <CardHeader className="pb-1 pt-3.5 px-4 flex flex-row items-center justify-between">
            <CardTitle className="text-[11px] font-bold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">
              Resolution Rate
            </CardTitle>
            <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </CardHeader>
          <CardContent className="px-4 pb-3.5">
            <div className="text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400">
              {resRate}%
            </div>
            <p className="text-[11px] text-[#59645E] dark:text-[#95A59C] mt-0.5">
              {avgDays !== null && avgDays > 0 ? `Avg ${avgDays} days to resolution` : "No resolved cases in active term"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 2. Observed Pre/Post Outcome Shifts Card */}
      <Card className="card-olvara">
        <CardHeader className="pb-2 pt-4 px-5">
          <CardTitle className="text-sm font-bold text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-2">
            <Award className="w-4 h-4 text-[#255446] dark:text-emerald-400" aria-hidden="true" />
            Observed Pre/Post Support Trajectory Shifts
          </CardTitle>
          <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C]">
            Statistical comparison between student baseline snapshots at case creation and post-resolution metrics
          </CardDescription>
        </CardHeader>
        <CardContent className="p-5 space-y-4">
          {sampleSize > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-[14px] bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50">
                <span className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 block">Observed CGPA Shift</span>
                <div className="text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400 mt-1">
                  {typeof gpaShift === "number"
                    ? (gpaShift >= 0 ? "+" : "") + gpaShift.toFixed(2)
                    : "N/A"}
                </div>
                <span className="text-[10px] text-emerald-700 dark:text-emerald-300 block mt-1">
                  Across {sampleSize} completed cases with snapshots
                </span>
              </div>

              <div className="p-4 rounded-[14px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                <span className="text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] block">Observed Attendance Shift</span>
                <div className="text-2xl font-bold font-mono text-[#255446] dark:text-emerald-400 mt-1">
                  {typeof attShift === "number"
                    ? (attShift >= 0 ? "+" : "") + attShift.toFixed(1) + "%"
                    : "N/A"}
                </div>
                <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block mt-1">
                  Attendance rate trajectory recovery
                </span>
              </div>

              <div className="p-4 rounded-[14px] bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/50">
                <span className="text-xs font-semibold text-teal-900 dark:text-teal-200 block">Observed Risk Reduction</span>
                <div className="text-2xl font-bold font-mono text-[#255446] dark:text-emerald-400 mt-1">
                  {typeof riskShift === "number"
                    ? (riskShift >= 0 ? "+" : "") + riskShift.toFixed(1) + " pts"
                    : "N/A"}
                </div>
                <span className="text-[10px] text-teal-700 dark:text-teal-300 block mt-1">
                  Deterministic risk score reduction
                </span>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-[16px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#16201B] dark:text-[#E9EFEA] flex items-center justify-center mx-auto">
                <Award className="w-5 h-5" aria-hidden="true" />
              </div>
              <h4 className="text-xs font-bold text-[#16201B] dark:text-[#E9EFEA]">
                No Completed Cases With Pre/Post Snapshots
              </h4>
              <p className="text-[11px] text-[#59645E] dark:text-[#95A59C] max-w-lg mx-auto leading-relaxed">
                Observed outcome trajectory shifts (CGPA, attendance, and risk reduction) are calculated exclusively from
                resolved or completed cases possessing verified baseline and closing snapshot evaluations.
                Currently, all {total} monitored cases are active ({openCount} Open, {inProgressCount} In Progress).
                Empirical trajectory shifts will be dynamically calculated once cases conclude with verified post-outcome snapshots.
              </p>
            </div>
          )}

          {/* Mandatory Methodological Non-Causal Notice */}
          <div className="p-3 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-lg text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <span className="font-semibold block">Methodological Notice (Non-Causal Association):</span>
              <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                {observed?.disclaimer ||
                  "Metric shifts represent observed statistical associations across completed cases and should not be interpreted as proven causal effects. Academic outcomes may be influenced by concurrent coursework, term examination timing, or unmeasured external factors."}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
