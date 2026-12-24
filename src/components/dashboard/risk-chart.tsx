"use client";

import * as React from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Shield, Clock } from "lucide-react";
import { InteractiveBarChart } from "@/components/charts/interactive-bar-chart";
import { DistributionStackbar } from "@/components/charts/distribution-stackbar";

interface RiskDistributionChartProps {
  metrics?: {
    totalStudents?: number;
    criticalRiskCount?: number;
    moderateRiskCount?: number;
    lowRiskCount?: number;
    unassessedRiskCount?: number;
    totalAssessed?: number;
    assessmentCoveragePct?: number;
    assessmentCoverageText?: string;
  };
}

export function RiskDistributionChart({ metrics }: RiskDistributionChartProps) {
  const total = metrics?.totalStudents ?? 6228;
  const critical = metrics?.criticalRiskCount ?? 0;
  const moderate = metrics?.moderateRiskCount ?? 0;
  const low = metrics?.lowRiskCount ?? 0;

  // Calculate unassessed (pending) count ensuring all students are accounted for
  const explicitUnassessed = metrics?.unassessedRiskCount;
  const unassessed =
    explicitUnassessed !== undefined
      ? explicitUnassessed
      : Math.max(0, total - (critical + moderate + low));

  const assessedTotal = critical + moderate + low;
  const coveragePct =
    metrics?.assessmentCoveragePct !== undefined
      ? metrics.assessmentCoveragePct.toFixed(1)
      : total > 0
      ? ((assessedTotal / total) * 100).toFixed(1)
      : "0.0";

  const criticalPct = total > 0 ? ((critical / total) * 100).toFixed(1) : "0.0";
  const moderatePct = total > 0 ? ((moderate / total) * 100).toFixed(1) : "0.0";
  const lowPct = total > 0 ? ((low / total) * 100).toFixed(1) : "0.0";
  const unassessedPct = total > 0 ? ((unassessed / total) * 100).toFixed(1) : "100.0";

  const chartData = [
    {
      id: "critical",
      label: "Critical",
      value: critical,
      color: "#B23A2A", // Olvara bad
      percentage: `${criticalPct}%`,
      description: "Attendance deficit (<65%) or cumulative CGPA probation",
    },
    {
      id: "moderate",
      label: "Moderate",
      value: moderate,
      color: "#D39447", // Olvara amber
      percentage: `${moderatePct}%`,
      description: "Active backlogs or warning attendance (65–74.9%)",
    },
    {
      id: "low",
      label: "Good Standing",
      value: low,
      color: "#255446", // Olvara primary forest
      percentage: `${lowPct}%`,
      description: "Fully compliant with institutional academic benchmarks",
    },
    {
      id: "unassessed",
      label: "Assessment Pending",
      value: unassessed,
      color: "#59645E", // Olvara muted sage
      percentage: `${unassessedPct}%`,
      description: "Continuous evaluation & attendance records pending entry",
    },
  ];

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
              <Shield className="w-4 h-4 text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
            </div>
            <CardTitle className="text-[16px] sm:text-[17px] font-semibold text-[#16201B] dark:text-[#E9EFEA]">
              Academic Risk Stratification
            </CardTitle>
          </div>
          <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1">
            Deterministic rule-v2.0 distribution across {total.toLocaleString()} monitored students
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10.5px] px-2.5 py-1 rounded-[14px] bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] font-semibold">
            Coverage: {coveragePct}% ({assessedTotal}/{total.toLocaleString()})
          </span>
          <span className="font-mono text-[10.5px] uppercase tracking-wider font-semibold px-2 py-1 rounded-[14px] bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] hidden sm:inline-block">
            rule-v2.0
          </span>
        </div>
      </CardHeader>

      <CardContent className="p-5 sm:p-6 space-y-4">
        {/* Interactive Custom Olvara Bar Chart */}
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

        {/* Breakdown Indicator Grid - 4 Tiers */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
          {chartData.map((tier) => (
            <div
              key={tier.id}
              className="p-3 rounded-[16px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.04)] dark:border-white/[0.06] flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11.5px] font-semibold text-[#59645E] dark:text-[#95A59C] truncate">
                  {tier.label}
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: tier.color }}
                  aria-hidden="true"
                />
              </div>

              <div className="flex items-baseline justify-between mt-1">
                <span className="font-mono text-lg font-bold text-[#16201B] dark:text-[#E9EFEA]">
                  {tier.value.toLocaleString()}
                </span>
                <span className="font-mono text-[11px] text-[#59645E] dark:text-[#95A59C] font-semibold">
                  {tier.percentage}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Institutional Evaluation Status Banner */}
        {unassessed > 0 && assessedTotal === 0 && (
          <div className="p-3 rounded-[14px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] flex items-center gap-2.5 text-xs text-[#59645E] dark:text-[#95A59C]">
            <Clock className="w-4 h-4 text-[#87948D] shrink-0" />
            <span>
              <strong>Continuous Evaluation Status:</strong> 100% of enrolled students ({total.toLocaleString()}) are awaiting term attendance and internal continuous assessments before final risk classification.
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
