"use client";

import * as React from "react";
import Link from "next/link";
import {
  HeartHandshake,
  Calendar,
  CheckCircle2,
  Clock,
  PlusCircle,
  Search,
  AlertTriangle,
  RefreshCw,
  Eye,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Activity,
  UserCheck,
  User,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { StatCard } from "@/components/ui/stat-card";
import { SelectDropdown } from "@/components/ui/select-dropdown";
import { useAuth } from "@/contexts/auth-context";
import { InterventionFormModal } from "@/components/interventions/intervention-form-modal";
import { InterventionDetailModal } from "@/components/interventions/intervention-detail-modal";
import { formatSafeInterventionType } from "@/lib/utils/safe-display";

interface InterventionItem {
  _id?: string;
  id?: string;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  department?: string;
  assignedStaffId?: string;
  assignedStaffName?: string;
  assignedStaffEmail?: string;
  assignedStaffRole?: string;
  interventionType?: string | null;
  type?: string | null;
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  status: "OPEN" | "IN_PROGRESS" | "FOLLOW_UP_REQUIRED" | "RESOLVED" | "COMPLETED" | "CANCELLED";
  notes: string;
  actionItems?: string[];
  dueDate?: string;
  nextFollowUpDate?: string;
  followUps?: any[];
  baselineSnapshot?: any;
  postOutcomeSnapshot?: any;
  createdAt: string;
}

interface AnalyticsData {
  total: number;
  open: number;
  inProgress: number;
  followUpRequired: number;
  resolved: number;
  completed: number;
  cancelled: number;
  activeCount: number;
  resolvedOrCompletedCount: number;
  completionRatePercent: number;
  overdueCount: number;
  upcomingFollowUpsCount: number;
  avgResolutionDays: number | null;
  observedGpaShift: number | null;
  observedAttendanceShift: number | null;
  observedRiskScoreShift: number | null;
}

export default function InterventionsPage() {
  const { user } = useAuth();

  // State
  const [interventions, setInterventions] = React.useState<InterventionItem[]>([]);
  const [analytics, setAnalytics] = React.useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [totalItems, setTotalItems] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(12);

  // Filters
  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [priorityFilter, setPriorityFilter] = React.useState("ALL");
  const [typeFilter, setTypeFilter] = React.useState("ALL");
  const [onlyAssignedToMe, setOnlyAssignedToMe] = React.useState(false);

  // Modals
  const [isFormModalOpen, setIsFormModalOpen] = React.useState(false);
  const [selectedInterventionId, setSelectedInterventionId] = React.useState<string | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = React.useState(false);

  const fetchInterventions = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      params.append("page", page.toString());
      params.append("limit", limit.toString());
      if (searchQuery.trim()) params.append("search", searchQuery.trim());
      if (statusFilter !== "ALL") params.append("status", statusFilter);
      if (priorityFilter !== "ALL") params.append("priority", priorityFilter);
      if (typeFilter !== "ALL") params.append("type", typeFilter);
      if (onlyAssignedToMe && user?.email) params.append("ownerEmail", user.email);

      const res = await fetch(`/api/interventions?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setInterventions(data.interventions || []);
        setTotalItems(data.total ?? data.pagination?.total ?? data.interventions?.length ?? 0);
      } else {
        setInterventions([]);
        setTotalItems(0);
      }
    } catch {
      setInterventions([]);
      setTotalItems(0);
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, searchQuery, statusFilter, priorityFilter, typeFilter, onlyAssignedToMe, user?.email]);

  const fetchAnalytics = React.useCallback(async () => {
    try {
      const res = await fetch("/api/interventions/analytics");
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data);
      }
    } catch {
      // Graceful fallback
    }
  }, []);

  React.useEffect(() => {
    fetchInterventions();
  }, [fetchInterventions]);

  React.useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleOpenDetail = (id: string) => {
    setSelectedInterventionId(id);
    setIsDetailModalOpen(true);
  };

  const handleRefresh = () => {
    fetchInterventions();
    fetchAnalytics();
  };

  const totalPages = Math.max(1, Math.ceil(totalItems / limit));

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "CRITICAL":
        return (
          <span className="inline-flex items-center whitespace-nowrap font-mono text-[10.5px] font-bold px-2.5 py-0.5 rounded-[12px] uppercase bg-[rgba(178,58,42,0.08)] dark:bg-rose-950/40 text-[#B23A2A] dark:text-rose-400 border border-[rgba(178,58,42,0.22)] dark:border-rose-800 shadow-xs">
            Critical
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center whitespace-nowrap font-mono text-[10.5px] font-bold px-2.5 py-0.5 rounded-[12px] uppercase bg-[rgba(178,58,42,0.08)] dark:bg-rose-950/40 text-[#B23A2A] dark:text-rose-400 border border-[rgba(178,58,42,0.22)] dark:border-rose-800 shadow-xs">
            High
          </span>
        );
      case "MEDIUM":
        return (
          <span className="inline-flex items-center whitespace-nowrap font-mono text-[10.5px] font-semibold px-2.5 py-0.5 rounded-[12px] uppercase bg-[rgba(143,90,0,0.08)] dark:bg-amber-950/40 text-[#8F5A00] dark:text-amber-400 border border-[rgba(143,90,0,0.22)] dark:border-amber-800 shadow-xs">
            Medium
          </span>
        );
      case "LOW":
      default:
        return (
          <span className="inline-flex items-center whitespace-nowrap font-mono text-[10.5px] font-semibold px-2.5 py-0.5 rounded-[12px] uppercase bg-[rgba(42,115,73,0.08)] dark:bg-emerald-950/40 text-[#2A7349] dark:text-emerald-400 border border-[rgba(42,115,73,0.22)] dark:border-emerald-800 shadow-xs">
            Low
          </span>
        );
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "RESOLVED":
      case "COMPLETED":
        return (
          <span className="inline-flex items-center whitespace-nowrap font-mono text-[10.5px] font-semibold px-2.5 py-0.5 rounded-[12px] uppercase bg-[rgba(42,115,73,0.08)] dark:bg-emerald-950/40 text-[#2A7349] dark:text-emerald-400 border border-[rgba(42,115,73,0.22)] dark:border-emerald-800 shadow-xs">
            {status}
          </span>
        );
      case "FOLLOW_UP_REQUIRED":
        return (
          <span className="inline-flex items-center whitespace-nowrap font-mono text-[10.5px] font-semibold px-2.5 py-0.5 rounded-[12px] uppercase bg-[rgba(143,90,0,0.08)] dark:bg-amber-950/40 text-[#8F5A00] dark:text-amber-400 border border-[rgba(143,90,0,0.22)] dark:border-amber-800 shadow-xs">
            Follow-Up Req
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center whitespace-nowrap font-mono text-[10.5px] font-semibold px-2.5 py-0.5 rounded-[12px] uppercase bg-[rgba(37,84,70,0.12)] dark:bg-emerald-950/50 text-[#255446] dark:text-[#34D399] border border-[rgba(37,84,70,0.25)] dark:border-emerald-700 shadow-xs">
            In Progress
          </span>
        );
      case "CANCELLED":
        return (
          <span className="inline-flex items-center whitespace-nowrap font-mono text-[10.5px] font-semibold px-2.5 py-0.5 rounded-[12px] uppercase bg-[rgba(20,32,27,0.05)] dark:bg-white/[0.06] text-[#59645E] dark:text-[#95A59C] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.1]">
            Cancelled
          </span>
        );
      case "OPEN":
      default:
        return (
          <span className="inline-flex items-center whitespace-nowrap font-mono text-[10.5px] font-semibold px-2.5 py-0.5 rounded-[12px] uppercase bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#15241F] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.1)] dark:border-white/[0.12]">
            Open
          </span>
        );
    }
  };

  const isOverdue = (dueDateStr?: string, status?: string) => {
    if (!dueDateStr || ["RESOLVED", "COMPLETED", "CANCELLED"].includes(status || "")) return false;
    const due = new Date(dueDateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return due < today;
  };

  const formatDisplayDate = (dateStr?: string | null) => {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const activeCountValue = analytics
    ? analytics.activeCount ?? 0
    : interventions.filter((i) => ["OPEN", "IN_PROGRESS", "FOLLOW_UP_REQUIRED"].includes(i.status)).length;

  const overdueCountValue = analytics?.overdueCount ?? 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Mentoring & Intervention Manager"
        description="Assigned mentee caseloads, dated follow-up timelines, status lifecycle management, and non-causal observed outcome analytics"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              className="h-8 gap-1.5 text-xs border-[rgba(20,32,27,0.08)] dark:border-white/[0.12] bg-[#FBFCFA] dark:bg-[#172621] text-[#15241F] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B] font-medium"
              aria-label="Refresh intervention caseload"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#255446] dark:text-[#34D399] ${isLoading ? "animate-spin" : ""}`} aria-hidden="true" />
              <span>Refresh</span>
            </Button>
            <Button
              size="sm"
              className="h-8 gap-1.5 text-xs bg-[#15241F] dark:bg-[#255446] hover:bg-[#255446] text-[#FBFCFA] shadow-xs font-medium"
              onClick={() => setIsFormModalOpen(true)}
              aria-label="Log new mentoring intervention"
            >
              <PlusCircle className="w-3.5 h-3.5 text-[#FBFCFA]" aria-hidden="true" />
              <span>Log Intervention</span>
            </Button>
          </div>
        }
      />

      {/* Caseload KPI Stats Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Caseload"
          value={isLoading ? "..." : activeCountValue}
          description="Open, in progress, or follow-up"
          icon={Activity}
          accentColor="forest"
          dataLift={true}
          sparkline={[4, 5, 6, 7, 8, 8, Number(activeCountValue) || 8]}
        />

        <StatCard
          title="Pending Follow-Ups"
          value={isLoading ? "..." : (analytics?.upcomingFollowUpsCount ?? 0)}
          description="Scheduled mentor check-ins"
          badge={
            overdueCountValue > 0 ? (
              <span className="font-mono text-[10px] font-bold text-[#DC2626] bg-[#FEF2F2] px-2 py-0.5 rounded-[4px] border border-[#FCA5A5]">
                {overdueCountValue} Overdue
              </span>
            ) : undefined
          }
          icon={Clock}
          accentColor="amber"
        />

        <StatCard
          title="Case Resolution Rate"
          value={analytics && typeof analytics.completionRatePercent === "number" ? `${analytics.completionRatePercent}%` : "0%"}
          description={
            analytics
              ? `${analytics.resolvedOrCompletedCount ?? 0} resolved / ${analytics.total ?? 0} total cases`
              : "Resolved or completed cases"
          }
          icon={CheckCircle2}
          accentColor="emerald"
        />

        <StatCard
          title="Avg Resolution Time"
          value={analytics?.avgResolutionDays !== null && analytics?.avgResolutionDays !== undefined ? `${analytics.avgResolutionDays}d` : "—"}
          description={analytics?.avgResolutionDays !== null && analytics?.avgResolutionDays !== undefined ? "Days from creation to resolution" : "No resolved cases recorded"}
          icon={Calendar}
          accentColor="blue"
        />
      </div>

      {/* Observed Metrics Note Strip (Non-Causal Progress) */}
      {analytics && (
        <div className="p-4 bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[22px] text-xs text-[#16201B] dark:text-[#E9EFEA] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[12px] bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA] shrink-0">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">Observed Outcome Correlation:</span>{" "}
              {analytics.observedGpaShift !== null || analytics.observedRiskScoreShift !== null ? (
                <>
                  Completed cases display an average observed GPA shift of{" "}
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    {analytics.observedGpaShift !== null && analytics.observedGpaShift >= 0 ? `+${analytics.observedGpaShift}` : analytics.observedGpaShift ?? "N/A"}
                  </span>{" "}
                  and an average risk score change of{" "}
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    {analytics.observedRiskScoreShift !== null && analytics.observedRiskScoreShift <= 0
                      ? `${analytics.observedRiskScoreShift}`
                      : `+${analytics.observedRiskScoreShift ?? 0}`} pts
                  </span>.
                </>
              ) : (
                <span className="text-[#59645E] dark:text-[#95A59C]">No completed cases with pre/post outcome snapshots in the active dataset yet. Metrics compute automatically upon case resolution.</span>
              )}
            </div>
          </div>
          <span className="font-mono text-[10px] font-semibold text-[#255446] dark:text-emerald-400 bg-[#255446]/10 dark:bg-emerald-950/40 px-3 py-1 rounded-[14px] border border-[#255446]/20 dark:border-emerald-800 uppercase tracking-wide shrink-0">
            Observed Association Only (Non-Causal)
          </span>
        </div>
      )}

      {/* Filter and Search Bar Card */}
      <Card className="border border-[#E4E4E8] dark:border-white/[0.08] rounded-[18px] bg-white/90 dark:bg-[#172621] backdrop-blur-xs shadow-[0px_2px_6px_rgba(10,10,12,0.03)]">
        <CardContent className="p-4 sm:p-5 space-y-4">
          {/* Status Quick-Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[#18181B] dark:text-[#E9EFEA] mr-1">
              Case Status:
            </span>
            {[
              { label: "All Cases", value: "ALL" },
              { label: "Open", value: "OPEN" },
              { label: "In Progress", value: "IN_PROGRESS" },
              { label: "Follow-Up Required", value: "FOLLOW_UP_REQUIRED" },
              { label: "Resolved / Completed", value: "RESOLVED" },
            ].map((st) => {
              const isActive = statusFilter === st.value;
              return (
                <button
                  key={st.label}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st.value);
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-[12px] text-xs font-semibold transition-all border ${
                    isActive
                      ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] border-[#15241F] dark:border-[#255446] shadow-xs"
                      : "bg-[#F3F5F1] dark:bg-[#121E1A] text-[#59645E] dark:text-[#95A59C] border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] hover:bg-[#FBFCFA] dark:hover:bg-[#1E312B] hover:text-[#15241F] dark:hover:text-[#E9EFEA]"
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-3 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#87948D] dark:text-[#95A59C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                placeholder="Search by student name, PRN, mentor, or notes..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                className="w-full h-9 pl-9 pr-4 text-xs rounded-[14px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-[#F3F5F1] dark:bg-[#121E1A] focus:bg-[#FBFCFA] dark:focus:bg-[#172621] focus:outline-none focus:border-[#255446] focus:ring-1 focus:ring-[#255446] text-[#15241F] dark:text-[#E9EFEA] placeholder:text-[#87948D] dark:placeholder:text-[#95A59C]/60"
              />
            </div>

            {/* Dropdown Filters */}
            <div className="flex items-center gap-2 flex-wrap">
              <SelectDropdown
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter(val);
                  setPage(1);
                }}
                widthClass="w-full sm:w-44"
                size="sm"
                options={[
                  { value: "ALL", label: "All Statuses" },
                  { value: "OPEN", label: "Open" },
                  { value: "IN_PROGRESS", label: "In Progress" },
                  { value: "FOLLOW_UP_REQUIRED", label: "Follow-Up Required" },
                  { value: "RESOLVED", label: "Resolved" },
                  { value: "COMPLETED", label: "Completed" },
                  { value: "CANCELLED", label: "Cancelled" },
                ]}
              />

              <SelectDropdown
                value={priorityFilter}
                onChange={(val) => {
                  setPriorityFilter(val);
                  setPage(1);
                }}
                widthClass="w-full sm:w-40"
                size="sm"
                options={[
                  { value: "ALL", label: "All Priorities" },
                  { value: "CRITICAL", label: "Critical Priority" },
                  { value: "HIGH", label: "High Priority" },
                  { value: "MEDIUM", label: "Medium Priority" },
                  { value: "LOW", label: "Low Priority" },
                ]}
              />

              <SelectDropdown
                value={typeFilter}
                onChange={(val) => {
                  setTypeFilter(val);
                  setPage(1);
                }}
                widthClass="w-full sm:w-48"
                size="sm"
                options={[
                  { value: "ALL", label: "All Support Types" },
                  { value: "ACADEMIC_TUTORING", label: "Academic Tutoring" },
                  { value: "ADVISING_SESSION", label: "Advising Session" },
                  { value: "ATTENDANCE_WARNING", label: "Attendance Recovery" },
                  { value: "WELLNESS_CHECK", label: "Wellness Check" },
                  { value: "PEER_MENTORING", label: "Peer Mentoring" },
                  { value: "PARENT_CONFERENCE", label: "Parent Conference" },
                  { value: "FINANCIAL_AID_REFERRAL", label: "Financial Aid Referral" },
                  { value: "OTHER", label: "Other Support" },
                ]}
              />

              {/* Assigned to me toggle */}
              <label className="flex items-center gap-2 text-xs text-[#15241F] dark:text-[#E9EFEA] cursor-pointer select-none px-3 h-9 rounded-[14px] bg-[#F3F5F1] dark:bg-[#121E1A] hover:bg-[#FBFCFA] dark:hover:bg-[#1E312B] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                <input
                  type="checkbox"
                  checked={onlyAssignedToMe}
                  onChange={(e) => {
                    setOnlyAssignedToMe(e.target.checked);
                    setPage(1);
                  }}
                  className="rounded border-[rgba(20,32,27,0.2)] text-[#255446] focus:ring-[#255446]"
                />
                <span className="flex items-center gap-1.5 font-medium">
                  <UserCheck className="w-3.5 h-3.5 text-[#255446] dark:text-emerald-400" aria-hidden="true" />
                  <span>My Caseload</span>
                </span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Interventions Log Table */}
      <Card className="border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[22px] bg-[#FBFCFA] dark:bg-[#172621] overflow-hidden shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)]">
        <CardHeader className="p-5 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-white/40 dark:bg-black/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA] tracking-tight">
              Mentoring &amp; Support Caseload
            </CardTitle>
            <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-0.5">
              Showing {interventions.length} of {totalItems} total case records {statusFilter !== "ALL" ? `matching ${statusFilter.replace(/_/g, " ").toLowerCase()}` : user?.department ? `across ${user.department}` : "across institution"}
            </CardDescription>
          </div>
          <span className="text-xs text-[#59645E] dark:text-[#95A59C] font-mono font-medium">
            Page {page} of {totalPages}
          </span>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#F8F9F7] dark:bg-[#121E1A] text-[#59645E] dark:text-[#95A59C] font-medium">
                  <th className="py-3 px-4 font-mono uppercase tracking-wider text-[11px] w-[190px]">Student</th>
                  <th className="py-3 px-3 font-mono uppercase tracking-wider text-[11px] w-[170px]">Support Type</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px] w-[110px]">Priority</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px] w-[130px]">Lifecycle Status</th>
                  <th className="py-3 px-3 font-mono uppercase tracking-wider text-[11px] w-[160px]">Assigned Staff</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px] w-[110px]">Target Due</th>
                  <th className="py-3 px-3 text-center font-mono uppercase tracking-wider text-[11px] w-[95px]">Follow-ups</th>
                  <th className="py-3 px-4 text-center font-mono uppercase tracking-wider text-[11px] w-[95px]">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDEDF0] dark:divide-white/[0.06]">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-[#6B6B70] dark:text-[#95A59C]">
                      Loading intervention cases...
                    </td>
                  </tr>
                ) : interventions.length > 0 ? (
                  interventions.map((item) => {
                    const itemId = (item._id || item.id || "").toString();
                    const overdue = isOverdue(item.dueDate, item.status);
                    const followUpsCount = item.followUps?.length || 0;

                    return (
                      <tr key={itemId} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-4">
                          <Link href={`/students/${item.studentId}`} className="font-semibold text-xs text-[#15241F] dark:text-[#E9EFEA] hover:text-[#255446] dark:hover:text-emerald-400 hover:underline block">
                            {item.studentName}
                          </Link>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-[10px] text-[#15241F] dark:text-[#E9EFEA] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] px-1.5 py-0.2 rounded border border-[rgba(20,32,27,0.08)] dark:border-white/[0.1]">
                              {item.studentId}
                            </span>
                            {item.department && (
                              <span className="text-[10.5px] text-[#59645E] dark:text-[#95A59C] truncate max-w-[130px]">
                                {item.department}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <div className="font-medium text-[#15241F] dark:text-[#E9EFEA] text-xs">
                            {formatSafeInterventionType(item)}
                          </div>
                          {item.notes && (
                            <p className="text-[11px] text-[#59645E] dark:text-[#95A59C] truncate max-w-[200px] mt-0.5" title={item.notes}>
                              {item.notes}
                            </p>
                          )}
                        </td>

                        <td className="py-3 px-3 text-center">
                          {getPriorityBadge(item.priority)}
                        </td>

                        <td className="py-3 px-3 text-center">
                          {getStatusBadge(item.status)}
                        </td>

                        <td className="py-3 px-3">
                          <div className="font-medium text-[#16201B] dark:text-[#E9EFEA] text-xs line-clamp-1 max-w-[150px]" title={item.assignedStaffName || "Unassigned"}>
                            {item.assignedStaffName || "Unassigned"}
                          </div>
                          {item.assignedStaffRole && (
                            <div className="text-[10px] text-[#59645E] dark:text-[#95A59C] font-mono truncate max-w-[150px]">
                              {item.assignedStaffRole.replace(/_/g, " ")}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3 text-center font-mono whitespace-nowrap">
                          {item.dueDate ? (
                            <span
                              className={`text-xs ${
                                overdue ? "text-[#B23A2A] dark:text-rose-400 font-bold" : "text-[#16201B] dark:text-[#E9EFEA]"
                              }`}
                            >
                              {formatDisplayDate(item.dueDate)}
                            </span>
                          ) : (
                            <span className="text-[#87948D] dark:text-[#95A59C]/60">None</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-center font-mono">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-[12px] font-mono text-[10.5px] font-semibold ${
                              followUpsCount > 0
                                ? "bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#16201B] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.1]"
                                : "bg-[#F3F5F1] dark:bg-[#121E1A] text-[#59645E] dark:text-[#95A59C]"
                            }`}
                          >
                            {followUpsCount} {followUpsCount === 1 ? "Log" : "Logs"}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2.5 text-[11px] text-[#255446] dark:text-emerald-400 hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B] font-semibold"
                            onClick={() => handleOpenDetail(itemId)}
                          >
                            Details <ArrowRight className="w-3 h-3 ml-1" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-[#6B6B70] dark:text-[#95A59C]">
                      <HeartHandshake className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                      <p className="font-medium text-[#18181B] dark:text-[#E9EFEA]">No intervention cases match the selected criteria.</p>
                      <p className="text-[11px] text-[#8C8C94] dark:text-[#95A59C] mt-0.5">Try clearing active search terms or status filters.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="p-3.5 px-5 border-t border-[#EDEDF0] dark:border-white/[0.08] bg-[#F8F8FA]/60 dark:bg-[#121E1A]/80 flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="text-xs text-[#6B6B70] dark:text-[#95A59C]">
              Showing <span className="font-semibold text-[#18181B] dark:text-[#E9EFEA] font-mono">{(page - 1) * limit + 1}–{Math.min(page * limit, totalItems)}</span> of <span className="font-semibold text-[#18181B] dark:text-[#E9EFEA] font-mono">{totalItems}</span> cases
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || isLoading}
                className="h-7 px-2.5 gap-1 text-xs border-[#DCDCE0] dark:border-white/[0.12] text-[#18181B] dark:text-[#E9EFEA] hover:bg-white dark:hover:bg-[#1E312B] font-medium"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || isLoading}
                className="h-7 px-2.5 gap-1 text-xs border-[#DCDCE0] dark:border-white/[0.12] text-[#18181B] dark:text-[#E9EFEA] hover:bg-white dark:hover:bg-[#1E312B] font-medium"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Creation Modal */}
      <InterventionFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        onSuccess={handleRefresh}
      />

      {/* Detail / Follow-up Modal */}
      {selectedInterventionId && (
        <InterventionDetailModal
          isOpen={isDetailModalOpen}
          onClose={() => {
            setIsDetailModalOpen(false);
            setSelectedInterventionId(null);
          }}
          interventionId={selectedInterventionId}
          onRefresh={handleRefresh}
        />
      )}
    </div>
  );
}
