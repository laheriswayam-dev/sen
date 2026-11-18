"use client";

import * as React from "react";
import {
  BrainCircuit,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  BookOpen,
  Calendar,
  Layers,
  GraduationCap,
  Info,
  Clock,
  ShieldCheck,
  FileText,
  Calculator,
  Target,
  Compass,
  UserCheck,
  History,
  ShieldAlert,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/ui/animated-number";
import type { StudentAdvisoryProfile } from "@/types/domain";
import type { BaselineEvaluationResult } from "@/lib/ai-evaluation/evaluation-baseline";
import {
  resolveCourseHistoryStatusLabel,
  type CloudflareAdvisoryResponse,
} from "@/lib/ai/cloudflare-advisor-client";

interface StudentIntelligenceTabProps {
  student: StudentAdvisoryProfile;
  baseline: BaselineEvaluationResult;
  advisoryResult: CloudflareAdvisoryResponse | null;
  isGenerating: boolean;
  elapsedSeconds?: number;
  stageMessage?: string | null;
  activeStage?: "GATHERING_EVIDENCE" | "RETRIEVING_KNOWLEDGE" | "ANALYZING_PERFORMANCE" | "VALIDATING_REPORT" | "COMPLETE" | null;
  errorMessage?: string | null;
  onGenerateExplanation: () => void;
  onCancelExplanation?: () => void;
  onRetryExplanation?: () => void;
}

export function StudentIntelligenceTab({
  student,
  baseline,
  advisoryResult,
  isGenerating,
  elapsedSeconds = 0,
  stageMessage,
  activeStage,
  errorMessage,
  onGenerateExplanation,
  onCancelExplanation,
  onRetryExplanation,
}: StudentIntelligenceTabProps) {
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
      {/* Overview Banner: Verified Academic Facts vs Research Classifications */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Academic Facts Card */}
        <Card variant="porcelain" className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Verified Academic Facts
            </span>
            <div className="flex items-center gap-1">
              <Badge variant="forest" className="text-[9px] font-mono uppercase font-bold py-0.5">
                TRANSCRIPT_FACT
              </Badge>
              <Badge variant="outline" className="text-[9px] font-mono">
                Register
              </Badge>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between items-center text-[12.5px]">
              <span className="text-[#59645E] dark:text-[#95A59C]">Student ID:</span>
              <span className="font-mono font-bold text-[#16201B] dark:text-[#E9EFEA]">{student.token}</span>
            </div>
            <div className="flex justify-between items-center text-[12.5px]">
              <span className="text-[#59645E] dark:text-[#95A59C]">Department:</span>
              <span className="font-medium text-[#16201B] dark:text-[#E9EFEA]">{student.department}</span>
            </div>
            <div className="flex justify-between items-center text-[12.5px]">
              <span className="text-[#59645E] dark:text-[#95A59C]">Semester / AY:</span>
              <span className="font-medium text-[#16201B] dark:text-[#E9EFEA]">
                Sem {student.semester} ({student.academicYear})
              </span>
            </div>
            <div className="flex justify-between items-center text-[12.5px] pt-1 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
              <span className="text-[#59645E] dark:text-[#95A59C]">Earned Credits:</span>
              <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA] text-right">
                {student.totalCreditsEarned !== null && student.totalCreditsEarned !== undefined ? (
                  student.totalCreditsRegistered !== null &&
                  student.totalCreditsRegistered !== undefined &&
                  student.totalCreditsEarned === student.totalCreditsRegistered &&
                  student.activeBacklogsCount > 0 ? (
                    <>
                      <AnimatedNumber value={student.totalCreditsEarned} /> Earned ({student.activeBacklogsCount}{" "}
                      {student.activeBacklogsCount === 1 ? "backlog" : "backlogs"} unearned)
                    </>
                  ) : (
                    <>
                      <AnimatedNumber value={student.totalCreditsEarned} /> /{" "}
                      {student.totalCreditsRegistered !== null && student.totalCreditsRegistered !== undefined
                        ? student.totalCreditsRegistered
                        : "Unrecorded"}{" "}
                      Credits
                    </>
                  )
                ) : (
                  <span className="text-zinc-500 font-normal italic">Not recorded</span>
                )}
              </span>
            </div>
          </div>
        </Card>

        {/* GPA & Backlogs Card */}
        <Card variant="porcelain" className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-[#255446] dark:text-emerald-400" />
              Performance Metrics
            </span>
            <div className="flex items-center gap-1">
              <Badge variant="forest" className="text-[9px] font-mono uppercase font-bold py-0.5">
                TRANSCRIPT_FACT
              </Badge>
              <Badge variant="secondary" className="text-[9px]">
                Current Term
              </Badge>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center pt-1">
            <div className="p-2.5 rounded-[12px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
              <span className="text-[11px] text-[#59645E] dark:text-[#95A59C] block">Term SGPA</span>
              <span className="text-[20px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
                {student.currentSgpa !== null && student.currentSgpa !== undefined ? (
                  <AnimatedNumber value={student.currentSgpa.toFixed(2)} />
                ) : (
                  <span className="text-sm font-normal text-zinc-500 italic">Not recorded</span>
                )}
              </span>
            </div>
            <div className="p-2.5 rounded-[12px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
              <span className="text-[11px] text-[#59645E] dark:text-[#95A59C] block">Cumulative CGPA</span>
              <span className="text-[20px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
                {student.currentCgpa !== null && student.currentCgpa !== undefined ? (
                  <AnimatedNumber value={student.currentCgpa.toFixed(2)} />
                ) : (
                  <span className="text-sm font-normal text-zinc-500 italic">Not recorded</span>
                )}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-between text-[12.5px] pt-1">
            <span className="text-[#59645E] dark:text-[#95A59C]">Active Backlogs:</span>
            <Badge
              variant={student.activeBacklogsCount > 0 ? "destructive" : "forest"}
              className="font-bold text-[11px]"
            >
              {student.activeBacklogsCount} {student.activeBacklogsCount === 1 ? "Course" : "Courses"}
            </Badge>
          </div>
          <div className="flex items-center justify-between text-[12.5px] pt-1 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
            <span className="text-[#59645E] dark:text-[#95A59C]">Attendance Rate:</span>
            <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">
              {student.attendanceRate !== null && student.attendanceRate !== undefined
                ? <AnimatedNumber value={`${student.attendanceRate.toFixed(1)}%`} />
                : "Not recorded"}
            </span>
          </div>
        </Card>

        {/* Research Classification Card */}
        <Card
          variant="porcelain"
          className={`p-4 space-y-3 ${baseline.classification === "AT_RISK"
            ? "border-rose-500/30 bg-rose-500/5 dark:bg-rose-950/20"
            : baseline.classification === "NORMAL"
              ? "border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/20"
              : "border-amber-500/30 bg-amber-500/5 dark:bg-amber-950/20"
            }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              Provisional Research Heuristic
            </span>
            <Badge variant="outline" className="text-[9px] font-mono uppercase">
              RESEARCH_HEURISTIC
            </Badge>
          </div>
          <div>
            <div className="text-[16px] font-bold tracking-tight">
              {baseline.classification === "AT_RISK"
                ? "AT_RISK — Heuristic Triggered"
                : baseline.classification === "NORMAL"
                  ? "NORMAL — Passing Benchmark"
                  : "ASSESSMENT_PENDING"}
            </div>
            {student.currentRiskScore !== null && student.currentRiskScore !== undefined && (
              <div className="mt-1 flex items-center justify-between text-[11px] font-mono bg-black/10 dark:bg-white/10 px-2 py-0.5 rounded">
                <span>Rule-v2.0 Authoritative:</span>
                <span className="font-bold">
                  <AnimatedNumber value={student.currentRiskScore} />/100 ({student.currentRiskLevel || "UNASSESSED"})
                </span>
              </div>
            )}
            <p className="text-[11.5px] opacity-85 mt-1 leading-relaxed">
              {baseline.classification === "AT_RISK"
                ? "Triggered independent rules based on backlogs, SGPA, or CGPA benchmarks."
                : baseline.classification === "NORMAL"
                  ? "Performance satisfies provisional research threshold with zero active backlogs."
                  : "Mandatory transcript metrics unrecorded. Evaluation safely deferred."}
            </p>
          </div>
          {baseline.triggeredRules.length > 0 && (
            <div className="space-y-1 pt-1 text-[11px]">
              <span className="font-semibold block">Triggered Rules:</span>
              {baseline.triggeredRules.map((r, i) => (
                <div key={i} className="font-mono text-[10.5px] bg-black/10 dark:bg-white/10 px-2 py-0.5 rounded">
                  {r.ruleName}: {r.description}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Sensor Coverage & Missing Data Disclosure */}
      <div className="p-4 rounded-[16px] border border-amber-500/25 bg-amber-500/10 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-[13px]">
            <Info className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
            Data Availability &amp; Sensor Completeness Disclosure
          </div>
          <Badge variant="outline" className="text-[9px] font-mono border-amber-500/30 text-amber-800 dark:text-amber-300">
            MISSING_TELEMETRY
          </Badge>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px] pt-1">
          <div className="p-2 rounded-[10px] bg-white/40 dark:bg-black/20 border border-amber-500/20">
            <span className="font-semibold block">Classroom Attendance:</span>
            <span className="text-amber-800 dark:text-amber-300">
              {advisoryResult?.attendanceAnalysis?.lecturesAttended !== null &&
              advisoryResult?.attendanceAnalysis?.lecturesAttended !== undefined &&
              advisoryResult?.attendanceAnalysis?.lecturesConducted !== null &&
              advisoryResult?.attendanceAnalysis?.lecturesConducted !== undefined
                ? `Recorded (${advisoryResult.attendanceAnalysis.lecturesAttended} / ${advisoryResult.attendanceAnalysis.lecturesConducted} lectures — ${advisoryResult.attendanceAnalysis.attendanceRate !== null && advisoryResult.attendanceAnalysis.attendanceRate !== undefined ? `${advisoryResult.attendanceAnalysis.attendanceRate.toFixed(1)}%` : "0.0%"})`
                : student.totalLecturesAttended !== null &&
                  student.totalLecturesAttended !== undefined &&
                  student.totalLecturesConducted !== null &&
                  student.totalLecturesConducted !== undefined
                ? `Recorded (${student.totalLecturesAttended} / ${student.totalLecturesConducted} lectures)`
                : student.attendanceRate !== null && student.attendanceRate !== undefined
                ? `Aggregate Rate Recorded (${student.attendanceRate.toFixed(1)}%)`
                : "Attendance register data unavailable."}
            </span>
          </div>
          <div className="p-2 rounded-[10px] bg-white/40 dark:bg-black/20 border border-amber-500/20">
            <span className="font-semibold block">LMS Portal Engagement:</span>
            <span className="text-amber-800 dark:text-amber-300">
              {advisoryResult?.lmsEngagement?.hoursPerWeek !== null &&
              advisoryResult?.lmsEngagement?.hoursPerWeek !== undefined
                ? `Recorded (${advisoryResult.lmsEngagement.hoursPerWeek.toFixed(2)} hrs/wk — ${advisoryResult.lmsEngagement.engagementLevel})`
                : student.lmsActivityHoursPerWeek !== null &&
                  student.lmsActivityHoursPerWeek !== undefined &&
                  !Number.isNaN(Number(student.lmsActivityHoursPerWeek))
                ? `Recorded (${Number(student.lmsActivityHoursPerWeek).toFixed(2)} hrs/wk — ${
                    Number(student.lmsActivityHoursPerWeek) >= 4
                      ? "Satisfactory Digital Engagement"
                      : Number(student.lmsActivityHoursPerWeek) >= 2
                      ? "Below Average Engagement"
                      : "Minimal Digital Engagement"
                  })`
                : "No LMS telemetry recorded."}
            </span>
          </div>
          <div className="p-2 rounded-[10px] bg-white/40 dark:bg-black/20 border border-amber-500/20">
            <span className="font-semibold block">Longitudinal Trends:</span>
            <span className="text-amber-800 dark:text-amber-300">
              {student.hasLongitudinalHistory
                ? "Multi-semester chronological data"
                : "Single-Semester Register (No trend claim permitted)"}
            </span>
          </div>
        </div>
      </div>

      {/* Course Enrollment & Grade History Table */}
      <Card variant="porcelain" className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-[15px] font-bold">Registered Course Grade History</CardTitle>
            <CardDescription className="text-[12px]">
              Actual academic results recorded for Semester {student.semester}
            </CardDescription>
          </div>
          <span className="text-[11px] font-mono text-[#59645E] dark:text-[#95A59C]">
            <AnimatedNumber value={(student.courseRecords || []).length} /> Courses Registered
          </span>
        </div>

        <div className="overflow-x-auto rounded-[12px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
          <table className="w-full text-left text-[12.5px] border-collapse">
            <thead>
              <tr className="bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border-b border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[#59645E] dark:text-[#95A59C] font-semibold text-[11px] uppercase tracking-wider">
                <th className="py-2.5 px-3">Code</th>
                <th className="py-2.5 px-3">Course Title</th>
                <th className="py-2.5 px-3 text-center">Credits</th>
                <th className="py-2.5 px-3 text-center">Grade</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Prerequisite Relationship</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(20,32,27,0.06)] dark:divide-white/[0.06]">
              {(student.courseRecords || []).map((c) => (
                <tr key={c.courseCode} className="hover:bg-[rgba(20,32,27,0.015)] dark:hover:bg-white/[0.015]">
                  <td className="py-2.5 px-3 font-mono font-bold text-[#16201B] dark:text-[#E9EFEA]">
                    {c.courseCode}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-[#16201B] dark:text-[#E9EFEA]">
                    {c.courseName}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono">
                    {hasUnverifiedCourseCredits ? (
                      <span
                        className="text-[11px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20"
                        title="Per-course credit weight is unverified (imported row stores default placeholder)"
                      >
                        Unverified
                      </span>
                    ) : (
                      c.credits
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono font-bold">
                    <span
                      className={`px-2 py-0.5 rounded ${
                        c.grade === "FF" || c.grade === "F"
                          ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          : c.resultStatus === "IN_PROGRESS"
                          ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {c.grade}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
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
                          : statusMeta.category === "IN_PROGRESS"
                          ? "bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#16201B] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12]"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30";
                      return (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-[14px] text-[11px] font-semibold tracking-tight whitespace-nowrap ${statusStyle}`}
                        >
                          {statusMeta.label}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="py-2.5 px-3 text-[11px] text-[#59645E] dark:text-[#95A59C]">
                    {c.prerequisiteCourseCode ? (
                      <span>
                        <span className="font-mono font-semibold">{c.prerequisiteCourseCode}</span> ({c.prerequisiteCourseName})
                        <span className="block text-[10px] text-amber-700 dark:text-amber-400">
                          Illustrative — non-official
                        </span>
                      </span>
                    ) : (
                      <span className="text-zinc-400 dark:text-zinc-500 italic">None recorded</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {hasUnverifiedCourseCredits && (
          <div className="p-2.5 rounded-[10px] bg-amber-500/10 border border-amber-500/25 text-[11.5px] text-amber-900 dark:text-amber-200">
            <span className="font-bold">Credit Weight Disclosure: </span>
            Individual course credit weights are shown as <span className="font-mono font-semibold">Unverified</span> because the imported course rows contain uniform default placeholder values that do not reconcile with the student summary register ({student.totalCreditsEarned ?? "unrecorded"} earned credits). Derived per-course credit sums are omitted, and failed backlog courses carry 0 earned credits.
          </div>
        )}
      </Card>

      {/* AI Explanation Action Card */}
      <Card variant="porcelain" className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-[15px] font-bold text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#255446] dark:text-emerald-400" />
              Grounded AI Academic Explanation (Gemma 4)
            </h4>
            <p className="text-[12px] text-[#59645E] dark:text-[#95A59C]">
              Explains student academic momentum and credit risk grounded in transcript records and retrieved academic guidance resources.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isGenerating && onCancelExplanation && (
              <Button
                variant="outline"
                size="sm"
                onClick={onCancelExplanation}
                className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 border-rose-200 dark:border-rose-900"
              >
                Cancel
              </Button>
            )}
            <Button
              variant="primary"
              onClick={onGenerateExplanation}
              disabled={isGenerating}
              className="shrink-0 text-[12.5px] gap-2"
            >
              {isGenerating ? (
                <>
                  <BrainCircuit className="w-4 h-4 animate-spin" />
                  {stageMessage ? `${stageMessage} (${elapsedSeconds}s)` : `Synthesizing Explanation... (${elapsedSeconds}s)`}
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate Academic Explanation
                </>
              )}
            </Button>
          </div>
        </div>

        {isGenerating && (
          <div className="p-4 rounded-[14px] bg-[#255446]/5 dark:bg-[#1E312B]/30 border border-[#255446]/20 space-y-3">
            <div className="flex items-center justify-between text-xs font-medium">
              <div className="flex items-center gap-2 text-[#255446] dark:text-emerald-400">
                <BrainCircuit className="w-4 h-4 animate-spin shrink-0" />
                <span className="font-semibold">{stageMessage || "Analyzing student academic records with Gemma 4..."}</span>
              </div>
              <span className="font-mono text-[#59645E] dark:text-[#95A59C]">{elapsedSeconds}s</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div
                className={`p-2 rounded-[8px] flex items-center gap-1.5 transition-all ${
                  activeStage === "GATHERING_EVIDENCE"
                    ? "bg-[#255446]/20 font-bold text-[#255446] dark:text-emerald-300 ring-1 ring-[#255446]/40"
                    : activeStage && ["RETRIEVING_KNOWLEDGE", "ANALYZING_PERFORMANCE", "VALIDATING_REPORT", "COMPLETE"].includes(activeStage)
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "bg-[rgba(20,32,27,0.04)] dark:bg-white/[0.04] text-[#7A8880]"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                <span className="truncate">1. Evidence Gathering</span>
              </div>
              <div
                className={`p-2 rounded-[8px] flex items-center gap-1.5 transition-all ${
                  activeStage === "RETRIEVING_KNOWLEDGE"
                    ? "bg-[#255446]/20 font-bold text-[#255446] dark:text-emerald-300 ring-1 ring-[#255446]/40"
                    : activeStage && ["ANALYZING_PERFORMANCE", "VALIDATING_REPORT", "COMPLETE"].includes(activeStage)
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "bg-[rgba(20,32,27,0.04)] dark:bg-white/[0.04] text-[#7A8880]"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                <span className="truncate">2. Syllabus RAG</span>
              </div>
              <div
                className={`p-2 rounded-[8px] flex items-center gap-1.5 transition-all ${
                  activeStage === "ANALYZING_PERFORMANCE"
                    ? "bg-[#255446]/20 font-bold text-[#255446] dark:text-emerald-300 ring-1 ring-[#255446]/40"
                    : activeStage && ["VALIDATING_REPORT", "COMPLETE"].includes(activeStage)
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "bg-[rgba(20,32,27,0.04)] dark:bg-white/[0.04] text-[#7A8880]"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                <span className="truncate">3. Gemma 4 Inference</span>
              </div>
              <div
                className={`p-2 rounded-[8px] flex items-center gap-1.5 transition-all ${
                  activeStage === "VALIDATING_REPORT"
                    ? "bg-[#255446]/20 font-bold text-[#255446] dark:text-emerald-300 ring-1 ring-[#255446]/40"
                    : activeStage === "COMPLETE"
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "bg-[rgba(20,32,27,0.04)] dark:bg-white/[0.04] text-[#7A8880]"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                <span className="truncate">4. Evidence Verification</span>
              </div>
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 rounded-[12px] bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{errorMessage}</span>
            </div>
            {onRetryExplanation && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRetryExplanation}
                className="text-xs shrink-0 font-medium border-rose-300 dark:border-rose-800"
              >
                Retry
              </Button>
            )}
          </div>
        )}

        {advisoryResult && (
          <div className="space-y-6 pt-4 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
            {/* Header: Model Metadata, Grounding Badge, Latency & Neurons */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[12px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[11.5px]">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                  Model Output ({advisoryResult.model})
                </span>
                <Badge variant="outline" className="text-[9px] font-mono border-blue-500/30 text-blue-700 dark:text-blue-300">
                  AI_GENERATED_DRAFT
                </Badge>
                <Badge variant="forest" className="text-[9px] font-mono">
                  {advisoryResult.groundingVerification.isValid ? "VERIFIED (11 CRITERIA)" : "UNVERIFIED"}
                </Badge>
                {advisoryResult.isCached && (
                  <Badge variant="secondary" className="text-[9px]">
                    Session Cache
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-3 font-mono text-[11px] text-[#59645E] dark:text-[#95A59C]">
                <span>
                  Latency: {(advisoryResult.latencyMs / 1000).toFixed(2)}s
                </span>
                <span>·</span>
                <span>
                  Neurons: {advisoryResult.neuronsUsed !== undefined ? advisoryResult.neuronsUsed.toFixed(1) : "0"}
                </span>
                <span>·</span>
                <span>
                  Citations: {advisoryResult.citations?.length || 0}
                </span>
              </div>
            </div>

            {/* SECTION 1: General Academic Overview */}
            <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-[12px] font-bold uppercase tracking-wider text-[#255446] dark:text-emerald-400 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  1. General Academic Overview
                </span>
                {advisoryResult.academicOverview && (
                  <Badge variant="outline" className="text-[10px] font-medium">
                    {advisoryResult.academicOverview.overallStanding}
                  </Badge>
                )}
              </div>
              <p className="text-[13px] text-[#2C3831] dark:text-[#D5E0D8] leading-relaxed whitespace-pre-line">
                {advisoryResult.academicExplanation}
              </p>
              {advisoryResult.academicOverview && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-[12px]">
                  {advisoryResult.academicOverview.strengths.length > 0 && (
                    <div className="p-2.5 rounded-[10px] bg-emerald-500/5 dark:bg-emerald-950/20 border border-emerald-500/20 space-y-1">
                      <span className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Key Academic Strengths
                      </span>
                      <ul className="list-disc list-inside space-y-0.5 text-emerald-900 dark:text-emerald-200">
                        {advisoryResult.academicOverview.strengths.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {advisoryResult.academicOverview.concerns.length > 0 && (
                    <div className="p-2.5 rounded-[10px] bg-amber-500/5 dark:bg-amber-950/20 border border-amber-500/20 space-y-1">
                      <span className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                        <AlertTriangle className="w-3.5 h-3.5" /> Primary Concerns
                      </span>
                      <ul className="list-disc list-inside space-y-0.5 text-amber-900 dark:text-amber-200">
                        {advisoryResult.academicOverview.concerns.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* SECTION 2: Attendance Analysis & Mathematical Recovery Plan */}
            {advisoryResult.attendanceAnalysis && (
              <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[12px] font-bold uppercase tracking-wider text-[#255446] dark:text-emerald-400 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4" />
                    2. Attendance Analysis &amp; Mathematical Recovery Plan
                  </span>
                  <Badge
                    variant={
                      advisoryResult.attendanceAnalysis.status === "COMPLIANT"
                        ? "forest"
                        : advisoryResult.attendanceAnalysis.status === "WARNING"
                        ? "outline"
                        : "destructive"
                    }
                    className="text-[10px]"
                  >
                    {advisoryResult.attendanceAnalysis.status}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-[12px]">
                  <div className="p-2.5 rounded-[10px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                    <span className="text-[10.5px] text-[#59645E] dark:text-[#95A59C] block">Current Attendance</span>
                    {advisoryResult.attendanceAnalysis.attendanceRate !== null &&
                    advisoryResult.attendanceAnalysis.attendanceRate !== undefined ? (
                      <span className="text-[16px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
                        {advisoryResult.attendanceAnalysis.attendanceRate.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-[11.5px] font-semibold text-amber-700 dark:text-amber-400">
                        Attendance register data unavailable.
                      </span>
                    )}
                  </div>
                  <div className="p-2.5 rounded-[10px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                    <span className="text-[10.5px] text-[#59645E] dark:text-[#95A59C] block">Attended / Conducted</span>
                    {advisoryResult.attendanceAnalysis.lecturesAttended !== null &&
                    advisoryResult.attendanceAnalysis.lecturesAttended !== undefined &&
                    advisoryResult.attendanceAnalysis.lecturesConducted !== null &&
                    advisoryResult.attendanceAnalysis.lecturesConducted !== undefined ? (
                      <span className="text-[16px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
                        {advisoryResult.attendanceAnalysis.lecturesAttended} / {advisoryResult.attendanceAnalysis.lecturesConducted}
                      </span>
                    ) : (
                      <span className="text-[11.5px] font-semibold text-amber-700 dark:text-amber-400">
                        Attendance register data unavailable.
                      </span>
                    )}
                  </div>
                  <div className="p-2.5 rounded-[10px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                    <span className="text-[10.5px] text-[#59645E] dark:text-[#95A59C] block">Missed Lectures</span>
                    {advisoryResult.attendanceAnalysis.lecturesMissed !== null &&
                    advisoryResult.attendanceAnalysis.lecturesMissed !== undefined ? (
                      <span className="text-[16px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
                        {advisoryResult.attendanceAnalysis.lecturesMissed}
                      </span>
                    ) : (
                      <span className="text-[11.5px] font-semibold text-amber-700 dark:text-amber-400">
                        Attendance register data unavailable.
                      </span>
                    )}
                  </div>
                  <div className="p-2.5 rounded-[10px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                    <span className="text-[10.5px] text-[#59645E] dark:text-[#95A59C] block">Institutional Target</span>
                    {advisoryResult.attendanceAnalysis.institutionalThreshold !== null &&
                    advisoryResult.attendanceAnalysis.institutionalThreshold !== undefined ? (
                      <span className="text-[16px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
                        {advisoryResult.attendanceAnalysis.institutionalThreshold.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-[11.5px] font-semibold text-amber-700 dark:text-amber-400">
                        Policy not configured
                      </span>
                    )}
                  </div>
                </div>

                {advisoryResult.attendanceAnalysis.discrepancyNote && (
                  <div className="p-2.5 rounded-[10px] bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-[11.5px] flex items-start gap-2">
                    <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <span>{advisoryResult.attendanceAnalysis.discrepancyNote}</span>
                  </div>
                )}

                {advisoryResult.attendanceAnalysis.recoveryPlan && (
                  <div className="p-3 rounded-[10px] bg-[rgba(37,84,70,0.06)] dark:bg-[rgba(37,84,70,0.18)] border border-[rgba(37,84,70,0.2)] text-[12.5px] space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2 font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                      <span className="flex items-center gap-1.5">
                        <Calculator className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        {(advisoryResult.attendanceAnalysis.recoveryPlan.targetPercentage ?? advisoryResult.attendanceAnalysis.institutionalThreshold) !== null &&
                        (advisoryResult.attendanceAnalysis.recoveryPlan.targetPercentage ?? advisoryResult.attendanceAnalysis.institutionalThreshold) !== undefined
                          ? `Mathematical Attendance Recovery Formula: (A + x) / (T + x) ≥ ${(
                              (advisoryResult.attendanceAnalysis.recoveryPlan.targetPercentage ??
                                advisoryResult.attendanceAnalysis.institutionalThreshold!) / 100
                            ).toFixed(2)}`
                          : "Mathematical Attendance Recovery Formula: Institutional target policy not configured"}
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {advisoryResult.attendanceAnalysis.recoveryPlan.requiredConsecutiveLectures !== null &&
                        advisoryResult.attendanceAnalysis.recoveryPlan.requiredConsecutiveLectures !== undefined && (
                          <Badge variant="forest" className="text-[10px]">
                            Required: {advisoryResult.attendanceAnalysis.recoveryPlan.requiredConsecutiveLectures} lectures
                          </Badge>
                        )}
                        {advisoryResult.attendanceAnalysis.recoveryPlan.projectedAttendanceAfterRecovery !== null &&
                        advisoryResult.attendanceAnalysis.recoveryPlan.projectedAttendanceAfterRecovery !== undefined && (
                          <Badge variant="outline" className="text-[10px]">
                            Projected: {advisoryResult.attendanceAnalysis.recoveryPlan.projectedAttendanceAfterRecovery.toFixed(1)}%
                          </Badge>
                        )}
                        {advisoryResult.attendanceAnalysis.recoveryPlan.remainingScheduledLectures !== null &&
                        advisoryResult.attendanceAnalysis.recoveryPlan.remainingScheduledLectures !== undefined && (
                          <Badge
                            variant={advisoryResult.attendanceAnalysis.recoveryPlan.isAchievable ? "forest" : "destructive"}
                            className="text-[10px]"
                          >
                            {advisoryResult.attendanceAnalysis.recoveryPlan.isAchievable
                              ? `Feasible (${advisoryResult.attendanceAnalysis.recoveryPlan.remainingScheduledLectures} remaining)`
                              : `Exceeds ${advisoryResult.attendanceAnalysis.recoveryPlan.remainingScheduledLectures} remaining`}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <p className="text-[12px] text-[#2C3831] dark:text-[#D5E0D8]">
                      {advisoryResult.attendanceAnalysis.recoveryPlan.calculationExplanation}
                    </p>
                    {advisoryResult.attendanceAnalysis.recoveryPlan.actionPriorities.length > 0 && (
                      <div className="pt-1 border-t border-[rgba(37,84,70,0.15)] space-y-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#255446] dark:text-emerald-400 block">
                          Attendance Recovery Priorities:
                        </span>
                        <ul className="list-disc list-inside space-y-0.5 text-[11.5px] text-[#2C3831] dark:text-[#D5E0D8]">
                          {advisoryResult.attendanceAnalysis.recoveryPlan.actionPriorities.map((act, i) => (
                            <li key={i}>{act}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* SECTION 3: Academic Performance & Backlogs */}
            <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-3">
              <span className="text-[12px] font-bold uppercase tracking-wider text-[#255446] dark:text-emerald-400 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" />
                3. Academic Performance &amp; Backlog Diagnostic
              </span>
              {advisoryResult.academicPerformance && (
                <div className="space-y-2.5 text-[12.5px]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-[10px] bg-[rgba(20,32,27,0.02)] dark:bg-white/[0.02] border border-[rgba(20,32,27,0.05)] dark:border-white/[0.05]">
                      <span className="text-[11px] font-semibold text-[#59645E] dark:text-[#95A59C] block">CGPA Analysis:</span>
                      <span className="text-[#16201B] dark:text-[#E9EFEA]">{advisoryResult.academicPerformance.cgpaAnalysis}</span>
                    </div>
                    <div className="p-2.5 rounded-[10px] bg-[rgba(20,32,27,0.02)] dark:bg-white/[0.02] border border-[rgba(20,32,27,0.05)] dark:border-white/[0.05]">
                      <span className="text-[11px] font-semibold text-[#59645E] dark:text-[#95A59C] block">SGPA Analysis:</span>
                      <span className="text-[#16201B] dark:text-[#E9EFEA]">{advisoryResult.academicPerformance.sgpaAnalysis}</span>
                    </div>
                  </div>

                  {/* Reconciled Credit Status & Discrepancy Disclosure */}
                  <div className="p-2.5 rounded-[10px] bg-[rgba(20,32,27,0.02)] dark:bg-white/[0.02] border border-[rgba(20,32,27,0.05)] dark:border-white/[0.05] space-y-1">
                    <span className="text-[11px] font-semibold text-[#59645E] dark:text-[#95A59C] block">
                      Reconciled Credit Progression:
                    </span>
                    <span className="text-[#16201B] dark:text-[#E9EFEA] block">
                      {advisoryResult.academicPerformance.creditStatus}
                    </span>
                    {advisoryResult.academicPerformance.creditDiscrepancyDisclosure && (
                      <span className="text-[11.5px] text-amber-800 dark:text-amber-300 block pt-1">
                        {advisoryResult.academicPerformance.creditDiscrepancyDisclosure}
                      </span>
                    )}
                  </div>

                  {/* Active Backlog Subjects & Identification Disclosure */}
                  {(advisoryResult.academicPerformance.failedSubjects?.length > 0 ||
                    advisoryResult.academicPerformance.backlogIdentificationDisclosure) && (
                    <div className="p-2.5 rounded-[10px] bg-rose-500/5 border border-rose-500/20 space-y-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 block">
                        Active Backlog Courses ({student.activeBacklogsCount}):
                      </span>
                      {advisoryResult.academicPerformance.failedSubjects?.length > 0 && (
                        <ul className="list-disc list-inside space-y-0.5 text-[12px] text-[#2C3831] dark:text-[#D5E0D8]">
                          {advisoryResult.academicPerformance.failedSubjects.map((sub, idx) => (
                            <li key={idx} className="font-medium">
                              {sub}
                            </li>
                          ))}
                        </ul>
                      )}
                      {advisoryResult.academicPerformance.backlogIdentificationDisclosure && (
                        <p className="text-[11.5px] text-amber-800 dark:text-amber-300 font-medium pt-0.5">
                          {advisoryResult.academicPerformance.backlogIdentificationDisclosure}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Cleared Backlog Subjects (Passed Re-Examinations) */}
                  {advisoryResult.academicPerformance.clearedSubjects &&
                    advisoryResult.academicPerformance.clearedSubjects.length > 0 && (
                      <div className="p-2.5 rounded-[10px] bg-emerald-500/5 border border-emerald-500/20 space-y-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
                          Cleared Re-Examination Subjects:
                        </span>
                        <ul className="list-disc list-inside space-y-0.5 text-[12px] text-[#2C3831] dark:text-[#D5E0D8]">
                          {advisoryResult.academicPerformance.clearedSubjects.map((sub, idx) => (
                            <li key={idx}>{sub}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                  {/* Unresolved Status Conflict Subjects (e.g., Grade P / DB Status IN_PROGRESS) */}
                  {advisoryResult.academicPerformance.statusConflictSubjects &&
                    advisoryResult.academicPerformance.statusConflictSubjects.length > 0 && (
                      <div className="p-2.5 rounded-[10px] bg-amber-500/5 border border-amber-500/25 space-y-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 block">
                          Unresolved Course Status Conflict ({advisoryResult.academicPerformance.statusConflictSubjects.length}):
                        </span>
                        <ul className="list-disc list-inside space-y-0.5 text-[12px] text-[#2C3831] dark:text-[#D5E0D8]">
                          {advisoryResult.academicPerformance.statusConflictSubjects.map((sub, idx) => (
                            <li key={idx}>{sub}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                </div>
              )}

              {/* Subject Weakness Analysis with Diagnostic Framing */}
              {advisoryResult.subjectWeaknessAnalysis && advisoryResult.subjectWeaknessAnalysis.length > 0 && (
                <div className="space-y-2 pt-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] block">
                    Subject Weakness Diagnostic Framing:
                  </span>
                  <div className="grid grid-cols-1 gap-2">
                    {advisoryResult.subjectWeaknessAnalysis.map((w, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-[10px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.07)] dark:border-white/[0.07] space-y-1.5 text-[12px]"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[#16201B] dark:text-[#E9EFEA]">
                            {w.courseCode} — {w.courseName}
                          </span>
                          <Badge variant="outline" className="text-[9px] font-mono">
                            DIAGNOSTIC_INQUIRY
                          </Badge>
                        </div>
                        <p className="text-[#2C3831] dark:text-[#D5E0D8]">{w.observedDeficit}</p>
                        {w.prerequisiteGap && (
                          <div className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                            Prerequisite Foundation: {w.prerequisiteGap}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 4 & 5: Coursework & LMS Engagement */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Coursework Analysis */}
              <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-2">
                <span className="text-[12px] font-bold uppercase tracking-wider text-[#255446] dark:text-emerald-400 flex items-center gap-1.5">
                  <FileText className="w-4 h-4" />
                  4. Coursework &amp; Assignments
                </span>
                <p className="text-[12.5px] text-[#2C3831] dark:text-[#D5E0D8]">
                  {advisoryResult.courseworkAnalysis?.submissionStatus || "Coursework submission evaluated against course deadlines."}
                </p>
                {advisoryResult.courseworkAnalysis?.practicalRecoveryRecommendations &&
                  advisoryResult.courseworkAnalysis.practicalRecoveryRecommendations.length > 0 && (
                    <ul className="list-disc list-inside space-y-0.5 text-[11.5px] text-[#59645E] dark:text-[#95A59C] pt-1">
                      {advisoryResult.courseworkAnalysis.practicalRecoveryRecommendations.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  )}
              </div>

              {/* LMS Engagement */}
              <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[12px] font-bold uppercase tracking-wider text-[#255446] dark:text-emerald-400 flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    5. LMS &amp; Digital Portal
                  </span>
                  {advisoryResult.lmsEngagement && (
                    <Badge
                      variant={
                        advisoryResult.lmsEngagement.engagementLevel === "Satisfactory Digital Engagement"
                          ? "forest"
                          : advisoryResult.lmsEngagement.engagementLevel === "Minimal Digital Engagement"
                          ? "destructive"
                          : "outline"
                      }
                      className="text-[10px]"
                    >
                      {advisoryResult.lmsEngagement.engagementLevel}
                    </Badge>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11.5px] font-mono">
                  <div className="p-2 rounded-[8px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                    <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block">Weekly LMS Hours:</span>
                    <span className="font-bold text-[#16201B] dark:text-[#E9EFEA]">
                      {advisoryResult.lmsEngagement?.hoursPerWeek !== null &&
                      advisoryResult.lmsEngagement?.hoursPerWeek !== undefined
                        ? `${advisoryResult.lmsEngagement.hoursPerWeek.toFixed(2)} hrs/wk`
                        : "No LMS telemetry recorded."}
                    </span>
                  </div>
                  <div className="p-2 rounded-[8px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                    <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block">LMS Risk Contribution:</span>
                    <span className="font-bold text-[#16201B] dark:text-[#E9EFEA]">
                      {advisoryResult.lmsEngagement?.riskContributionFormatted ||
                        advisoryResult.officialRiskExplanation?.lmsFormatted ||
                        "0 / 12"}
                    </span>
                  </div>
                </div>
                <p className="text-[12.5px] text-[#2C3831] dark:text-[#D5E0D8]">
                  {advisoryResult.lmsEngagement?.participationStatus || "No LMS telemetry recorded."}
                </p>
                {advisoryResult.lmsEngagement?.missingTelemetryDisclosure && (
                  <div className="p-2.5 rounded-[8px] bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-[11.5px]">
                    {advisoryResult.lmsEngagement.missingTelemetryDisclosure}
                  </div>
                )}
                {advisoryResult.lmsEngagement?.recommendedImprovements &&
                  advisoryResult.lmsEngagement.recommendedImprovements.length > 0 && (
                    <ul className="list-disc list-inside space-y-0.5 text-[11.5px] text-[#59645E] dark:text-[#95A59C] pt-1">
                      {advisoryResult.lmsEngagement.recommendedImprovements.map((imp, i) => (
                        <li key={i}>{imp}</li>
                      ))}
                    </ul>
                  )}
              </div>
            </div>

            {/* SECTION 6: Official Risk Assessment Explanation (rule-v2.0) */}
            {advisoryResult.officialRiskExplanation && (
              <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[12px] font-bold uppercase tracking-wider text-[#255446] dark:text-emerald-400 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    6. Official Risk Assessment — rule-v2.0
                  </span>
                  <Badge
                    variant={
                      advisoryResult.officialRiskExplanation.classification === "LOW"
                        ? "forest"
                        : advisoryResult.officialRiskExplanation.classification === "CRITICAL"
                        ? "destructive"
                        : "outline"
                    }
                    className="font-bold text-[10.5px]"
                  >
                    Risk Classification: {advisoryResult.officialRiskExplanation.classification}
                  </Badge>
                </div>
                <p className="text-[12.5px] text-[#2C3831] dark:text-[#D5E0D8]">
                  {advisoryResult.officialRiskExplanation.explanationSummary}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11.5px] font-mono pt-1">
                  <div className="p-2.5 rounded-[8px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                    <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block">Attendance:</span>
                    <span className="font-bold text-[14px] text-[#16201B] dark:text-[#E9EFEA]">
                      {advisoryResult.officialRiskExplanation.attendanceFormatted ||
                        (typeof advisoryResult.officialRiskExplanation.attendanceContribution === "number"
                          ? `${advisoryResult.officialRiskExplanation.attendanceContribution} / 35`
                          : "Unassessed / 35")}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-[8px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                    <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block">Academic &amp; Backlogs:</span>
                    <span className="font-bold text-[14px] text-[#16201B] dark:text-[#E9EFEA]">
                      {advisoryResult.officialRiskExplanation.academicFormatted ||
                        (typeof advisoryResult.officialRiskExplanation.academicContribution === "number"
                          ? `${advisoryResult.officialRiskExplanation.academicContribution} / 35`
                          : "Unassessed / 35")}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-[8px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                    <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block">Coursework:</span>
                    <span className="font-bold text-[14px] text-[#16201B] dark:text-[#E9EFEA]">
                      {advisoryResult.officialRiskExplanation.courseworkFormatted ||
                        (typeof advisoryResult.officialRiskExplanation.courseworkContribution === "number"
                          ? `${advisoryResult.officialRiskExplanation.courseworkContribution} / 18`
                          : "Unassessed / 18")}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-[8px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                    <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block">LMS Engagement:</span>
                    <span className="font-bold text-[14px] text-[#16201B] dark:text-[#E9EFEA]">
                      {advisoryResult.officialRiskExplanation.lmsFormatted ||
                        (typeof advisoryResult.officialRiskExplanation.lmsContribution === "number"
                          ? `${advisoryResult.officialRiskExplanation.lmsContribution} / 12`
                          : "Unassessed / 12")}
                    </span>
                    {advisoryResult.officialRiskExplanation.lmsTelemetryStatus === "MISSING" && (
                      <span className="block text-[9.5px] font-sans font-semibold text-amber-700 dark:text-amber-400 mt-0.5">
                        Not recorded (Not assessed)
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[10px] bg-[rgba(37,84,70,0.06)] dark:bg-[rgba(37,84,70,0.18)] border border-[rgba(37,84,70,0.2)] font-mono text-[12px]">
                  <span className="font-bold text-[#16201B] dark:text-[#E9EFEA]">
                    TOTAL RISK SCORE:{" "}
                    {advisoryResult.officialRiskExplanation.totalFormatted ||
                      (advisoryResult.officialRiskExplanation.score !== null
                        ? `${advisoryResult.officialRiskExplanation.score} / 100`
                        : "Unassessed")}
                  </span>
                  <span className="font-semibold text-[#255446] dark:text-emerald-400">
                    Risk Classification: {advisoryResult.officialRiskExplanation.classification}
                  </span>
                </div>
                {advisoryResult.officialRiskExplanation.lmsMissingDisclosure && (
                  <div className="p-2.5 rounded-[8px] bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-[11.5px]">
                    {advisoryResult.officialRiskExplanation.lmsMissingDisclosure}
                  </div>
                )}
                {advisoryResult.officialRiskExplanation.missingEvidence &&
                  advisoryResult.officialRiskExplanation.missingEvidence.length > 0 && (
                    <div className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                      Missing Evidence Disclosed: {advisoryResult.officialRiskExplanation.missingEvidence.join(" · ")}
                    </div>
                  )}
                <div className="text-[10.5px] text-[#59645E] dark:text-[#95A59C] italic">
                  Note: Rule-v2.0 risk score and classification are authoritative and deterministic. The AI Advisor interprets factor weights but never modifies or recalculates the score.
                </div>
              </div>
            )}

            {/* SECTION 7: Four-Week Improvement Plan */}
            {advisoryResult.fourWeekImprovementPlan && advisoryResult.fourWeekImprovementPlan.length > 0 && (
              <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-3">
                <span className="text-[12px] font-bold uppercase tracking-wider text-[#255446] dark:text-emerald-400 flex items-center gap-1.5">
                  <Target className="w-4 h-4" />
                  7. Four-Week Improvement Plan
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {advisoryResult.fourWeekImprovementPlan.map((plan, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-[10px] bg-[rgba(20,32,27,0.02)] dark:bg-white/[0.02] border border-[rgba(20,32,27,0.07)] dark:border-white/[0.07] space-y-1.5 text-[12px]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#16201B] dark:text-[#E9EFEA]">
                          Week {plan.weekNumber || i + 1}: {plan.focusArea}
                        </span>
                        <Badge variant="outline" className="text-[9px]">
                          Milestone
                        </Badge>
                      </div>
                      <p className="text-[#2C3831] dark:text-[#D5E0D8]">{plan.recommendedActivity}</p>
                      {plan.suggestedFacultySupport && (
                        <div className="text-[11px] text-[#59645E] dark:text-[#95A59C]">
                          Faculty Role: {plan.suggestedFacultySupport}
                        </div>
                      )}
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                        Verification: {plan.verificationMetric}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SECTION 8: Faculty and Mentor Recommendations */}
            {advisoryResult.facultyRecommendations && (
              <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-3">
                <span className="text-[12px] font-bold uppercase tracking-wider text-[#255446] dark:text-emerald-400 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4" />
                  8. Faculty &amp; Mentor Guidance Recommendations
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                  <div className="p-3 rounded-[10px] bg-[rgba(20,32,27,0.02)] dark:bg-white/[0.02] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] space-y-1">
                    <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA] block text-[11px] uppercase tracking-wider">
                      Mentoring Discussion Topics:
                    </span>
                    <ul className="list-disc list-inside space-y-0.5 text-[#2C3831] dark:text-[#D5E0D8]">
                      {advisoryResult.facultyRecommendations.mentoringDiscussionTopics.map((top, i) => (
                        <li key={i}>{top}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[rgba(20,32,27,0.02)] dark:bg-white/[0.02] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] space-y-1">
                    <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA] block text-[11px] uppercase tracking-wider">
                      Suggested Inquiry Questions:
                    </span>
                    <ul className="list-disc list-inside space-y-0.5 text-[#2C3831] dark:text-[#D5E0D8]">
                      {advisoryResult.facultyRecommendations.suggestedInquiryQuestions.map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                {advisoryResult.facultyRecommendations.escalationCriteria && (
                  <div className="p-2.5 rounded-[8px] bg-rose-500/10 dark:bg-rose-950/20 border border-rose-500/20 text-rose-800 dark:text-rose-300 text-[11.5px] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <span>Escalation Protocol: {advisoryResult.facultyRecommendations.escalationCriteria}</span>
                  </div>
                )}
              </div>
            )}

            {/* SECTION 9: Previous Intervention Review */}
            {advisoryResult.previousInterventionReview && (
              <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold uppercase tracking-wider text-[#255446] dark:text-emerald-400 flex items-center gap-1.5">
                    <History className="w-4 h-4" />
                    9. Previous Intervention Review
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    Recorded: {advisoryResult.previousInterventionReview.totalRecorded} · Completed: {advisoryResult.previousInterventionReview.completedCount}
                  </Badge>
                </div>
                <p className="text-[12.5px] text-[#2C3831] dark:text-[#D5E0D8]">
                  {advisoryResult.previousInterventionReview.summary}
                </p>
                {advisoryResult.previousInterventionReview.pendingFollowUps.length > 0 && (
                  <div className="text-[11.5px] text-[#59645E] dark:text-[#95A59C]">
                    Pending Action Items: {advisoryResult.previousInterventionReview.pendingFollowUps.join(", ")}
                  </div>
                )}
              </div>
            )}

            {/* SECTION 10: Data Limitations and Citations */}
            <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-[12px] font-bold uppercase tracking-wider text-[#255446] dark:text-emerald-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  10. Data Limitations &amp; Evidence Grounding
                </span>
                <span className="text-[11px] font-mono text-[#59645E] dark:text-[#95A59C]">
                  Retrieved: {advisoryResult.retrievedChunks?.length || 0} Chunk{(advisoryResult.retrievedChunks?.length || 0) === 1 ? "" : "s"} · Citation-Matched: {advisoryResult.citations?.length || 0}
                </span>
              </div>
              <p className="text-[12px] text-[#59645E] dark:text-[#95A59C]">
                {advisoryResult.dataLimitations?.explanation || advisoryResult.missingDataExplanation}
              </p>
              {advisoryResult.dataLimitations?.ragLibraryStatus && (
                <div className="text-[11px] font-mono text-[#59645E] dark:text-[#95A59C]">
                  Library Status: {advisoryResult.dataLimitations.ragLibraryStatus}
                </div>
              )}
              {advisoryResult.citations && advisoryResult.citations.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] block">
                    Citation-Matched Knowledge Sources ({advisoryResult.citations.length}):
                  </span>
                  <div className="space-y-2">
                    {advisoryResult.citations.map((c, i) => {
                      const isOfficial = c.sourceStatus === "VERIFIED_OFFICIAL" && c.isVerifiedOfficial;
                      const isImportedUnverified = c.sourceStatus === "UNVERIFIED_EXTERNAL";
                      const provenanceLabel = isOfficial
                        ? "Source-Verified Official Institutional Resource"
                        : isImportedUnverified
                        ? "Imported Unverified Resource (Not Institutionally Verified)"
                        : "Generated Academic Resource (Citation-Matched · Non-Official)";

                      return (
                        <div
                          key={c.chunkId || `${c.documentId}-${i}`}
                          className="p-3 rounded-[10px] bg-[rgba(20,32,27,0.02)] dark:bg-white/[0.02] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] text-[11.5px] space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div>
                              <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA] block">
                                {c.documentTitle || "Academic Knowledge Resource"}
                              </span>
                              <span className="font-mono text-[10.5px] text-[#59645E] dark:text-[#95A59C]">
                                [{c.documentId}{c.chunkId ? ` · ${c.chunkId}` : ""}] — {c.sectionHeading}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Badge
                                variant={isOfficial ? "forest" : "outline"}
                                className="text-[9.5px] font-mono"
                              >
                                {c.sourceStatus}
                              </Badge>
                              <Badge variant="secondary" className="text-[9.5px]">
                                {c.classification || (isOfficial ? "VERIFIED_OFFICIAL" : "GENERATED_ACADEMIC_RESOURCE")}
                              </Badge>
                            </div>
                          </div>
                          <div className="text-[10.5px] font-medium text-[#255446] dark:text-emerald-400">
                            Provenance: {provenanceLabel}
                          </div>
                          <p className="text-[#59645E] dark:text-[#95A59C] italic">
                            &ldquo;{c.supportingExcerpt}&rdquo;
                          </p>
                          <div className="text-[10px] text-amber-700 dark:text-amber-400 font-medium">
                            {c.disclaimer ||
                              (isOfficial
                                ? "Official MIT-ADT University Academic Knowledge."
                                : "ILLUSTRATIVE ACADEMIC RESOURCE — NOT AN OFFICIAL UNIVERSITY ORDINANCE.")}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
