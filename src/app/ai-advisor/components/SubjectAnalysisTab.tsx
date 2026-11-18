"use client";

import * as React from "react";
import {
  BookOpen,
  Search,
  AlertTriangle,
  CheckCircle2,
  BrainCircuit,
  Sparkles,
  Layers,
  FileText,
  HelpCircle,
  ShieldAlert,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { StudentAdvisoryProfile } from "@/types/domain";
import {
  resolveCourseHistoryStatusLabel,
  type CloudflareAdvisoryResponse,
} from "@/lib/ai/cloudflare-advisor-client";

interface SubjectAnalysisTabProps {
  student: StudentAdvisoryProfile;
  advisoryResult: CloudflareAdvisoryResponse | null;
  isGenerating: boolean;
  onGenerateAnalysis: () => void;
}

export function SubjectAnalysisTab({
  student,
  advisoryResult,
  isGenerating,
  onGenerateAnalysis,
}: SubjectAnalysisTabProps) {
  const courseRecordsList = student.courseRecords || [];
  const rawEarnedCredits =
    student.totalCreditsEarned !== null &&
    student.totalCreditsEarned !== undefined &&
    !Number.isNaN(Number(student.totalCreditsEarned))
      ? Number(student.totalCreditsEarned)
      : null;
  const confirmedPassCreditsSum = courseRecordsList
    .filter((c) => !c.isBacklog && c.resultStatus === "PASS")
    .reduce((sum, c) => sum + (Number(c.credits) || 0), 0);
  const includingConflictCreditsSum = courseRecordsList
    .filter((c) => !c.isBacklog && (c.resultStatus === "PASS" || c.resultStatus === "IN_PROGRESS"))
    .reduce((sum, c) => sum + (Number(c.credits) || 0), 0);
  const hasUnverifiedCourseCredits =
    advisoryResult?.academicPerformance?.hasUnverifiedCourseCredits ??
    (courseRecordsList.length > 0 &&
      rawEarnedCredits !== null &&
      rawEarnedCredits > 0 &&
      confirmedPassCreditsSum !== rawEarnedCredits &&
      includingConflictCreditsSum !== rawEarnedCredits);

  return (
    <div className="space-y-6">
      {/* Header Description & Action */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-[16px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
        <div className="space-y-1">
          <h3 className="text-[16px] font-bold text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#255446] dark:text-emerald-400" />
            Subject-Wise Pedagogical Analysis & Prerequisite Diagnostics
          </h3>
          <p className="text-[12.5px] text-[#59645E] dark:text-[#95A59C]">
            Examines observed academic evidence vs recommended diagnostic areas for faculty investigation.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={onGenerateAnalysis}
          disabled={isGenerating}
          className="shrink-0 text-[12.5px] gap-2"
        >
          {isGenerating ? (
            <>
              <BrainCircuit className="w-4 h-4 animate-spin" />
              Synthesizing Diagnostics...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Generate Subject Analysis
            </>
          )}
        </Button>
      </div>

      {/* Distinction Reminder Notice */}
      <div className="p-3.5 rounded-[12px] bg-blue-500/10 border border-blue-500/20 text-blue-900 dark:text-blue-200 text-[12px] flex items-start gap-2.5">
        <HelpCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="font-semibold">Diagnostic Distinction Principle:</strong> A course backlog in the end-semester exam records an overall deficit, but does <em>not</em> prove a weakness across every topic within that course. Recommendations are framed as diagnostic inquiries for faculty to investigate, rather than confirmed deficiencies.
        </div>
      </div>

      {/* Category 1: Observed Academic Evidence */}
      <Card variant="porcelain" className="p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
              Category 1
            </span>
            <CardTitle className="text-[15px] font-bold">Observed Academic Evidence (Transcript Facts)</CardTitle>
          </div>
          <div className="flex items-center gap-1">
            <Badge variant="forest" className="text-[9px] font-mono uppercase font-bold py-0.5">
              TRANSCRIPT_FACT
            </Badge>
            <Badge variant="outline" className="text-[9px] font-mono">
              Profile Records
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(student.courseRecords || []).map((c) => (
            <div
              key={c.courseCode}
              className={`p-3.5 rounded-[14px] border ${
                c.isBacklog
                  ? "border-rose-500/30 bg-rose-500/5 dark:bg-rose-950/20"
                  : "border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-white dark:bg-[#121E1A]"
              } space-y-2`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-bold text-[#59645E] dark:text-[#95A59C]">
                    {c.courseCode}
                  </span>
                  <h5 className="font-semibold text-[13px] text-[#16201B] dark:text-[#E9EFEA] leading-snug">
                    {c.courseName}
                  </h5>
                </div>
                {(() => {
                  const statusMeta =
                    c.statusLabel && c.statusCategory
                      ? { label: c.statusLabel, category: c.statusCategory }
                      : resolveCourseHistoryStatusLabel(c);
                  const statusStyle =
                    statusMeta.category === "ACTIVE_BACKLOG"
                      ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30"
                      : statusMeta.category === "STATUS_CONFLICT"
                      ? "bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/35"
                      : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30";
                  return (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-[12px] text-[10px] font-semibold tracking-tight shrink-0 ${statusStyle}`}
                    >
                      Grade {c.grade} ({statusMeta.label})
                    </span>
                  );
                })()}
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#59645E] dark:text-[#95A59C] pt-1 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                <span>Credits: {hasUnverifiedCourseCredits ? "Unverified" : c.credits}</span>
                <span>Module Assessment Data: {c.hasModuleLevelEvidence ? "Available" : "Unrecorded"}</span>
              </div>

              {c.prerequisiteCourseCode && (
                <div className="text-[10.5px] p-2 rounded-[8px] bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-200">
                  <span className="font-semibold block">Prerequisite Reference:</span>
                  <span>{c.prerequisiteCourseCode} — {c.prerequisiteCourseName}</span>
                  <span className="block text-[9.5px] font-medium text-amber-700 dark:text-amber-400 mt-0.5">
                    ILLUSTRATIVE — NOT OFFICIAL CURRICULUM INFORMATION
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Category 2: Recommended Diagnostic Areas */}
      <Card variant="porcelain" className="p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
              Category 2
            </span>
            <CardTitle className="text-[15px] font-bold">Recommended Diagnostic Areas (Faculty Investigation Topics)</CardTitle>
          </div>
          <div className="flex items-center gap-1">
            <Badge variant="outline" className="text-[9px] font-mono border-amber-500/30 text-amber-800 dark:text-amber-300">
              DIAGNOSTIC_INQUIRY
            </Badge>
            <Badge variant="secondary" className="text-[9px]">
              Pedagogical Guidance
            </Badge>
          </div>
        </div>

        {advisoryResult ? (
          <div className="space-y-3">
            {advisoryResult.subjectWeaknessAnalysis.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <span className="font-mono text-[11px] font-bold text-[#255446] dark:text-emerald-400">
                      {item.courseCode}
                    </span>
                    <h5 className="font-semibold text-[13.5px] text-[#16201B] dark:text-[#E9EFEA]">
                      {item.courseName}
                    </h5>
                  </div>
                  <Badge variant="outline" className="text-[10px]">
                    Diagnostic Inquire Area
                  </Badge>
                </div>

                <div className="p-2.5 rounded-[10px] bg-[rgba(20,32,27,0.02)] dark:bg-white/[0.02] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] text-[12.5px] text-[#2C3831] dark:text-[#D5E0D8] leading-relaxed">
                  <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA] block mb-0.5">
                    Recommended Faculty Diagnostic Check:
                  </span>
                  {item.observedDeficit}
                </div>

                {item.prerequisiteGap && (
                  <div className="text-[11.5px] text-[#59645E] dark:text-[#95A59C] flex items-start gap-1.5 pt-1">
                    <span className="font-semibold shrink-0">Prerequisite Foundation:</span>
                    <span>{item.prerequisiteGap}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center rounded-[14px] border border-dashed border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] space-y-2">
            <Sparkles className="w-6 h-6 text-[#255446] dark:text-emerald-400 mx-auto opacity-75" />
            <h5 className="text-[13.5px] font-semibold text-[#16201B] dark:text-[#E9EFEA]">
              Subject Analysis Not Yet Generated
            </h5>
            <p className="text-[12px] text-[#59645E] dark:text-[#95A59C] max-w-md mx-auto">
              Click &ldquo;Generate Subject Analysis&rdquo; to retrieve relevant academic guidance resources and generate diagnostic questions for faculty review.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
