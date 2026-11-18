"use client";

import * as React from "react";
import {
  Sparkles,
  BrainCircuit,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  ShieldCheck,
  Send,
  RefreshCw,
  Clock,
  BookOpen,
  UserCheck,
  Calendar,
  Layers,
  GraduationCap,
  ChevronRight,
  Info,
  Flame,
  Zap,
  BarChart2,
  FileText,
  Building,
  AlertOctagon,
  Search,
  Library,
  ExternalLink,
  BookmarkCheck,
  Users,
  Activity,
  Compass,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { StudentAdvisoryProfile } from "@/types/domain";
import type { CloudflareAdvisoryResponse } from "@/lib/ai/cloudflare-advisor-client";
import {
  evaluateStudentBaseline,
  type BaselineEvaluationResult,
} from "@/lib/ai-evaluation/evaluation-baseline";

// Import Modular Workspace Tabs & Components
import { StudentIntelligenceTab } from "./components/StudentIntelligenceTab";
import { SubjectAnalysisTab } from "./components/SubjectAnalysisTab";
import { KnowledgeLibraryTab } from "./components/KnowledgeLibraryTab";
import { FacultyAssistantTab } from "./components/FacultyAssistantTab";
import { InterventionPlannerTab } from "./components/InterventionPlannerTab";
import { CohortIntelligenceTab } from "./components/CohortIntelligenceTab";
import { ProgressReviewTab } from "./components/ProgressReviewTab";
import { DataTrustLegend } from "./components/DataTrustLegend";

export type WorkspaceTab =
  | "STUDENT_INTELLIGENCE"
  | "SUBJECT_ANALYSIS"
  | "KNOWLEDGE_LIBRARY"
  | "FACULTY_ASSISTANT"
  | "INTERVENTION_PLANNER"
  | "COHORT_INTELLIGENCE"
  | "PROGRESS_REVIEW";

export default function AiAdvisorPage() {
  const [activeTab, setActiveTab] = React.useState<WorkspaceTab>("STUDENT_INTELLIGENCE");
  const [availableStudents, setAvailableStudents] = React.useState<StudentAdvisoryProfile[]>([]);
  const [isLoadingStudents, setIsLoadingStudents] = React.useState<boolean>(true);
  const [selectedStudentId, setSelectedStudentId] = React.useState<string>("");
  const [isGenerating, setIsGenerating] = React.useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = React.useState<number>(0);
  const [stageMessage, setStageMessage] = React.useState<string | null>(null);
  const [activeStage, setActiveStage] = React.useState<
    "GATHERING_EVIDENCE" | "RETRIEVING_KNOWLEDGE" | "ANALYZING_PERFORMANCE" | "VALIDATING_REPORT" | "COMPLETE" | null
  >(null);
  const [advisoryResult, setAdvisoryResult] = React.useState<CloudflareAdvisoryResponse | null>(null);
  const [lastQuestionAsked, setLastQuestionAsked] = React.useState<string | undefined>(undefined);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isQuotaExhausted, setIsQuotaExhausted] = React.useState<boolean>(false);
  const [retryAfterSeconds, setRetryAfterSeconds] = React.useState<number | null>(null);
  const abortControllerRef = React.useRef<AbortController | null>(null);

  // Cancel in-flight advisory request
  const handleCancelAdvisory = React.useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
    setStageMessage(null);
    setActiveStage(null);
  }, []);

  // Academic Knowledge Library & Search State
  const [knowledgeSearchQuery, setKnowledgeSearchQuery] = React.useState<string>("");
  const [isSearchingKnowledge, setIsSearchingKnowledge] = React.useState<boolean>(false);
  const [searchResults, setSearchResults] = React.useState<any[] | null>(null);
  const [searchError, setSearchError] = React.useState<string | null>(null);
  const [catalogDocs, setCatalogDocs] = React.useState<any[]>([]);

  // Load genuine student profiles from Supabase via /api/ai/advisory
  React.useEffect(() => {
    setIsLoadingStudents(true);
    fetch("/api/ai/advisory")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.availableProfiles)) {
          setAvailableStudents(data.availableProfiles);
          if (data.availableProfiles.length > 0) {
            setSelectedStudentId(data.availableProfiles[0].id);
          }
        }
      })
      .catch((err) => console.warn("Failed to load advisory student profiles:", err))
      .finally(() => setIsLoadingStudents(false));
  }, []);

  // Selected student profile
  const currentStudent: StudentAdvisoryProfile | null = React.useMemo(() => {
    if (!selectedStudentId) return availableStudents[0] || null;
    return availableStudents.find((s) => s.id === selectedStudentId) || availableStudents[0] || null;
  }, [availableStudents, selectedStudentId]);

  // Baseline evaluation for current student
  const baseline: BaselineEvaluationResult = React.useMemo(() => {
    if (!currentStudent) {
      return {
        studentRef: "UNASSIGNED",
        classification: "ASSESSMENT_PENDING",
        isAtRisk: null,
        triggeredRules: [],
        evaluationTimestamp: new Date().toISOString(),
        heuristicVersion: "research-baseline-v1.0",
        dataSufficiency: {
          hasValidSgpa: false,
          hasValidCgpa: false,
          hasValidBacklogs: false,
          isFullyComplete: false,
          missingIndicators: ["STUDENT_NOT_SELECTED"],
          invalidIndicators: [],
          evaluableRules: [],
        },
        rationale: "No student selected.",
      };
    }
    return evaluateStudentBaseline({
      studentRef: currentStudent.token || currentStudent.id,
      currentSgpa: currentStudent.currentSgpa,
      currentCgpa: currentStudent.currentCgpa,
      activeBacklogsCount: currentStudent.activeBacklogsCount,
      department: currentStudent.department,
      semester: currentStudent.semester,
      academicYear: currentStudent.academicYear,
    });
  }, [currentStudent]);

  // Switch student
  const handleSelectStudent = (id: string) => {
    setSelectedStudentId(id);
    setAdvisoryResult(null);
    setErrorMessage(null);
    setIsQuotaExhausted(false);
    setStageMessage(null);
    setActiveStage(null);
  };

  // Timer effect for progressive loading feedback
  React.useEffect(() => {
    let interval: NodeJS.Timeout | undefined;
    if (isGenerating) {
      setElapsedSeconds(0);
      interval = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      setElapsedSeconds(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isGenerating]);

  // Load Knowledge Catalog Summaries on Mount
  React.useEffect(() => {
    fetch("/api/ai/knowledge")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.documents)) {
          setCatalogDocs(data.documents);
        }
      })
      .catch((err) => console.warn("Failed to load knowledge catalog summary:", err));
  }, []);

  // Search Knowledge Library using Lexical Engine
  const handleSearchKnowledge = async (queryToSearch?: string, includeSuperseded?: boolean) => {
    const q = queryToSearch !== undefined ? queryToSearch : knowledgeSearchQuery;
    if (!q.trim()) {
      setSearchResults(null);
      setSearchError(null);
      return;
    }
    setIsSearchingKnowledge(true);
    setSearchError(null);
    try {
      const url = `/api/ai/knowledge?q=${encodeURIComponent(q.trim())}${includeSuperseded ? "&includeSuperseded=true" : ""}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to search knowledge library.");
      }
      setSearchResults(data.retrieval?.chunks || []);
    } catch (err: any) {
      setSearchError(err.message || "Knowledge search failed.");
      setSearchResults([]);
    } finally {
      setIsSearchingKnowledge(false);
    }
  };

  // Central advisory generator for student or question
  const handleGenerateAdvisory = async (customQ?: string) => {
    if (!currentStudent) {
      setErrorMessage("Please select an enrolled student record before requesting advisory.");
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsGenerating(true);
    setErrorMessage(null);
    setIsQuotaExhausted(false);
    setRetryAfterSeconds(null);
    setLastQuestionAsked(customQ ? customQ.trim() : undefined);
    setActiveStage("GATHERING_EVIDENCE");
    setStageMessage("Gathering academic records and evidence...");

    // 65-second client-side timeout guard
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 65_000);

    try {
      const res = await fetch("/api/ai/advisory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: currentStudent.id,
          facultyQuestion: customQ && customQ.trim() ? customQ.trim() : undefined,
          stream: true,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const contentType = res.headers.get("content-type") || "";

      if (contentType.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let finalAdvisory: any = null;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() || "";

          for (const part of parts) {
            if (!part.trim()) continue;
            let eventName = "message";
            let dataStr = "";

            for (const line of part.split("\n")) {
              if (line.startsWith("event: ")) {
                eventName = line.slice(7).trim();
              } else if (line.startsWith("data: ")) {
                dataStr = line.slice(6).trim();
              }
            }

            if (!dataStr) continue;

            try {
              const parsed = JSON.parse(dataStr);
              if (eventName === "stage") {
                if (parsed.stage) setActiveStage(parsed.stage);
                if (parsed.message) setStageMessage(parsed.message);
              } else if (eventName === "complete") {
                finalAdvisory = parsed.advisory;
                if (parsed.student) {
                  setAvailableStudents((prev) =>
                    prev.map((s) => (s.id === parsed.student.id ? { ...s, ...parsed.student } : s))
                  );
                }
                setActiveStage("COMPLETE");
                setStageMessage("Advisory report generated and verified.");
              } else if (eventName === "error") {
                if (parsed.quotaExhausted) {
                  setIsQuotaExhausted(true);
                  setRetryAfterSeconds(parsed.retryAfterSeconds || 60);
                }
                throw new Error(parsed.message || "Failed to generate AI advisory.");
              }
            } catch (err: any) {
              if (eventName === "error") throw err;
            }
          }
        }

        if (finalAdvisory) {
          setAdvisoryResult(finalAdvisory);
        } else {
          throw new Error("Advisory stream completed without returning final report.");
        }
      } else {
        const data = await res.json();
        if (!res.ok || !data.success) {
          if (res.status === 429 || data.quotaExhausted) {
            setIsQuotaExhausted(true);
            setRetryAfterSeconds(data.retryAfterSeconds || 60);
          }
          throw new Error(data.message || data.error || "Failed to generate AI advisory.");
        }

        if (data.student) {
          setAvailableStudents((prev) =>
            prev.map((s) => (s.id === data.student.id ? { ...s, ...data.student } : s))
          );
        }
        setAdvisoryResult(data.advisory);
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (err.name === "AbortError") {
        setErrorMessage("Request was cancelled or timed out after 65 seconds.");
      } else {
        console.error("Advisory generation error:", err);
        setErrorMessage(err.message || "An error occurred while contacting Cloudflare Workers AI.");
      }
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Faculty Intelligence Workspace"
        description="Evidence-grounded student diagnostics, subject investigations, knowledge-grounded mentoring, and cohort analytics powered by Google Gemma 4 on Cloudflare Workers AI."
        badge={
          <Badge variant="forest" className="gap-1.5 py-1 px-3 text-[12px]">
            <Sparkles className="w-3.5 h-3.5 text-[#255446] dark:text-emerald-400" />
            EVIDENCE-CONSTRAINED AI INTELLIGENCE
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="font-mono text-[11px] py-1 px-2.5">
              Model: @cf/google/gemma-4-26b-a4b-it
            </Badge>
          </div>
        }
      />

      {/* Evidence Verification & Model Safety Header */}
      <div className="relative overflow-hidden rounded-[20px] border border-[#255446]/20 bg-[#255446]/5 dark:bg-[#1E312B]/40 p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-full bg-[#255446]/15 p-2 text-[#255446] dark:text-emerald-400 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-bold tracking-tight text-[#15241F] dark:text-[#E9EFEA]">
                  ACADEMIC AI ADVISOR WORKSPACE — EVIDENCE-CONSTRAINED STUDENT INTELLIGENCE
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#255446]/15 text-[#255446] dark:text-emerald-400">
                  EVIDENCE VERIFIED
                </span>
              </div>
              <p className="text-[12.5px] text-[#59645E] dark:text-[#95A59C] leading-relaxed max-w-4xl">
                This workspace operates on Cloudflare Workers AI with deterministic evidence verification (powered by Google Gemma 4). Every AI advisory recommendation is strictly cross-referenced against authentic institutional academic records and CBCS curriculum regulations to prevent hallucinations.
              </p>
            </div>
          </div>
          <div className="shrink-0 flex items-center gap-2">
            <span className="text-[11.5px] font-mono text-[#255446] dark:text-emerald-400 bg-[#255446]/10 px-2.5 py-1 rounded-[10px] border border-[#255446]/20">
              Deterministic Evidence Guard · Zero Hallucination
            </span>
          </div>
        </div>
      </div>

      {/* Visible Quota / Process Safeguard Alert */}
      {isQuotaExhausted && (
        <div className="p-4 rounded-[16px] border border-rose-500/30 bg-rose-500/10 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 space-y-2">
          <div className="flex items-center gap-2 font-bold text-[13.5px]">
            <AlertOctagon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            Rate Limit / Quota Safeguard Triggered
          </div>
          <p className="text-[12.5px] leading-relaxed">
            The local application safeguard (15 requests/minute, 50 requests/day per process, or 10,000 neurons/day) has been reached to protect Cloudflare Workers AI allowance.
            {retryAfterSeconds && ` Please wait approximately ${retryAfterSeconds} seconds before requesting another advisory.`}
          </p>
        </div>
      )}

      {/* Global Error Banner */}
      {errorMessage && (
        <div className="p-4 rounded-[16px] border border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200 flex items-center justify-between gap-3 text-[12.5px]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => setErrorMessage(null)} className="h-7 text-[11px]">
            Dismiss
          </Button>
        </div>
      )}

      {/* Data Trust, Provenance & Academic Limitation Taxonomy Bar */}
      <DataTrustLegend />

      {/* Enrolled Student Profile Selector Strip */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold uppercase tracking-wider text-[#59645E] dark:text-[#95A59C]">
            Select Enrolled Student for Advisory Evaluation
          </span>
          <span className="text-[11px] text-[#59645E] dark:text-[#95A59C]">
            Institutional Student Roster
          </span>
        </div>

        {isLoadingStudents ? (
          <div className="p-6 text-center text-xs text-[#59645E] dark:text-[#95A59C] flex items-center justify-center gap-2 bg-[#FBFCFA] dark:bg-[#172621] rounded-[16px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
            <RefreshCw className="w-4 h-4 animate-spin text-[#255446]" />
            <span>Loading enrolled students from Supabase...</span>
          </div>
        ) : availableStudents.length === 0 ? (
          <div className="p-6 rounded-[16px] border border-dashed border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-white/50 dark:bg-[#121E1A]/50 text-center space-y-1.5">
            <Users className="w-8 h-8 text-muted-foreground mx-auto opacity-50" />
            <h5 className="font-semibold text-[13.5px] text-[#16201B] dark:text-[#E9EFEA]">
              No Authorized Enrolled Students Found
            </h5>
            <p className="text-[12px] text-[#59645E] dark:text-[#95A59C] max-w-md mx-auto">
              No student records are currently available within your authorized scope in Supabase. Check your class/department assignments or add students in the Student Directory.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {availableStudents.map((s) => {
              const isSelected = currentStudent && s.id === currentStudent.id;
              const backlogs = s.activeBacklogsCount || 0;
              const gpa = s.currentSgpa ?? s.currentCgpa ?? 0;
              const isAtRisk = backlogs >= 2 || (gpa > 0 && gpa < 5.0);

              return (
                <button
                  key={s.id}
                  onClick={() => handleSelectStudent(s.id)}
                  className={`text-left p-3 rounded-[16px] border transition-all duration-150 flex flex-col justify-between ${
                    isSelected
                      ? "bg-[#15241F] dark:bg-[#1E312B] text-white border-transparent shadow-md ring-2 ring-[#255446]/40"
                      : "bg-[#FBFCFA] dark:bg-[#172621] text-[#16201B] dark:text-[#E9EFEA] border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] hover:border-[#255446]/40"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10.5px] font-mono uppercase tracking-wider opacity-75">
                        {s.token || s.studentId || s.id.slice(0, 8)}
                      </span>
                      <span
                        className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-full ${
                          isAtRisk
                            ? "bg-rose-500/20 text-rose-300"
                            : backlogs > 0
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        {isAtRisk ? "AT_RISK" : backlogs > 0 ? "BORDERLINE" : "NORMAL"}
                      </span>
                    </div>
                    <h4 className="text-[13px] font-semibold leading-snug line-clamp-1">
                      {s.displayName}
                    </h4>
                    <p className="text-[11px] opacity-75 line-clamp-1 mt-0.5">
                      {s.department || "Academic"} · Sem {s.semester || 1}
                    </p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-white/10 dark:border-white/5 flex items-center justify-between text-[11px]">
                    <span>SGPA: {s.currentSgpa !== null && s.currentSgpa !== undefined ? s.currentSgpa.toFixed(2) : "N/A"}</span>
                    <span>Backlogs: {s.activeBacklogsCount ?? 0}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* WORKSPACE NAVIGATION TABS (7 CORE FUNCTIONAL AREAS)                       */}
      {/* ========================================================================= */}
      <div className="border-b border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] pt-2">
        <div className="flex flex-wrap items-center gap-1 sm:gap-2">
          {[
            { id: "STUDENT_INTELLIGENCE", label: "Student Intelligence", icon: GraduationCap },
            { id: "SUBJECT_ANALYSIS", label: "Subject Analysis", icon: BookOpen },
            { id: "KNOWLEDGE_LIBRARY", label: "Knowledge Library", icon: Library },
            { id: "FACULTY_ASSISTANT", label: "Faculty AI Assistant", icon: Sparkles },
            { id: "INTERVENTION_PLANNER", label: "Intervention Planner", icon: UserCheck },
            { id: "COHORT_INTELLIGENCE", label: "Cohort Intelligence", icon: Users },
            { id: "PROGRESS_REVIEW", label: "Progress Review", icon: Activity },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as WorkspaceTab)}
                className={`flex items-center gap-2 py-2.5 px-3 sm:px-4 rounded-t-[12px] font-semibold text-[13px] transition-all border-b-2 ${
                  isActive
                    ? "border-[#255446] text-[#255446] dark:border-emerald-400 dark:text-emerald-400 bg-[rgba(37,84,70,0.05)] dark:bg-emerald-500/10"
                    : "border-transparent text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[rgba(20,32,27,0.02)]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* WORKSPACE TAB PANELS (7 CORE AREAS)                                      */}
      {/* ========================================================================= */}
      <div className="pt-2">
        {/* Area 1: Student Intelligence */}
        {activeTab === "STUDENT_INTELLIGENCE" &&
          (currentStudent ? (
            <StudentIntelligenceTab
              student={currentStudent}
              baseline={baseline}
              advisoryResult={advisoryResult}
              isGenerating={isGenerating}
              elapsedSeconds={elapsedSeconds}
              stageMessage={stageMessage}
              activeStage={activeStage}
              errorMessage={errorMessage}
              onGenerateExplanation={() => handleGenerateAdvisory()}
              onCancelExplanation={handleCancelAdvisory}
              onRetryExplanation={() => handleGenerateAdvisory()}
            />
          ) : (
            <div className="p-8 text-center rounded-[16px] border border-dashed border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-white/50 dark:bg-[#121E1A]/50 space-y-2">
              <GraduationCap className="w-8 h-8 text-muted-foreground mx-auto opacity-50" />
              <h5 className="font-semibold text-[13.5px] text-[#16201B] dark:text-[#E9EFEA]">
                No Student Selected
              </h5>
              <p className="text-[12px] text-[#59645E] dark:text-[#95A59C] max-w-md mx-auto">
                Please select an enrolled student record to view academic intelligence and transcript evidence.
              </p>
            </div>
          ))}

        {/* Area 2: Subject Analysis */}
        {activeTab === "SUBJECT_ANALYSIS" &&
          (currentStudent ? (
            <SubjectAnalysisTab
              student={currentStudent}
              advisoryResult={advisoryResult}
              isGenerating={isGenerating}
              onGenerateAnalysis={() => handleGenerateAdvisory()}
            />
          ) : (
            <div className="p-8 text-center rounded-[16px] border border-dashed border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-white/50 dark:bg-[#121E1A]/50 space-y-2">
              <BookOpen className="w-8 h-8 text-muted-foreground mx-auto opacity-50" />
              <h5 className="font-semibold text-[13.5px] text-[#16201B] dark:text-[#E9EFEA]">
                No Student Selected
              </h5>
              <p className="text-[12px] text-[#59645E] dark:text-[#95A59C] max-w-md mx-auto">
                Please select an enrolled student record to inspect coursework and prerequisite linkages.
              </p>
            </div>
          ))}

        {/* Area 3: Knowledge Library & RAG Inspector */}
        {activeTab === "KNOWLEDGE_LIBRARY" && (
          <KnowledgeLibraryTab
            catalogDocs={catalogDocs}
            onSearch={handleSearchKnowledge}
            searchResults={searchResults}
            isSearching={isSearchingKnowledge}
            searchError={searchError}
            searchQuery={knowledgeSearchQuery}
            setSearchQuery={setKnowledgeSearchQuery}
            onClearSearch={() => {
              setKnowledgeSearchQuery("");
              setSearchResults(null);
              setSearchError(null);
            }}
          />
        )}

        {/* Area 4: Faculty AI Assistant */}
        {activeTab === "FACULTY_ASSISTANT" &&
          (currentStudent ? (
            <FacultyAssistantTab
              student={currentStudent}
              onAskQuestion={(q) => handleGenerateAdvisory(q)}
              isGenerating={isGenerating}
              advisoryResult={advisoryResult}
              lastQuestionAsked={lastQuestionAsked}
            />
          ) : (
            <div className="p-8 text-center rounded-[16px] border border-dashed border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-white/50 dark:bg-[#121E1A]/50 space-y-2">
              <Sparkles className="w-8 h-8 text-muted-foreground mx-auto opacity-50" />
              <h5 className="font-semibold text-[13.5px] text-[#16201B] dark:text-[#E9EFEA]">
                No Student Selected
              </h5>
              <p className="text-[12px] text-[#59645E] dark:text-[#95A59C] max-w-md mx-auto">
                Please select an enrolled student record to consult the AI assistant.
              </p>
            </div>
          ))}

        {/* Area 5: Intervention Planner & 4-Week Plan */}
        {activeTab === "INTERVENTION_PLANNER" &&
          (currentStudent ? (
            <InterventionPlannerTab
              student={currentStudent}
              advisoryResult={advisoryResult}
              isGenerating={isGenerating}
              onGenerateAdvisory={() => handleGenerateAdvisory()}
            />
          ) : (
            <div className="p-8 text-center rounded-[16px] border border-dashed border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-white/50 dark:bg-[#121E1A]/50 space-y-2">
              <UserCheck className="w-8 h-8 text-muted-foreground mx-auto opacity-50" />
              <h5 className="font-semibold text-[13.5px] text-[#16201B] dark:text-[#E9EFEA]">
                No Student Selected
              </h5>
              <p className="text-[12px] text-[#59645E] dark:text-[#95A59C] max-w-md mx-auto">
                Please select an enrolled student record to formulate remedial interventions.
              </p>
            </div>
          ))}

        {/* Area 6: Institutional Cohort Intelligence */}
        {activeTab === "COHORT_INTELLIGENCE" && (
          <CohortIntelligenceTab onSelectStudent={handleSelectStudent} />
        )}

        {/* Area 7: Institutional Progress Review */}
        {activeTab === "PROGRESS_REVIEW" && (
          <ProgressReviewTab onSelectStudent={handleSelectStudent} />
        )}
      </div>
    </div>
  );
}
