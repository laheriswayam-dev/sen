"use client";

import * as React from "react";
import {
  BarChart3,
  Sliders,
  Activity,
  BrainCircuit,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  Bot,
  TrendingUp,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { AnalyticsKpiStrip } from "@/components/analytics/analytics-kpi-strip";
import { CohortPerformanceExplorer } from "@/components/analytics/cohort-performance-explorer";
import { ExplainableRiskExplorer } from "@/components/analytics/explainable-risk-explorer";
import { InterventionOutcomesPanel } from "@/components/analytics/intervention-outcomes-panel";
import { MLDiagnosticsCard } from "@/components/analytics/ml-diagnostics-card";
import { AiAcademicAssistant } from "@/components/ai/ai-academic-assistant";
import type { MLModelMetadata } from "@/lib/ml-engine/types";

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = React.useState<
    "overview" | "heuristics" | "interventions" | "ml-validation"
  >("overview");

  // Summary Analytics State
  const [analyticsData, setAnalyticsData] = React.useState<any>(null);
  const [interventionAnalytics, setInterventionAnalytics] = React.useState<any>(null);
  const [students, setStudents] = React.useState<any[]>([]);
  const [modelInfo, setModelInfo] = React.useState<MLModelMetadata | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isBatchRunning, setIsBatchRunning] = React.useState(false);
  const [batchMsg, setBatchMsg] = React.useState<string | null>(null);

  // AI Assistant Modal State
  const [isAiOpen, setIsAiOpen] = React.useState(false);
  const [aiDefaultPrompt, setAiDefaultPrompt] = React.useState<string | undefined>(undefined);

  // Filter State
  const [selectedDept, setSelectedDept] = React.useState<string>("ALL");
  const [selectedCohort, setSelectedCohort] = React.useState<string>("ALL");
  const [selectedSemester, setSelectedSemester] = React.useState<string>("ALL");

  const fetchAnalyticsSummary = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedDept !== "ALL") params.append("department", selectedDept);
      if (selectedCohort !== "ALL") params.append("cohort", selectedCohort);
      if (selectedSemester !== "ALL") params.append("semester", selectedSemester);

      const res = await fetch(`/api/analytics/summary?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setAnalyticsData(data);
      }
    } catch {
      // Fallback handled via UI
    } finally {
      setIsLoading(false);
    }
  }, [selectedDept, selectedCohort, selectedSemester]);

  const fetchInterventionAnalytics = React.useCallback(async () => {
    try {
      const res = await fetch("/api/interventions/analytics");
      if (res.ok) {
        const data = await res.json();
        setInterventionAnalytics(data);
      }
    } catch {
      // Ignore
    }
  }, []);

  const fetchCohortStudents = React.useCallback(async () => {
    try {
      const res = await fetch("/api/students?limit=1000");
      if (res.ok) {
        const data = await res.json();
        setStudents(data.data || data.students || []);
      } else {
        setStudents([]);
      }
    } catch {
      setStudents([]);
    }
  }, []);

  const fetchModelInfo = React.useCallback(async () => {
    try {
      const res = await fetch("/api/ml/model-info");
      if (res.ok) {
        const data = await res.json();
        setModelInfo(data.model);
      }
    } catch {
      // Ignore
    }
  }, []);

  React.useEffect(() => {
    fetchAnalyticsSummary();
    fetchInterventionAnalytics();
    fetchCohortStudents();
    fetchModelInfo();
  }, [fetchAnalyticsSummary, fetchInterventionAnalytics, fetchCohortStudents, fetchModelInfo]);

  const handleRunBatchAssessment = async () => {
    setIsBatchRunning(true);
    setBatchMsg(null);
    try {
      const res = await fetch("/api/risk/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 50, page: 1 }),
      });

      if (res.ok) {
        const data = await res.json();
        setBatchMsg(
          `Batch assessment complete: Processed ${data.processedCount} student records (${data.resultsSummary.criticalCount} Critical, ${data.resultsSummary.moderateCount} Moderate, ${data.resultsSummary.lowCount} Low).`
        );
        fetchAnalyticsSummary();
        fetchCohortStudents();
      } else {
        const err = await res.json();
        alert(err.message || "Failed to execute batch risk assessment.");
      }
    } catch {
      alert("Network error executing batch risk assessment.");
    } finally {
      setIsBatchRunning(false);
      setTimeout(() => setBatchMsg(null), 7000);
    }
  };

  const handleOpenAi = (customPrompt?: string) => {
    setAiDefaultPrompt(customPrompt);
    setIsAiOpen(true);
  };

  const canRunBatch =
    user?.role === "SUPER_ADMIN" ||
    user?.role === "INSTITUTION_ADMIN" ||
    user?.role === "DEPARTMENT_HEAD" ||
    user?.role === "FACULTY_MEMBER" ||
    user?.role === "FACULTY_MENTOR";

  const kpis = analyticsData?.kpis;
  const deptData = analyticsData?.departmentBreakdown || [];
  const cohortData = analyticsData?.cohortBreakdown || [];
  const gpaData = analyticsData?.gpaDistribution || [];
  const attData = analyticsData?.attendanceDistribution || [];
  const interventionData = interventionAnalytics || analyticsData?.interventionWorkload;

  const criticalCount = kpis?.criticalRiskCount ?? students.filter((s) => (s.currentRiskLevel || s.riskLevel) === "CRITICAL").length;
  const moderateCount = kpis?.moderateRiskCount ?? students.filter((s) => (s.currentRiskLevel || s.riskLevel) === "MODERATE").length;
  const lowCount = kpis?.lowRiskCount ?? students.filter((s) => (s.currentRiskLevel || s.riskLevel) === "LOW").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Analytics Explorer & AI Advisor"
        description="Comprehensive academic trends, deterministic risk assessments, intervention tracking, and grounded advisory support for MIT-ADT University"
        badge={
          <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-[12px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#15241F] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.1]">
            Active Engine: rule-v2.0 (Deterministic)
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-[#FBFCFA] dark:bg-[#172621] text-[#15241F] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B] shadow-xs font-medium"
              onClick={() => handleOpenAi()}
            >
              <Bot className="w-3.5 h-3.5 text-[#255446] dark:text-emerald-400" />
              <span>Consult AI Advisor</span>
            </Button>
            {canRunBatch && activeTab === "heuristics" && (
              <Button
                size="sm"
                className="h-8 gap-1.5 text-xs shadow-xs bg-[#15241F] hover:bg-[#255446] text-[#FBFCFA] font-medium"
                onClick={handleRunBatchAssessment}
                disabled={isBatchRunning}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isBatchRunning ? "animate-spin" : ""}`} />
                <span>{isBatchRunning ? "Evaluating Cohort..." : "Reassess Active Cohort"}</span>
              </Button>
            )}
          </div>
        }
      />

      {batchMsg && (
        <div className="p-3.5 rounded-[12px] bg-[#F0FDF4] dark:bg-emerald-950/30 border border-[#BBF7D0] dark:border-emerald-800 text-xs text-[#16A34A] dark:text-emerald-400 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 shrink-0" />
          <span>{batchMsg}</span>
        </div>
      )}

      {/* Institutional Analytics Banner */}
      <div className="p-4 bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[22px] text-xs text-[#16201B] dark:text-[#E9EFEA] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)]">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-[12px] bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA]">
            <Sparkles className="w-4 h-4 text-[#255446] dark:text-emerald-400 shrink-0" />
          </div>
          <span className="font-medium">
            <strong className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">Institutional Analytics &amp; Trend Intelligence:</strong> Attendance compliance, GPA trajectories, and early-warning indicators across 987 students and 48 classes.
          </span>
        </div>
        <span className="font-mono text-[10.5px] px-3 py-1 rounded-[14px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800 font-semibold shrink-0">
          Active Database
        </span>
      </div>

      {/* High-Impact Institutional KPI Strip */}
      <AnalyticsKpiStrip kpis={kpis} isLoading={isLoading} />

      {/* Olvara Pill Tabs Navigation Strip */}
      <div className="flex items-center gap-1.5 p-1.5 bg-[#FBFCFA] dark:bg-[#172621] rounded-[22px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(20,32,27,0.04)] w-fit overflow-x-auto">
        <nav className="flex space-x-1" aria-label="Analytics Tabs">
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`py-2 px-3.5 rounded-[16px] text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "overview"
                ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shadow-sm"
                : "text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#121E1A]"
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Cohort &amp; Academic Performance</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("heuristics")}
            className={`py-2 px-3.5 rounded-[16px] text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "heuristics"
                ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shadow-sm"
                : "text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#121E1A]"
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Explainable Risk Engine (rule-v2.0)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("interventions")}
            className={`py-2 px-3.5 rounded-[16px] text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "interventions"
                ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shadow-sm"
                : "text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#121E1A]"
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Intervention Outcomes &amp; Workload</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ml-validation")}
            className={`py-2 px-3.5 rounded-[16px] text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "ml-validation"
                ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shadow-sm"
                : "text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#121E1A]"
            }`}
          >
            <BrainCircuit className="w-3.5 h-3.5" />
            <span>ML Feasibility &amp; Diagnostics</span>
          </button>
        </nav>
      </div>

      {/* Tab 1: Cohort & Academic Performance */}
      {activeTab === "overview" && (
        <CohortPerformanceExplorer
          deptData={deptData}
          cohortData={cohortData}
          gpaData={gpaData}
          attData={attData}
          isLoading={isLoading}
          userRole={user?.role}
          selectedDept={selectedDept}
          setSelectedDept={setSelectedDept}
          selectedCohort={selectedCohort}
          setSelectedCohort={setSelectedCohort}
          selectedSemester={selectedSemester}
          setSelectedSemester={setSelectedSemester}
          onResetFilters={() => {
            setSelectedDept("ALL");
            setSelectedCohort("ALL");
            setSelectedSemester("ALL");
          }}
        />
      )}

      {/* Tab 2: Explainable Risk Engine (rule-v2.0) */}
      {activeTab === "heuristics" && (
        <ExplainableRiskExplorer
          students={students}
          criticalCount={criticalCount}
          moderateCount={moderateCount}
          lowCount={lowCount}
          isLoading={isLoading}
        />
      )}

      {/* Tab 3: Intervention Outcomes & Workload */}
      {activeTab === "interventions" && (
        <InterventionOutcomesPanel
          data={interventionData}
          isLoading={isLoading}
        />
      )}

      {/* Tab 4: ML Feasibility & Diagnostics */}
      {activeTab === "ml-validation" && (
        <MLDiagnosticsCard
          modelInfo={modelInfo}
          isLoading={isLoading}
        />
      )}

      {/* Grounded Gemini Academic AI Advisor Slide-Over Drawer */}
      <AiAcademicAssistant
        isOpen={isAiOpen}
        onClose={() => setIsAiOpen(false)}
        defaultPrompt={aiDefaultPrompt}
      />
    </div>
  );
}
