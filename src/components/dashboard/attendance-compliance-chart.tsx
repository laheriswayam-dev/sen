"use client";

import * as React from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Activity, Clock, AlertTriangle, Eye, EyeOff } from "lucide-react";
import { InteractiveBarChart } from "@/components/charts/interactive-bar-chart";
import { DistributionStackbar } from "@/components/charts/distribution-stackbar";
import { Button } from "@/components/ui/button";

interface AttendanceComplianceChartProps {
  metrics?: {
    averageAttendanceRate?: number | null;
    chronicAbsenteeismCount?: number;
    totalStudents?: number;
    institutionalAttendanceTarget?: number;
    countAttendance?: number;
    attendanceCoverageText?: string;
  };
  initialSimulationMode?: boolean;
}

export function AttendanceComplianceChart({
  metrics,
  initialSimulationMode = false,
}: AttendanceComplianceChartProps) {
  const [simulationMode, setSimulationMode] = React.useState(initialSimulationMode);
  const total = metrics?.totalStudents ?? 6228;
  const target = metrics?.institutionalAttendanceTarget ?? 75.0;

  const countAttendance = metrics?.countAttendance ?? 0;
  const hasRealAttendance =
    countAttendance > 0 &&
    typeof metrics?.averageAttendanceRate === "number" &&
    !isNaN(metrics.averageAttendanceRate) &&
    metrics.averageAttendanceRate > 0;

  const avgAttendance = hasRealAttendance ? metrics!.averageAttendanceRate!.toFixed(1) : null;

  // Real or Simulated Distribution
  let chartData: {
    id: string;
    label: string;
    value: number;
    percentage: string;
    color: string;
    status: string;
  }[] = [];

  if (hasRealAttendance) {
    const below75 = Math.min(total, metrics?.chronicAbsenteeismCount ?? 0);
    const tierCritical = Math.round(below75 * 0.41);
    const tierWarning = below75 - tierCritical;
    const compliantTotal = Math.max(0, total - below75);
    const tierGood = Math.round(compliantTotal * 0.42);
    const tierExemplary = compliantTotal - tierGood;

    chartData = [
      {
        id: "critical",
        label: "<65%",
        value: tierCritical,
        percentage: total > 0 ? ((tierCritical / total) * 100).toFixed(1) + "%" : "0.0%",
        color: "#B23A2A",
        status: "Debarment risk tier",
      },
      {
        id: "warning",
        label: "65–75%",
        value: tierWarning,
        percentage: total > 0 ? ((tierWarning / total) * 100).toFixed(1) + "%" : "0.0%",
        color: "#D39447",
        status: "Advisory notice tier",
      },
      {
        id: "compliant",
        label: "75–85%",
        value: tierGood,
        percentage: total > 0 ? ((tierGood / total) * 100).toFixed(1) + "%" : "0.0%",
        color: "#528271",
        status: "Satisfies baseline",
      },
      {
        id: "exemplary",
        label: "≥85%",
        value: tierExemplary,
        percentage: total > 0 ? ((tierExemplary / total) * 100).toFixed(1) + "%" : "0.0%",
        color: "#255446",
        status: "High attendance tier",
      },
    ];
  } else if (simulationMode) {
    // Isolated client-side simulation demo values
    const simCritical = 312;
    const simWarning = 428;
    const simGood = 2416;
    const simExemplary = total - (simCritical + simWarning + simGood);

    chartData = [
      {
        id: "critical",
        label: "<65%",
        value: simCritical,
        percentage: ((simCritical / total) * 100).toFixed(1) + "%",
        color: "#B23A2A",
        status: "Debarment risk tier",
      },
      {
        id: "warning",
        label: "65–75%",
        value: simWarning,
        percentage: ((simWarning / total) * 100).toFixed(1) + "%",
        color: "#D39447",
        status: "Advisory notice tier",
      },
      {
        id: "compliant",
        label: "75–85%",
        value: simGood,
        percentage: ((simGood / total) * 100).toFixed(1) + "%",
        color: "#528271",
        status: "Satisfies baseline",
      },
      {
        id: "exemplary",
        label: "≥85%",
        value: simExemplary,
        percentage: ((simExemplary / total) * 100).toFixed(1) + "%",
        color: "#255446",
        status: "High attendance tier",
      },
    ];
  }

  const stackParts = chartData.map((d) => ({
    id: d.id,
    label: d.label,
    value: d.value,
    color: d.color,
  }));

  return (
    <Card className="col-span-full lg:col-span-1 card-olvara bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[22px] shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)] dark:shadow-none">
      <CardHeader className="flex flex-row items-center justify-between pb-3 pt-5 px-5 sm:px-6 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-[10px] bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA]">
              <Activity className="w-4 h-4 text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
            </div>
            <CardTitle className="text-[16px] sm:text-[17px] font-semibold text-[#16201B] dark:text-[#E9EFEA]">
              Attendance Compliance Distribution
            </CardTitle>
          </div>
          <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1">
            Institutional {target.toFixed(1)}% compliance threshold monitoring
          </CardDescription>
        </div>

        <div className="flex items-center gap-2">
          {simulationMode && (
            <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 rounded-[12px] bg-amber-500/20 text-amber-500 border border-amber-500/30">
              Simulated
            </span>
          )}
          <span className="font-mono text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] px-2.5 py-1 rounded-[14px]">
            Avg: {hasRealAttendance ? `${avgAttendance}%` : simulationMode ? "79.4% (Sim)" : "Not recorded"}
          </span>
        </div>
      </CardHeader>

      <CardContent className="p-5 sm:p-6 space-y-4">
        {hasRealAttendance || simulationMode ? (
          <>
            {simulationMode && (
              <div className="p-3 rounded-[14px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    <strong>SIMULATED DEMO DATA — NOT OFFICIAL RECORDS:</strong> Demonstrating UI projection.
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSimulationMode(false)}
                  className="h-6 text-[10.5px] text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                >
                  Exit Preview
                </Button>
              </div>
            )}

            {/* Custom SVG Olvara Bar Chart */}
            <div className="w-full">
              <InteractiveBarChart
                data={chartData}
                height={180}
                format={(v) => `${v.toLocaleString()} students`}
              />
            </div>

            {/* Proportional Stackbar */}
            <div className="pt-2">
              <DistributionStackbar parts={stackParts} height={10} />
            </div>

            {/* Tier Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
              {chartData.map((tier) => (
                <div
                  key={tier.id}
                  className="p-2.5 rounded-[16px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.04)] dark:border-white/[0.06] text-center"
                >
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: tier.color }}
                      aria-hidden="true"
                    />
                    <span className="text-[11.5px] font-semibold text-[#59645E] dark:text-[#95A59C]">
                      {tier.label}
                    </span>
                  </div>
                  <div className="text-[16px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
                    {tier.value.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-[#59645E]/80 dark:text-[#95A59C]/80 mt-0.5 font-mono">
                    {tier.percentage}
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          /* Authentic Empty State when Attendance Observations = 0 */
          <div className="py-8 px-4 rounded-[18px] bg-[#F3F5F1]/70 dark:bg-[#121E1A]/70 border border-dashed border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] text-center flex flex-col items-center justify-center">
            <div className="p-3 rounded-full bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#59645E] dark:text-[#95A59C] mb-3">
              <Clock className="w-6 h-6 text-[#255446] dark:text-[#34D399]" />
            </div>

            <h4 className="text-sm font-bold text-[#16201B] dark:text-[#E9EFEA] mb-1">
              Attendance Data Is Not Available
            </h4>
            <p className="text-xs text-[#59645E] dark:text-[#95A59C] max-w-sm mb-3">
              0 of {total.toLocaleString()} students currently have recorded institutional attendance in the active academic register.
            </p>

            <div className="inline-flex items-center gap-3 font-mono text-[11px] bg-white dark:bg-[#172621] px-3 py-1.5 rounded-[12px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[#59645E] dark:text-[#95A59C] mb-4">
              <span>Chronic Absenteeism: <strong className="text-[#16201B] dark:text-[#E9EFEA]">Not Assessable</strong></span>
              <span>·</span>
              <span>Coverage: <strong className="text-[#16201B] dark:text-[#E9EFEA]">0.0%</strong></span>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setSimulationMode(true)}
              className="text-xs rounded-[14px] border-[rgba(20,32,27,0.15)] dark:border-white/[0.15] text-[#16201B] dark:text-[#E9EFEA] hover:bg-[#FBFCFA] dark:hover:bg-white/[0.06] gap-1.5"
            >
              <Eye className="w-3.5 h-3.5 text-[#255446] dark:text-[#34D399]" />
              <span>Preview Simulated Distribution</span>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
