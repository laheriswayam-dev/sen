"use client";

import * as React from "react";
import {
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Save,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";

interface ThresholdsConfigTabProps {
  canModifySettings: boolean;
}

interface RiskThresholdsForm {
  minAttendanceRate: number;
  criticalAttendanceRate: number;
  attendanceWatchRate: number;
  midtermPassMark: number;
  minAssignmentCompletionRate: number;
  criticalAssignmentCompletionRate: number;
  assignmentWatchRate: number;
  minCgpaWarning: number;
  criticalCgpa: number;
  cgpaWatch: number;
}

const DEFAULT_FORM_STATE: RiskThresholdsForm = {
  minAttendanceRate: 75.0,
  criticalAttendanceRate: 70.0,
  attendanceWatchRate: 80.0,
  midtermPassMark: 50.0,
  minAssignmentCompletionRate: 75.0,
  criticalAssignmentCompletionRate: 60.0,
  assignmentWatchRate: 85.0,
  minCgpaWarning: 6.25,
  criticalCgpa: 5.0,
  cgpaWatch: 7.0,
};

export function ThresholdsConfigTab({ canModifySettings }: ThresholdsConfigTabProps) {
  const [formState, setFormState] = React.useState<RiskThresholdsForm>(DEFAULT_FORM_STATE);
  const [recalculateOnSave, setRecalculateOnSave] = React.useState(true);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = React.useState<string | null>(null);
  const [saveErrorMsg, setSaveErrorMsg] = React.useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = React.useState<string | null>(null);

  const fetchThresholds = React.useCallback(async () => {
    setIsLoading(true);
    setSaveErrorMsg(null);
    try {
      const res = await fetch("/api/institution/thresholds");
      if (res.ok) {
        const data = await res.json();
        if (data.riskThresholds) {
          setFormState({
            minAttendanceRate: data.riskThresholds.minAttendanceRate ?? 75.0,
            criticalAttendanceRate: data.riskThresholds.criticalAttendanceRate ?? 70.0,
            attendanceWatchRate: data.riskThresholds.attendanceWatchRate ?? 80.0,
            midtermPassMark: data.riskThresholds.midtermPassMark ?? 50.0,
            minAssignmentCompletionRate: data.riskThresholds.minAssignmentCompletionRate ?? 75.0,
            criticalAssignmentCompletionRate: data.riskThresholds.criticalAssignmentCompletionRate ?? 60.0,
            assignmentWatchRate: data.riskThresholds.assignmentWatchRate ?? 85.0,
            minCgpaWarning: data.riskThresholds.minCgpaWarning ?? 6.25,
            criticalCgpa: data.riskThresholds.criticalCgpa ?? 5.0,
            cgpaWatch: data.riskThresholds.cgpaWatch ?? 7.0,
          });
        }
        if (data.updatedAt) {
          setLastUpdated(new Date(data.updatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }));
        }
      }
    } catch {
      // Keep defaults
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchThresholds();
  }, [fetchThresholds]);

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canModifySettings) return;

    if (formState.criticalAttendanceRate > formState.minAttendanceRate) {
      setSaveErrorMsg("Critical attendance threshold cannot be higher than standard minimum attendance.");
      return;
    }
    if (formState.criticalAssignmentCompletionRate > formState.minAssignmentCompletionRate) {
      setSaveErrorMsg("Critical assignment threshold cannot be higher than minimum assignment completion.");
      return;
    }
    if (formState.criticalCgpa > formState.minCgpaWarning) {
      setSaveErrorMsg("Critical CGPA threshold cannot be higher than warning CGPA.");
      return;
    }

    setIsSaving(true);
    setSaveSuccessMsg(null);
    setSaveErrorMsg(null);

    try {
      const res = await fetch("/api/institution/thresholds", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formState,
          applyRecalculation: recalculateOnSave,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSaveErrorMsg(data.message || data.error || "Failed to update institutional thresholds.");
        return;
      }

      setSaveSuccessMsg(
        data.message ||
          `Thresholds updated. ${data.studentsRecalculated ?? 0} active students re-evaluated (${data.summary?.critical ?? 0} Critical, ${data.summary?.moderate ?? 0} Moderate, ${data.summary?.low ?? 0} Low).`
      );
      setLastUpdated(new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }));
    } catch (err: any) {
      setSaveErrorMsg(err?.message || "Network error while saving risk thresholds.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center text-xs text-[#59645E] dark:text-[#95A59C] gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#255446] dark:text-emerald-400" />
        <span>Loading dynamic risk thresholds...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSaveThresholds} className="space-y-6">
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

      {/* Threshold Panels Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Attendance Pillar Controls */}
        <Card className="card-olvara overflow-hidden">
          <CardHeader className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] pb-3.5 bg-[#F3F5F1]/60 dark:bg-[#121E1A]/60">
            <CardTitle className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#255446] dark:bg-emerald-400" />
              Attendance Risk Cutoffs
            </CardTitle>
            <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C]">
              Dynamic heuristic triggers for course attendance rates
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Standard Minimum (%)
              </label>
              <Input
                type="number"
                step="0.5"
                min="40"
                max="100"
                value={formState.minAttendanceRate}
                onChange={(e) =>
                  setFormState({ ...formState, minAttendanceRate: parseFloat(e.target.value) || 0 })
                }
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-0.5 block">
                Default: 75.0% (Provisional benchmark — Unverified)
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Critical Severe Deficit (%)
              </label>
              <Input
                type="number"
                step="0.5"
                min="30"
                max="95"
                value={formState.criticalAttendanceRate}
                onChange={(e) =>
                  setFormState({ ...formState, criticalAttendanceRate: parseFloat(e.target.value) || 0 })
                }
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-0.5 block">
                Default: 70.0% (Triggers High Risk factor)
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Attendance Watch Cutoff (%)
              </label>
              <Input
                type="number"
                step="0.5"
                min="50"
                max="100"
                value={formState.attendanceWatchRate}
                onChange={(e) =>
                  setFormState({ ...formState, attendanceWatchRate: parseFloat(e.target.value) || 0 })
                }
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-0.5 block">
                Default: 80.0% (Early-warning advisory band)
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Academic & Midterm Controls */}
        <Card className="card-olvara overflow-hidden">
          <CardHeader className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] pb-3.5 bg-[#F3F5F1]/60 dark:bg-[#121E1A]/60">
            <CardTitle className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#FF9100]" />
              Academic & CGPA Cutoffs
            </CardTitle>
            <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C]">
              Evaluation points and academic standing boundaries
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Midterm Passing Mark (%)
              </label>
              <Input
                type="number"
                step="1"
                min="20"
                max="75"
                value={formState.midtermPassMark}
                onChange={(e) =>
                  setFormState({ ...formState, midtermPassMark: parseFloat(e.target.value) || 0 })
                }
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-0.5 block">
                Default: 50.0% (Internal Assessment baseline)
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Warning CGPA Boundary
              </label>
              <Input
                type="number"
                step="0.05"
                min="4.0"
                max="9.0"
                value={formState.minCgpaWarning}
                onChange={(e) =>
                  setFormState({ ...formState, minCgpaWarning: parseFloat(e.target.value) || 0 })
                }
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-0.5 block">
                Default: 6.25 (Second Class threshold)
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Critical CGPA (Probation)
              </label>
              <Input
                type="number"
                step="0.05"
                min="3.0"
                max="8.0"
                value={formState.criticalCgpa}
                onChange={(e) =>
                  setFormState({ ...formState, criticalCgpa: parseFloat(e.target.value) || 0 })
                }
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-0.5 block">
                Default: 5.0 (Standard pass class cutoff)
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Continuous Assessment & LMS Controls */}
        <Card className="card-olvara overflow-hidden">
          <CardHeader className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] pb-3.5 bg-[#F3F5F1]/60 dark:bg-[#121E1A]/60">
            <CardTitle className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#15241F] dark:bg-sky-400" />
              Assignment & Engagement
            </CardTitle>
            <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C]">
              Continuous assessment tracking and submission rates
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Standard Warning Minimum (%)
              </label>
              <Input
                type="number"
                step="0.5"
                min="30"
                max="100"
                value={formState.minAssignmentCompletionRate}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    minAssignmentCompletionRate: parseFloat(e.target.value) || 0,
                  })
                }
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-0.5 block">
                Default: 75.0% (Continuous Evaluation target)
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Critical Submission Deficit (%)
              </label>
              <Input
                type="number"
                step="0.5"
                min="20"
                max="90"
                value={formState.criticalAssignmentCompletionRate}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    criticalAssignmentCompletionRate: parseFloat(e.target.value) || 0,
                  })
                }
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-0.5 block">
                Default: 60.0% (Severe engagement deficit)
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Watch Target (%)
              </label>
              <Input
                type="number"
                step="0.5"
                min="50"
                max="100"
                value={formState.assignmentWatchRate}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    assignmentWatchRate: parseFloat(e.target.value) || 0,
                  })
                }
                disabled={!canModifySettings || isSaving}
                className="text-xs font-mono rounded-[10px]"
              />
              <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-0.5 block">
                Default: 85.0% (Optimal engagement goal)
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recalculation Checkbox and Submit Button */}
      {canModifySettings && (
        <Card className="card-olvara p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="recalc-check"
                checked={recalculateOnSave}
                onChange={(e) => setRecalculateOnSave(e.target.checked)}
                disabled={isSaving}
                className="h-4 w-4 rounded-full border-slate-300 dark:border-slate-600 text-[#255446] focus:ring-[#255446]"
              />
              <label htmlFor="recalc-check" className="text-xs text-[#16201B] dark:text-[#E9EFEA] cursor-pointer">
                <span className="font-semibold">Trigger immediate cohort re-evaluation</span>
                <span className="block text-xs text-[#59645E] dark:text-[#95A59C]">
                  Re-evaluates deterministic rule-v2.0 risk scores for all 987 active students upon save.
                </span>
              </label>
            </div>

            <Button
              type="submit"
              disabled={isSaving}
              className="btn-pill-primary px-6 gap-2 text-xs font-semibold shadow-sm flex-shrink-0"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving & Recalculating...
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5 text-[#FF9100]" />
                  Save Dynamic Thresholds
                </>
              )}
            </Button>
          </div>
        </Card>
      )}
    </form>
  );
}
