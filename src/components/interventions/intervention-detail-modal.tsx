"use client";

import * as React from "react";
import {
  X,
  HeartHandshake,
  Calendar,
  Clock,
  User,
  CheckCircle2,
  AlertTriangle,
  Plus,
  ShieldCheck,
  AlertCircle,
  RotateCcw,
  Check,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { useAuth } from "@/contexts/auth-context";
import type { FollowUpEntry } from "@/types";

interface InterventionDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  interventionId: string | null;
  onRefresh: () => void;
}

const formatDisplayDate = (dateStr?: string | Date | null) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export function InterventionDetailModal({
  isOpen,
  onClose,
  interventionId,
  onRefresh,
}: InterventionDetailModalProps) {
  const { user } = useAuth();
  const [intervention, setIntervention] = React.useState<any>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // Status transition state
  const [isUpdatingStatus, setIsUpdatingStatus] = React.useState(false);
  const [showResolveForm, setShowResolveForm] = React.useState(false);
  const [completionNotes, setCompletionNotes] = React.useState("");
  const [finalOutcome, setFinalOutcome] = React.useState<string>("RECOVERED");

  // Reassignment state
  const [showReassignForm, setShowReassignForm] = React.useState(false);
  const [newOwnerEmail, setNewOwnerEmail] = React.useState("");

  // Follow-up state
  const [showAddFollowUp, setShowAddFollowUp] = React.useState(false);
  const [actionTaken, setActionTaken] = React.useState("");
  const [observations, setObservations] = React.useState("");
  const [nextSteps, setNextSteps] = React.useState("");
  const [nextFollowUpDate, setNextFollowUpDate] = React.useState(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [updateStatusTo, setUpdateStatusTo] = React.useState<string>("IN_PROGRESS");
  const [isSubmittingFollowUp, setIsSubmittingFollowUp] = React.useState(false);

  const isFormDirty =
    (showResolveForm && completionNotes.trim().length > 0) ||
    (showAddFollowUp && (actionTaken.trim().length > 0 || observations.trim().length > 0)) ||
    (showReassignForm && newOwnerEmail.trim().length > 0);

  const handleSafeClose = React.useCallback(() => {
    if (isUpdatingStatus || isSubmittingFollowUp) return;
    if (isFormDirty) {
      if (window.confirm("You have unsaved form entries in this case overview. Discard them?")) {
        onClose();
      }
    } else {
      onClose();
    }
  }, [isUpdatingStatus, isSubmittingFollowUp, isFormDirty, onClose]);

  const fetchDetail = React.useCallback(async () => {
    if (!interventionId) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/interventions/${interventionId}`);
      if (res.ok) {
        const data = await res.json();
        setIntervention(data.intervention);
      } else {
        const err = await res.json();
        setErrorMsg(err.message || "Failed to load intervention details.");
      }
    } catch {
      setErrorMsg("Network error loading intervention.");
    } finally {
      setIsLoading(false);
    }
  }, [interventionId]);

  React.useEffect(() => {
    if (isOpen && interventionId) {
      fetchDetail();
    }
  }, [isOpen, interventionId, fetchDetail]);

  React.useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleSafeClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, handleSafeClose]);

  if (!isOpen) return null;

  const handleStatusTransition = async (targetStatus: string, additionalPayload: Record<string, any> = {}) => {
    if (!intervention) return;
    setIsUpdatingStatus(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/interventions/${intervention._id || intervention.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: targetStatus,
          ...additionalPayload,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || data.error || "Status update failed.");
        setIsUpdatingStatus(false);
        return;
      }

      setShowResolveForm(false);
      fetchDetail();
      onRefresh();
    } catch {
      setErrorMsg("Network error updating status.");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleReassignOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOwnerEmail.trim() || !intervention) return;
    setIsUpdatingStatus(true);
    try {
      const res = await fetch(`/api/interventions/${intervention._id || intervention.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignedStaffEmail: newOwnerEmail.trim() }),
      });

      if (res.ok) {
        setShowReassignForm(false);
        setNewOwnerEmail("");
        fetchDetail();
        onRefresh();
      } else {
        const data = await res.json();
        setErrorMsg(data.message || "Reassignment failed.");
      }
    } catch {
      setErrorMsg("Network error reassigning owner.");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleAddFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTaken.trim() || !observations.trim() || !intervention) return;
    setIsSubmittingFollowUp(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/interventions/${intervention._id || intervention.id}/follow-ups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionTaken: actionTaken.trim(),
          observations: observations.trim(),
          nextSteps: nextSteps.trim() || undefined,
          nextFollowUpDate: nextFollowUpDate ? new Date(nextFollowUpDate).toISOString() : undefined,
          updateStatusTo: updateStatusTo || undefined,
        }),
      });

      if (res.ok) {
        setActionTaken("");
        setObservations("");
        setNextSteps("");
        setShowAddFollowUp(false);
        fetchDetail();
        onRefresh();
      } else {
        const data = await res.json();
        setErrorMsg(data.message || "Failed to log follow-up.");
      }
    } catch {
      setErrorMsg("Network error logging follow-up entry.");
    } finally {
      setIsSubmittingFollowUp(false);
    }
  };

  const isOverdue =
    intervention?.dueDate &&
    new Date(intervention.dueDate) < new Date() &&
    intervention.status !== "RESOLVED" &&
    intervention.status !== "COMPLETED" &&
    intervention.status !== "CANCELLED";

  const canReopen =
    (user?.role === "INSTITUTION_ADMIN" || user?.role === "DEPARTMENT_HEAD") &&
    (intervention?.status === "RESOLVED" || intervention?.status === "COMPLETED" || intervention?.status === "CANCELLED");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="intervention-detail-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleSafeClose();
      }}
    >
      <Card className="w-full max-w-3xl bg-[#FBFCFA] dark:bg-[#172621] shadow-[0px_20px_60px_0px_rgba(10,10,12,0.18)] border border-[rgba(20,32,27,0.1)] dark:border-white/[0.08] rounded-[22px] my-8 overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] p-6">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-[10px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[#15241F] dark:text-emerald-300 flex items-center justify-center flex-shrink-0">
              <HeartHandshake className="h-5 w-5 text-[#255446] dark:text-emerald-400" aria-hidden="true" />
            </div>
            <div>
              <CardTitle id="intervention-detail-modal-title" className="text-[19px] font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                {intervention?.title || "Intervention Case Overview"}
              </CardTitle>
              <p className="text-[12px] font-mono text-[#59645E] dark:text-[#95A59C] mt-0.5">
                Case #{intervention?._id?.toString().substring(18) || intervention?.id} • Student:{" "}
                <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">{intervention?.studentId}</span>
                {intervention?.studentName ? ` (${intervention.studentName})` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSafeClose}
            aria-label="Close modal"
            className="rounded-[10px] p-2 text-[#59645E] dark:text-[#95A59C] hover:bg-[#F3F5F1] dark:hover:bg-white/[0.06] hover:text-[#16201B] dark:hover:text-[#E9EFEA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255446] transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </CardHeader>

        <CardContent className="space-y-6 p-6 max-h-[75vh] overflow-y-auto">
          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-[15px] bg-[#FEF2F2] dark:bg-rose-950/40 border border-[#FCA5A5] dark:border-rose-800/50 text-[13px] text-[#991B1B] dark:text-rose-300 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-[#DC2626] dark:text-rose-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isLoading ? (
            <div className="py-16 text-center text-[13px] text-[#59645E] dark:text-[#95A59C]">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto text-[#255446] dark:text-emerald-400 mb-2" aria-hidden="true" />
              <span>Loading intervention record...</span>
            </div>
          ) : intervention ? (
            <>
              {/* Header Status & Metadata Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-[#F3F5F1] dark:bg-[#121E1A] rounded-[15px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[13px]">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] font-semibold block">Status</span>
                  <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`font-mono text-[11px] font-medium px-2.5 py-0.5 rounded-[15px] uppercase border whitespace-nowrap ${
                        intervention.status === "RESOLVED" || intervention.status === "COMPLETED"
                          ? "bg-[rgba(42,115,73,0.08)] dark:bg-emerald-950/40 text-[#2A7349] dark:text-emerald-300 border-[rgba(42,115,73,0.22)] dark:border-emerald-800/50"
                          : intervention.status === "IN_PROGRESS"
                          ? "bg-[rgba(37,84,70,0.12)] dark:bg-emerald-950/30 text-[#255446] dark:text-emerald-300 border-[rgba(37,84,70,0.25)] dark:border-emerald-700/50"
                          : intervention.status === "FOLLOW_UP_REQUIRED"
                          ? "bg-[rgba(143,90,0,0.08)] dark:bg-amber-950/40 text-[#8F5A00] dark:text-amber-300 border-[rgba(143,90,0,0.22)] dark:border-amber-800/50"
                          : intervention.status === "CANCELLED"
                          ? "bg-[rgba(20,32,27,0.05)] dark:bg-white/[0.06] text-[#59645E] dark:text-[#95A59C] border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]"
                          : "bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#16201B] dark:text-[#E9EFEA] border-[rgba(20,32,27,0.08)] dark:border-white/[0.1]"
                      }`}
                    >
                      {intervention.status.replace(/_/g, " ")}
                    </span>
                    {isOverdue && (
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-[7px] bg-[rgba(178,58,42,0.08)] dark:bg-rose-950/40 text-[#B23A2A] dark:text-rose-300 border border-[rgba(178,58,42,0.22)] dark:border-rose-800/50 whitespace-nowrap">
                        OVERDUE
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] font-semibold block">Priority</span>
                  <span
                    className={`mt-1 inline-block font-mono text-[11px] font-medium px-2.5 py-0.5 rounded-[15px] uppercase border whitespace-nowrap ${
                      intervention.priority === "CRITICAL" || intervention.priority === "HIGH"
                        ? "bg-[rgba(178,58,42,0.08)] dark:bg-rose-950/40 text-[#B23A2A] dark:text-rose-300 border-[rgba(178,58,42,0.22)] dark:border-rose-800/50"
                        : intervention.priority === "MEDIUM"
                        ? "bg-[rgba(143,90,0,0.08)] dark:bg-amber-950/40 text-[#8F5A00] dark:text-amber-300 border-[rgba(143,90,0,0.22)] dark:border-amber-800/50"
                        : "bg-[rgba(42,115,73,0.08)] dark:bg-emerald-950/40 text-[#2A7349] dark:text-emerald-300 border-[rgba(42,115,73,0.22)] dark:border-emerald-800/50"
                    }`}
                  >
                    {intervention.priority || "MEDIUM"}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] font-semibold block">Assigned Staff</span>
                  <div className="mt-1 font-medium text-[#16201B] dark:text-[#E9EFEA] truncate text-[13px]">
                    {intervention.assignedStaffName || intervention.mentorName || "Unassigned"}
                  </div>
                  <div className="text-[11px] font-mono text-[#59645E] dark:text-[#95A59C] truncate">{intervention.assignedStaffEmail}</div>
                </div>

                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] font-semibold block">Target Due Date</span>
                  <div className={`mt-1 font-mono text-[13px] ${isOverdue ? "text-[#DC2626] dark:text-rose-400 font-semibold" : "text-[#16201B] dark:text-[#E9EFEA]"}`}>
                    {formatDisplayDate(intervention.dueDate) || "No Due Date"}
                  </div>
                </div>
              </div>

              {/* Action Bar (Status Transitions & Reassign) */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-[#FBFCFA] dark:bg-[#1E312B] rounded-[15px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-xs">
                <span className="font-sans text-[12px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">
                  Workflow Actions:
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {intervention.status === "OPEN" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-[12px] rounded-[15px]"
                      onClick={() => handleStatusTransition("IN_PROGRESS")}
                      disabled={isUpdatingStatus}
                    >
                      Mark In Progress
                    </Button>
                  )}

                  {intervention.status !== "RESOLVED" && intervention.status !== "COMPLETED" && intervention.status !== "CANCELLED" && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-[12px] rounded-[15px] text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700/50 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/60"
                        onClick={() => handleStatusTransition("FOLLOW_UP_REQUIRED")}
                        disabled={isUpdatingStatus}
                      >
                        Flag Follow-Up Needed
                      </Button>

                      <Button
                        size="sm"
                        variant="primary"
                        className="text-[12px] rounded-[15px] bg-[#16A34A] hover:bg-[#15803D]"
                        onClick={() => setShowResolveForm(!showResolveForm)}
                        disabled={isUpdatingStatus}
                      >
                        Resolve / Complete Case
                      </Button>
                    </>
                  )}

                  {canReopen && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-[12px] rounded-[15px]"
                      onClick={() => handleStatusTransition("IN_PROGRESS")}
                      disabled={isUpdatingStatus}
                    >
                      <RotateCcw className="w-3.5 h-3.5 mr-1" aria-hidden="true" /> Reopen Case
                    </Button>
                  )}

                  {(user?.role === "INSTITUTION_ADMIN" || user?.role === "DEPARTMENT_HEAD") && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-[12px] rounded-[15px]"
                      onClick={() => setShowReassignForm(!showReassignForm)}
                    >
                      <User className="w-3.5 h-3.5 mr-1 text-[#59645E] dark:text-[#95A59C]" aria-hidden="true" /> Reassign Owner
                    </Button>
                  )}
                </div>
              </div>

              {/* Owner Reassignment Sub-form */}
              {showReassignForm && (
                <form onSubmit={handleReassignOwner} className="p-4 rounded-[15px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[13px] space-y-3">
                  <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA] block">Reassign Case Owner:</span>
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      required
                      placeholder="mentor@mitadt.edu.in"
                      value={newOwnerEmail}
                      onChange={(e) => setNewOwnerEmail(e.target.value)}
                      className="text-[13px] rounded-[15px]"
                    />
                    <Button type="submit" size="sm" variant="primary" disabled={isUpdatingStatus} className="rounded-[15px] text-[13px]">
                      Save Reassignment
                    </Button>
                  </div>
                </form>
              )}

              {/* Case Resolution Sub-form */}
              {showResolveForm && (
                <div className="p-4 rounded-[15px] bg-[#F0FDF4] dark:bg-emerald-950/30 border border-[#86EFAC] dark:border-emerald-800/50 text-[13px] space-y-3">
                  <span className="font-semibold text-[#166534] dark:text-emerald-300 block text-[14px]">Document Case Completion & Outcome:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-semibold text-[#166534] dark:text-emerald-300 mb-1">Final Outcome Category</label>
                      <select
                        value={finalOutcome}
                        onChange={(e) => setFinalOutcome(e.target.value)}
                        className="w-full rounded-[15px] border border-[#86EFAC] dark:border-emerald-800/50 bg-[#FBFCFA] dark:bg-[#121E1A] p-2.5 text-[13px] text-[#16201B] dark:text-[#E9EFEA] focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                      >
                        <option value="RECOVERED">Recovered to Good Standing</option>
                        <option value="IMPROVED">Noticeable Performance Improvement</option>
                        <option value="MAINTAINED">Maintained Satisfactory Status</option>
                        <option value="UNRESOLVED">Unresolved / Ongoing Need</option>
                        <option value="TRANSFERRED">Transferred / Coursework Adjusted</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-[#166534] dark:text-emerald-300 mb-1">Completion Summary Notes *</label>
                    <textarea
                      rows={3}
                      required
                      value={completionNotes}
                      onChange={(e) => setCompletionNotes(e.target.value)}
                      placeholder="Document student's progress, recovered attendance/grades, and any forward recommendations..."
                      className="w-full rounded-[15px] border border-[#86EFAC] dark:border-emerald-800/50 p-3 text-[13px] text-[#16201B] dark:text-[#E9EFEA] bg-[#FBFCFA] dark:bg-[#121E1A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <Button size="sm" variant="outline" onClick={() => setShowResolveForm(false)} className="rounded-[15px]">
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      className="bg-[#16A34A] hover:bg-[#15803D] rounded-[15px] text-[13px]"
                      onClick={() => handleStatusTransition("COMPLETED", { completionNotes, finalOutcome })}
                      disabled={isUpdatingStatus}
                    >
                      Confirm Case Completion
                    </Button>
                  </div>
                </div>
              )}

              {/* Initial Session Notes & Action Items */}
              <div className="space-y-3">
                <h3 className="font-sans text-[12px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider">
                  Initial Support Notes
                </h3>
                <div className="p-4 rounded-[15px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[13px] text-[#16201B] dark:text-[#E9EFEA] leading-relaxed">
                  {intervention.notes}
                </div>

                {intervention.actionItems && intervention.actionItems.length > 0 && (
                  <div>
                    <h4 className="font-sans text-[12px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider mb-2">
                      Agreed Action Items Checklist
                    </h4>
                    <div className="space-y-2">
                      {intervention.actionItems.map((item: string, idx: number) => (
                        <div key={idx} className="flex items-center gap-2.5 text-[13px] text-[#16201B] dark:text-[#E9EFEA] bg-[#FBFCFA] dark:bg-[#1E312B] p-2.5 rounded-[12px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                          <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 flex-shrink-0" aria-hidden="true" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Baseline vs Post-Outcome Metrics (Non-Causal Observed Association) */}
              {intervention.baselineSnapshot && (
                <div className="p-4 rounded-[15px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-[#F3F5F1] dark:bg-[#121E1A] space-y-2.5 text-[13px]">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider text-[12px] flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#255446] dark:text-emerald-400" aria-hidden="true" />
                      Observed Academic Metric Snapshot
                    </span>
                    <span className="font-mono text-[11px] text-[#59645E] dark:text-[#95A59C] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] px-2 py-0.5 rounded-[7px]">
                      Observed Comparison (Non-Causal)
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 font-mono">
                    <div className="p-3 rounded-[12px] bg-[#FBFCFA] dark:bg-[#1E312B] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                      <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block font-sans uppercase">Baseline CGPA</span>
                      <span className="font-bold text-[#16201B] dark:text-[#E9EFEA] text-[15px]">
                        {intervention.baselineSnapshot.gpa !== undefined && intervention.baselineSnapshot.gpa !== null
                          ? Number(intervention.baselineSnapshot.gpa).toFixed(2)
                          : "N/A"}
                      </span>
                    </div>

                    <div className="p-3 rounded-[12px] bg-[#FBFCFA] dark:bg-[#1E312B] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                      <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block font-sans uppercase">Baseline Attendance</span>
                      <span className="font-bold text-[#16201B] dark:text-[#E9EFEA] text-[15px]">
                        {intervention.baselineSnapshot.attendanceRate !== undefined && intervention.baselineSnapshot.attendanceRate !== null
                          ? `${intervention.baselineSnapshot.attendanceRate}%`
                          : "N/A"}
                      </span>
                    </div>

                    <div className="p-3 rounded-[12px] bg-[#FBFCFA] dark:bg-[#1E312B] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                      <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block font-sans uppercase">Baseline Risk</span>
                      <span className="font-bold text-[#16201B] dark:text-[#E9EFEA] text-[15px]">
                        {intervention.baselineSnapshot.riskScore !== undefined ? `${intervention.baselineSnapshot.riskScore} / 100` : "N/A"}
                      </span>
                    </div>

                    <div className="p-3 rounded-[12px] bg-[#FBFCFA] dark:bg-[#1E312B] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                      <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block font-sans uppercase">Post-Outcome Status</span>
                      <span className="font-bold text-[#166534] dark:text-emerald-400 text-[15px]">
                        {intervention.finalOutcome || "In Progress"}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Follow-Up Timeline */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-sans text-[12px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#255446] dark:text-emerald-400" aria-hidden="true" />
                    Dated Follow-Up Log ({intervention.followUps?.length || 0})
                  </h3>

                  {intervention.status !== "RESOLVED" && intervention.status !== "COMPLETED" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-[12px] rounded-[15px] gap-1.5"
                      onClick={() => setShowAddFollowUp(!showAddFollowUp)}
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Log Follow-Up Note</span>
                    </Button>
                  )}
                </div>

                {/* New Follow-Up Form */}
                {showAddFollowUp && (
                  <form onSubmit={handleAddFollowUp} className="p-4 rounded-[15px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[13px] space-y-3">
                    <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA] block text-[13px]">Record Dated Follow-Up Session:</span>

                    <div>
                      <label className="block text-[12px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Action Taken *</label>
                      <Input
                        required
                        value={actionTaken}
                        onChange={(e) => setActionTaken(e.target.value)}
                        placeholder="e.g. Conducted 30-min lab tutoring session; reviewed quiz mistakes..."
                        className="text-[13px] rounded-[15px]"
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Student Observations *</label>
                      <textarea
                        required
                        rows={2}
                        value={observations}
                        onChange={(e) => setObservations(e.target.value)}
                        placeholder="Observations on comprehension, attendance commitment, or ongoing hurdles..."
                        className="w-full rounded-[15px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] p-3 text-[13px] text-[#16201B] dark:text-[#E9EFEA] bg-[#FBFCFA] dark:bg-[#172621] focus:outline-none focus:ring-2 focus:ring-[#255446]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Next Follow-Up Date</label>
                        <Input
                          type="date"
                          value={nextFollowUpDate}
                          onChange={(e) => setNextFollowUpDate(e.target.value)}
                          className="text-[13px] rounded-[15px]"
                        />
                      </div>

                      <div>
                        <label className="block text-[12px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Update Case Status</label>
                        <select
                          value={updateStatusTo}
                          onChange={(e) => setUpdateStatusTo(e.target.value)}
                          className="w-full rounded-[15px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#FBFCFA] dark:bg-[#172621] p-2.5 text-[13px] text-[#16201B] dark:text-[#E9EFEA] focus:outline-none focus:ring-2 focus:ring-[#255446]"
                        >
                          <option value="IN_PROGRESS">Keep In Progress</option>
                          <option value="FOLLOW_UP_REQUIRED">Requires Additional Follow-Up</option>
                          <option value="RESOLVED">Resolve Case</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <Button size="sm" variant="outline" onClick={() => setShowAddFollowUp(false)} className="rounded-[15px]">
                        Cancel
                      </Button>
                      <Button size="sm" variant="primary" type="submit" disabled={isSubmittingFollowUp} className="rounded-[15px] text-[13px]">
                        {isSubmittingFollowUp ? "Saving..." : "Record Entry"}
                      </Button>
                    </div>
                  </form>
                )}

                {/* Follow-Ups List */}
                {intervention.followUps && intervention.followUps.length > 0 ? (
                  <div className="space-y-3">
                    {intervention.followUps.map((fu: FollowUpEntry, idx: number) => (
                      <div key={idx} className="p-4 rounded-[15px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-[#FBFCFA] dark:bg-[#1E312B] shadow-xs space-y-2 text-[13px]">
                        <div className="flex items-center justify-between border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] pb-2">
                          <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-2">
                            <Check className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" aria-hidden="true" />
                            {fu.actionTaken}
                          </span>
                          <span className="text-[11px] text-[#59645E] dark:text-[#95A59C] font-mono">
                            {formatDisplayDate(fu.date) || new Date(fu.date).toLocaleDateString()} by {fu.actorName} ({fu.actorRole})
                          </span>
                        </div>
                        <p className="text-[#59645E] dark:text-[#95A59C] leading-relaxed">{fu.observations}</p>
                        {fu.nextSteps && (
                          <div className="text-[12px] text-[#255446] dark:text-emerald-400 font-medium pt-1">
                            Next Steps: {fu.nextSteps}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center rounded-[15px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-[#F3F5F1] dark:bg-[#121E1A] text-[13px] text-[#59645E] dark:text-[#95A59C]">
                    No follow-up entries recorded yet. Click above to log session updates.
                  </div>
                )}
              </div>
            </>
          ) : null}
        </CardContent>

        <CardFooter className="flex justify-end gap-2.5 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#F3F5F1]/60 dark:bg-[#121E1A]/60 p-5">
          <Button type="button" variant="outline" size="sm" onClick={handleSafeClose} className="rounded-[15px] text-[13px]">
            Close Overview
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
