"use client";

import * as React from "react";
import Link from "next/link";
import {
  Users,
  AlertTriangle,
  Clock,
  HeartHandshake,
  ArrowRight,
  ExternalLink,
  CheckCircle2,
  TrendingDown,
  BookOpen,
  Search,
  Sparkles,
} from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RiskBadge } from "@/components/ui/badge";
import { StaggerContainer, StaggerItem } from "@/components/layout/page-transition";
import { matchesStudentSearch } from "@/lib/search/search-normalizer";
import { formatSafeCgpa, formatSafeAttendance } from "@/lib/utils/safe-display";
import { AnimatedCounter, AnimatedNumber } from "@/components/ui/animated-counter";

interface Mentee {
  id: string;
  studentId: string;
  name: string;
  department?: string;
  academicYear?: string;
  division?: string;
  attendanceRate?: number;
  currentCgpa?: number;
  currentRiskLevel?: string;
  currentRiskScore?: number;
  riskClassification?: string;
  riskLevel?: string;
  riskScore?: number;
  isInsufficientData?: boolean;
  activeBacklogsCount?: number;
}

interface MentorOverviewProps {
  metrics: any;
  menteesList?: Mentee[];
  isLoading?: boolean;
}

export function MentorOverview({
  metrics,
  menteesList = [],
  isLoading = false,
}: MentorOverviewProps) {
  const [searchFilter, setSearchFilter] = React.useState("");

  const totalMentees = menteesList.length || metrics?.totalStudents || 0;
  const needingAttention = metrics?.needingAttentionCount ?? (metrics?.criticalRiskCount || 0) + (metrics?.moderateRiskCount || 0);

  const filteredMentees = menteesList.filter((m) =>
    matchesStudentSearch(m, searchFilter)
  );

  return (
    <StaggerContainer className="space-y-6">
      {/* 1. Mentor Hero Shelf */}
      <StaggerItem>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-[22px] bg-[#15241F] text-[#FBFCFA] p-6 border border-white/[0.08] shadow-[0_24px_50px_-30px_rgba(10,24,18,0.55)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-[12px] font-semibold text-white/70 uppercase tracking-wider">
                  Assigned Mentee Caseload
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-[14px] bg-[rgba(235,223,198,0.2)] text-[#ebdfc6] text-[11px] font-semibold border border-[#ebdfc6]/30">
                  Department Mentor
                </span>
              </div>

              <div className="text-[38px] sm:text-[44px] font-bold tracking-tight text-white leading-none font-mono">
                {isLoading ? (
                  <span className="animate-pulse">...</span>
                ) : (
                  <AnimatedCounter value={totalMentees} from={0} duration={1.6} />
                )}
              </div>
              <p className="text-[13px] text-white/60 mt-2 font-medium">
                Undergraduate mentees assigned for pastoral guidance, academic interventions, and attendance tracking.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs">
              <span className="text-white/60">Caseload Priority Active</span>
              <span className="font-semibold text-emerald-300">
                Avg: {metrics?.averageAttendanceRate ? <AnimatedNumber value={`${metrics.averageAttendanceRate}%`} /> : "Not recorded"}
              </span>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              title="Mentees at Risk"
              value={isLoading ? "..." : needingAttention}
              description={`${metrics?.criticalRiskCount ?? 0} critical · ${metrics?.moderateRiskCount ?? 0} moderate`}
              icon={AlertTriangle}
              dataLift={true}
              trend={{
                value: needingAttention === 0 ? "Evaluations Pending" : `${metrics?.criticalRiskCount ?? 0} Critical`,
                isPositive: needingAttention === 0,
              }}
            />

            <StatCard
              title="Attendance Concerns"
              value={isLoading ? "..." : (metrics?.averageAttendanceRate ? `${metrics?.chronicAbsenteeismCount ?? 0}` : "Not recorded")}
              description={metrics?.averageAttendanceRate ? "Below 75% cutoff threshold" : "0 recorded below cutoff"}
              icon={TrendingDown}
              dataLift={true}
              trend={{
                value: metrics?.averageAttendanceRate ? "Below 75%" : "Data Pending",
                isPositive: true,
              }}
            />

            <StatCard
              title="Intervention Cases"
              value={isLoading ? "..." : `${metrics?.activeInterventionsCount ?? 0}`}
              description="Active pastoral support"
              icon={HeartHandshake}
              dataLift={true}
              trend={{
                value: "Active",
                isPositive: true,
              }}
            />
          </div>
        </div>
      </StaggerItem>

      {/* 2. Mentees Roster Table */}
      <StaggerItem>
        <Card className="overflow-hidden">
          <CardHeader className="p-5 sm:p-6 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle>Mentee Caseload Directory</CardTitle>
                <CardDescription>
                  Review individual mentee risk trajectories and schedule targeted interventions.
                </CardDescription>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#59645E] dark:text-[#95A59C]" />
                  <input
                    type="text"
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder="Search assigned mentees..."
                    className="h-8 pl-8 pr-3 text-xs rounded-[16px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.1] text-[#16201B] dark:text-[#E9EFEA] placeholder:text-[#59645E]/60 dark:placeholder:text-[#95A59C]/60 focus:outline-none focus:ring-1 focus:ring-[#255446] dark:focus:ring-emerald-500"
                  />
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] text-[#59645E] dark:text-[#95A59C] font-semibold text-[11px] uppercase tracking-wider">
                    <th className="py-3.5 px-5">Mentee</th>
                    <th className="py-3.5 px-3 text-center">PRN / ID</th>
                    <th className="py-3.5 px-3 text-center">Class / Cohort</th>
                    <th className="py-3.5 px-3 text-center">Attendance</th>
                    <th className="py-3.5 px-3 text-center">CGPA</th>
                    <th className="py-3.5 px-3 text-center">Backlogs</th>
                    <th className="py-3.5 px-3 text-center">Risk Level</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(20,32,27,0.04)] dark:divide-white/[0.04]">
                  {filteredMentees.length > 0 ? (
                    filteredMentees.map((m) => (
                      <tr key={m.id || m.studentId} className="hover:bg-[rgba(20,32,27,0.02)] dark:hover:bg-white/[0.03] transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="font-bold text-[#16201B] dark:text-[#E9EFEA] text-[13.5px]">{m.name}</div>
                          <div className="text-[11px] text-[#59645E] dark:text-[#95A59C]">{m.department || "Engineering"}</div>
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono font-medium text-[#16201B] dark:text-[#E9EFEA]">
                          {m.studentId}
                        </td>
                        <td className="py-3.5 px-3 text-center font-medium text-[#59645E] dark:text-[#95A59C]">
                          {m.academicYear && m.division ? `${m.academicYear}-${m.division}` : "Assigned"}
                        </td>
                        <td className="py-3.5 px-3 text-center font-medium">
                          <span
                            className={
                              (m.attendanceRate ?? 100) < 75
                                ? "text-rose-600 dark:text-rose-400 font-bold"
                                : "text-[#16201B] dark:text-[#E9EFEA]"
                            }
                          >
                            {formatSafeAttendance(m.attendanceRate)}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-center font-medium text-[#16201B] dark:text-[#E9EFEA]">
                          {formatSafeCgpa(m.currentCgpa, {
                            academicYear: m.academicYear,
                            suffix: " / 10",
                          })}
                        </td>
                        <td className="py-3.5 px-3 text-center font-medium text-[#59645E] dark:text-[#95A59C]">
                          {m.activeBacklogsCount ?? 0}
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <RiskBadge level={(m.riskClassification || m.currentRiskLevel || m.riskLevel as any) || "LOW"} size="sm" isInsufficientData={Boolean(m.isInsufficientData)} />
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <Link href={`/students/${m.studentId || m.id}`}>
                            <Button variant="ghost" size="sm" className="h-7 text-xs font-semibold text-[#255446] dark:text-emerald-400 dark:hover:bg-white/[0.06]">
                              <span>Profile</span>
                              <ArrowRight className="w-3 h-3 ml-1" />
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-[#59645E] dark:text-[#95A59C] font-medium">
                        {isLoading ? "Loading mentee caseload..." : "No mentees matching your search."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </StaggerItem>
    </StaggerContainer>
  );
}
