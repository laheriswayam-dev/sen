"use client";

import * as React from "react";
import {
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Save,
  Clock,
  Layers,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface AcademicTermTabProps {
  canModifySettings: boolean;
}

interface TermInfo {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
}

const DEFAULT_TERMS: TermInfo[] = [
  {
    id: "AY2024_25_ODD",
    name: "Academic Year 2024-25 — Odd Semester (Sem 1, 3, 5, 7)",
    startDate: "2024-07-15",
    endDate: "2024-12-20",
    isCurrent: true,
  },
  {
    id: "AY2024_25_EVEN",
    name: "Academic Year 2024-25 — Even Semester (Sem 2, 4, 6, 8)",
    startDate: "2025-01-06",
    endDate: "2025-05-30",
    isCurrent: false,
  },
  {
    id: "AY2023_24_EVEN",
    name: "Academic Year 2023-24 — Even Semester (Archived)",
    startDate: "2024-01-08",
    endDate: "2024-05-25",
    isCurrent: false,
  },
];

export function AcademicTermTab({ canModifySettings }: AcademicTermTabProps) {
  const [activeTerm, setActiveTerm] = React.useState("AY2024_25_ODD");
  const [availableTerms, setAvailableTerms] = React.useState<TermInfo[]>(DEFAULT_TERMS);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = React.useState<string | null>(null);
  const [saveErrorMsg, setSaveErrorMsg] = React.useState<string | null>(null);

  const fetchTerm = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/institution/term");
      if (res.ok) {
        const data = await res.json();
        if (data.activeTerm?.id) {
          setActiveTerm(data.activeTerm.id);
        }
        if (data.availableTerms && Array.isArray(data.availableTerms)) {
          setAvailableTerms(data.availableTerms);
        }
      }
    } catch {
      // Keep defaults
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchTerm();
  }, [fetchTerm]);

  const handleSaveTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canModifySettings) return;

    setIsSaving(true);
    setSaveSuccessMsg(null);
    setSaveErrorMsg(null);

    try {
      const res = await fetch("/api/institution/term", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ term: activeTerm }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSaveErrorMsg(data.message || data.error || "Failed to update academic term.");
        return;
      }

      setSaveSuccessMsg(data.message || `Active academic term switched to ${activeTerm}.`);
    } catch (err: any) {
      setSaveErrorMsg(err?.message || "Network error while saving academic term.");
    } finally {
      setIsSaving(false);
    }
  };

  const currentTermDetails = availableTerms.find((t) => t.id === activeTerm) || availableTerms[0];

  if (isLoading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center text-xs text-[#59645E] dark:text-[#95A59C] gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#255446] dark:text-emerald-400" />
        <span>Loading academic calendar standards...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSaveTerm} className="space-y-6">
      {/* Success & Error Banners */}
      {saveSuccessMsg && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 rounded-[12px] text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2 shadow-sm animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 flex-shrink-0" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {saveErrorMsg && (
        <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 rounded-[12px] text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2 shadow-sm animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 flex-shrink-0" />
          <span>{saveErrorMsg}</span>
        </div>
      )}

      {/* Active Term Configuration Card */}
      <Card className="card-olvara overflow-hidden">
        <CardHeader className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] pb-4 bg-[#F3F5F1]/60 dark:bg-[#121E1A]/60">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[14px] bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA]">
              <Calendar className="h-4 w-4 text-[#FFCB50]" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                Active Academic Session & Semester Selection
              </CardTitle>
              <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C]">
                Defines the authoritative operational evaluation window for cohort attendance, coursework, and early warnings
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1.5">
                Configured Academic Session (Demonstration Term)
              </label>
              <select
                value={activeTerm}
                onChange={(e) => setActiveTerm(e.target.value)}
                disabled={!canModifySettings || isSaving}
                className="w-full text-xs font-mono rounded-[16px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#EDF0EC] dark:bg-[#121E1A] p-3 text-[#16201B] dark:text-[#E9EFEA] focus:outline-none focus:ring-2 focus:ring-[#255446]/20"
              >
                {availableTerms.map((term) => (
                  <option key={term.id} value={term.id}>
                    {term.name}
                  </option>
                ))}
              </select>
              <span className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1.5 block">
                Configured demonstration session evaluates synthetic cohort records. All early-warning calculations evaluate course attendance within this session.
              </span>
            </div>

            <div className="p-4 rounded-[18px] bg-[#EDF0EC]/60 dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA]">Demonstration Schedule</span>
                <Badge variant="outline" className="text-[10px] text-[#15241F] dark:text-[#E9EFEA] border-[rgba(20,32,27,0.15)] dark:border-white/[0.15] rounded-[12px]">
                  CONFIGURED DEMO TERM
                </Badge>
              </div>
              <p className="text-xs text-[#59645E] dark:text-[#95A59C] font-mono">
                {currentTermDetails?.startDate || "2024-07-15"} &nbsp;➔&nbsp; {currentTermDetails?.endDate || "2024-12-20"}
              </p>
              <p className="text-xs text-[#59645E] dark:text-[#95A59C] pt-1">
                Evaluation Window: Historical AY 2024–25 demonstration calendar. Transition to live operational term requires authoritative MIT-ADT Academic Calendar notification from the Office of the Registrar.
              </p>
            </div>
          </div>

          {/* Academic Timeline Milestone Chips */}
          <div className="pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
            <span className="text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] block mb-3">
              Demonstration Semester Milestones (AY 2024–25 ODD — Provisional Schedule)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-[16px] bg-[#FBFCFA] dark:bg-[#1E312B] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-sm">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] block">Phase 1</span>
                <span className="text-xs font-medium text-[#16201B] dark:text-[#E9EFEA] block mt-0.5">Course Registration</span>
                <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 block mt-1">Completed</span>
              </div>
              <div className="p-3.5 rounded-[16px] bg-[#FBFCFA] dark:bg-[#1E312B] border border-[rgba(20,32,27,0.18)] dark:border-emerald-500/40 shadow-sm">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#D39447] dark:text-amber-400 block">Phase 2 • Current</span>
                <span className="text-xs font-medium text-[#16201B] dark:text-[#E9EFEA] block mt-0.5">Instruction & Midterms</span>
                <span className="text-[11px] font-mono text-[#255446] dark:text-emerald-300 font-semibold block mt-1">Week 12 of 18</span>
              </div>
              <div className="p-3.5 rounded-[16px] bg-[#FBFCFA] dark:bg-[#1E312B] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-sm">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] block">Phase 3</span>
                <span className="text-xs font-medium text-[#16201B] dark:text-[#E9EFEA] block mt-0.5">Debarment Finalization</span>
                <span className="text-[11px] font-mono text-[#59645E] dark:text-[#95A59C] block mt-1">Nov 28, 2024</span>
              </div>
              <div className="p-3.5 rounded-[16px] bg-[#FBFCFA] dark:bg-[#1E312B] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-sm">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] block">Phase 4</span>
                <span className="text-xs font-medium text-[#16201B] dark:text-[#E9EFEA] block mt-0.5">End-Semester Exams</span>
                <span className="text-[11px] font-mono text-[#59645E] dark:text-[#95A59C] block mt-1">Dec 02 - Dec 20</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      {canModifySettings && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-[#59645E] dark:text-[#95A59C]">
            Term switches are audited and update the global header navigation for all faculty members.
          </p>
          <Button
            type="submit"
            disabled={isSaving}
            className="btn-pill-primary px-6 gap-2 text-xs font-semibold shadow-sm"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Updating Session...
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 text-[#FF9100]" />
                Update Active Academic Session
              </>
            )}
          </Button>
        </div>
      )}
    </form>
  );
}
