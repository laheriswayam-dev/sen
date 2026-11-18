"use client";

import * as React from "react";
import { Filter, BarChart3, AlertCircle, Layers, GraduationCap, CheckCircle2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { InteractiveBarChart } from "@/components/charts/interactive-bar-chart";
import { DistributionStackbar } from "@/components/charts/distribution-stackbar";
import { SelectDropdown } from "@/components/ui/select-dropdown";
import { AnimatedNumber } from "@/components/ui/animated-number";

interface DepartmentData {
  // Authoritative API fields
  code?: string;
  name?: string;
  studentCount?: number;
  averageCgpa?: number;
  averageAttendance?: number;
  classCount?: number;
  criticalRiskCount?: number;
  moderateRiskCount?: number;
  needingAttentionCount?: number;
  totalBacklogs?: number;
  studentsWithBacklogsCount?: number;
  hodName?: string;
  hodEmail?: string;
  mentorName?: string;
  mentorEmail?: string;

  // Legacy aliases
  department?: string;
  total?: number;
  avgGpa?: number;
  avgAttendance?: number;
  criticalCount?: number;
  moderateCount?: number;
  lowCount?: number;
}

interface CohortData {
  cohort: string;
  total: number;
  avgGpa: number;
  avgAttendance: number;
  criticalCount: number;
  moderateCount: number;
  lowCount: number;
}

interface DistributionBucket {
  range: string;
  count: number;
}

interface CohortPerformanceExplorerProps {
  deptData: DepartmentData[];
  cohortData: CohortData[];
  gpaData: DistributionBucket[];
  attData: DistributionBucket[];
  isLoading?: boolean;
  userRole?: string;
  selectedDept: string;
  setSelectedDept: (dept: string) => void;
  selectedCohort: string;
  setSelectedCohort: (cohort: string) => void;
  selectedSemester: string;
  setSelectedSemester: (sem: string) => void;
  onResetFilters: () => void;
}

export function CohortPerformanceExplorer({
  deptData,
  cohortData,
  gpaData,
  attData,
  isLoading,
  userRole,
  selectedDept,
  setSelectedDept,
  selectedCohort,
  setSelectedCohort,
  selectedSemester,
  setSelectedSemester,
  onResetFilters,
}: CohortPerformanceExplorerProps) {
  const isFiltered = selectedDept !== "ALL" || selectedCohort !== "ALL" || selectedSemester !== "ALL";

  // Map department data for InteractiveBarChart
  const deptBarData = React.useMemo(() => {
    return deptData.map((d) => {
      const rawDeptName = d.department || d.name || d.code || "Unknown";
      const displayName = rawDeptName.trim() || "Unknown";
      const stableId = d.code || d.department || d.name || "Unknown";
      const value = d.total ?? d.studentCount ?? 0;
      const secondaryValue = d.avgGpa ?? d.averageCgpa ?? 0;

      return {
        id: stableId,
        label: displayName.length > 15 ? displayName.split(" ")[0] : displayName,
        value,
        secondaryValue,
      };
    });
  }, [deptData]);

  // Map GPA distribution
  const gpaBarData = React.useMemo(() => {
    return gpaData.map((b) => ({
      id: b.range,
      label: b.range,
      value: b.count,
    }));
  }, [gpaData]);

  // Map Attendance distribution
  const attBarData = React.useMemo(() => {
    return attData.map((b) => ({
      id: b.range,
      label: b.range,
      value: b.count,
    }));
  }, [attData]);

  return (
    <div className="space-y-6">
      {/* 1. Scope Filter Bar */}
      <div className="bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[18px] p-3 sm:p-4 shadow-[0_1px_2px_rgba(20,32,27,0.04)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#15241F] dark:text-[#E9EFEA]">
          <Filter className="w-3.5 h-3.5 text-[#255446] dark:text-emerald-400" aria-hidden="true" />
          <span>Scope Filters:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {userRole === "INSTITUTION_ADMIN" && (
            <SelectDropdown
              value={selectedDept}
              onChange={(val) => setSelectedDept(val)}
              widthClass="w-56"
              size="sm"
              options={[
                { value: "ALL", label: "All Departments (6)" },
                { value: "Computer Science & Engineering", label: "Computer Science & Eng" },
                { value: "Information Technology", label: "Information Technology" },
                { value: "Electronics & Telecommunication", label: "Electronics & Telecom" },
                { value: "Mechanical Engineering", label: "Mechanical Engineering" },
                { value: "Civil Engineering", label: "Civil Engineering" },
                { value: "Applied Sciences", label: "Applied Sciences" },
              ]}
            />
          )}

          <SelectDropdown
            value={selectedCohort}
            onChange={(val) => setSelectedCohort(val)}
            widthClass="w-36"
            size="sm"
            options={[
              { value: "ALL", label: "All Cohorts" },
              { value: "2023-2027", label: "2023-2027" },
              { value: "2024-2028", label: "2024-2028" },
              { value: "2025-2029", label: "2025-2029" },
            ]}
          />

          <SelectDropdown
            value={selectedSemester}
            onChange={(val) => setSelectedSemester(val)}
            widthClass="w-36"
            size="sm"
            options={[
              { value: "ALL", label: "All Semesters" },
              ...[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({
                value: String(s),
                label: `Semester ${s}`,
              })),
            ]}
          />

          {isFiltered && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs h-7 px-2.5 rounded-[12px] text-[#59645E] dark:text-[#95A59C] hover:text-[#15241F] dark:hover:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B]"
              onClick={onResetFilters}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* 2. Department & Cohort Comparative Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Department Comparison Chart */}
        <Card dataLift className="bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
          <CardHeader className="p-5 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-[15px] font-bold text-[#15241F] dark:text-[#E9EFEA] flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#255446] dark:text-emerald-400" aria-hidden="true" />
                  <span>Department Enrollment Breakdown</span>
                </CardTitle>
                <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-0.5">
                  Student count distributions across academic faculties
                </CardDescription>
              </div>
              <span className="font-mono text-xs px-2.5 py-0.5 rounded-[14px] bg-[rgba(20,32,27,0.05)] dark:bg-white/[0.08] text-[#15241F] dark:text-[#E9EFEA] font-semibold">
                Live Data
              </span>
            </div>
          </CardHeader>
          <CardContent className="p-5">
            {isLoading ? (
              <div className="h-48 flex items-center justify-center text-xs text-[#59645E] dark:text-[#95A59C] animate-pulse">
                Loading department analytics...
              </div>
            ) : deptBarData.length > 0 ? (
              <InteractiveBarChart
                data={deptBarData}
                height={200}
                primaryColor="#255446"
                format={(val) => `${val} students`}
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-xs text-[#59645E] dark:text-[#95A59C] gap-1.5">
                <AlertCircle className="w-5 h-5 text-[#87948D]" />
                <span>No department performance data available for selected filter scope.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Cohort Risk Breakdown Stackbars */}
        <Card dataLift className="bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
          <CardHeader className="p-5 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-[15px] font-bold text-[#15241F] dark:text-[#E9EFEA] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#255446] dark:text-emerald-400" aria-hidden="true" />
                  <span>Cohort Risk Standing Stack</span>
                </CardTitle>
                <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-0.5">
                  Rule-v2.0 multi-tier risk distributions per registered batch
                </CardDescription>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="flex items-center gap-1 text-[#B23A2A] dark:text-rose-400">
                  <span className="w-2 h-2 rounded-full bg-[#B23A2A] dark:bg-rose-400" /> Critical
                </span>
                <span className="flex items-center gap-1 text-[#8F5A00] dark:text-amber-400">
                  <span className="w-2 h-2 rounded-full bg-[#8F5A00] dark:bg-amber-400" /> Moderate
                </span>
                <span className="flex items-center gap-1 text-[#2A7349] dark:text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-[#2A7349] dark:bg-emerald-400" /> Low
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-5 space-y-4">
            {isLoading ? (
              <div className="h-48 flex items-center justify-center text-xs text-[#59645E] dark:text-[#95A59C] animate-pulse">
                Loading cohort risk distribution...
              </div>
            ) : cohortData && cohortData.length > 0 ? (
              cohortData.map((c) => (
                <div key={c.cohort} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#15241F] dark:text-[#E9EFEA]">
                    <span>Cohort {c.cohort}</span>
                    <span className="font-mono text-[#59645E] dark:text-[#95A59C]">
                      <AnimatedNumber value={c.total} /> students
                    </span>
                  </div>
                  <DistributionStackbar
                    height={10}
                    parts={[
                      { id: "crit", label: "Critical", value: c.criticalCount, color: "#B23A2A" },
                      { id: "mod", label: "Moderate", value: c.moderateCount, color: "#D39447" },
                      { id: "low", label: "Low", value: c.lowCount, color: "#2A7349" },
                    ]}
                  />
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-xs text-[#59645E] dark:text-[#95A59C] gap-1.5">
                <AlertCircle className="w-5 h-5 text-[#87948D]" />
                <span>No cohort risk distribution data available.</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 3. CGPA & Attendance Distribution Histograms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* CGPA Distribution Histogram */}
        <Card dataLift className="bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
          <CardHeader className="p-5 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
            <CardTitle className="text-[15px] font-bold text-[#15241F] dark:text-[#E9EFEA] flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-[#255446] dark:text-emerald-400" />
              <span>Cumulative CGPA Distribution</span>
            </CardTitle>
            <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-0.5">
              Student counts across Indian CBCS 10-point scale intervals
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5">
            {gpaBarData.length > 0 ? (
              <InteractiveBarChart
                data={gpaBarData}
                height={180}
                primaryColor="#255446"
                format={(val) => `${val} students`}
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-44 text-xs text-[#59645E] dark:text-[#95A59C] gap-1.5 p-4 bg-[#F8F9F7] dark:bg-[#121E1A] rounded-[14px] border border-[rgba(20,32,27,0.05)] dark:border-white/[0.06]">
                <GraduationCap className="w-5 h-5 text-[#87948D]" />
                <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">No CGPA Distribution Available</span>
                <span className="text-[11px] text-[#59645E] dark:text-[#95A59C]">No grade records match the active filter scope.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Attendance Compliance Histogram */}
        <Card dataLift className="bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
          <CardHeader className="p-5 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
            <CardTitle className="text-[15px] font-bold text-[#15241F] dark:text-[#E9EFEA] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#255446] dark:text-emerald-400" />
              <span>Attendance Compliance Intervals</span>
            </CardTitle>
            <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-0.5">
              Student counts by attendance tier (75% statutory benchmark)
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5">
            {attBarData.length > 0 ? (
              <InteractiveBarChart
                data={attBarData}
                height={180}
                primaryColor="#2A7349"
                format={(val) => `${val} students`}
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-44 text-xs text-[#59645E] dark:text-[#95A59C] gap-1.5 p-4 bg-[#F8F9F7] dark:bg-[#121E1A] rounded-[14px] border border-[rgba(20,32,27,0.05)] dark:border-white/[0.06]">
                <CheckCircle2 className="w-5 h-5 text-[#87948D]" />
                <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">No Attendance Distribution Available</span>
                <span className="text-[11px] text-[#59645E] dark:text-[#95A59C]">No attendance records match the active filter scope.</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
