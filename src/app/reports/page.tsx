"use client";

import * as React from "react";
import Link from "next/link";
import {
  FileSpreadsheet,
  FileText,
  FileBarChart2,
  Users,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  Printer,
  Calendar,
  Download,
  Eye,
  Loader2,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Unauthorized } from "@/components/ui/unauthorized";
import { useAuth } from "@/contexts/auth-context";
import { ReportScopeFilters } from "@/components/reports/report-scope-filters";
import {
  ReportTemplateCard,
  type ReportTemplateItem,
} from "@/components/reports/report-template-card";
import { ReportPreviewModal } from "@/components/reports/report-preview-modal";
import { REPORT_SCHEMAS } from "@/lib/reports/report-schemas";
import {
  OlvaraReportsAnalytics,
  type ReportMetricType,
  type SplitByType,
} from "@/components/reports/olvara-reports-analytics";
import { formatSafeCgpa, formatSafeAttendance, isMissingValue } from "@/lib/utils/safe-display";
import { Search, X } from "lucide-react";

const TEMPLATE_ICONS: Record<string, React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>> = {
  RISK_SUMMARY: FileText,
  COURSE_FAILURES: FileSpreadsheet,
  ATTENDANCE_COMPLIANCE: FileSpreadsheet,
  INTERVENTION_LOG: FileBarChart2,
  COHORT_SUMMARY: Users,
};

const reportTemplates: ReportTemplateItem[] = Object.values(REPORT_SCHEMAS).map((schema) => ({
  ...schema,
  icon: TEMPLATE_ICONS[schema.id] || FileSpreadsheet,
}));

export default function ReportsPage() {
  const { user, hasPermission } = useAuth();

  // Olvara Analytical Suite State
  const [activeMetric, setActiveMetric] = React.useState<ReportMetricType>("risk");
  const [splitBy, setSplitBy] = React.useState<SplitByType>("none");
  const [reportingPeriod, setReportingPeriod] = React.useState<string>("AY2024_25_ODD");
  const [analyticsStats, setAnalyticsStats] = React.useState<any>(null);
  const [isAnalyticsLoading, setIsAnalyticsLoading] = React.useState<boolean>(true);
  const [isOperationalSectionOpen, setIsOperationalSectionOpen] = React.useState<boolean>(true);

  // Filters State
  const [department, setDepartment] = React.useState<string>("ALL");
  const [cohort, setCohort] = React.useState<string>("ALL");
  const [academicYear, setAcademicYear] = React.useState<string>("ALL");
  const [classCode, setClassCode] = React.useState<string>("ALL");
  const [semester, setSemester] = React.useState<string>("ALL");
  const [riskLevel, setRiskLevel] = React.useState<string>("ALL");
  const [previewSearch, setPreviewSearch] = React.useState<string>("");
  const [debouncedPreviewSearch, setDebouncedPreviewSearch] = React.useState<string>("");

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedPreviewSearch(previewSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [previewSearch]);

  // Export State
  const [exportingType, setExportingType] = React.useState<string | null>(null);
  const [downloadedType, setDownloadedType] = React.useState<string | null>(null);
  const [exportError, setExportError] = React.useState<string | null>(null);

  // Preview Modal State
  const [previewTemplate, setPreviewTemplate] = React.useState<ReportTemplateItem | null>(null);

  // Live Matching Students Preview State
  const [previewStudents, setPreviewStudents] = React.useState<any[]>([]);
  const [totalMatching, setTotalMatching] = React.useState<number | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = React.useState<boolean>(true);
  const [previewError, setPreviewError] = React.useState<string | null>(null);

  // Auto-lock filters based on user role
  React.useEffect(() => {
    if (user?.role === "FACULTY_MEMBER") {
      if (user.department) setDepartment(user.department);
      if (user.assignedAcademicYear) setAcademicYear(user.assignedAcademicYear);
      if (user.assignedDivision && user.assignedAcademicYear) {
        setClassCode(`${user.assignedAcademicYear}-${user.assignedDivision}`);
      }
    } else if (user?.role === "DEPARTMENT_HEAD") {
      if (user.department) setDepartment(user.department);
    }
  }, [user]);

  // Fetch live matching student records for preview
  const fetchPreview = React.useCallback(async () => {
    setIsPreviewLoading(true);
    setPreviewError(null);
    try {
      const params = new URLSearchParams();
      if (department !== "ALL" && department !== "All Departments") params.append("department", department);
      if (cohort !== "ALL") params.append("cohort", cohort);
      if (academicYear !== "ALL") params.append("academicYear", academicYear);
      if (classCode !== "ALL") params.append("classId", classCode);
      if (semester !== "ALL") params.append("semester", semester);
      if (riskLevel !== "ALL") params.append("riskLevel", riskLevel);
      if (debouncedPreviewSearch) params.append("search", debouncedPreviewSearch);
      params.append("limit", "15");

      const res = await fetch(`/api/students?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const studentList = data.data || data.students || [];
        setPreviewStudents(studentList);
        setTotalMatching(data.pagination?.total ?? studentList.length);
      } else {
        setPreviewError("Unable to load matching students for the selected scope.");
      }
    } catch (err: any) {
      setPreviewError(err.message || "Network error loading report preview.");
    } finally {
      setIsPreviewLoading(false);
    }
  }, [department, cohort, academicYear, classCode, semester, riskLevel, debouncedPreviewSearch]);

  React.useEffect(() => {
    fetchPreview();
  }, [fetchPreview]);

  React.useEffect(() => {
    let isMounted = true;
    async function loadStats() {
      setIsAnalyticsLoading(true);
      try {
        const res = await fetch(`/api/dashboard/stats?term=${encodeURIComponent(reportingPeriod)}`);
        if (res.ok) {
          const data = await res.json();
          if (isMounted) setAnalyticsStats(data.metrics || data);
        }
      } catch {
        // keep existing state
      } finally {
        if (isMounted) setIsAnalyticsLoading(false);
      }
    }
    loadStats();
    return () => {
      isMounted = false;
    };
  }, [reportingPeriod]);

  if (!hasPermission("students:export_reports")) {
    return (
      <Unauthorized
        title="Institutional Reports Access Restricted"
        description="Official institutional and departmental grade exports are restricted to authorized academic personnel."
        requiredRole="FACULTY_MEMBER, DEPARTMENT_HEAD, or INSTITUTION_ADMIN"
      />
    );
  }

  const handleResetFilters = () => {
    if (user?.role !== "DEPARTMENT_HEAD" && user?.role !== "FACULTY_MEMBER") {
      setDepartment("ALL");
    }
    if (user?.role !== "FACULTY_MEMBER") {
      setAcademicYear("ALL");
      setClassCode("ALL");
    }
    setCohort("ALL");
    setSemester("ALL");
    setRiskLevel("ALL");
  };

  const handleExportCsv = async (reportType: string) => {
    setExportingType(reportType);
    setExportError(null);

    try {
      const params = new URLSearchParams();
      params.append("type", reportType);
      if (department !== "ALL") params.append("department", department);
      if (cohort !== "ALL") params.append("cohort", cohort);
      if (academicYear !== "ALL") params.append("academicYear", academicYear);
      if (semester !== "ALL") params.append("semester", semester);
      if (riskLevel !== "ALL") params.append("riskLevel", riskLevel);
      params.append("limit", "500");

      const response = await fetch(`/api/reports/export?${params.toString()}`);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Export failed with status ${response.status}`);
      }

      const blob = await response.blob();
      const contentDisposition = response.headers.get("Content-Disposition");
      let filename = `edu_insight_${reportType.toLowerCase()}_${new Date().toISOString().split("T")[0]}.csv`;

      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
        if (filenameMatch && filenameMatch[1]) {
          filename = filenameMatch[1];
        }
      }

      // Trigger browser download
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);

      setDownloadedType(reportType);
      setTimeout(() => setDownloadedType(null), 4000);
    } catch (err: any) {
      setExportError(err.message || "Failed to download report export.");
    } finally {
      setExportingType(null);
    }
  };

  const assignedClassCode = user?.role === "FACULTY_MEMBER" && user.assignedDivision && user.assignedAcademicYear
    ? `${user.assignedAcademicYear}-${user.assignedDivision}`
    : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Intelligence & Regulatory Reports"
        description="Multi-dimensional performance analytics, comparative distributions, and institutional accreditation rosters."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="btn-pill-secondary h-9 gap-1.5 text-xs font-semibold"
              onClick={() => window.print()}
            >
              <Printer className="w-3.5 h-3.5 text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
              <span>Print Summary</span>
            </Button>
            <Button
              size="sm"
              className="btn-pill-primary h-9 gap-1.5 text-xs font-semibold"
              onClick={() => handleExportCsv("COHORT_SUMMARY")}
              disabled={exportingType !== null}
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Quick Export</span>
            </Button>
          </div>
        }
      />

      {exportError && (
        <div className="p-4 rounded-[20px] bg-[#FEF2F2] dark:bg-rose-950/40 border border-[#FCA5A5] dark:border-rose-900 text-xs text-[#DC2626] dark:text-rose-300 flex items-center gap-2.5 shadow-sm">
          <AlertCircle className="w-4 h-4 text-[#DC2626] dark:text-rose-400 shrink-0" aria-hidden="true" />
          <span>{exportError}</span>
        </div>
      )}

      {/* Olvara Signature Multi-Metric Analytical Report Experience */}
      <OlvaraReportsAnalytics
        activeMetric={activeMetric}
        onMetricChange={setActiveMetric}
        splitBy={splitBy}
        onSplitByChange={setSplitBy}
        period={reportingPeriod}
        onPeriodChange={setReportingPeriod}
        stats={analyticsStats}
        isLoading={isAnalyticsLoading}
      />

      {/* Advanced Scope Filters Component */}
      <div className="mt-8 space-y-4">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-sm font-bold text-[#16201B] dark:text-[#E9EFEA] tracking-tight">
              Operational Scope &amp; Regulatory Export Engine
            </h2>
            <p className="text-xs text-[#59645E] dark:text-[#95A59C]">
              Filter underlying cohort datasets and download statutory accreditation submissions
            </p>
          </div>
        </div>

        <ReportScopeFilters
          department={department}
          onDepartmentChange={setDepartment}
          cohort={cohort}
          onCohortChange={setCohort}
          academicYear={academicYear}
          onAcademicYearChange={setAcademicYear}
          classCode={classCode}
          onClassCodeChange={setClassCode}
          semester={semester}
          onSemesterChange={setSemester}
          riskLevel={riskLevel}
          onRiskLevelChange={setRiskLevel}
          userRole={user?.role}
          userDepartment={user?.department}
          assignedClassCode={assignedClassCode}
          onReset={handleResetFilters}
          disabled={exportingType !== null}
        />
      </div>

      {/* Live Data Preview Table Before Export */}
      <Card className="card-olvara overflow-hidden bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
        <CardHeader className="p-5 sm:p-6 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-white/40 dark:bg-white/[0.02]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-[12px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] text-[#15241F] dark:text-[#E9EFEA]">
                  <Eye className="w-4 h-4 text-[#255446] dark:text-[#34D399]" />
                </div>
                <CardTitle className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA] tracking-tight">
                  Live Report Data Preview
                </CardTitle>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-[16px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] text-[#15241F] dark:text-[#E9EFEA] font-semibold border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                  {isPreviewLoading && totalMatching === null ? (
                    <span className="inline-flex items-center gap-1.5 text-[#59645E] dark:text-[#95A59C]">
                      <Loader2 className="w-3 h-3 animate-spin text-[#255446] dark:text-[#34D399]" />
                      <span>Loading Scope...</span>
                    </span>
                  ) : (
                    <span><AnimatedNumber value={totalMatching ?? 0} /> Students in Active Scope</span>
                  )}
                </span>
              </div>
              <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1">
                Preview of students matching current filters before exporting. Exports include all {totalMatching ?? 0} matching records.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#59645E] dark:text-[#95A59C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={previewSearch}
                  onChange={(e) => setPreviewSearch(e.target.value)}
                  placeholder="Search preview by name, PRN..."
                  aria-label="Search report preview students"
                  className="w-full h-9 pl-8 pr-7 text-xs rounded-[14px] border border-[rgba(20,32,27,0.1)] dark:border-white/[0.1] bg-[#EDF0EC]/70 dark:bg-[#121E1A] text-[#16201B] dark:text-[#E9EFEA] placeholder:text-[#59645E]/70 dark:placeholder:text-[#95A59C]/60 focus:outline-none focus:border-[#255446]"
                />
                {previewSearch && (
                  <button
                    type="button"
                    onClick={() => setPreviewSearch("")}
                    aria-label="Clear preview search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <Button
                size="sm"
                onClick={() => handleExportCsv("COHORT_SUMMARY")}
                disabled={exportingType !== null || (totalMatching ?? 0) === 0}
                className="btn-pill-primary h-9 gap-1.5 text-xs font-semibold shadow-xs"
              >
                {exportingType === "COHORT_SUMMARY" ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Generating CSV...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>Quick Export Matching Roster</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#F8F9F7] dark:bg-white/[0.03] text-[#59645E] dark:text-[#95A59C] font-medium">
                  <th className="py-3 px-4 font-mono uppercase tracking-wider text-[11px]">Student Name</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px]">PRN / ID</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px]">Class / Div</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px]">Attendance</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px]">CGPA / SGPA</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px]">Backlogs</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px]">Risk Classification</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px]">Provenance</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px]">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(20,32,27,0.06)] dark:divide-white/[0.06]">
                {isPreviewLoading ? (
                  [1, 2, 3, 4, 5].map((i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="py-3 px-4">
                        <div className="h-4 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[6px] w-28 mb-1" />
                        <div className="h-2.5 bg-[rgba(20,32,27,0.04)] dark:bg-white/[0.04] rounded-[4px] w-16" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="h-3.5 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[4px] w-14 mx-auto" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="h-3.5 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[4px] w-12 mx-auto" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="h-4 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[10px] w-12 mx-auto" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="h-3.5 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[4px] w-14 mx-auto" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="h-3.5 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[4px] w-6 mx-auto" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="h-4 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[12px] w-16 mx-auto" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="h-4 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[12px] w-14 mx-auto" />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="h-6 bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] rounded-[14px] w-14 mx-auto" />
                      </td>
                    </tr>
                  ))
                ) : previewError ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-[#59645E] dark:text-[#95A59C]">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                        <p className="font-semibold text-[#16201B] dark:text-[#E9EFEA] text-xs">{previewError}</p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => fetchPreview()}
                          className="mt-1 h-7 text-xs rounded-[14px] border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] text-[#16201B] dark:text-[#E9EFEA]"
                        >
                          Retry Preview
                        </Button>
                      </div>
                    </td>
                  </tr>
                ) : previewStudents.length > 0 ? (
                  previewStudents.map((s: any) => (
                    <tr key={s.id} className="hover:bg-[#F8F9F7] dark:hover:bg-white/[0.03] transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#16201B] dark:text-[#E9EFEA] text-[13px]">
                          {s.firstName} {s.lastName}
                        </div>
                        <div className="text-[10px] text-[#59645E] dark:text-[#95A59C]">{s.department}</div>
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-[11px] font-medium text-[#16201B] dark:text-[#E9EFEA]">
                        {s.studentId}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-[11px] text-[#59645E] dark:text-[#95A59C]">
                        {s.academicYear || "FY"} - Div {s.division || "1"}
                      </td>
                      <td className="py-3 px-3 text-center font-mono">
                        {(() => {
                          const attMissing = isMissingValue(s.attendanceRate);
                          return (
                            <span
                              className={
                                !attMissing && Number(s.attendanceRate) < 75
                                  ? "text-rose-600 dark:text-rose-400 font-bold bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-[12px]"
                                  : attMissing
                                  ? "text-[11px] font-sans italic text-[#59645E] dark:text-[#95A59C]"
                                  : "text-[#16201B] dark:text-[#E9EFEA] font-semibold"
                              }
                            >
                              {formatSafeAttendance(s.attendanceRate)}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-medium text-[#16201B] dark:text-[#E9EFEA]">
                        {(() => {
                          const rawCgpa = s.currentCgpa ?? s.currentSgpa;
                          const cgpaMissing = isMissingValue(rawCgpa);
                          return cgpaMissing ? (
                            <span className="text-[11px] font-sans italic text-[#59645E] dark:text-[#95A59C]">
                              {formatSafeCgpa(rawCgpa, { semester: s.semester, academicYear: s.academicYear })}
                            </span>
                          ) : (
                            formatSafeCgpa(rawCgpa, { semester: s.semester, academicYear: s.academicYear, suffix: " / 10" })
                          );
                        })()}
                      </td>
                      <td className="py-3 px-3 text-center font-mono">
                        <span
                          className={
                            s.activeBacklogs && s.activeBacklogs > 0
                              ? "text-rose-700 dark:text-rose-400 font-bold"
                              : "text-[#59645E] dark:text-[#95A59C]"
                          }
                        >
                          {s.activeBacklogs ?? 0}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-[14px] font-mono text-[10px] font-semibold ${
                            s.currentRiskLevel === "CRITICAL"
                              ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                              : s.currentRiskLevel === "MODERATE"
                              ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                              : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                          }`}
                        >
                          {s.currentRiskLevel || "LOW"}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-[12px] text-[10px] font-mono font-semibold bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] text-[#15241F] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]"
                        >
                          {s.provenanceState === "SOURCE_VERIFIED" ? "Verified" : "Estimated"}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <Link href={`/students/${s.id}`}>
                          <Button variant="ghost" size="sm" className="h-7 px-2.5 text-[11px] text-[#255446] dark:text-[#34D399] hover:bg-[#F3F5F1] dark:hover:bg-white/[0.06] rounded-[14px] font-semibold">
                            View <ExternalLink className="w-3 h-3 ml-1" />
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-[#59645E] dark:text-[#95A59C]">
                      <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                        <AlertCircle className="w-6 h-6 text-[#87948D] dark:text-[#95A59C]" />
                        <p className="font-semibold text-[#16201B] dark:text-[#E9EFEA] text-xs">No Students in Selected Scope</p>
                        <p className="text-[11px] text-[#59645E] dark:text-[#95A59C]">No student records match the active department, cohort, and risk filters.</p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleResetFilters}
                          className="mt-2 text-xs rounded-[14px] border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] text-[#16201B] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-white/[0.06]"
                        >
                          Reset Filters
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

      {/* Report Templates Grid */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA] tracking-tight">
            Institutional Report Templates
          </h2>
          <span className="text-xs font-mono text-[#59645E] dark:text-[#95A59C]">
            {reportTemplates.length} standardized formats
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {reportTemplates.map((template) => (
            <ReportTemplateCard
              key={template.id}
              template={template}
              onExport={handleExportCsv}
              onPreview={(t) => setPreviewTemplate(t)}
              isExporting={exportingType === template.id}
              isCompleted={downloadedType === template.id}
            />
          ))}
        </div>
      </div>

      {/* Security & Confidentiality Notice Card */}
      <div className="rounded-[22px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] p-5 shadow-olvara flex items-start gap-3.5 text-xs text-[#59645E] dark:text-[#95A59C] leading-relaxed">
        <div className="p-2 rounded-[14px] bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shrink-0">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
        </div>
        <div>
          <strong className="text-[#16201B] dark:text-[#E9EFEA]">Academic Data Compliance &amp; Audit Trail:</strong> All report generation actions are recorded in the institutional audit log (<code className="bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] text-[#15241F] dark:text-[#E9EFEA] px-2 py-0.5 rounded-[12px] text-[11px] font-mono border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">REPORT_EXPORTED</code>). All CSV downloads adhere to RFC 4180 specification, UTF-8 BOM encoding for Microsoft Excel parity, and neutralize formula injection triggers.
        </div>
      </div>

      {/* Schema Preview Modal */}
      <ReportPreviewModal
        isOpen={previewTemplate !== null}
        onClose={() => setPreviewTemplate(null)}
        template={previewTemplate}
        onExport={handleExportCsv}
        isExporting={exportingType !== null}
      />
    </div>
  );
}
