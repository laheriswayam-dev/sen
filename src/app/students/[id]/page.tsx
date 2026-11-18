"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, ShieldCheck, GraduationCap, HeartHandshake, Sparkles, CalendarCheck } from "lucide-react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { StudentFormModal } from "@/components/students/student-form-modal";
import { AcademicRecordModal } from "@/components/students/academic-record-modal";
import { InterventionFormModal } from "@/components/interventions/intervention-form-modal";
import { InterventionDetailModal } from "@/components/interventions/intervention-detail-modal";
import { StudentHeader } from "@/components/students/profile/student-header";
import { AcademicHistoryTab } from "@/components/students/profile/academic-history-tab";
import { RiskAdvisoryTab } from "@/components/students/profile/risk-advisory-tab";
import { InterventionsTab } from "@/components/students/profile/interventions-tab";
import { AttendanceTab } from "@/components/students/profile/attendance-tab";
import type { RiskAssessmentResult } from "@/lib/risk-engine/types";
import type { MLPredictionResult } from "@/lib/ml-engine/types";

export default function StudentProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const routeParams = useParams();
  const studentRouteId = (routeParams?.id as string) || "";
  const { user, hasPermission } = useAuth();
  const [activeTab, setActiveTab] = React.useState<"risk" | "academic" | "attendance" | "interventions">("risk");

  const [student, setStudent] = React.useState<any>(null);
  const [academicRecords, setAcademicRecords] = React.useState<any[]>([]);
  const [riskAssessment, setRiskAssessment] = React.useState<RiskAssessmentResult | null>(null);
  const [mlPrediction, setMlPrediction] = React.useState<MLPredictionResult | null>(null);
  const [interventionsList, setInterventionsList] = React.useState<any[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isDemoData, setIsDemoData] = React.useState(false);
  const [isNotFound, setIsNotFound] = React.useState(false);
  const [isReassessing, setIsReassessing] = React.useState(false);
  const [reassessSuccessMsg, setReassessSuccessMsg] = React.useState<string | null>(null);

  // Modals state
  const [isEditModalOpen, setIsEditModalOpen] = React.useState(false);
  const [isAddRecordModalOpen, setIsAddRecordModalOpen] = React.useState(false);
  const [isInterventionFormOpen, setIsInterventionFormOpen] = React.useState(false);
  const [selectedInterventionId, setSelectedInterventionId] = React.useState<string | null>(null);
  const [isInterventionDetailOpen, setIsInterventionDetailOpen] = React.useState(false);
  const [isArchiving, setIsArchiving] = React.useState(false);

  // Gemini AI Advising state
  const [aiAdvisingPlan, setAiAdvisingPlan] = React.useState<string | null>(null);
  const [aiModel, setAiModel] = React.useState<string>("Gemini AI");
  const [isAiLoading, setIsAiLoading] = React.useState(false);
  const [aiError, setAiError] = React.useState<string | null>(null);
  const [aiFocusArea, setAiFocusArea] = React.useState<"general" | "attendance" | "academics" | "intervention_plan">("general");

  const handleGenerateAiPlan = async (focusArea = aiFocusArea) => {
    if (!student) return;
    setIsAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai/explain-risk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: student.studentId || student.id || studentRouteId, focusArea }),
      });
      const data = await res.json();
      if (data.model) setAiModel(data.model);
      if (res.ok && data.success) {
        setAiAdvisingPlan(data.explanation);
      } else {
        setAiError(data.code === "MISSING_KEY" ? "Google Gemini API Key is not configured on the server." : data.error || "Failed to generate plan.");
      }
    } catch {
      setAiError("Network error while connecting to Gemini AI advising service.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const fetchProfileData = React.useCallback(async () => {
    if (!studentRouteId) return;
    setIsLoading(true);
    setIsNotFound(false);
    try {
      const [stuRes, recRes, riskRes, intRes] = await Promise.all([
        fetch(`/api/students/${studentRouteId}`),
        fetch(`/api/students/${studentRouteId}/academic-records`),
        fetch(`/api/students/${studentRouteId}/risk`),
        fetch(`/api/interventions?studentId=${studentRouteId}&limit=50`),
      ]);

      if (stuRes.ok) {
        const data = await stuRes.json();
        setStudent(data.student);
        if (data.isDemoData !== undefined) setIsDemoData(Boolean(data.isDemoData));
      } else {
        setIsNotFound(true);
        setStudent(null);
        setIsLoading(false);
        return;
      }

      if (recRes.ok) {
        const d = await recRes.json();
        setAcademicRecords(d.records || []);
      }
      if (riskRes.ok) {
        const d = await riskRes.json();
        setRiskAssessment(d.assessment);
      }
      if (intRes.ok) {
        const d = await intRes.json();
        setInterventionsList(d.interventions || []);
      }

      // ML prediction (optional)
      fetch(`/api/ml/predict?studentId=${studentRouteId}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setMlPrediction(d.prediction || null))
        .catch(() => {});
    } catch (err) {
      console.error("Failed to load profile:", err);
    } finally {
      setIsLoading(false);
    }
  }, [studentRouteId]);

  React.useEffect(() => {
    fetchProfileData();
  }, [fetchProfileData]);

  const handleReassessRisk = async () => {
    if (!student) return;
    setIsReassessing(true);
    setReassessSuccessMsg(null);
    try {
      const res = await fetch(`/api/students/${studentRouteId}/risk`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        const assessment = data.assessment;
        const riskScore = assessment.riskScore;
        const riskClassification = assessment.riskClassification || assessment.riskLevel;
        setRiskAssessment(assessment);
        setReassessSuccessMsg(`Risk re-assessed: ${riskClassification} (Score: ${riskScore}).`);
        setStudent((prev: any) => ({
          ...prev,
          currentRiskScore: riskScore,
          currentRiskLevel: riskClassification,
          riskScore,
          riskLevel: riskClassification,
          riskClassification,
        }));

        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("student-risk-reassessed", {
              detail: {
                studentId: student.studentId || student.id || studentRouteId,
                riskScore,
                riskClassification,
              },
            })
          );
        }
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.message || "Failed to calculate risk.");
      }
    } catch {
      alert("Network error occurred during reassessment.");
    } finally {
      setIsReassessing(false);
      setTimeout(() => setReassessSuccessMsg(null), 5000);
    }
  };

  const handleArchive = async () => {
    if (!student) return;
    if (!window.confirm(`Archive student ${student.studentId}? Status will be set to WITHDRAWN.`)) return;
    setIsArchiving(true);
    try {
      const res = await fetch(`/api/students/${student.studentId || student.id}`, { method: "DELETE" });
      if (res.ok) {
        alert("Student archived successfully.");
        fetchProfileData();
      } else {
        const d = await res.json().catch(() => ({}));
        alert(d.message || "Failed to archive student.");
      }
    } catch {
      alert("Network error archiving student.");
    } finally {
      setIsArchiving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#255446] mb-3" aria-hidden="true" />
        <p className="text-sm font-medium text-[#18181B] dark:text-[#E9EFEA]">Loading student academic record and risk factors...</p>
        <p className="text-xs text-[#6B6B70] dark:text-[#95A59C] mt-1">Retrieving CBCS examination results and attendance data</p>
      </div>
    );
  }

  if (isNotFound || !student) {
    return (
      <div className="py-16 text-center space-y-4">
        <p className="text-base font-semibold text-[#18181B] dark:text-[#E9EFEA]">Student record not found or inaccessible.</p>
        <p className="text-xs text-[#6B6B70] dark:text-[#95A59C]">The requested student profile either does not exist or you lack authorization to view this record.</p>
        <Link href="/students">
          <Button variant="outline" size="sm" className="h-8 text-xs border-[#DCDCE0] dark:border-white/[0.12] text-[#18181B] dark:text-[#E9EFEA]">
            <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" />
            <span>Back to Directory</span>
          </Button>
        </Link>
      </div>
    );
  }

  const isInsufficient = Boolean(
    (riskAssessment as any)?.isInsufficientData ||
    riskAssessment?.dataCoverage?.isInsufficientData ||
    student.isInsufficientData ||
    student.is_insufficient_data
  );
  const currentRisk = isInsufficient
    ? "INSUFFICIENT_DATA"
    : riskAssessment?.riskClassification ||
      riskAssessment?.riskLevel ||
      student.riskClassification ||
      student.currentRiskLevel ||
      student.riskLevel ||
      "LOW";
  const currentRiskScore = isInsufficient
    ? 0
    : riskAssessment?.riskScore ?? student.riskScore ?? student.currentRiskScore ?? 0;
  const canEdit = hasPermission("students:edit");
  const canArchive = hasPermission("students:archive");
  const canAddRecord = hasPermission("academic_records:create");

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <StudentHeader
        student={student}
        currentRisk={currentRisk}
        currentRiskScore={currentRiskScore}
        isInsufficientData={isInsufficient}
        isDemoData={isDemoData}
        isReassessing={isReassessing}
        reassessSuccessMsg={reassessSuccessMsg}
        isArchiving={isArchiving}
        canEdit={canEdit}
        canArchive={canArchive}
        debarmentThreshold={riskAssessment?.policyContext?.debarmentThreshold}
        onReassessRisk={handleReassessRisk}
        onOpenEditModal={() => setIsEditModalOpen(true)}
        onArchive={handleArchive}
        onOpenInterventionModal={() => setIsInterventionFormOpen(true)}
      />

      {/* Olvara Pill Tabs Navigation Strip */}
      <div className="flex items-center gap-1.5 p-1.5 bg-[#FBFCFA] dark:bg-[#172621] rounded-[22px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(20,32,27,0.04)] w-fit">
        <nav className="flex space-x-1" aria-label="Student Profile Tabs">
          <button
            type="button"
            onClick={() => setActiveTab("risk")}
            className={`py-2 px-4 rounded-[16px] text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === "risk"
                ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shadow-sm"
                : "text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#121E1A]"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Risk Assessment &amp; Advisory</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("academic")}
            className={`py-2 px-4 rounded-[16px] text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === "academic"
                ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shadow-sm"
                : "text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#121E1A]"
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Academic Performance ({academicRecords.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("attendance")}
            className={`py-2 px-4 rounded-[16px] text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === "attendance"
                ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shadow-sm"
                : "text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#121E1A]"
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Attendance &amp; Sessions</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("interventions")}
            className={`py-2 px-4 rounded-[16px] text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === "interventions"
                ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shadow-sm"
                : "text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#121E1A]"
            }`}
          >
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>Mentoring &amp; Interventions ({interventionsList.length})</span>
          </button>
        </nav>
      </div>

      {/* Tab Panels */}
      {activeTab === "risk" && (
        <RiskAdvisoryTab
          riskAssessment={riskAssessment}
          currentRisk={currentRisk}
          currentRiskScore={currentRiskScore}
          student={student}
          mlPrediction={mlPrediction}
          aiAdvisingPlan={aiAdvisingPlan}
          aiModel={aiModel}
          isAiLoading={isAiLoading}
          aiError={aiError}
          aiFocusArea={aiFocusArea}
          onAiFocusAreaChange={setAiFocusArea}
          onGenerateAiPlan={() => handleGenerateAiPlan()}
        />
      )}

      {activeTab === "academic" && (
        <AcademicHistoryTab
          academicRecords={academicRecords}
          canAddRecord={canAddRecord}
          onOpenAddRecordModal={() => setIsAddRecordModalOpen(true)}
        />
      )}

      {activeTab === "attendance" && (
        <AttendanceTab student={student} />
      )}

      {activeTab === "interventions" && (
        <InterventionsTab
          interventions={interventionsList}
          onOpenInterventionModal={() => setIsInterventionFormOpen(true)}
          onSelectIntervention={(id) => {
            setSelectedInterventionId(id);
            setIsInterventionDetailOpen(true);
          }}
        />
      )}

      {/* Modals */}
      {isEditModalOpen && (
        <StudentFormModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          initialData={student}
          onSuccess={() => {
            setIsEditModalOpen(false);
            fetchProfileData();
          }}
        />
      )}

      {isAddRecordModalOpen && (
        <AcademicRecordModal
          isOpen={isAddRecordModalOpen}
          onClose={() => setIsAddRecordModalOpen(false)}
          studentId={student.studentId || student.id}
          studentName={`${student.firstName || ""} ${student.lastName || ""}`.trim()}
          onSuccess={() => {
            setIsAddRecordModalOpen(false);
            fetchProfileData();
          }}
        />
      )}

      {isInterventionFormOpen && (
        <InterventionFormModal
          isOpen={isInterventionFormOpen}
          onClose={() => setIsInterventionFormOpen(false)}
          initialStudentId={student.studentId || student.id}
          initialStudentName={`${student.firstName || ""} ${student.lastName || ""}`.trim()}
          initialRiskScore={currentRiskScore}
          initialRiskLevel={currentRisk}
          onSuccess={() => {
            setIsInterventionFormOpen(false);
            fetchProfileData();
          }}
        />
      )}

      {isInterventionDetailOpen && selectedInterventionId && (
        <InterventionDetailModal
          isOpen={isInterventionDetailOpen}
          onClose={() => {
            setIsInterventionDetailOpen(false);
            setSelectedInterventionId(null);
          }}
          interventionId={selectedInterventionId}
          onRefresh={fetchProfileData}
        />
      )}
    </div>
  );
}
