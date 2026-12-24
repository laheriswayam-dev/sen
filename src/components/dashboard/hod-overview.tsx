"use client";

import * as React from "react";
import Link from "next/link";
import {
  Users,
  Building2,
  AlertTriangle,
  GraduationCap,
  FileSpreadsheet,
  ArrowRight,
  TrendingDown,
  CheckCircle2,
  Clock,
  BookOpen,
  UserCheck,
  ShieldAlert,
} from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RiskDistributionChart } from "./risk-chart";
import { AttendanceComplianceChart } from "./attendance-compliance-chart";
import { RecentAlertsTable } from "./recent-alerts-table";
import { StaggerContainer, StaggerItem } from "@/components/layout/page-transition";
import { FacultyAutocomplete, type StaffOption } from "@/components/ui/faculty-autocomplete";
import { resolveCanonicalDepartmentName } from "@/lib/search/search-normalizer";
import { AnimatedCounter, AnimatedNumber } from "@/components/ui/animated-counter";

interface ClassStat {
  classId: string;
  classCode: string;
  className: string;
  academicYear: string;
  division: string;
  studentCount: number;
  assignedTeacherName: string;
  assignedTeacherEmail: string;
  criticalRiskCount: number;
  moderateRiskCount: number;
  needingAttentionCount: number;
  averageAttendance: number;
  averageCgpa: number;
  totalBacklogs: number;
  studentsWithBacklogsCount?: number;
}

interface HodOverviewProps {
  departmentName?: string;
  metrics: any;
  classesBreakdown?: ClassStat[];
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function HodOverview({
  departmentName = "Department",
  metrics,
  classesBreakdown = [],
  isLoading = false,
  error = null,
  onRetry,
}: HodOverviewProps) {
  const canonicalDeptName = resolveCanonicalDepartmentName(departmentName);
  const totalStudents = metrics?.totalStudents ?? 0;
  const needingAttention = metrics?.needingAttentionCount ?? (metrics?.criticalRiskCount || 0) + (metrics?.moderateRiskCount || 0);
  const [editingClass, setEditingClass] = React.useState<ClassStat | null>(null);
  const [selectedTeacher, setSelectedTeacher] = React.useState<StaffOption | null>(null);
  const [assignStatus, setAssignStatus] = React.useState<string | null>(null);
  const [localClasses, setLocalClasses] = React.useState<ClassStat[]>(classesBreakdown);

  React.useEffect(() => {
    setLocalClasses(classesBreakdown);
  }, [classesBreakdown]);

  const handleAssignClassFaculty = async () => {
    if (!editingClass || !selectedTeacher) return;
    setAssignStatus("Saving...");
    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ASSIGN_TEACHER",
          classId: editingClass.classId,
          teacherId: selectedTeacher.id || selectedTeacher.email,
        }),
      });
      if (res.ok) {
        setLocalClasses((prev) =>
          prev.map((c) =>
            c.classCode === editingClass.classCode
              ? {
                  ...c,
                  assignedTeacherName: selectedTeacher.name,
                  assignedTeacherEmail: selectedTeacher.email,
                }
              : c
          )
        );
        setAssignStatus(null);
        setEditingClass(null);
        setSelectedTeacher(null);
      } else {
        const json = await res.json();
        setAssignStatus(json.message || json.error || "Could not update assignment.");
      }
    } catch {
      setAssignStatus("Network error while assigning faculty.");
    }
  };

  return (
    <StaggerContainer className="space-y-6">
      {/* 1. HOD Hero Shelf: Ink Hero Card + 3 Porcelain Cards */}
      <StaggerItem>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-[22px] bg-[#15241F] text-[#FBFCFA] p-6 border border-white/[0.08] shadow-[0_24px_50px_-30px_rgba(10,24,18,0.55)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-[12px] font-semibold text-white/70 uppercase tracking-wider">
                  {departmentName} Overview
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-[14px] bg-[#FF9100]/20 text-[#FFCB50] text-[11px] font-semibold">
                  HOD Oversight
                </span>
              </div>

              <div className="text-[38px] sm:text-[44px] font-bold tracking-tight text-white leading-none font-mono">
                {isLoading ? (
                  <span className="animate-pulse">...</span>
                ) : (
                  <AnimatedCounter value={totalStudents} from={0} duration={1.6} />
                )}
              </div>
              <p className="text-[13px] text-white/60 mt-2 font-medium">
                Students across {classesBreakdown.length || 8} departmental classes in {departmentName}.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs">
              <span className="text-white/60">Class In-Charges: 100% Assigned</span>
              <span className="font-semibold text-emerald-300">
                Avg: {metrics?.averageAttendanceRate ? <AnimatedNumber value={`${metrics.averageAttendanceRate}%`} /> : "Not recorded"}
              </span>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              title="Students at Risk"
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
              title="Chronic Absenteeism"
              value={isLoading ? "..." : (metrics?.averageAttendanceRate ? `${metrics?.chronicAbsenteeismCount ?? 0}` : "Not recorded")}
              description={metrics?.averageAttendanceRate ? "Under 75% statutory limit" : "0 recorded below cutoff"}
              icon={TrendingDown}
              dataLift={true}
              trend={{
                value: metrics?.averageAttendanceRate ? "Below 75%" : "Data Pending",
                isPositive: true,
              }}
            />

            <StatCard
              title="Department Support Cases"
              value={isLoading ? "..." : `${metrics?.activeInterventionsCount ?? 0}`}
              description="Assigned to mentors"
              icon={CheckCircle2}
              dataLift={true}
              trend={{
                value: "Active",
                isPositive: true,
              }}
            />
          </div>
        </div>
      </StaggerItem>

      {/* 2. Department Pulse Tiles */}
      <StaggerItem>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#FBFCFA] dark:bg-[#172621] p-4 rounded-[22px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)] dark:shadow-none">
          <div className="flex items-center gap-3 p-2">
            <div className="p-2.5 rounded-[14px] bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA] flex-shrink-0">
              <Clock className="w-4 h-4 text-[#255446] dark:text-[#34D399]" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">Dept Attendance</div>
              <div className="text-[17px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
                {isLoading ? "..." : `${metrics?.averageAttendanceRate ?? 0}%`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-2">
            <div className="p-2.5 rounded-[14px] bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 flex-shrink-0">
              <TrendingDown className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">Low Attendance</div>
              <div className="text-[17px] font-bold text-rose-700 dark:text-rose-400">
                {isLoading ? "..." : `${metrics?.chronicAbsenteeismCount ?? 0} Students`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-2">
            <div className="p-2.5 rounded-[14px] bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 flex-shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">Active Backlogs</div>
              <div className="text-[17px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
                {isLoading ? "..." : `${metrics?.studentsWithBacklogsCount ?? 0} Students`}
              </div>
              <div className="text-[10.5px] font-mono text-[#59645E] dark:text-[#95A59C]">
                {isLoading ? "" : `${metrics?.totalActiveBacklogs ?? 0} backlog courses`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-2">
            <div className="p-2.5 rounded-[14px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 flex-shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">Class In-Charges</div>
              <div className="text-[17px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
                {isLoading ? "..." : `${classesBreakdown.length || 8} Faculty Assigned`}
              </div>
            </div>
          </div>
        </div>
      </StaggerItem>

      {/* 3. Class Roster Table */}
      <StaggerItem>
        <Card className="overflow-hidden">
          <CardHeader className="p-5 sm:p-6 border-b border-[rgba(20,32,27,0.06)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle>{departmentName} — Class Cohort Performance</CardTitle>
                <CardDescription>
                  Real-time operational summary across all classes assigned to departmental faculty.
                </CardDescription>
              </div>
              <Link href="/reports">
                <Button variant="outline" size="sm" className="gap-2 text-xs">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#255446]" />
                  <span>Export Department Report</span>
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] text-[#59645E] dark:text-[#95A59C] font-semibold text-[11px] uppercase tracking-wider">
                    <th className="py-3.5 px-5">Class Code</th>
                    <th className="py-3.5 px-4">Assigned Teacher</th>
                    <th className="py-3.5 px-3 text-center">Students</th>
                    <th className="py-3.5 px-3 text-center">Needing Attention</th>
                    <th className="py-3.5 px-3 text-center">Avg Attendance</th>
                    <th className="py-3.5 px-3 text-center">Avg CGPA</th>
                    <th className="py-3.5 px-3 text-center">Backlogs</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(20,32,27,0.04)] dark:divide-white/[0.04]">
                  {isLoading ? (
                    [1, 2, 3, 4, 5].map((i) => (
                      <tr key={i} className="animate-pulse">
                        <td className="py-3.5 px-5">
                          <div className="h-4 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[6px] w-24 mb-1.5" />
                          <div className="h-2.5 bg-[rgba(20,32,27,0.04)] dark:bg-white/[0.04] rounded-[4px] w-32" />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="h-4 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[6px] w-28 mb-1" />
                          <div className="h-2.5 bg-[rgba(20,32,27,0.04)] dark:bg-white/[0.04] rounded-[4px] w-36" />
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <div className="h-4 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[6px] w-8 mx-auto" />
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <div className="h-5 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[12px] w-10 mx-auto" />
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <div className="h-4 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[6px] w-12 mx-auto" />
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <div className="h-4 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[6px] w-14 mx-auto" />
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <div className="h-4 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[6px] w-8 mx-auto" />
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="h-6 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[8px] w-20 ml-auto" />
                        </td>
                      </tr>
                    ))
                  ) : error ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center">
                        <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                          <AlertTriangle className="w-8 h-8 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                          <p className="font-semibold text-[#16201B] dark:text-[#E9EFEA] text-sm">Failed to Load Class Metrics</p>
                          <p className="text-xs text-[#59645E] dark:text-[#95A59C]">{error}</p>
                          {onRetry && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={onRetry}
                              className="mt-2 text-xs rounded-[14px] border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] text-[#16201B] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-white/[0.06]"
                            >
                              Retry Connection
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : localClasses.length > 0 ? (
                    localClasses.map((cls) => (
                      <tr key={cls.classId || cls.classCode} className="hover:bg-[rgba(20,32,27,0.02)] dark:hover:bg-white/[0.03] transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="font-bold text-[#16201B] dark:text-[#E9EFEA] text-[13.5px]">{cls.classCode}</div>
                          <div className="font-mono text-[10.5px] text-[#59645E] dark:text-[#95A59C]">{cls.className}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">{cls.assignedTeacherName || "Not assigned"}</div>
                          <div className="text-[10.5px] font-mono text-[#59645E] dark:text-[#95A59C]">{cls.assignedTeacherEmail || "Not recorded"}</div>
                        </td>
                        <td className="py-3.5 px-3 text-center font-medium text-[#16201B] dark:text-[#E9EFEA]">
                          {cls.studentCount}
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-[12px] font-semibold text-[11px] ${
                              cls.needingAttentionCount > 0
                                ? "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60"
                                : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60"
                            }`}
                          >
                            {cls.needingAttentionCount}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-center font-medium">
                          <span
                            className={
                              cls.averageAttendance < 75 ? "text-rose-700 dark:text-rose-400 font-bold" : "text-[#16201B] dark:text-[#E9EFEA]"
                            }
                          >
                            {cls.averageAttendance}%
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-center font-medium text-[#16201B] dark:text-[#E9EFEA]">
                          {cls.averageCgpa > 0 ? `${cls.averageCgpa.toFixed(2)} / 10` : "Awaiting results"}
                        </td>
                        <td className="py-3.5 px-3 text-center font-medium text-[#59645E] dark:text-[#95A59C]">
                          <div className="font-mono font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                            {cls.studentsWithBacklogsCount ?? 0} students
                          </div>
                          <div className="text-[10px] font-mono text-[#59645E] dark:text-[#95A59C]">
                            {cls.totalBacklogs} courses
                          </div>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setEditingClass(cls);
                                setSelectedTeacher(null);
                                setAssignStatus(null);
                              }}
                              className="h-7 text-[11px] px-2.5"
                            >
                              Assign Faculty
                            </Button>
                            <Link href={`/students?class=${encodeURIComponent(cls.classCode)}`}>
                              <Button variant="ghost" size="sm" className="h-7 text-xs font-semibold text-[#255446] dark:text-[#34D399]">
                                <span>View Class</span>
                                <ArrowRight className="w-3 h-3 ml-1" />
                              </Button>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-[#59645E] dark:text-[#95A59C]">
                        <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                          <Building2 className="w-8 h-8 text-[#87948D] dark:text-[#95A59C]" aria-hidden="true" />
                          <p className="font-semibold text-[#16201B] dark:text-[#E9EFEA] text-sm">No Class Cohorts Available</p>
                          <p className="text-xs text-[#59645E] dark:text-[#95A59C]">No active class cohort records were returned for {departmentName}.</p>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={onRetry || (() => window.location.reload())}
                            className="mt-2 text-xs rounded-[14px] border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] text-[#16201B] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-white/[0.06]"
                          >
                            Refresh Metrics
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </StaggerItem>

      {/* 4. Charts Section */}
      <StaggerItem>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <RiskDistributionChart metrics={metrics} />
          <AttendanceComplianceChart metrics={metrics} />
        </div>
      </StaggerItem>

      {/* 5. Priority Action Queue */}
      <StaggerItem>
        <RecentAlertsTable />
      </StaggerItem>

      {/* Class Faculty Assignment Modal */}
      {editingClass && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Assign Faculty Advisor for ${editingClass.classCode}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingClass(null);
          }}
        >
          <div className="w-full max-w-md rounded-[22px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.1] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#16201B] dark:text-[#E9EFEA]">
                  Assign Class Advisor · {editingClass.classCode}
                </h3>
                <p className="text-xs text-[#59645E] dark:text-[#95A59C]">
                  {editingClass.className} · {canonicalDeptName}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setEditingClass(null)} className="h-7 text-xs">
                Close
              </Button>
            </div>

            <FacultyAutocomplete
              id="hod-class-faculty-autocomplete"
              label="Select Departmental Faculty Advisor"
              helperText="Search by faculty name, email, or assigned division."
              valueName={editingClass.assignedTeacherName}
              valueEmail={editingClass.assignedTeacherEmail}
              departmentFilter={canonicalDeptName}
              allowManualEntry={false}
              onSelect={(staff) => setSelectedTeacher(staff)}
            />

            {assignStatus && (
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300">{assignStatus}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
              <Button variant="outline" size="sm" onClick={() => setEditingClass(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!selectedTeacher}
                onClick={handleAssignClassFaculty}
              >
                Save Assignment
              </Button>
            </div>
          </div>
        </div>
      )}
    </StaggerContainer>
  );
}
