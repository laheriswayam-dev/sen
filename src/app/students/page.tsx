"use client";

import * as React from "react";
import Link from "next/link";
import {
  Search,
  Filter,
  ArrowUpDown,
  Upload,
  UserPlus,
  Download,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Info,
  X,
  RotateCcw,
  Users,
  ShieldAlert,
  Clock,
  BookOpen,
  GraduationCap,
  ExternalLink,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { SelectDropdown } from "@/components/ui/select-dropdown";
import { RiskBadge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { useAuth } from "@/contexts/auth-context";
import { StudentFormModal } from "@/components/students/student-form-modal";
import { CsvImportModal } from "@/components/students/csv-import-modal";
import { resolveCanonicalDepartmentName } from "@/lib/search/search-normalizer";
import { formatSafeCgpa, formatSafeAttendance } from "@/lib/utils/safe-display";

const ACADEMIC_DEPARTMENTS = [
  "All Departments",
  "Computer Science & Engineering",
  "Information Technology",
  "Electronics & Telecommunication",
  "Mechanical Engineering",
  "Civil Engineering",
  "Applied Sciences",
];

export default function StudentsDirectoryPage() {
  const { user, hasPermission } = useAuth();

  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedYear, setSelectedYear] = React.useState<string>("ALL");
  const [selectedTerm, setSelectedTerm] = React.useState<string>("ALL");
  const [selectedDept, setSelectedDept] = React.useState("All Departments");
  const [selectedClass, setSelectedClass] = React.useState<string>("ALL");
  const [selectedRisk, setSelectedRisk] = React.useState<string>("ALL");
  const [selectedAttendance, setSelectedAttendance] = React.useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = React.useState<string>("ALL");
  const [sortBy, setSortBy] = React.useState<string>("riskScore");
  const [sortOrder, setSortOrder] = React.useState<string>("desc");
  const [currentPage, setCurrentPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(15);

  // Hydrate initial filters from URL query parameters (?search=..., ?department=..., ?class=..., ?riskLevel=...)
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get("search") || params.get("q");
    const dept = params.get("department") || params.get("dept");
    const cls = params.get("class") || params.get("classId");
    const yr = params.get("academicYear") || params.get("year");
    const risk = params.get("riskLevel") || params.get("risk");

    if (q) setSearchQuery(q);
    if (dept && dept !== "ALL" && dept !== "All Departments") {
      setSelectedDept(resolveCanonicalDepartmentName(dept));
    }
    if (cls) setSelectedClass(cls);
    if (yr) setSelectedYear(yr);
    if (risk) setSelectedRisk(risk.toUpperCase());
  }, []);

  const [students, setStudents] = React.useState<any[]>([]);
  const [partialSuggestions, setPartialSuggestions] = React.useState<any[]>([]);
  const [pagination, setPagination] = React.useState({
    total: 0,
    totalPages: 1,
    page: 1,
    limit: 15,
  });
  const [isLoading, setIsLoading] = React.useState(true);
  const [isDemoData, setIsDemoData] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // Summary Metrics from current query
  const [summaryStats, setSummaryStats] = React.useState<{
    totalCount: number;
    criticalCount: number;
    moderateCount: number;
    averageAttendance: number | null;
    chronicAbsenteeism: number;
  }>({
    totalCount: 6228,
    criticalCount: 0,
    moderateCount: 0,
    averageAttendance: null,
    chronicAbsenteeism: 0,
  });

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = React.useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = React.useState(false);

  // Synchronize live reassessment updates dispatched from profile or background processes
  React.useEffect(() => {
    const handleReassessEvent = (e: Event) => {
      const custom = e as CustomEvent<{ studentId: string; riskScore: number; riskClassification: string }>;
      if (!custom?.detail?.studentId) return;
      const { studentId, riskScore, riskClassification } = custom.detail;
      setStudents((prev) =>
        prev.map((s) => {
          if ((s.studentId || s.id || "").toUpperCase() === studentId.toUpperCase()) {
            return {
              ...s,
              currentRiskScore: riskScore,
              currentRiskLevel: riskClassification,
              riskScore,
              riskLevel: riskClassification,
              riskClassification,
            };
          }
          return s;
        })
      );
    };

    window.addEventListener("student-risk-reassessed", handleReassessEvent);
    return () => window.removeEventListener("student-risk-reassessed", handleReassessEvent);
  }, []);

  const isFiltered =
    selectedYear !== "ALL" ||
    selectedTerm !== "ALL" ||
    searchQuery.trim() !== "" ||
    selectedDept !== "All Departments" ||
    selectedClass !== "ALL" ||
    selectedRisk !== "ALL" ||
    selectedAttendance !== "ALL" ||
    selectedStatus !== "ALL";

  const handleResetFilters = () => {
    setSelectedYear("ALL");
    setSelectedTerm("ALL");
    setSearchQuery("");
    setSelectedDept("All Departments");
    setSelectedClass("ALL");
    setSelectedRisk("ALL");
    setSelectedAttendance("ALL");
    setSelectedStatus("ALL");
    setSortBy("riskScore");
    setSortOrder("desc");
    setCurrentPage(1);
  };

  const fetchStudents = React.useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: pageSize.toString(),
        sortBy,
        sortOrder,
      });

      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      if (selectedYear !== "ALL") params.set("academicYear", selectedYear);
      if (selectedTerm !== "ALL") params.set("academicTerm", selectedTerm);
      if (selectedDept !== "All Departments") params.set("department", selectedDept);
      if (selectedClass !== "ALL") params.set("classId", selectedClass);
      if (selectedRisk !== "ALL") params.set("riskLevel", selectedRisk);
      if (selectedStatus !== "ALL") params.set("status", selectedStatus);

      const res = await fetch(`/api/students?${params.toString()}`, { signal });
      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.message || data.error || "Failed to load student records.");
        return;
      }

      const rawStudents = data.data || [];

      // Apply client-side attendance tier filtering if specified
      let filtered = rawStudents;
      if (selectedAttendance === "CHRONIC") {
        filtered = filtered.filter((s: any) => (s.attendanceRate ?? 100) < 75);
      } else if (selectedAttendance === "BORDERLINE") {
        filtered = filtered.filter((s: any) => (s.attendanceRate ?? 100) >= 75 && (s.attendanceRate ?? 100) < 85);
      } else if (selectedAttendance === "OPTIMAL") {
        filtered = filtered.filter((s: any) => (s.attendanceRate ?? 100) >= 85);
      }

      setStudents(filtered);
      setPartialSuggestions(Array.isArray(data.partialSuggestions) ? data.partialSuggestions : []);
      setIsDemoData(Boolean(data.isDemoData));
      if (data.pagination) {
        setPagination({
          ...data.pagination,
          total: selectedAttendance !== "ALL" ? filtered.length : data.pagination.total,
        });
      }

      // Compute quick summary from loaded students using canonical classification
      const crit = rawStudents.filter((s: any) => (s.riskClassification || s.currentRiskLevel || s.riskLevel) === "CRITICAL").length;
      const mod = rawStudents.filter((s: any) => (s.riskClassification || s.currentRiskLevel || s.riskLevel) === "MODERATE").length;
      
      const attStudents = rawStudents.filter((s: any) => s.attendanceRate !== null && s.attendanceRate !== undefined && !isNaN(Number(s.attendanceRate)));
      const attSum = attStudents.reduce((acc: number, s: any) => acc + Number(s.attendanceRate), 0);
      const avgAtt = attStudents.length > 0 ? Math.round((attSum / attStudents.length) * 10) / 10 : null;
      const chronic = attStudents.filter((s: any) => Number(s.attendanceRate) < 75).length;

      setSummaryStats({
        totalCount: data.pagination?.total || rawStudents.length,
        criticalCount: crit,
        moderateCount: mod,
        averageAttendance: avgAtt,
        chronicAbsenteeism: chronic,
      });
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      setErrorMsg(err.message || "Network error loading student records.");
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, pageSize, searchQuery, selectedYear, selectedTerm, selectedDept, selectedClass, selectedRisk, selectedAttendance, selectedStatus, sortBy, sortOrder]);

  React.useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchStudents(controller.signal);
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fetchStudents]);

  const canCreate = hasPermission("students:create");
  const canImport = hasPermission("students:import_csv");

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <PageHeader
        title="Student Directory"
        description="Comprehensive university student register with deterministic academic risk indicators, CBCS coursework status, and attendance monitoring"
        actions={
          <div className="flex items-center gap-2">
            <a href="/api/students/template" download="edu_insight_students_template.csv">
              <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs border-[rgba(20,32,27,0.08)] dark:border-white/[0.12] bg-[#FBFCFA] dark:bg-[#172621] text-[#15241F] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B] hidden sm:inline-flex font-medium">
                <Download className="w-3.5 h-3.5 text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
                <span>CSV Template</span>
              </Button>
            </a>

            {canImport && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs border-[rgba(20,32,27,0.08)] dark:border-white/[0.12] bg-[#FBFCFA] dark:bg-[#172621] text-[#15241F] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B] font-medium"
                onClick={() => setIsImportModalOpen(true)}
              >
                <Upload className="w-3.5 h-3.5 text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
                <span>Import CSV</span>
              </Button>
            )}

            {canCreate && (
              <Button
                size="sm"
                className="h-8 gap-1.5 text-xs bg-[#15241F] dark:bg-[#255446] hover:bg-[#255446] text-[#FBFCFA] shadow-xs font-medium"
                onClick={() => setIsAddModalOpen(true)}
              >
                <UserPlus className="w-3.5 h-3.5 text-[#FBFCFA]" aria-hidden="true" />
                <span>Add Student</span>
              </Button>
            )}
          </div>
        }
      />

      {/* Student Population Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
        <div className="bg-[#FBFCFA] dark:bg-[#172621] p-4 rounded-[22px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)]">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-[14px] bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA] shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10.5px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">Monitored Cohort</div>
              <div className="text-[17px] font-bold text-[#16201B] dark:text-[#E9EFEA] truncate"><AnimatedNumber value={pagination.total} /> Students</div>
            </div>
          </div>
        </div>

        <div className="bg-[#FBFCFA] dark:bg-[#172621] p-4 rounded-[22px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)]">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-[14px] bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10.5px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">Critical Priority</div>
              <div className="text-[17px] font-bold text-rose-700 dark:text-rose-400 truncate"><AnimatedNumber value={summaryStats.criticalCount} /> Flagged</div>
            </div>
          </div>
        </div>

        <div className="bg-[#FBFCFA] dark:bg-[#172621] p-4 rounded-[22px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)]">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-[14px] bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10.5px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">Moderate Priority</div>
              <div className="text-[17px] font-bold text-amber-700 dark:text-amber-400 truncate"><AnimatedNumber value={summaryStats.moderateCount} /> In Review</div>
            </div>
          </div>
        </div>

        <div className="bg-[#FBFCFA] dark:bg-[#172621] p-4 rounded-[22px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)]">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-[14px] bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA] shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10.5px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">Avg Attendance</div>
              <div className="text-[17px] font-bold text-[#16201B] dark:text-[#E9EFEA] truncate">
                {summaryStats.averageAttendance !== null && summaryStats.averageAttendance > 0
                  ? <AnimatedNumber value={`${summaryStats.averageAttendance}%`} />
                  : "Not recorded"}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#FBFCFA] dark:bg-[#172621] p-4 rounded-[22px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)] col-span-2 sm:col-span-4 lg:col-span-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-[14px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10.5px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">Active Target</div>
              <div className="text-[17px] font-bold text-[#16201B] dark:text-[#E9EFEA] truncate">75% Non-Debar</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar Card */}
      <Card className="p-5 space-y-4">
        <div>
          {/* Quick Year Navigation Pills & Clear Filter Action */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mr-1">Academic Year:</span>
              {[
                { label: "All Years", value: "ALL" },
                { label: "FY (First Year)", value: "FY" },
                { label: "SY (Second Year)", value: "SY" },
                { label: "TY (Third Year)", value: "TY" },
                { label: "Final Year", value: "Final Year" },
              ].map((yr) => {
                const isActive = selectedYear === yr.value;
                return (
                  <button
                    key={yr.label}
                    type="button"
                    onClick={() => {
                      setSelectedYear(yr.value);
                      setCurrentPage(1);
                    }}
                    className={`px-3.5 py-1 rounded-[16px] text-xs font-semibold transition-all ${
                      isActive
                        ? "bg-[#255446] text-white shadow-sm"
                        : "bg-[#F3F5F1] dark:bg-[#121E1A] text-[#59645E] dark:text-[#95A59C] hover:bg-[#EDF0EC] dark:hover:bg-[#1E312B] hover:text-[#16201B] dark:hover:text-[#E9EFEA]"
                    }`}
                  >
                    {yr.label}
                  </button>
                );
              })}
            </div>

            {isFiltered && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-7 text-xs text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 gap-1 font-semibold"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset all filters</span>
              </Button>
            )}
          </div>

          {/* Synchronized Multi-Filter Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            {/* Search Input */}
            <div className="relative sm:col-span-2">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#59645E] dark:text-[#95A59C] pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                placeholder="Search by student name, PRN, or email..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full h-10 pl-10 pr-8 text-xs font-medium rounded-[16px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#F3F5F1] dark:bg-[#121E1A] text-[#16201B] dark:text-[#E9EFEA] placeholder:text-[#59645E]/60 dark:placeholder:text-[#95A59C]/60 focus:bg-[#FBFCFA] dark:focus:bg-[#172621] focus:outline-none focus:border-[#255446] focus:ring-1 focus:ring-[#255446]"
                aria-label="Search student by name or ID"
              />
              {searchQuery.trim() !== "" && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setCurrentPage(1);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] p-0.5"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Department Filter */}
            <div>
              <SelectDropdown
                value={selectedDept}
                onChange={(val) => {
                  setSelectedDept(val);
                  setCurrentPage(1);
                }}
                options={ACADEMIC_DEPARTMENTS.map((dept) => ({ value: dept, label: dept }))}
                widthClass="w-full"
                size="sm"
              />
            </div>

            {/* Risk Tier Filter */}
            <div>
              <SelectDropdown
                value={selectedRisk}
                onChange={(val) => {
                  setSelectedRisk(val);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "ALL", label: "All Risk Levels" },
                  { value: "CRITICAL", label: "Critical Risk Only" },
                  { value: "MODERATE", label: "Moderate Risk Only" },
                  { value: "LOW", label: "Low Risk Only" },
                ]}
                widthClass="w-full"
                size="sm"
              />
            </div>

            {/* Attendance Tier Filter */}
            <div>
              <SelectDropdown
                value={selectedAttendance}
                onChange={(val) => {
                  setSelectedAttendance(val);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "ALL", label: "All Attendance" },
                  { value: "CHRONIC", label: "Below 75% Attendance" },
                  { value: "BORDERLINE", label: "75% – 85% (Borderline)" },
                  { value: "OPTIMAL", label: "Above 85% (Optimal)" },
                ]}
                widthClass="w-full"
                size="sm"
              />
            </div>

            {/* Sort Filter */}
            <div>
              <SelectDropdown
                value={`${sortBy}:${sortOrder}`}
                onChange={(val) => {
                  const [field, order] = val.split(":");
                  setSortBy(field);
                  setSortOrder(order);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "riskScore:desc", label: "Sort: Highest Risk" },
                  { value: "currentCgpa:asc", label: "Sort: Lowest CGPA" },
                  { value: "attendanceRate:asc", label: "Sort: Lowest Attendance" },
                  { value: "lastName:asc", label: "Sort: Name (A-Z)" },
                  { value: "studentId:asc", label: "Sort: PRN Ascending" },
                ]}
                widthClass="w-full"
                size="sm"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Error Message Alert */}
      {errorMsg && (
        <div className="p-4 bg-[#FEF2F2] dark:bg-rose-950/30 border border-[#FCA5A5] dark:border-rose-900 rounded-[20px] text-xs text-[#DC2626] dark:text-rose-400 flex items-center justify-between shadow-sm">
          <span>{errorMsg}</span>
          <Button variant="outline" size="sm" onClick={() => fetchStudents()} className="btn-pill-secondary h-7 text-xs border-[#FCA5A5] text-[#DC2626]">
            Retry
          </Button>
        </div>
      )}

      {/* Enrolled Students Table */}
      <Card className="card-olvara overflow-hidden">
        <CardHeader className="py-4 px-6 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-white/40 dark:bg-black/20 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA] tracking-tight">
              Enrolled Student Cohort
            </CardTitle>
            <p className="text-xs text-[#59645E] dark:text-[#95A59C] mt-0.5">
              Showing <AnimatedNumber value={students.length} /> of <AnimatedNumber value={pagination.total} /> registered student profiles
            </p>
          </div>
          <span className="text-xs text-[#59645E] dark:text-[#95A59C] hidden sm:inline font-mono">
            Page {pagination.page} of {pagination.totalPages || 1}
          </span>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#EDEDF0] dark:border-white/[0.08] bg-[#F8F8FA] dark:bg-[#121E1A] text-[#6B6B70] dark:text-[#95A59C] font-medium">
                  <th className="py-3 px-4 font-mono uppercase tracking-wider text-[11px]">Student &amp; PRN</th>
                  <th className="py-3 px-3 font-mono uppercase tracking-wider text-[11px]">Department &amp; Class</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px]">Risk Evaluation</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px]">CGPA (10.0)</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px]">Attendance</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px]">Backlogs</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px]">Provenance</th>
                  <th className="py-3 px-4 text-center font-mono uppercase tracking-wider text-[11px]">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDEDF0] dark:divide-white/[0.06]">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="text-center py-12 text-[#59645E] dark:text-[#95A59C] text-xs">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#255446]" />
                      Loading student cohort records...
                    </td>
                  </tr>
                ) : students.length > 0 ? (
                  students.map((student) => {
                    const studentIdentifier = student.studentId || student.id;
                    const recordId = student._id || student.id || student.studentId;
                    const cgpa = student.currentCgpa ?? student.currentGpa;
                    const isSourceVerified = student.provenanceState === "SOURCE_VERIFIED";

                    return (
                      <tr key={recordId} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-xs text-[#18181B] dark:text-[#E9EFEA] truncate">
                            {student.firstName} {student.lastName}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-[10px] font-medium text-[#15241F] dark:text-[#E9EFEA] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] px-1.5 py-0.5 rounded-[4px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.1] shrink-0">
                              {studentIdentifier}
                            </span>
                            {student.email && (
                              <span className="text-[10px] font-mono text-[#6B6B70] dark:text-[#95A59C] truncate max-w-[140px]" title={student.email}>
                                {student.email}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="text-xs font-medium text-[#18181B] dark:text-[#E9EFEA] truncate max-w-[180px]">
                            {student.department}
                          </div>
                          <div className="text-[10.5px] text-[#6B6B70] dark:text-[#95A59C] font-mono flex items-center gap-1 flex-wrap">
                            <span>{student.academicYear || "FY"} {student.division ? `Div ${student.division}` : ""} • Sem {student.semester || 1}</span>
                            {student.division === "1" && (student.assignedMentorEmail === "mentor.cse@mitadt.edu.in" || student.assignedMentorEmail === "mentor.it@mitadt.edu.in" || !student.assignedMentorId) && (
                              <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/80 font-mono font-medium" title="Provisional default division & departmental mentor fallback">
                                Division 1 · Provisional
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <RiskBadge
                            level={(student.riskClassification || student.currentRiskLevel || student.riskLevel || "LOW") as any}
                            size="sm"
                            isInsufficientData={Boolean(student.isInsufficientData || student.currentRiskScore === null)}
                          />
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-semibold text-xs">
                          {cgpa !== null && cgpa !== undefined && !isNaN(Number(cgpa)) ? (
                            <span className={Number(cgpa) < 5.0 ? "text-[#DC2626] font-bold" : "text-[#18181B] dark:text-[#E9EFEA]"}>
                              {Number(cgpa).toFixed(2)}
                            </span>
                          ) : (
                            <span className="text-[10.5px] text-slate-400 dark:text-slate-500 font-normal">
                              {formatSafeCgpa(cgpa, { academicYear: student.academicYear, semester: student.semester })}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center font-mono">
                          <span
                            className={
                              student.attendanceRate !== null && student.attendanceRate !== undefined && !isNaN(Number(student.attendanceRate))
                                ? Number(student.attendanceRate) < 75
                                  ? "text-[#DC2626] font-bold bg-[#FEF2F2] dark:bg-rose-950/40 px-1.5 py-0.5 rounded border border-[#FCA5A5] dark:border-rose-900"
                                  : Number(student.attendanceRate) < 85
                                  ? "text-[#C97520] dark:text-amber-400 font-semibold"
                                  : "text-[#18181B] dark:text-[#E9EFEA]"
                                : "text-slate-400 dark:text-slate-500 font-normal italic"
                            }
                          >
                            {formatSafeAttendance(student.attendanceRate)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-mono">
                          <span
                            className={
                              student.activeBacklogsCount && student.activeBacklogsCount > 0
                                ? "text-[#DC2626] dark:text-rose-400 font-bold"
                                : "text-[#6B6B70] dark:text-[#95A59C]"
                            }
                          >
                            {student.activeBacklogsCount ?? student.activeBacklogs ?? 0}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[9.5px] font-mono font-semibold ${
                              isSourceVerified
                                ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                                : "bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#15241F] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.1]"
                            }`}
                          >
                            {isSourceVerified ? "Verified" : "Estimated"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Link href={`/students/${studentIdentifier}`}>
                            <Button variant="ghost" size="sm" className="h-7 px-2.5 text-[11px] text-[#255446] dark:text-emerald-400 hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B] font-semibold">
                              Profile <ArrowRight className="w-3 h-3 ml-1" />
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="text-center py-10 text-[#6B6B70] dark:text-[#95A59C] text-xs">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <p className="font-medium text-[#18181B] dark:text-[#E9EFEA]">No students match the selected search and filter criteria.</p>
                        {partialSuggestions.length > 0 && (
                          <div className="mt-3 max-w-md w-full bg-[#FBFCFA] dark:bg-[#172621] p-3.5 rounded-xl border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-left">
                            <div className="text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                              Possible individual-token matches:
                            </div>
                            <div className="text-[10px] text-[#59645E] dark:text-[#95A59C] mb-2">
                              No complete full-name match found. Showing students matching individual words:
                            </div>
                            <div className="divide-y divide-[rgba(20,32,27,0.05)] dark:divide-white/[0.06]">
                              {partialSuggestions.map((item) => (
                                <a
                                  key={item.studentId}
                                  href={`/students/${item.studentId}`}
                                  className="py-1.5 flex items-center justify-between gap-2 hover:underline"
                                >
                                  <span className="font-medium text-xs text-[#255446] dark:text-[#34D399]">
                                    {item.name} ({item.studentId})
                                  </span>
                                  <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-[#EBDFC6]/60 dark:bg-white/[0.08] text-[#255446] dark:text-[#34D399] shrink-0 font-medium">
                                    Matches &ldquo;{item.matchedToken}&rdquo; · {item.department}
                                  </span>
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                        {isFiltered && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleResetFilters}
                            className="h-7 text-xs gap-1 mt-1 border-[#DCDCE0] dark:border-white/[0.12] text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-rose-950/30"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reset all filters
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>

        {/* Pagination Controls */}
        <div className="p-3.5 px-5 border-t border-[#EDEDF0] dark:border-white/[0.08] bg-[#F8F8FA]/60 dark:bg-[#121E1A]/80 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="text-xs text-[#6B6B70] dark:text-[#95A59C]">
            {pagination.total > 0 ? (
              <>
                Showing{" "}
                <span className="font-semibold text-[#18181B] dark:text-[#E9EFEA] font-mono">
                  {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)}
                </span>{" "}
                of <span className="font-semibold text-[#18181B] dark:text-[#E9EFEA] font-mono">{pagination.total}</span> students (Page {pagination.page} of {pagination.totalPages || 1})
              </>
            ) : (
              "No students matching current filters"
            )}
          </div>
          {pagination.totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1 || isLoading}
                className="h-7 px-2.5 gap-1 text-xs border-[#DCDCE0] dark:border-white/[0.12] text-[#18181B] dark:text-[#E9EFEA] hover:bg-white dark:hover:bg-[#1E312B] font-medium"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={currentPage >= pagination.totalPages || isLoading}
                className="h-7 px-2.5 gap-1 text-xs border-[#DCDCE0] dark:border-white/[0.12] text-[#18181B] dark:text-[#E9EFEA] hover:bg-white dark:hover:bg-[#1E312B] font-medium"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Add Student Modal */}
      <StudentFormModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={() => fetchStudents()}
        userDepartment={user?.department}
        isDepartmentHead={user?.role === "DEPARTMENT_HEAD"}
      />

      {/* CSV Import Modal */}
      <CsvImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={() => fetchStudents()}
      />
    </div>
  );
}
