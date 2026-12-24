"use client";

import * as React from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { TrendingDown, TrendingUp, CheckCircle2, AlertCircle, Clock, Activity } from "lucide-react";
import { AnimatedNumber } from "@/components/ui/animated-number";

interface AttendanceAcademicSummaryProps {
  metrics?: {
    averageAttendanceRate?: number;
    averageAttendanceRateDisplay?: string;
    chronicAbsenteeismCount?: number;
    avgLmsHours?: number;
    avgLmsHoursDisplay?: string;
    gpaAverage?: number;
    gpaAverageDisplay?: string;
    avgAssignmentSubmissionRate?: number;
    institutionalAttendanceTarget?: number;
    totalStudents?: number;
    criticalRiskCount?: number;
    moderateRiskCount?: number;
    lowRiskCount?: number;
  };
  isLoading?: boolean;
}

export function AttendanceAcademicSummary({
  metrics,
  isLoading = false,
}: AttendanceAcademicSummaryProps = {}) {
  const avgAttendance = metrics?.averageAttendanceRate ?? 0;
  const attendanceDisplay = metrics?.averageAttendanceRateDisplay || `${avgAttendance.toFixed(1)}%`;
  const chronicAbsenteeism = metrics?.chronicAbsenteeismCount ?? 0;
  const avgLmsHoursDisplay = metrics?.avgLmsHoursDisplay || (metrics?.avgLmsHours ? `${metrics.avgLmsHours} hrs` : "N/A");
  const gpaAvg = metrics?.gpaAverage ?? 0;
  const gpaDisplay = metrics?.gpaAverageDisplay || (gpaAvg > 0 ? `${gpaAvg.toFixed(2)} / 10.0` : "N/A");
  const assignmentRate = metrics?.avgAssignmentSubmissionRate ?? 0;
  const targetAttendance = metrics?.institutionalAttendanceTarget ?? 75.0;

  const attendancePercentForBar = Math.min(100, Math.max(0, avgAttendance));
  const gpaPercentForBar = Math.min(100, Math.max(0, (gpaAvg / 10.0) * 100));

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 col-span-full">
      {/* Attendance Metrics */}
      <Card className="shadow-sm border-slate-200 dark:border-white/[0.08]">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-bold text-slate-900 dark:text-[#E9EFEA]">Attendance Pulse & Engagement</CardTitle>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
              Live Cohort Metrics
            </span>
          </div>
          <CardDescription className="text-xs text-slate-500 dark:text-[#95A59C]">
            Database-backed average vs institutional policy thresholds
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="flex justify-between text-xs font-medium mb-1">
              <span className="text-slate-700 dark:text-[#E9EFEA]">Measured Cohort Average Attendance</span>
              <span className="font-bold text-slate-900 dark:text-[#E9EFEA]">
                {isLoading ? "..." : <AnimatedNumber value={attendanceDisplay} />}
              </span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-white/[0.08] rounded-full h-2.5 overflow-hidden">
              <div
                className={`h-2.5 rounded-full transition-all duration-500 ${
                  avgAttendance >= targetAttendance ? "bg-blue-600" : "bg-amber-500"
                }`}
                style={{ width: `${attendancePercentForBar}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-500 dark:text-[#95A59C] mt-1">
              <span>Benchmark Target: 75.0%</span>
              <span className={avgAttendance < targetAttendance ? "text-red-600 dark:text-rose-400 font-semibold" : "text-emerald-700 dark:text-emerald-400 font-medium"}>
                {avgAttendance >= targetAttendance ? "Compliant with Target" : "Below 75% Target"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3 bg-slate-50 dark:bg-[#121E1A] rounded-lg border border-slate-200/80 dark:border-white/[0.08]">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-[#95A59C] block uppercase">Students &lt; 75% Attendance</span>
              <span className="text-lg font-bold text-red-600 dark:text-rose-400">
                {isLoading ? "..." : <AnimatedNumber value={chronicAbsenteeism} />}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-[#95A59C] block">Flagged for automated notice</span>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-[#121E1A] rounded-lg border border-slate-200/80 dark:border-white/[0.08]">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-[#95A59C] block uppercase">Avg LMS Active Time</span>
              <span className="text-lg font-bold text-slate-900 dark:text-[#E9EFEA]">
                {isLoading ? "..." : avgLmsHoursDisplay}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-[#95A59C] block">Per student / week</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Academic Performance Pulse */}
      <Card className="shadow-sm border-slate-200 dark:border-white/[0.08]">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-bold text-slate-900 dark:text-[#E9EFEA]">Academic Standing & Coursework Pulse</CardTitle>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
              Live Standing
            </span>
          </div>
          <CardDescription className="text-xs text-slate-500 dark:text-[#95A59C]">
            Cohort CGPA distribution and assignment submission metrics
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="flex justify-between text-xs font-medium mb-1">
              <span className="text-slate-700 dark:text-[#E9EFEA]">Measured Cohort Average CGPA</span>
              <span className="font-bold text-slate-900 dark:text-[#E9EFEA]">
                {isLoading ? "..." : <AnimatedNumber value={gpaDisplay} />}
              </span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-white/[0.08] rounded-full h-2.5 overflow-hidden">
              <div
                className={`h-2.5 rounded-full transition-all duration-500 ${
                  gpaAvg >= 6.25 ? "bg-emerald-600" : "bg-amber-500"
                }`}
                style={{ width: `${gpaPercentForBar}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-500 dark:text-[#95A59C] mt-1">
              <span>Good Standing: &ge; 5.0 CGPA</span>
              <span className={gpaAvg >= 5.0 ? "text-emerald-700 dark:text-emerald-400 font-medium" : "text-red-600 dark:text-rose-400 font-semibold"}>
                {gpaAvg >= 5.0 ? "Cohort In Good Standing" : "Academic Probation Risk"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3 bg-slate-50 dark:bg-[#121E1A] rounded-lg border border-slate-200/80 dark:border-white/[0.08]">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-[#95A59C] block uppercase">Critical Risk Cohort</span>
              <span className="text-lg font-bold text-amber-600 dark:text-amber-400">
                {isLoading ? "..." : (
                  <>
                    <AnimatedNumber value={metrics?.criticalRiskCount ?? 0} /> Students
                  </>
                )}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-[#95A59C] block">rule-v2.0 score &ge; 60 pts</span>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-[#121E1A] rounded-lg border border-slate-200/80 dark:border-white/[0.08]">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-[#95A59C] block uppercase">Avg Assignment Rate</span>
              <span className="text-lg font-bold text-slate-900 dark:text-[#E9EFEA]">
                {isLoading ? "..." : assignmentRate > 0 ? (
                  <AnimatedNumber value={`${assignmentRate.toFixed(1)}%`} />
                ) : (
                  "N/A"
                )}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-[#95A59C] block">Timely submissions</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
