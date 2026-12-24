"use client";

import * as React from "react";
import {
  X,
  HeartHandshake,
  Calendar,
  AlertCircle,
  Clock,
  CheckCircle2,
  Plus,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { FacultyAutocomplete } from "@/components/ui/faculty-autocomplete";
import { useAuth } from "@/contexts/auth-context";

interface InterventionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialStudentId?: string;
  initialStudentName?: string;
  initialRiskScore?: number;
  initialRiskLevel?: string;
}

export function InterventionFormModal({
  isOpen,
  onClose,
  onSuccess,
  initialStudentId = "",
  initialStudentName = "",
  initialRiskScore,
  initialRiskLevel,
}: InterventionFormModalProps) {
  const { user } = useAuth();
  const [studentId, setStudentId] = React.useState(initialStudentId);
  const [title, setTitle] = React.useState(
    initialRiskScore && initialRiskScore >= 60
      ? "Critical Early Warning & Recovery Plan"
      : "Academic Support Advising Session"
  );
  const [interventionType, setInterventionType] = React.useState<string>("ADVISING_SESSION");
  const [priority, setPriority] = React.useState<string>(
    initialRiskLevel === "CRITICAL" ? "CRITICAL" : initialRiskLevel === "MODERATE" ? "HIGH" : "MEDIUM"
  );
  const [sessionDate, setSessionDate] = React.useState(new Date().toISOString().split("T")[0]);
  const [dueDate, setDueDate] = React.useState(
    new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [assignedStaffEmail, setAssignedStaffEmail] = React.useState(user?.email || "");
  const [assignedStaffName, setAssignedStaffName] = React.useState(user?.name || "");
  const [assignedStaffId, setAssignedStaffId] = React.useState(user?.userId || "");
  const [studentSuggestions, setStudentSuggestions] = React.useState<any[]>([]);
  const [showStudentDropdown, setShowStudentDropdown] = React.useState(false);
  const [notes, setNotes] = React.useState("");
  const [actionItems, setActionItems] = React.useState<string[]>([
    "Schedule follow-up tutoring or office hour session",
    "Review attendance and weekly coursework schedule",
  ]);
  const [newActionItem, setNewActionItem] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const isDirty = notes.trim().length > 0 || (initialStudentId ? false : studentId.trim().length > 0);

  const handleSafeClose = React.useCallback(() => {
    if (isSubmitting) return;
    if (isDirty) {
      if (window.confirm("You have unsaved changes in this intervention draft. Discard them?")) {
        onClose();
      }
    } else {
      onClose();
    }
  }, [isSubmitting, isDirty, onClose]);

  React.useEffect(() => {
    if (initialStudentId) setStudentId(initialStudentId);
    if (user?.email && !assignedStaffEmail) setAssignedStaffEmail(user.email);
    if (user?.name && !assignedStaffName) setAssignedStaffName(user.name);
    if (user?.userId && !assignedStaffId) setAssignedStaffId(user.userId);
  }, [initialStudentId, user?.email, user?.name, user?.userId, assignedStaffEmail, assignedStaffName, assignedStaffId]);

  React.useEffect(() => {
    if (!isOpen || initialStudentId || !studentId.trim() || studentId.trim().length < 2) {
      setStudentSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/students?search=${encodeURIComponent(studentId.trim())}&limit=8`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = await res.json();
        setStudentSuggestions(Array.isArray(json.data) ? json.data : []);
      } catch {
        // ignore abort
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, initialStudentId, studentId]);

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

  const handleAddActionItem = () => {
    if (!newActionItem.trim()) return;
    setActionItems([...actionItems, newActionItem.trim()]);
    setNewActionItem("");
  };

  const handleRemoveActionItem = (index: number) => {
    setActionItems(actionItems.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/interventions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: studentId.trim().toUpperCase(),
          title: title.trim(),
          interventionType,
          priority,
          sessionDate: sessionDate ? new Date(sessionDate).toISOString() : undefined,
          dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
          assignedStaffEmail: assignedStaffEmail.trim().toLowerCase() || user?.email,
          assignedStaffName: assignedStaffName.trim() || user?.name,
          assignedStaffId: assignedStaffId || user?.userId,
          notes: notes.trim(),
          actionItems: actionItems.filter((item) => item.trim().length > 0),
          linkedRiskScore: initialRiskScore,
          linkedRiskLevel: initialRiskLevel,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || data.error || "Failed to create intervention.");
        setIsSubmitting(false);
        return;
      }

      onSuccess();
      onClose();
    } catch {
      setErrorMsg("A network error occurred. Please check connectivity and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="intervention-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleSafeClose();
      }}
    >
      <Card className="w-full max-w-2xl bg-[#FBFCFA] dark:bg-[#172621] shadow-[0px_20px_60px_0px_rgba(10,10,12,0.18)] border border-[rgba(20,32,27,0.1)] dark:border-white/[0.08] rounded-[22px] my-8 overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] p-6">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-[10px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[#15241F] dark:text-emerald-300 flex items-center justify-center flex-shrink-0">
              <HeartHandshake className="h-5 w-5 text-[#255446] dark:text-emerald-400" aria-hidden="true" />
            </div>
            <div>
              <CardTitle id="intervention-modal-title" className="text-[19px] font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                Log Mentoring Intervention
              </CardTitle>
              <p className="text-[12px] text-[#59645E] dark:text-[#95A59C] mt-0.5">
                Record an academic advising, counseling, or tutoring support plan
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

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 p-6 max-h-[70vh] overflow-y-auto">
            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-[15px] bg-[#FEF2F2] dark:bg-rose-950/40 border border-[#FCA5A5] dark:border-rose-800/50 text-[13px] text-[#991B1B] dark:text-rose-300 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-[#DC2626] dark:text-rose-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {initialRiskScore !== undefined && (
              <div className="p-3.5 rounded-[15px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[13px] flex items-center justify-between">
                <span className="font-medium text-[#16201B] dark:text-[#E9EFEA]">
                  Target Student: {initialStudentName || studentId} ({studentId})
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] bg-[#FBFCFA] dark:bg-[#1E312B] px-2.5 py-0.5 rounded-[7px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                  Risk Score: {initialRiskScore} / 100 ({initialRiskLevel || "WATCH"})
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="relative">
                <label htmlFor="studentId" className="block text-[12px] font-semibold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider mb-1">
                  Student Identifier or Name *
                </label>
                <Input
                  id="studentId"
                  required
                  value={studentId}
                  onFocus={() => setShowStudentDropdown(true)}
                  onBlur={() => setTimeout(() => setShowStudentDropdown(false), 180)}
                  onChange={(e) => {
                    setStudentId(e.target.value);
                    setShowStudentDropdown(true);
                  }}
                  placeholder="Type PRN (ADT23...) or student name..."
                  className="text-[13px] font-mono rounded-[15px]"
                  disabled={Boolean(initialStudentId)}
                />
                {showStudentDropdown && !initialStudentId && studentSuggestions.length > 0 && (
                  <div className="absolute z-50 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-[14px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#FBFCFA] dark:bg-[#172621] shadow-xl divide-y divide-[rgba(20,32,27,0.06)] dark:divide-white/[0.06]">
                    {studentSuggestions.map((stu) => (
                      <button
                        key={stu.studentId}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setStudentId(stu.studentId);
                          setShowStudentDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-[#EBDFC6]/40 dark:hover:bg-white/[0.06] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-[#16201B] dark:text-[#E9EFEA] block truncate">
                            {stu.firstName} {stu.lastName}
                          </span>
                          <span className="font-mono text-[10.5px] text-[#59645E] dark:text-[#95A59C]">
                            {stu.studentId} · {stu.department}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded-[8px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#16201B] dark:text-[#E9EFEA]">
                          {stu.academicYear}-{stu.division}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="title" className="block text-[12px] font-semibold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider mb-1">
                  Intervention Title / Subject *
                </label>
                <Input
                  id="title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Attendance & Tutoring Plan"
                  className="text-[13px] rounded-[15px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="interventionType" className="block text-[12px] font-semibold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider mb-1">
                  Support Type *
                </label>
                <select
                  id="interventionType"
                  value={interventionType}
                  onChange={(e) => setInterventionType(e.target.value)}
                  className="w-full rounded-[15px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#F3F5F1] dark:bg-[#121E1A] px-3 py-2 text-[13px] text-[#16201B] dark:text-[#E9EFEA] focus:outline-none focus:ring-2 focus:ring-[#255446] focus:bg-[#FBFCFA] dark:focus:bg-[#172621]"
                >
                  <option value="ADVISING_SESSION">Academic Advising</option>
                  <option value="ACADEMIC_TUTORING">Academic Tutoring</option>
                  <option value="ATTENDANCE_COUNSELING">Attendance Recovery</option>
                  <option value="WELLNESS_CHECK">Wellness & Check-In</option>
                </select>
              </div>

              <div>
                <label htmlFor="priority" className="block text-[12px] font-semibold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider mb-1">
                  Priority Level *
                </label>
                <select
                  id="priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full rounded-[15px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#F3F5F1] dark:bg-[#121E1A] px-3 py-2 text-[13px] text-[#16201B] dark:text-[#E9EFEA] focus:outline-none focus:ring-2 focus:ring-[#255446] focus:bg-[#FBFCFA] dark:focus:bg-[#172621]"
                >
                  <option value="CRITICAL">Critical Priority</option>
                  <option value="HIGH">High Priority</option>
                  <option value="MEDIUM">Medium Priority</option>
                  <option value="LOW">Low Priority</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <FacultyAutocomplete
                id="intervention-staff-autocomplete"
                label="Assigned Faculty / Mentor Owner"
                helperText="Search by faculty name, email, department, or class to assign ownership."
                valueName={assignedStaffName}
                valueEmail={assignedStaffEmail}
                valueId={assignedStaffId}
                departmentFilter={user?.department}
                onSelect={(staff) => {
                  if (staff) {
                    setAssignedStaffId(staff.id);
                    setAssignedStaffName(staff.name);
                    setAssignedStaffEmail(staff.email);
                  }
                }}
                onManualChange={({ id, name, email }) => {
                  if (id !== undefined) setAssignedStaffId(id);
                  if (name !== undefined) setAssignedStaffName(name);
                  if (email !== undefined) setAssignedStaffEmail(email);
                }}
              />
              <div>
                <label htmlFor="assignedStaffEmail" className="block text-[11px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider mb-1">
                  Assigned Owner Email
                </label>
                <Input
                  id="assignedStaffEmail"
                  type="email"
                  value={assignedStaffEmail}
                  onChange={(e) => setAssignedStaffEmail(e.target.value)}
                  placeholder="mentor@mitadt.edu.in"
                  className="text-[13px] font-mono rounded-[15px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="sessionDate" className="block text-[12px] font-semibold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider mb-1">
                  Session / Initiation Date
                </label>
                <Input
                  id="sessionDate"
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="text-[13px] rounded-[15px]"
                />
              </div>

              <div>
                <label htmlFor="dueDate" className="block text-[12px] font-semibold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider mb-1">
                  Target Resolution Due Date
                </label>
                <Input
                  id="dueDate"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="text-[13px] rounded-[15px]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="notes" className="block text-[12px] font-semibold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider mb-1">
                Session Notes & Assessment Observations *
              </label>
              <textarea
                id="notes"
                required
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Document academic discussion, root causes identified (e.g. attendance gaps, subject difficulty), and agreed remedial steps..."
                className="w-full rounded-[15px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#F3F5F1] dark:bg-[#121E1A] p-3 text-[13px] text-[#16201B] dark:text-[#E9EFEA] placeholder:text-[#59645E]/60 dark:placeholder:text-[#95A59C]/60 focus:bg-[#FBFCFA] dark:focus:bg-[#172621] focus:outline-none focus:ring-2 focus:ring-[#255446]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider mb-1.5">
                Agreed Action Items Checklist
              </label>
              <div className="space-y-2">
                {actionItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-[13px] bg-[#F3F5F1] dark:bg-[#121E1A] p-2.5 rounded-[12px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 flex-shrink-0" aria-hidden="true" />
                    <span className="flex-1 text-[#16201B] dark:text-[#E9EFEA]">{item}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveActionItem(idx)}
                      className="text-[#59645E] dark:text-[#95A59C] hover:text-[#DC2626] dark:hover:text-rose-400 p-1 rounded transition-colors"
                      aria-label={`Remove action item ${item}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}

                <div className="flex gap-2">
                  <Input
                    value={newActionItem}
                    onChange={(e) => setNewActionItem(e.target.value)}
                    placeholder="Add an actionable follow-up task..."
                    className="text-[13px] rounded-[15px]"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddActionItem();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddActionItem}
                    className="text-[13px] rounded-[15px] flex-shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" aria-hidden="true" /> Add Item
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex justify-end gap-2.5 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#F3F5F1]/60 dark:bg-[#121E1A]/60 p-5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSafeClose}
              disabled={isSubmitting}
              className="text-[13px] rounded-[15px]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting}
              className="text-[13px] rounded-[15px]"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" aria-hidden="true" />
                  Recording Session...
                </>
              ) : (
                "Log Intervention"
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
