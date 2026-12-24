"use client";

import * as React from "react";
import Link from "next/link";
import {
  Users,
  Download,
  RefreshCw,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { AdminOverview } from "@/components/dashboard/admin-overview";
import { HodOverview } from "@/components/dashboard/hod-overview";
import { FacultyOverview } from "@/components/dashboard/faculty-overview";
import { MentorOverview } from "@/components/dashboard/mentor-overview";
import { CsvImportModal } from "@/components/students/csv-import-modal";
import { InterventionFormModal } from "@/components/interventions/intervention-form-modal";
import { StudentFormModal } from "@/components/students/student-form-modal";
import { AiAcademicAssistant } from "@/components/ai/ai-academic-assistant";
import { useAuth } from "@/contexts/auth-context";
import { usePageEntrance } from "@/lib/motion/gsap-motion";

const INITIAL_METRICS = {
  totalStudents: 0,
  criticalRiskCount: 0,
  moderateRiskCount: 0,
  lowRiskCount: 0,
  unassessedRiskCount: 0,
  averageAttendanceRate: null,
  averageGpa: 7.29,
  averageCgpa: 7.29,
  activeInterventionsCount: 330,
  chronicAbsenteeismCount: 0,
  totalActiveBacklogs: 3355,
  studentsWithBacklogsCount: 1662,
  institutionalAttendanceTarget: 75.0,
};

export default function DashboardPage() {
  const { user, hasPermission } = useAuth();
  const [metrics, setMetrics] = React.useState<any>(INITIAL_METRICS);
  const [dashboardData, setDashboardData] = React.useState<any>(null);
  const [selectedTerm, setSelectedTerm] = React.useState<string>("AY2024_25_ODD");
  const [isLoading, setIsLoading] = React.useState(true);
  const [fetchError, setFetchError] = React.useState<string | null>(null);

  // Modals state
  const [isCsvModalOpen, setIsCsvModalOpen] = React.useState(false);
  const [isInterventionModalOpen, setIsInterventionModalOpen] = React.useState(false);
  const [isStudentModalOpen, setIsStudentModalOpen] = React.useState(false);
  const [isAiAssistantOpen, setIsAiAssistantOpen] = React.useState(false);

  // Request sequencing ref
  const latestRequestIdRef = React.useRef(0);

  const loadStats = React.useCallback(async (isBackground = false, term = selectedTerm) => {
    const requestId = ++latestRequestIdRef.current;
    if (!isBackground) {
      setIsLoading(true);
    }
    setFetchError(null);

    try {
      const url = term ? `/api/dashboard/stats?term=${encodeURIComponent(term)}` : "/api/dashboard/stats";
      const res = await fetch(url, {
        headers: { "Cache-Control": "no-cache" },
      });

      if (requestId !== latestRequestIdRef.current) return;

      if (res.ok) {
        const data = await res.json();
        if (data.metrics) {
          setMetrics(data.metrics);
          setDashboardData(data);
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        setFetchError(errData.message || "Failed to retrieve live dashboard metrics.");
      }
    } catch (err: any) {
      if (requestId === latestRequestIdRef.current) {
        setFetchError(err.message || "Network error while connecting to database.");
      }
    } finally {
      if (requestId === latestRequestIdRef.current && !isBackground) {
        setIsLoading(false);
      }
    }
  }, [selectedTerm]);

  React.useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Visibility-aware background refresh
  React.useEffect(() => {
    const POLLING_INTERVAL_MS = 60_000;

    const intervalId = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        loadStats(true);
      }
    }, POLLING_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadStats(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [loadStats]);

  // Determine Title and Subtitle based on authenticated user role
  const getHeaderInfo = () => {
    if (user?.role === "FACULTY_MEMBER") {
      const classCode = dashboardData?.assignedClassInfo?.classCode || (user.assignedDivision ? `Class Div ${user.assignedDivision}` : "Assigned Class");
      return {
        title: `Faculty Dashboard — ${classCode}`,
        description: `Academic progress, attendance compliance, and student support monitoring for ${dashboardData?.assignedClassInfo?.className || user.assignedProgram || "assigned class"}.`,
      };
    }
    if (user?.role === "DEPARTMENT_HEAD") {
      const clsCount = dashboardData?.classesBreakdown?.length || (user.department === "Information Technology" ? 8 : 40);
      return {
        title: `Department Dashboard — ${user.department || "Academic Department"}`,
        description: `Comprehensive academic oversight across all ${clsCount} classes in ${user.department || "the department"}.`,
      };
    }
    if (user?.role === "MENTOR" || user?.role === "FACULTY_MENTOR") {
      return {
        title: `Mentorship Dashboard — ${user.name || "Student Guidance"}`,
        description: "Assigned mentee caseload, academic early warnings, and counseling guidance logs.",
      };
    }
    const currentTotal = dashboardData?.metrics?.totalStudents ?? metrics?.totalStudents;
    const studentCountStr = currentTotal && currentTotal > 0
      ? currentTotal.toLocaleString()
      : "...";
    const classesCount = dashboardData?.classesBreakdown?.length || 48;
    const deptsCount = dashboardData?.departmentBreakdown?.length || 6;
    return {
      title: "University Executive Dashboard — Academic Management & Progress",
      description: `Institutional oversight across ${studentCountStr} students, ${classesCount} classes, and ${deptsCount} departments at MIT-ADT University Pune.`,
    };
  };

  const headerInfo = getHeaderInfo();
  const pageContainerRef = React.useRef<HTMLDivElement>(null);
  usePageEntrance(pageContainerRef, [dashboardData, isLoading]);

  return (
    <div ref={pageContainerRef} className="space-y-4">
      {/* Role-Specific Executive Header */}
      <PageHeader
        title={headerInfo.title}
        description={headerInfo.description}
        actions={
          <div className="head__actions flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsAiAssistantOpen(true)}
              aria-label="Open Academic AI Advisor"
              className="h-8 gap-1.5 text-xs text-[#16201B] dark:text-[#E9EFEA] border-[rgba(20,32,27,0.10)] dark:border-white/[0.10] hover:bg-[#F3F5F1] dark:hover:bg-white/[0.06] rounded-[18px] inline-flex"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D39447] dark:text-[#FFCB50]" aria-hidden="true" />
              <span>AI Advisor</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => loadStats(false)}
              disabled={isLoading}
              className="h-8 px-3 gap-1.5 text-xs border-[rgba(20,32,27,0.10)] dark:border-white/[0.10] text-[#16201B] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-white/[0.06] rounded-[18px]"
              aria-label="Refresh dashboard metrics"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#255446] dark:text-[#34D399] ${isLoading ? "animate-spin" : ""}`} aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </Button>

            <Link href="/reports">
              <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs border-[rgba(20,32,27,0.10)] dark:border-white/[0.10] text-[#16201B] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-white/[0.06] rounded-[18px] hidden sm:inline-flex">
                <Download className="w-3.5 h-3.5 text-[#59645E] dark:text-[#95A59C]" aria-hidden="true" />
                <span>Export Reports</span>
              </Button>
            </Link>

            <Link href="/students">
              <Button size="sm" className="h-8 gap-1.5 text-xs bg-[#15241F] dark:bg-[#255446] hover:bg-[#255446] dark:hover:bg-[#2E6857] text-[#FBFCFA] rounded-[18px] shadow-sm font-semibold">
                <Users className="w-3.5 h-3.5 text-[#FBFCFA]" aria-hidden="true" />
                <span>Directory</span>
              </Button>
            </Link>
          </div>
        }
      />

      {/* Database Connection Notice */}
      {fetchError && (
        <div className="p-3 bg-red-50 dark:bg-rose-950/40 border border-red-200 dark:border-rose-800 rounded-[10px] text-xs text-red-900 dark:text-rose-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-rose-400 shrink-0" />
            <span>
              <strong>Database Connection Notice:</strong> {fetchError}
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadStats(false)}
            className="h-6 text-[11px] bg-white dark:bg-[#172621] text-red-700 dark:text-rose-400 border-red-300 dark:border-rose-800 hover:bg-red-50 dark:hover:bg-rose-950/60"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Role-Specific Dashboard Views */}
      {user?.role === "FACULTY_MEMBER" ? (
        <FacultyOverview
          assignedClass={dashboardData?.assignedClassInfo}
          metrics={metrics}
          classStudents={dashboardData?.classStudents}
          isLoading={isLoading}
        />
      ) : user?.role === "DEPARTMENT_HEAD" ? (
        <HodOverview
          departmentName={user.department}
          metrics={metrics}
          classesBreakdown={dashboardData?.classesBreakdown}
          isLoading={isLoading}
          error={fetchError}
          onRetry={() => loadStats(false)}
        />
      ) : user?.role === "MENTOR" || user?.role === "FACULTY_MENTOR" ? (
        <MentorOverview
          metrics={metrics}
          menteesList={dashboardData?.menteesList}
          isLoading={isLoading}
        />
      ) : (
        <AdminOverview
          metrics={metrics}
          departmentBreakdown={dashboardData?.departmentBreakdown}
          isLoading={isLoading}
          error={fetchError}
          onRetry={() => loadStats(false)}
        />
      )}

      {/* AI Academic Advisor Drawer */}
      <AiAcademicAssistant
        isOpen={isAiAssistantOpen}
        onClose={() => setIsAiAssistantOpen(false)}
      />

      {/* Modals for Direct Actions */}
      {isCsvModalOpen && (
        <CsvImportModal
          isOpen={isCsvModalOpen}
          onClose={() => setIsCsvModalOpen(false)}
          onSuccess={() => {
            setIsCsvModalOpen(false);
            loadStats(false);
          }}
        />
      )}

      {isInterventionModalOpen && (
        <InterventionFormModal
          isOpen={isInterventionModalOpen}
          onClose={() => setIsInterventionModalOpen(false)}
          onSuccess={() => {
            setIsInterventionModalOpen(false);
            loadStats(false);
          }}
        />
      )}

      {isStudentModalOpen && (
        <StudentFormModal
          isOpen={isStudentModalOpen}
          onClose={() => setIsStudentModalOpen(false)}
          onSuccess={() => {
            setIsStudentModalOpen(false);
            loadStats(false);
          }}
          userDepartment={user?.department}
        />
      )}
    </div>
  );
}
