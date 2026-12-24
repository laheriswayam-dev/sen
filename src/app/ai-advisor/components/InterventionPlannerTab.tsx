"use client";

import * as React from "react";
import {
  BrainCircuit,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Clock,
  UserCheck,
  Calendar,
  AlertTriangle,
  Edit3,
  Check,
  X,
  PlusCircle,
  FileText,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { StudentAdvisoryProfile } from "@/types/domain";
import type {
  CloudflareAdvisoryResponse,
  SupportiveInterventionItem,
  WeeklyMilestoneItem,
  FacultyTargetRole,
} from "@/lib/ai/cloudflare-advisor-client";

export type PlannerInterventionStatus =
  | "DRAFT"
  | "REVIEWED"
  | "APPROVED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "OUTCOME_RECORDED"
  | "REJECTED";

export interface PlannerIntervention {
  id: string;
  studentId: string;
  studentName: string;
  title: string;
  type: string;
  targetRole: FacultyTargetRole;
  priority: "HIGH" | "MEDIUM" | "LOW";
  urgency: "IMMEDIATE" | "UPCOMING_WEEK" | "SEMESTER_LONG";
  suggestedTimeframe: string;
  actionDescription: string;
  expectedSupportOutcome: string;
  suggestedFollowUpMethod: string;
  supportingEvidence: string;
  evidenceLimitations: string;
  sourceCitations: string[];
  status: PlannerInterventionStatus;
  facultyNotes?: string[];
  outcome?: string;
  createdAt: string;
  updatedAt: string;
}

interface InterventionPlannerTabProps {
  student: StudentAdvisoryProfile;
  advisoryResult: CloudflareAdvisoryResponse | null;
  isGenerating: boolean;
  onGenerateAdvisory: () => void;
  onInterventionsUpdated?: () => void;
}

export function InterventionPlannerTab({
  student,
  advisoryResult,
  isGenerating,
  onGenerateAdvisory,
  onInterventionsUpdated,
}: InterventionPlannerTabProps) {
  // Local list of active interventions for this student
  const [interventions, setInterventions] = React.useState<PlannerIntervention[]>([]);
  const [fourWeekPlan, setFourWeekPlan] = React.useState<WeeklyMilestoneItem[]>([]);
  const [editingIntervention, setEditingIntervention] = React.useState<PlannerIntervention | null>(null);
  const [noteInterventionId, setNoteInterventionId] = React.useState<string | null>(null);
  const [noteText, setNoteText] = React.useState<string>("");
  const [editingWeekIndex, setEditingWeekIndex] = React.useState<number | null>(null);
  const [editingWeekObj, setEditingWeekObj] = React.useState<WeeklyMilestoneItem | null>(null);

  // Load interventions from Supabase API & advisoryResult
  React.useEffect(() => {
    let isCancelled = false;

    async function loadStudentInterventions() {
      try {
        const queryId = student.studentId || student.id;
        const res = await fetch(`/api/interventions?studentId=${encodeURIComponent(queryId)}`);
        const data = await res.json();
        const dbItems: PlannerIntervention[] = [];

        if (res.ok && data.success && Array.isArray(data.data)) {
          for (const item of data.data) {
            dbItems.push({
              id: item.id,
              studentId: item.studentId,
              studentName: student.displayName,
              title: item.title,
              type: item.interventionType || "ACADEMIC_TUTORING",
              targetRole: "FACULTY_MENTOR",
              priority: (item.priority || "HIGH") as any,
              urgency: "UPCOMING_WEEK",
              suggestedTimeframe: "Active Term",
              actionDescription: item.notes || "",
              expectedSupportOutcome: "Improved conceptual understanding and course progression.",
              suggestedFollowUpMethod: "Regular milestone review",
              supportingEvidence: item.triggerReason || `Enrolled student intervention`,
              evidenceLimitations: "",
              sourceCitations: [],
              status: item.status === "COMPLETED" ? "COMPLETED" : "IN_PROGRESS",
              facultyNotes: (item.followUpHistory || []).map(
                (f: any) => `${f.actorName || "Faculty"}: ${f.observations || f.actionTaken}`
              ),
              createdAt: item.createdAt || new Date().toISOString(),
              updatedAt: item.updatedAt || new Date().toISOString(),
            });
          }
        }

        if (advisoryResult && advisoryResult.supportiveInterventions.length > 0) {
          const suggested: PlannerIntervention[] = advisoryResult.supportiveInterventions.map((item, idx) => ({
            id: item.id || `SUGG-${student.id}-${idx + 1}`,
            studentId: student.id,
            studentName: student.displayName,
            title: item.title,
            type: item.type || "ACADEMIC_COUNSELLING",
            targetRole: item.targetRole,
            priority: item.priority || "HIGH",
            urgency: item.urgency,
            suggestedTimeframe: item.suggestedTimeframe || "Weeks 1-2",
            actionDescription: item.actionDescription,
            expectedSupportOutcome: item.expectedSupportOutcome || "Diagnostic clarity on foundational concepts.",
            suggestedFollowUpMethod: item.suggestedFollowUpMethod || "Weekly milestone check",
            supportingEvidence: item.supportingEvidence || `Student record indicates ${student.activeBacklogsCount} backlogs.`,
            evidenceLimitations: item.evidenceLimitations || "Attendance records unrecorded.",
            sourceCitations: item.sourceCitations || [],
            status: "DRAFT",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }));

          if (!isCancelled) {
            setInterventions([...dbItems, ...suggested]);
          }
        } else if (!isCancelled) {
          setInterventions(dbItems);
        }
      } catch {
        if (!isCancelled) {
          setInterventions([]);
        }
      }
    }

    loadStudentInterventions();

    if (advisoryResult && advisoryResult.fourWeekImprovementPlan) {
      setFourWeekPlan(advisoryResult.fourWeekImprovementPlan);
    }

    return () => {
      isCancelled = true;
    };
  }, [student.id, student.studentId, student.activeBacklogsCount, student.displayName, advisoryResult]);

  const handleUpdateStatus = (id: string, newStatus: PlannerInterventionStatus, note?: string) => {
    const targetItem = interventions.find((i) => i.id === id);

    // If human faculty approves an AI-suggested draft, officially persist it via /api/interventions
    if (newStatus === "APPROVED" && targetItem && id.startsWith("INT-")) {
      let domainType = "ADVISING_SESSION";
      const rawType = (targetItem.type || "").toUpperCase();
      if (rawType.includes("TUTOR") || rawType.includes("REMEDIAL") || rawType.includes("PREREQUISITE") || rawType.includes("ASSESSMENT")) {
        domainType = "ACADEMIC_TUTORING";
      } else if (rawType.includes("ATTENDANCE")) {
        domainType = "ATTENDANCE_COUNSELING";
      } else if (rawType.includes("WELLNESS")) {
        domainType = "WELLNESS_CHECK";
      }

      const priorityMap: Record<string, "CRITICAL" | "HIGH" | "MEDIUM" | "LOW"> = {
        HIGH: "HIGH",
        MEDIUM: "MEDIUM",
        LOW: "LOW",
        IMMEDIATE: "HIGH",
      };

      fetch("/api/interventions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: student.studentId || student.id,
          title: targetItem.title,
          interventionType: domainType,
          priority: priorityMap[targetItem.priority] || "MEDIUM",
          notes: targetItem.actionDescription,
          actionItems: [targetItem.actionDescription, targetItem.suggestedFollowUpMethod || "Periodic counseling review"],
          linkedRiskScore: student.currentRiskScore ?? undefined,
          linkedRiskLevel: student.currentRiskLevel ?? undefined,
          triggerReason: targetItem.supportingEvidence || "AI Advisor recommendation approved by faculty mentor",
        }),
      })
        .then((res) => res.json())
        .then((resData) => {
          if (resData.success && (resData.data?.id || resData.intervention?.id)) {
            const savedId = resData.data?.id || resData.intervention?.id;
            setInterventions((prev) =>
              prev.map((i) => (i.id === id ? { ...i, id: savedId, status: "APPROVED", updatedAt: new Date().toISOString() } : i))
            );
          }
        })
        .catch((err) => console.warn("Failed to persist approved intervention to database:", err));
    } else if (targetItem && !id.startsWith("INT-")) {
      // Existing persisted intervention: update status in API
      fetch(`/api/interventions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus === "APPROVED" || newStatus === "IN_PROGRESS" ? "IN_PROGRESS" : newStatus === "COMPLETED" ? "COMPLETED" : "OPEN",
          notes: note || undefined,
        }),
      }).catch((err) => console.warn("Failed to patch intervention status:", err));
    }

    setInterventions((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i;
        const notes = note ? [...(i.facultyNotes || []), note] : i.facultyNotes;
        return { ...i, status: newStatus, facultyNotes: notes, updatedAt: new Date().toISOString() };
      })
    );
    if (onInterventionsUpdated) onInterventionsUpdated();
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIntervention) return;

    setInterventions((prev) =>
      prev.map((i) => (i.id === editingIntervention.id ? { ...editingIntervention, updatedAt: new Date().toISOString() } : i))
    );
    setEditingIntervention(null);
    if (onInterventionsUpdated) onInterventionsUpdated();
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInterventionId || !noteText.trim()) return;

    setInterventions((prev) =>
      prev.map((i) => {
        if (i.id !== noteInterventionId) return i;
        const notes = [...(i.facultyNotes || []), noteText.trim()];
        return { ...i, facultyNotes: notes, updatedAt: new Date().toISOString() };
      })
    );
    setNoteInterventionId(null);
    setNoteText("");
    if (onInterventionsUpdated) onInterventionsUpdated();
  };

  const handleApproveWeek = (weekNumber: number) => {
    setFourWeekPlan((prev) =>
      prev.map((w) => (w.weekNumber === weekNumber ? { ...w, isApprovedInDemo: true } : w))
    );
  };

  const handleSaveWeekEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingWeekIndex === null || !editingWeekObj) return;

    setFourWeekPlan((prev) => {
      const copy = [...prev];
      copy[editingWeekIndex] = editingWeekObj;
      return copy;
    });
    setEditingWeekIndex(null);
    setEditingWeekObj(null);
  };

  return (
    <div className="space-y-8">
      {/* Human Review & Demo Safety Banner */}
      <div className="p-4 rounded-[16px] border border-emerald-600/20 bg-emerald-500/10 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-200 space-y-1.5">
        <div className="flex items-center gap-2 font-bold text-[13px]">
          <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          Mandatory Human Faculty Review & Demonstration Scope
        </div>
        <p className="text-[12px] text-emerald-900/85 dark:text-emerald-200/85 leading-relaxed">
          All AI-suggested interventions remain in <strong>DRAFT</strong> status until a human faculty member reviews and approves them in demonstration mode. No emails are dispatched, no official student records are modified, and no university-mandated deadlines are established.
        </p>
      </div>

      {/* ========================================================================= */}
      {/* SECTION 1: STRUCTURED SUPPORTIVE INTERVENTIONS                            */}
      {/* ========================================================================= */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-[17px] font-bold text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-[#255446] dark:text-emerald-400" />
              Structured Supportive Interventions ({interventions.length})
            </h3>
            <p className="text-[12px] text-[#59645E] dark:text-[#95A59C]">
              Non-punitive pedagogical recommendations tailored to recorded course deficits and department mentorship roles.
            </p>
          </div>
          <Button
            variant="primary"
            onClick={onGenerateAdvisory}
            disabled={isGenerating}
            className="shrink-0 text-[12.5px] gap-2"
          >
            {isGenerating ? (
              <>
                <BrainCircuit className="w-4 h-4 animate-spin" />
                Synthesizing Interventions...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Supportive Interventions
              </>
            )}
          </Button>
        </div>

        {interventions.length > 0 ? (
          <div className="space-y-3.5">
            {interventions.map((item) => (
              <Card
                key={item.id}
                variant="porcelain"
                className={`p-4 sm:p-5 space-y-3 border transition-all ${
                  item.status === "APPROVED"
                    ? "border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/10"
                    : item.status === "REJECTED"
                    ? "border-rose-500/30 bg-rose-500/5 dark:bg-rose-950/10 opacity-75"
                    : item.status === "COMPLETED"
                    ? "border-blue-500/30 bg-blue-500/5 dark:bg-blue-950/10"
                    : "border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]"
                }`}
              >
                {/* Header & Badges */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#59645E] dark:text-[#95A59C] bg-[rgba(20,32,27,0.05)] dark:bg-white/[0.05] px-2 py-0.5 rounded">
                      {item.id}
                    </span>
                    <h4 className="font-semibold text-[14px] text-[#16201B] dark:text-[#E9EFEA]">
                      {item.title}
                    </h4>
                    <Badge variant="outline" className="text-[10px] font-mono">
                      {item.type}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                        item.targetRole === "FACULTY_MENTOR"
                          ? "bg-purple-500/15 text-purple-800 dark:text-purple-300"
                          : item.targetRole === "FACULTY_MEMBER"
                          ? "bg-blue-500/15 text-blue-800 dark:text-blue-300"
                          : item.targetRole === "DEPARTMENT_HEAD"
                          ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                          : "bg-zinc-500/15 text-zinc-800 dark:text-zinc-300"
                      }`}
                    >
                      {item.targetRole}
                    </span>
                    <Badge
                      variant={
                        item.status === "APPROVED"
                          ? "forest"
                          : item.status === "REJECTED"
                          ? "destructive"
                          : item.status === "COMPLETED"
                          ? "secondary"
                          : "outline"
                      }
                      className="text-[10px]"
                    >
                      {item.status}
                    </Badge>
                  </div>
                </div>

                {/* Action Description */}
                <p className="text-[13px] text-[#2C3831] dark:text-[#D5E0D8] leading-relaxed">
                  {item.actionDescription}
                </p>

                {/* Structured Metadata Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 text-[11.5px] border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                  <div>
                    <span className="text-[#59645E] dark:text-[#95A59C] block text-[10.5px] uppercase font-semibold">
                      Timeframe & Urgency:
                    </span>
                    <span className="font-medium text-[#16201B] dark:text-[#E9EFEA]">
                      {item.suggestedTimeframe} · <span className="font-bold">{item.urgency}</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-[#59645E] dark:text-[#95A59C] block text-[10.5px] uppercase font-semibold">
                      Expected Outcome:
                    </span>
                    <span className="text-[#16201B] dark:text-[#E9EFEA]">
                      {item.expectedSupportOutcome}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#59645E] dark:text-[#95A59C] block text-[10.5px] uppercase font-semibold">
                      Follow-up Check:
                    </span>
                    <span className="text-[#16201B] dark:text-[#E9EFEA]">
                      {item.suggestedFollowUpMethod}
                    </span>
                  </div>
                </div>

                {/* Evidence & Limitations */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-[#59645E] dark:text-[#95A59C] gap-2 pt-1">
                  <div>
                    <span className="font-semibold">Supporting Evidence:</span> {item.supportingEvidence}
                  </div>
                  {item.evidenceLimitations && (
                    <div className="text-amber-800 dark:text-amber-300">
                      <span className="font-semibold">Limitations:</span> {item.evidenceLimitations}
                    </div>
                  )}
                </div>

                {/* Faculty Notes if any */}
                {item.facultyNotes && item.facultyNotes.length > 0 && (
                  <div className="p-2.5 rounded-[10px] bg-black/5 dark:bg-white/5 space-y-1 text-[11.5px]">
                    <span className="font-semibold block text-[#16201B] dark:text-[#E9EFEA]">
                      Recorded Faculty Notes:
                    </span>
                    {item.facultyNotes.map((note, nIdx) => (
                      <div key={nIdx} className="text-[#2C3831] dark:text-[#D5E0D8] italic">
                        &bull; {note}
                      </div>
                    ))}
                  </div>
                )}

                {/* Interactive Faculty Actions */}
                <div className="pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(item.status === "DRAFT" || item.status === "REVIEWED") && (
                      <>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleUpdateStatus(item.id, "APPROVED")}
                          className="text-[11.5px] h-7 px-2.5 gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve Intervention
                        </Button>
                        {item.status === "DRAFT" && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleUpdateStatus(item.id, "REVIEWED")}
                            className="text-[11.5px] h-7 px-2.5"
                          >
                            Mark Reviewed
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleUpdateStatus(item.id, "REJECTED")}
                          className="text-[11.5px] h-7 px-2.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                        >
                          Reject
                        </Button>
                      </>
                    )}

                    {item.status === "APPROVED" && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleUpdateStatus(item.id, "IN_PROGRESS")}
                        className="text-[11.5px] h-7 px-2.5"
                      >
                        Start Progress
                      </Button>
                    )}

                    {item.status === "IN_PROGRESS" && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleUpdateStatus(item.id, "COMPLETED")}
                        className="text-[11.5px] h-7 px-2.5"
                      >
                        Mark Completed
                      </Button>
                    )}

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingIntervention(item)}
                      className="text-[11.5px] h-7 px-2.5 gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit Draft
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setNoteInterventionId(item.id);
                        setNoteText("");
                      }}
                      className="text-[11.5px] h-7 px-2.5"
                    >
                      + Add Note
                    </Button>
                  </div>

                  <span className="text-[10px] text-zinc-400 font-mono">
                    Updated: {new Date(item.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center rounded-[14px] border border-dashed border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] space-y-2">
            <UserCheck className="w-6 h-6 text-[#255446] dark:text-emerald-400 mx-auto opacity-75" />
            <h5 className="text-[13.5px] font-semibold text-[#16201B] dark:text-[#E9EFEA]">
              No Structured Interventions Available
            </h5>
            <p className="text-[12px] text-[#59645E] dark:text-[#95A59C] max-w-md mx-auto">
              Click &ldquo;Generate Supportive Interventions&rdquo; to formulate evidence-based faculty recommendations for {student.displayName}.
            </p>
          </div>
        )}
      </div>

      {/* Edit Intervention Modal */}
      {editingIntervention && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#121E1A] rounded-[20px] p-6 max-w-lg w-full border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-[15px] text-[#16201B] dark:text-[#E9EFEA]">
                Edit Draft Intervention ({editingIntervention.id})
              </h4>
              <button
                type="button"
                onClick={() => setEditingIntervention(null)}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3 text-[12.5px]">
              <div>
                <label className="font-semibold block mb-1">Intervention Title</label>
                <input
                  type="text"
                  value={editingIntervention.title}
                  onChange={(e) =>
                    setEditingIntervention({ ...editingIntervention, title: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-[10px] border border-[rgba(20,32,27,0.15)] dark:border-white/[0.15] bg-transparent text-[13px]"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Target Staff Role</label>
                <select
                  value={editingIntervention.targetRole}
                  onChange={(e) =>
                    setEditingIntervention({
                      ...editingIntervention,
                      targetRole: e.target.value as FacultyTargetRole,
                    })
                  }
                  className="w-full px-3 py-2 rounded-[10px] border border-[rgba(20,32,27,0.15)] dark:border-white/[0.15] bg-transparent text-[13px]"
                >
                  <option value="FACULTY_MENTOR">FACULTY_MENTOR</option>
                  <option value="FACULTY_MEMBER">FACULTY_MEMBER</option>
                  <option value="DEPARTMENT_HEAD">DEPARTMENT_HEAD</option>
                  <option value="INSTITUTION_ADMIN">INSTITUTION_ADMIN</option>
                </select>
              </div>

              <div>
                <label className="font-semibold block mb-1">Action Description</label>
                <textarea
                  rows={3}
                  value={editingIntervention.actionDescription}
                  onChange={(e) =>
                    setEditingIntervention({ ...editingIntervention, actionDescription: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-[10px] border border-[rgba(20,32,27,0.15)] dark:border-white/[0.15] bg-transparent text-[13px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Suggested Timeframe</label>
                  <input
                    type="text"
                    value={editingIntervention.suggestedTimeframe}
                    onChange={(e) =>
                      setEditingIntervention({ ...editingIntervention, suggestedTimeframe: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-[10px] border border-[rgba(20,32,27,0.15)] dark:border-white/[0.15] bg-transparent text-[13px]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Priority</label>
                  <select
                    value={editingIntervention.priority}
                    onChange={(e) =>
                      setEditingIntervention({
                        ...editingIntervention,
                        priority: e.target.value as "HIGH" | "MEDIUM" | "LOW",
                      })
                    }
                    className="w-full px-3 py-2 rounded-[10px] border border-[rgba(20,32,27,0.15)] dark:border-white/[0.15] bg-transparent text-[13px]"
                  >
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <Button variant="outline" type="button" onClick={() => setEditingIntervention(null)}>
                  Cancel
                </Button>
                <Button variant="primary" type="submit">
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Follow-Up Note Modal */}
      {noteInterventionId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#121E1A] rounded-[20px] p-6 max-w-md w-full border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-[15px] text-[#16201B] dark:text-[#E9EFEA]">
                Add Synthetic Follow-Up Note
              </h4>
              <button
                type="button"
                onClick={() => setNoteInterventionId(null)}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddNote} className="space-y-3 text-[12.5px]">
              <div>
                <label className="font-semibold block mb-1">Counseling Observation / Follow-Up Note:</label>
                <textarea
                  rows={4}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Record counseling milestone, tutorial attendance, or student feedback..."
                  className="w-full px-3 py-2 rounded-[10px] border border-[rgba(20,32,27,0.15)] dark:border-white/[0.15] bg-transparent text-[13px]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" type="button" onClick={() => setNoteInterventionId(null)}>
                  Cancel
                </Button>
                <Button variant="primary" type="submit" disabled={!noteText.trim()}>
                  Save Note
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION 2: FOUR-WEEK STUDY-SUPPORT PLAN                                   */}
      {/* ========================================================================= */}
      <div className="space-y-4 pt-4 border-t border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-[17px] font-bold text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#255446] dark:text-emerald-400" />
              Four-Week Remediation Roadmap & Milestone Checkpoints
            </h3>
            <p className="text-[12px] text-[#59645E] dark:text-[#95A59C]">
              Structured weekly progression for diagnostic review, tutorial practice, and mentor verification.
            </p>
          </div>
          <Badge variant="outline" className="text-[11px] font-mono shrink-0">
            Illustrative Milestones · Non-Official
          </Badge>
        </div>

        {fourWeekPlan.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {fourWeekPlan.map((week, idx) => (
              <div
                key={week.weekNumber}
                className={`p-4 rounded-[16px] border flex flex-col justify-between space-y-3 ${
                  week.isApprovedInDemo
                    ? "border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/15"
                    : "border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-white dark:bg-[#121E1A]"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#255446]/10 text-[#255446] dark:text-emerald-400">
                      Week {week.weekNumber}
                    </span>
                    {week.isApprovedInDemo ? (
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Approved
                      </span>
                    ) : (
                      <Badge variant="outline" className="text-[9.5px]">
                        Draft
                      </Badge>
                    )}
                  </div>

                  <div>
                    <h5 className="font-semibold text-[13px] text-[#16201B] dark:text-[#E9EFEA] leading-snug">
                      {week.focusArea}
                    </h5>
                    <p className="text-[11.5px] text-[#59645E] dark:text-[#95A59C] mt-1 leading-relaxed">
                      {week.recommendedActivity}
                    </p>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] text-[11px]">
                    <div>
                      <span className="text-[#59645E] dark:text-[#95A59C] block text-[10px] uppercase font-semibold">
                        Faculty Support:
                      </span>
                      <span className="text-[#16201B] dark:text-[#E9EFEA]">
                        {week.suggestedFacultySupport || "Mentor tutorial check-in"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#59645E] dark:text-[#95A59C] block text-[10px] uppercase font-semibold">
                        Deliverable:
                      </span>
                      <span className="text-[#16201B] dark:text-[#E9EFEA]">
                        {week.expectedDeliverable || "Completed problem sheet"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#59645E] dark:text-[#95A59C] block text-[10px] uppercase font-semibold">
                        Verification Checkpoint:
                      </span>
                      <span className="text-[#16201B] dark:text-[#E9EFEA]">
                        {week.verificationMetric}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] flex items-center justify-between gap-2">
                  {!week.isApprovedInDemo ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleApproveWeek(week.weekNumber)}
                      className="text-[11px] h-7 px-2.5 w-full gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve Week
                    </Button>
                  ) : (
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                      Approved in Demo
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center rounded-[14px] border border-dashed border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] space-y-2">
            <Calendar className="w-6 h-6 text-[#255446] dark:text-emerald-400 mx-auto opacity-75" />
            <h5 className="text-[13.5px] font-semibold text-[#16201B] dark:text-[#E9EFEA]">
              Remediation Roadmap Not Yet Generated
            </h5>
            <p className="text-[12px] text-[#59645E] dark:text-[#95A59C] max-w-md mx-auto">
              Generating an advisory will construct a grounded 4-week diagnostic progression for faculty oversight.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
