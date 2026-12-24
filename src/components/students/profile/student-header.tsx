"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Mail,
  RefreshCw,
  Edit,
  Trash2,
  HeartHandshake,
  CheckCircle2,
  AlertTriangle,
  Building2,
  ShieldAlert,
  Info,
  Clock,
  BookOpen,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { RiskBadge, Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { AnimatedNumber } from "@/components/ui/animated-number";
import type { RiskLevel } from "@/types";

interface StudentHeaderProps {
  student: any;
  currentRisk: RiskLevel;
  currentRiskScore: number;
  isDemoData: boolean;
  isReassessing: boolean;
  reassessSuccessMsg: string | null;
  isArchiving: boolean;
  canEdit: boolean;
  canArchive: boolean;
  debarmentThreshold?: number;
  isInsufficientData?: boolean;
  onReassessRisk: () => void;
  onOpenEditModal: () => void;
  onArchive: () => void;
  onOpenInterventionModal: () => void;
}

export function StudentHeader({
  student,
  currentRisk,
  currentRiskScore,
  isDemoData,
  isReassessing,
  reassessSuccessMsg,
  isArchiving,
  canEdit,
  canArchive,
  debarmentThreshold,
  isInsufficientData,
  onReassessRisk,
  onOpenEditModal,
  onArchive,
  onOpenInterventionModal,
}: StudentHeaderProps) {
  const studentId = student.studentId || student.id;
  const cgpaValue = student.currentCgpa ?? student.currentGpa;
  const sgpaValue = student.currentSgpa;
  const attendanceRate = student.attendanceRate ?? student.attendancePercentage;
  const rawCutoff =
    typeof student.debarmentThreshold === "number" && !isNaN(student.debarmentThreshold)
      ? student.debarmentThreshold
      : typeof debarmentThreshold === "number" && !isNaN(debarmentThreshold)
      ? debarmentThreshold
      : 75.0;
  const debarmentCutoff = rawCutoff;

  const isSourceVerified = student.provenanceState === "SOURCE_VERIFIED";
  const isMissingData = Boolean(
    isInsufficientData ||
    student.isInsufficientData ||
    student.is_insufficient_data ||
    currentRisk === "INSUFFICIENT_DATA"
  );

  return (
    <div className="space-y-4">
      {/* Top Navigation & Status Row */}
      <div className="flex items-center justify-between">
        <Link
          href="/students"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#59645E] dark:text-[#95A59C] hover:text-[#15241F] dark:hover:text-[#E9EFEA] transition-colors focus-visible:ring-2 focus-visible:ring-[#255446] rounded-[8px] p-1"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Student Directory</span>
        </Link>

        <div className="flex items-center gap-2">
          {/* Honest Provenance Pill */}
          <span
            className={`font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-[6px] border ${
              isSourceVerified
                ? "bg-[#F0FDF4] dark:bg-emerald-950/40 text-[#16A34A] dark:text-emerald-400 border-[#BBF7D0] dark:border-emerald-800"
                : "bg-[#EFF6FF] dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400 border-[#BFDBFE] dark:border-blue-800"
            }`}
          >
            {isSourceVerified ? "Source Verified" : "Estimated Record"}
          </span>

          {student.status && (
            <span
              className={`font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-[6px] border ${
                student.status === "WITHDRAWN"
                  ? "bg-[#F4F4F5] dark:bg-white/[0.08] text-[#71717A] dark:text-[#95A59C] border-[#E4E4E8] dark:border-white/[0.12]"
                  : student.status === "ON_LEAVE"
                  ? "bg-[#FFF7ED] dark:bg-amber-950/40 text-[#C97520] dark:text-amber-400 border-[#FED7AA] dark:border-amber-800"
                  : "bg-[#F0FDF4] dark:bg-emerald-950/40 text-[#16A34A] dark:text-emerald-400 border-[#BBF7D0] dark:border-emerald-800"
              }`}
            >
              Status: {student.status}
            </span>
          )}
        </div>
      </div>

      {/* Main Profile Identity Card */}
      <Card className="p-0 overflow-hidden border border-[#E4E4E8] dark:border-white/[0.08] shadow-[0px_2px_6px_rgba(10,10,12,0.03)] dark:shadow-none bg-white/95 dark:bg-[#172621]/95 backdrop-blur-xs rounded-[20px]">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            {/* Identity Group */}
            <div className="flex items-start gap-4">
              {/* Photograph Placeholder / Initials Avatar */}
              <div
                className="h-16 w-16 sm:h-18 sm:w-18 rounded-[18px] bg-[#15241F] text-[#FBFCFA] flex flex-col items-center justify-center font-bold text-xl flex-shrink-0 shadow-md border border-[rgba(20,32,27,0.12)]"
                aria-label={`Student Avatar for ${student.firstName} ${student.lastName}`}
              >
                <span>
                  {student.firstName?.[0] || "S"}
                  {student.lastName?.[0] || "T"}
                </span>
                <span className="text-[9px] font-mono text-[#ebdfc6] tracking-wider uppercase font-semibold">MIT-ADT</span>
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#15241F] dark:text-[#E9EFEA]">
                    {student.firstName} {student.lastName}
                  </h1>
                  <RiskBadge level={currentRisk} size="md" isInsufficientData={isMissingData} />
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#59645E] dark:text-[#95A59C]">
                  <span className="font-mono text-[#15241F] dark:text-[#E9EFEA] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] px-2 py-0.5 rounded-[6px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[11.5px] font-semibold">
                    {studentId}
                  </span>
                  <span>•</span>
                  <span className="font-medium text-[#18181B] dark:text-[#E9EFEA]">{student.department || "Computer Science & Engineering"}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1.5 flex-wrap">
                    <span>
                      {student.academicYear || "FY"} {student.division ? `• Div ${student.division}` : ""}{" "}
                      {student.semester ? `(Sem ${student.semester})` : ""}
                    </span>
                    {student.division === "1" && (student.assignedMentorEmail === "mentor.cse@mitadt.edu.in" || student.assignedMentorEmail === "mentor.it@mitadt.edu.in" || !student.assignedMentorId) ? (
                      <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/80 font-medium" title="Provisional default division & departmental mentor fallback">
                        Division 1 · Provisional
                      </span>
                    ) : (student.divisionProvenance === "ESTIMATED_CLASS_ASSIGNMENT" || !student.division) ? (
                      <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-400 border border-blue-200 dark:border-blue-800 font-medium">
                        Estimated
                      </span>
                    ) : (
                      <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-medium">
                        Verified Div
                      </span>
                    )}
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                    <span className="text-[#6B6B70] dark:text-[#95A59C]">Mentor:</span>
                    {student.assignedMentorName && student.assignedMentorId ? (
                      <span className="font-semibold text-[#18181B] dark:text-[#E9EFEA]">{student.assignedMentorName}</span>
                    ) : (
                      <span className="text-amber-700 dark:text-amber-400 font-semibold" title="Institutional Departmental Mentor Fallback Assigned">
                        Departmental Mentor Fallback
                      </span>
                    )}
                  </span>
                  {student.email && (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 text-[#18181B] dark:text-[#E9EFEA]">
                        <Mail className="w-3.5 h-3.5 text-[#6B6B70] dark:text-[#95A59C]" aria-hidden="true" />
                        <a href={`mailto:${student.email}`} className="hover:underline">
                          {student.email}
                        </a>
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Contextual Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-2 md:pt-0">
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs border-[#DCDCE0] dark:border-white/[0.12] hover:bg-[#F8F8FA] dark:hover:bg-[#1E312B] font-medium"
                onClick={onReassessRisk}
                disabled={isReassessing}
                aria-label="Re-assess student academic risk"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isReassessing ? "animate-spin text-[#255446] dark:text-[#34D399]" : "text-[#255446] dark:text-[#34D399]"}`} aria-hidden="true" />
                <span>{isReassessing ? "Evaluating..." : "Reassess Risk"}</span>
              </Button>

              {canEdit && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs border-[rgba(20,32,27,0.08)] dark:border-white/[0.12] bg-[#FBFCFA] dark:bg-[#121E1A] text-[#15241F] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B] font-medium"
                  onClick={onOpenEditModal}
                  aria-label="Edit student profile details"
                >
                  <Edit className="w-3.5 h-3.5 text-[#59645E] dark:text-[#95A59C]" aria-hidden="true" />
                  <span>Edit</span>
                </Button>
              )}

              {canArchive && student.status !== "WITHDRAWN" && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 text-xs text-[#B23A2A] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-medium"
                  onClick={onArchive}
                  disabled={isArchiving}
                  aria-label="Archive student profile"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Archive</span>
                </Button>
              )}

              <Button
                size="sm"
                className="h-8 gap-1.5 text-xs bg-[#15241F] dark:bg-[#255446] hover:bg-[#255446] text-[#FBFCFA] shadow-xs font-medium"
                onClick={onOpenInterventionModal}
                aria-label="Log an intervention for this student"
              >
                <HeartHandshake className="w-3.5 h-3.5 text-[#FBFCFA]" aria-hidden="true" />
                <span>Log Intervention</span>
              </Button>
            </div>
          </div>

          {/* Reassessment Banner */}
          {reassessSuccessMsg && (
            <div className="mt-4 p-3 rounded-[12px] bg-[#F0FDF4] dark:bg-emerald-950/40 border border-[#BBF7D0] dark:border-emerald-800 text-xs text-[#16A34A] dark:text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 shrink-0" />
              <span>{reassessSuccessMsg}</span>
            </div>
          )}

          {/* Academic Overview Strip (4 KPI Cards) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-[#EDEDF0] dark:border-white/[0.08]">
            {/* CGPA */}
            <div className="p-3.5 bg-white dark:bg-[#121E1A] rounded-[14px] border border-[#E4E4E8] dark:border-white/[0.08] shadow-[0px_1px_3px_rgba(0,0,0,0.02)] dark:shadow-none">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-semibold text-[#6B6B70] dark:text-[#95A59C] uppercase tracking-wider font-mono">
                  Cumulative CGPA
                </span>
                <span
                  className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-semibold ${
                    isSourceVerified
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800"
                      : "bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-[#95A59C]"
                  }`}
                >
                  {isSourceVerified ? "Verified" : "Estimated"}
                </span>
              </div>
              <span
                className={`font-mono text-2xl font-bold block mt-1 ${
                  cgpaValue !== null && cgpaValue !== undefined && Number(cgpaValue) < 5.0
                    ? "text-[#DC2626] dark:text-rose-400"
                    : "text-[#18181B] dark:text-[#E9EFEA]"
                }`}
              >
                {cgpaValue !== null && cgpaValue !== undefined
                  ? <AnimatedNumber value={Number(cgpaValue).toFixed(2)} />
                  : student.semester === 1
                  ? "Not Recorded"
                  : "Not Recorded"}
              </span>
              <span className="font-mono text-[10.5px] text-[#6B6B70] dark:text-[#95A59C] block mt-0.5 truncate">
                {sgpaValue !== null && sgpaValue !== undefined
                  ? `Term SGPA: ${Number(sgpaValue).toFixed(2)}`
                  : student.semester === 1
                  ? "Semester 1 In-Progress"
                  : "Scale: 10.0 (CBCS)"}
              </span>
            </div>

            {/* Attendance Rate */}
            <div className="p-3.5 bg-white dark:bg-[#121E1A] rounded-[14px] border border-[#E4E4E8] dark:border-white/[0.08] shadow-[0px_1px_3px_rgba(0,0,0,0.02)] dark:shadow-none">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-semibold text-[#6B6B70] dark:text-[#95A59C] uppercase tracking-wider font-mono">
                  Attendance Rate
                </span>
                <span
                  className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-semibold ${
                    attendanceRate !== undefined && attendanceRate !== null && !isNaN(Number(attendanceRate))
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                      : "bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-[#95A59C]"
                  }`}
                >
                  {attendanceRate !== undefined && attendanceRate !== null && !isNaN(Number(attendanceRate))
                    ? "Recorded"
                    : "Not Recorded"}
                </span>
              </div>
              <span className="font-mono text-2xl font-bold block mt-1 text-[#18181B] dark:text-[#E9EFEA]">
                {attendanceRate !== undefined && attendanceRate !== null && !isNaN(Number(attendanceRate))
                  ? <AnimatedNumber value={`${Number(attendanceRate).toFixed(1)}%`} />
                  : "Not Recorded"}
              </span>
              <span className="font-mono text-[10px] text-[#6B6B70] dark:text-[#95A59C] block mt-0.5 truncate">
                {attendanceRate !== undefined && attendanceRate !== null && !isNaN(Number(attendanceRate))
                  ? "Session-level attendance recorded"
                  : "CBCS examination credit progression"}
              </span>
            </div>

            {/* Active Backlogs */}
            {(() => {
              const backlogsCount = Number(
                student.activeBacklogsCount ??
                student.active_backlogs_count ??
                student.activeBacklogs ??
                0
              );
              return (
                <div className="p-3.5 bg-white dark:bg-[#121E1A] rounded-[14px] border border-[#E4E4E8] dark:border-white/[0.08] shadow-[0px_1px_3px_rgba(0,0,0,0.02)] dark:shadow-none">
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-semibold text-[#6B6B70] dark:text-[#95A59C] uppercase tracking-wider font-mono">
                      Active Backlogs
                    </span>
                    {backlogsCount > 0 ? (
                      <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-400 border border-rose-200 dark:border-rose-800 font-semibold">
                        Re-Exam
                      </span>
                    ) : (
                      <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-semibold">
                        Clear
                      </span>
                    )}
                  </div>
                  <span
                    className={`font-mono text-2xl font-bold block mt-1 ${
                      backlogsCount > 0 ? "text-[#DC2626] dark:text-rose-400" : "text-[#18181B] dark:text-[#E9EFEA]"
                    }`}
                  >
                    <AnimatedNumber value={backlogsCount} />
                  </span>
                  <span className="font-mono text-[10.5px] text-[#6B6B70] dark:text-[#95A59C] block mt-0.5 truncate">
                    {backlogsCount > 0
                      ? `${backlogsCount} Course Backlog${backlogsCount === 1 ? "" : "s"} Pending`
                      : "Satisfactory Standing"}
                  </span>
                </div>
              );
            })()}

            {/* Calculated Risk Score */}
            <div className="p-3.5 bg-white dark:bg-[#121E1A] rounded-[14px] border border-[#E4E4E8] dark:border-white/[0.08] shadow-[0px_1px_3px_rgba(0,0,0,0.02)] dark:shadow-none">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-semibold text-[#6B6B70] dark:text-[#95A59C] uppercase tracking-wider font-mono">
                  Calculated Risk
                </span>
                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#15241F] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] font-semibold">
                  Rule-v2.0
                </span>
              </div>
              <span
                className={`font-mono text-2xl font-bold block mt-1 ${
                  isMissingData || currentRiskScore === null || currentRiskScore === undefined
                    ? "text-[#59645E] dark:text-[#95A59C]"
                    : currentRiskScore >= 60
                    ? "text-[#DC2626] dark:text-rose-400"
                    : currentRiskScore >= 30
                    ? "text-[#C97520] dark:text-amber-400"
                    : "text-[#16A34A] dark:text-emerald-400"
                }`}
              >
                {isMissingData || currentRiskScore === null || currentRiskScore === undefined ? "--" : <AnimatedNumber value={currentRiskScore} />}{" "}
                <span className="text-xs text-[#6B6B70] dark:text-[#95A59C] font-normal">/ 100</span>
              </span>
              <span className="font-mono text-[10.5px] text-[#6B6B70] dark:text-[#95A59C] block mt-0.5 truncate">
                {isMissingData || currentRiskScore === null || currentRiskScore === undefined ? "Assessment Pending" : `${currentRisk} Risk Category`}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
