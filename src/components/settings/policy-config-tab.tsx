"use client";

import * as React from "react";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  BookOpen,
  Calendar,
  AlertCircle,
  HelpCircle,
  Save,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AnimatedNumber } from "@/components/ui/animated-number";
import type { IInstitutionPolicy } from "@/lib/academic/institution-policy";

interface PolicyConfigTabProps {
  canModifySettings: boolean;
}

export function PolicyConfigTab({ canModifySettings }: PolicyConfigTabProps) {
  const [policy, setPolicy] = React.useState<IInstitutionPolicy | null>(null);
  const [isPolicyAvailable, setIsPolicyAvailable] = React.useState(true);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = React.useState<string | null>(null);
  const [saveErrorMsg, setSaveErrorMsg] = React.useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = React.useState<string | null>(null);
  const [updatedBy, setUpdatedBy] = React.useState<string | null>(null);

  // Form states for attendance policy
  const [minAttendanceRate, setMinAttendanceRate] = React.useState(75.0);
  const [criticalAttendanceRate, setCriticalAttendanceRate] = React.useState(70.0);
  const [attendanceWatchRate, setAttendanceWatchRate] = React.useState(80.0);
  const [debarmentThreshold, setDebarmentThreshold] = React.useState(75.0);
  const [condonationAllowed, setCondonationAllowed] = React.useState(true);
  const [condonationMinRate, setCondonationMinRate] = React.useState(65.0);

  // Form states for backlog policy
  const [maxActiveBacklogsWarning, setMaxActiveBacklogsWarning] = React.useState(1);
  const [maxActiveBacklogsProbation, setMaxActiveBacklogsProbation] = React.useState(3);
  const [maxReExamAttempts, setMaxReExamAttempts] = React.useState(4);
  const [backlogStandingRule, setBacklogStandingRule] = React.useState<"ANY_BACKLOG_WARNING" | "THRESHOLD_BASED">("ANY_BACKLOG_WARNING");

  const fetchPolicy = React.useCallback(async () => {
    setIsLoading(true);
    setSaveErrorMsg(null);
    try {
      const res = await fetch("/api/institution/policy");
      if (res.ok) {
        const data = await res.json();
        if (data.policy) {
          const p: IInstitutionPolicy = data.policy;
          setPolicy(p);
          setIsPolicyAvailable(true);

          if (p.attendancePolicy) {
            setMinAttendanceRate(p.attendancePolicy.minAttendanceRate ?? 75.0);
            setCriticalAttendanceRate(p.attendancePolicy.criticalAttendanceRate ?? 70.0);
            setAttendanceWatchRate(p.attendancePolicy.attendanceWatchRate ?? 80.0);
            setDebarmentThreshold(p.attendancePolicy.debarmentThreshold ?? 75.0);
            setCondonationAllowed(p.attendancePolicy.condonationAllowed ?? true);
            setCondonationMinRate(p.attendancePolicy.condonationMinRate ?? 65.0);
          }

          if (p.backlogPolicy) {
            setMaxActiveBacklogsWarning(p.backlogPolicy.maxActiveBacklogsWarning ?? 1);
            setMaxActiveBacklogsProbation(p.backlogPolicy.maxActiveBacklogsProbation ?? 3);
            setMaxReExamAttempts(p.backlogPolicy.maxReExamAttempts ?? 4);
            setBacklogStandingRule(p.backlogPolicy.backlogStandingRule ?? "ANY_BACKLOG_WARNING");
          }

          if (data.updatedAt) {
            setLastUpdated(new Date(data.updatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }));
          }
          if (data.updatedBy) {
            setUpdatedBy(data.updatedBy);
          }
        } else {
          setIsPolicyAvailable(false);
        }
      } else {
        setIsPolicyAvailable(false);
      }
    } catch {
      setIsPolicyAvailable(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchPolicy();
  }, [fetchPolicy]);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canModifySettings) return;

    // Client-side validation
    if (criticalAttendanceRate > minAttendanceRate) {
      setSaveErrorMsg("Critical attendance rate cannot exceed standard minimum attendance rate.");
      return;
    }
    if (debarmentThreshold > minAttendanceRate) {
      setSaveErrorMsg("Debarment threshold cannot exceed standard minimum attendance rate.");
      return;
    }
    if (condonationAllowed && condonationMinRate > debarmentThreshold) {
      setSaveErrorMsg("Condonation minimum rate cannot exceed debarment threshold.");
      return;
    }
    if (maxActiveBacklogsWarning >= maxActiveBacklogsProbation) {
      setSaveErrorMsg("Backlog warning threshold must be lower than academic probation threshold.");
      return;
    }

    setIsSaving(true);
    setSaveSuccessMsg(null);
    setSaveErrorMsg(null);

    try {
      const payload = {
        attendancePolicy: {
          minAttendanceRate,
          criticalAttendanceRate,
          attendanceWatchRate,
          debarmentThreshold,
          condonationAllowed,
          condonationMinRate,
        },
        backlogPolicy: {
          maxActiveBacklogsWarning,
          maxActiveBacklogsProbation,
          maxReExamAttempts,
          backlogStandingRule,
        },
      };

      const res = await fetch("/api/institution/policy", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setSaveErrorMsg(data.message || data.error || "Failed to update institutional policy.");
        return;
      }

      setSaveSuccessMsg(data.message || "Institutional policy updated and applied across active cohort.");
      setLastUpdated(new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }));
      if (data.policy) {
        setPolicy(data.policy);
      }
    } catch (err: any) {
      setSaveErrorMsg(err?.message || "Network error while saving institutional policy.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center text-xs text-[#59645E] dark:text-[#95A59C] gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#255446] dark:text-emerald-400" />
        <span>Loading institutional policy standards...</span>
      </div>
    );
  }

  if (!isPolicyAvailable) {
    return (
      <Card className="border-amber-200 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/30 p-6 rounded-[22px]">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200">Institutional Policy Unavailable</h3>
            <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
              No authoritative academic policy record could be retrieved for your institution. Defaulting to safe fallback
              evaluations with institutional debarment warnings suppressed.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchPolicy}
              className="mt-3 text-xs gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry Retrieval
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  const grading = policy?.gradingPolicy;

  return (
    <form onSubmit={handleSavePolicy} className="space-y-6">
      {/* Success & Error Banners */}
      {saveSuccessMsg && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 rounded-[12px] text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2 shadow-sm animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 flex-shrink-0" />
          <div className="flex-1">
            <span className="font-medium">{saveSuccessMsg}</span>
            {lastUpdated && (
              <span className="block text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                Timestamp: {lastUpdated} IST
              </span>
            )}
          </div>
        </div>
      )}

      {saveErrorMsg && (
        <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 rounded-[12px] text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2 shadow-sm animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 flex-shrink-0" />
          <span>{saveErrorMsg}</span>
        </div>
      )}

      {/* Policy Header & Verification Provenance Banner */}
      <Card className="card-olvara overflow-hidden">
        <CardHeader className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] pb-4 bg-[#F3F5F1]/60 dark:bg-[#121E1A]/60">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-[14px] bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA]">
                <BookOpen className="h-4 w-4 text-[#FFCB50]" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                  MIT-ADT CBCS Grading Scheme & Ordinance Standard
                </CardTitle>
                <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C]">
                  {grading?.schemeName || "UGC/AICTE 10-Point Choice Based Credit System"}
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {grading?.verified ? (
                <Badge variant="success" className="text-[10px] gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  Official Ordinance Verified
                </Badge>
              ) : (
                <Badge variant="warning" className="text-[10px] gap-1">
                  <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                  Unverified Baseline Simulation
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-5 space-y-4">
          <p className="text-xs text-[#59645E] dark:text-[#95A59C] leading-relaxed">
            {grading?.verificationNotes ||
              "Grading policies govern SGPA/CGPA evaluation, credit weights, and academic standing formulas across degree programs."}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="p-3 rounded-[12px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
              <span className="block text-[11px] text-[#59645E] dark:text-[#95A59C]">Scale Maximum</span>
              <span className="text-sm font-semibold font-mono text-[#16201B] dark:text-[#E9EFEA]">
                <AnimatedNumber value={grading?.maxGradePoint ?? 10.0} /> CGPA
              </span>
            </div>
            <div className="p-3 rounded-[12px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
              <span className="block text-[11px] text-[#59645E] dark:text-[#95A59C]">Min Passing Grade</span>
              <span className="text-sm font-semibold font-mono text-[#16201B] dark:text-[#E9EFEA]">
                <AnimatedNumber value={grading?.minPassingGradePoint ?? 4.0} /> (Grade P)
              </span>
            </div>
            <div className="p-3 rounded-[12px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
              <span className="block text-[11px] text-[#59645E] dark:text-[#95A59C]">Passing Marks Cutoff</span>
              <span className="text-sm font-semibold font-mono text-[#16201B] dark:text-[#E9EFEA]">
                <AnimatedNumber value={`${grading?.passingMarksThreshold ?? 40.0}%`} />
              </span>
            </div>
            <div className="p-3 rounded-[12px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
              <span className="block text-[11px] text-[#59645E] dark:text-[#95A59C]">F-Grade Denominator</span>
              <span className="text-sm font-semibold font-mono text-[#16201B] dark:text-[#E9EFEA]">
                {grading?.includeFailInGpa ? "0 Pts (Counted)" : "Excluded"}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Configurable Attendance & Debarment Policy */}
      <Card className="card-olvara overflow-hidden">
        <CardHeader className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] pb-4 bg-[#F3F5F1]/60 dark:bg-[#121E1A]/60">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#255446] dark:text-emerald-400" />
              <div>
                <CardTitle className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                  Attendance Requirements & Debarment Thresholds
                </CardTitle>
                <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C]">
                  Institutional attendance boundaries governing examination eligibility and condonation
                </CardDescription>
              </div>
            </div>
            <Badge variant="warning" className="text-[10px] font-mono self-start sm:self-auto">
              PROVISIONAL BENCHMARK (75.0%)
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-5 space-y-5">
          <div className="p-3 bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[12px] text-xs text-[#59645E] dark:text-[#95A59C] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#FF9100] mt-0.5 flex-shrink-0" />
            <p className="leading-relaxed">
              <strong className="text-[#16201B] dark:text-[#E9EFEA]">Policy Provenance Notice:</strong> The standard 75.0% attendance cutoff and 65.0% condonation limits are currently active as an <em>unverified provisional simulation benchmark</em>. They reflect tentative demo benchmarks and have not been confirmed as statutory or university-approved policies for MIT-ADT.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Standard Minimum Attendance (%)
              </label>
              <Input
                type="number"
                step="0.5"
                min="50"
                max="100"
                value={minAttendanceRate}
                onChange={(e) => setMinAttendanceRate(parseFloat(e.target.value) || 0)}
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-1 block">
                Provisional benchmark: 75.0% (Unratified baseline)
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Debarment Cutoff Threshold (%)
              </label>
              <Input
                type="number"
                step="0.5"
                min="40"
                max="95"
                value={debarmentThreshold}
                onChange={(e) => setDebarmentThreshold(parseFloat(e.target.value) || 0)}
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-1 block">
                Provisional examination debarment cutoff: 75.0% (Unverified baseline)
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Critical Alert Threshold (%)
              </label>
              <Input
                type="number"
                step="0.5"
                min="30"
                max="90"
                value={criticalAttendanceRate}
                onChange={(e) => setCriticalAttendanceRate(parseFloat(e.target.value) || 0)}
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-1 block">
                Triggers immediate academic counselor alert
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
            <div className="flex items-center justify-between p-3.5 rounded-[12px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
              <div className="space-y-0.5">
                <span className="text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] block">Medical / Exceptional Condonation</span>
                <span className="text-[11px] text-[#59645E] dark:text-[#95A59C] block">
                  Permit HOD approval for certified medical leaves
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={condonationAllowed}
                  onChange={(e) => setCondonationAllowed(e.target.checked)}
                  disabled={!canModifySettings || isSaving}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-slate-300 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#255446]"></div>
              </label>
            </div>

            {condonationAllowed && (
              <div className="p-3.5 rounded-[12px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                  Condonation Minimum Rate (%)
                </label>
                <Input
                  type="number"
                  step="0.5"
                  min="40"
                  max="75"
                  value={condonationMinRate}
                  onChange={(e) => setCondonationMinRate(parseFloat(e.target.value) || 0)}
                  disabled={!canModifySettings || isSaving}
                  className="text-xs font-mono rounded-[10px]"
                />
                <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-1 block">
                  Provisional simulation rule: 65.0% with certified medical sanction
                </span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Configurable Backlog & Academic Standing Policy */}
      <Card className="card-olvara overflow-hidden">
        <CardHeader className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] pb-4 bg-[#F3F5F1]/60 dark:bg-[#121E1A]/60">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#FF9100]" />
            <div>
              <CardTitle className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                Active Backlog & Academic Standing Rules
              </CardTitle>
              <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C]">
                Governs course failure accumulation and progression criteria under University Ordinances
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Warning Threshold (Active Backlogs)
              </label>
              <Input
                type="number"
                min="0"
                max="5"
                value={maxActiveBacklogsWarning}
                onChange={(e) => setMaxActiveBacklogsWarning(parseInt(e.target.value, 10) || 0)}
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-1 block">
                Backlogs &gt;= this count trigger Academic Warning
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Probation Threshold (Active Backlogs)
              </label>
              <Input
                type="number"
                min="1"
                max="10"
                value={maxActiveBacklogsProbation}
                onChange={(e) => setMaxActiveBacklogsProbation(parseInt(e.target.value, 10) || 0)}
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-1 block">
                Backlogs &gt;= this count trigger Academic Probation
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Max Re-Exam Attempts Allowed
              </label>
              <Input
                type="number"
                min="1"
                max="6"
                value={maxReExamAttempts}
                onChange={(e) => setMaxReExamAttempts(parseInt(e.target.value, 10) || 0)}
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-1 block">
                Maximum supplementary examination chances per course
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      {canModifySettings && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-[#59645E] dark:text-[#95A59C]">
            Modifications will be logged in institutional audit records (`SYSTEM_CONFIG_CHANGED`).
          </p>
          <Button
            type="submit"
            disabled={isSaving}
            className="btn-pill-primary px-6 gap-2 text-xs font-semibold shadow-sm"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Saving Policy...
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 text-[#FF9100]" />
                Save Institutional Policies
              </>
            )}
          </Button>
        </div>
      )}
    </form>
  );
}
