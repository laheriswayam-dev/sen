"use client";

import * as React from "react";
import { X, Loader2, AlertCircle, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

interface AcademicRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  studentId: string;
  studentName?: string;
}

export function AcademicRecordModal({
  isOpen,
  onClose,
  onSuccess,
  studentId,
  studentName,
}: AcademicRecordModalProps) {
  const [formData, setFormData] = React.useState({
    studentId: studentId || "",
    academicTerm: "AY 2024-25 Odd Semester",
    courseCode: "",
    courseName: "",
    credits: 4,
    attendancePercentage: 85.0,
    midtermScore: 75.0,
    assignmentsCompleted: 5,
    totalAssignments: 6,
    lmsActivityHoursPerWeek: 8.0,
    estimatedGrade: "B+",
  });

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (studentId) {
      setFormData((prev) => ({ ...prev, studentId }));
    }
  }, [studentId]);

  React.useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);

    if (formData.assignmentsCompleted > formData.totalAssignments) {
      setErrorMsg("Assignments completed cannot exceed total assignments.");
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/academic-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || data.error || "Failed to save academic record.");
        return;
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Network error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="academic-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#18181B]/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="bg-[#FBFCFA] dark:bg-[#172621] rounded-[22px] shadow-2xl border border-[rgba(20,32,27,0.12)] dark:border-white/[0.08] max-w-lg w-full max-h-[90vh] overflow-y-auto flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#F8F8FA]/60 dark:bg-[#121E1A]/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-[12px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] text-[#15241F] dark:text-emerald-300">
              <BookOpen className="w-5 h-5 text-[#255446] dark:text-emerald-400" />
            </div>
            <div>
              <h3 id="academic-modal-title" className="text-base font-semibold text-[#16201B] dark:text-[#E9EFEA]">Add Academic Course Record</h3>
              <p className="text-xs text-[#59645E] dark:text-[#95A59C]">
                Log course marks & attendance for {studentName ? `${studentName} (${studentId})` : studentId}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-[10px] text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#EDEDF0] dark:hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255446] transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 flex-1">
          {errorMsg && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 rounded-lg text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="academic-term-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Academic Term</label>
              <Select
                id="academic-term-field"
                value={formData.academicTerm}
                onChange={(e) => setFormData({ ...formData, academicTerm: e.target.value })}
                required
                className="text-xs"
              >
                <option value="AY 2024-25 Odd Semester">AY 2024-25 Odd Semester (Sem 1, 3, 5, 7)</option>
                <option value="AY 2024-25 Even Semester">AY 2024-25 Even Semester (Sem 2, 4, 6, 8)</option>
                <option value="AY 2023-24 Even Semester">AY 2023-24 Even Semester (Historical)</option>
                <option value="AY 2023-24 Odd Semester">AY 2023-24 Odd Semester (Historical)</option>
              </Select>
            </div>

            <div>
              <label htmlFor="academic-credits-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Credits (1 - 12)</label>
              <Input
                id="academic-credits-field"
                type="number"
                min={1}
                max={12}
                value={formData.credits}
                onChange={(e) => setFormData({ ...formData, credits: parseInt(e.target.value) || 1 })}
                required
                className="text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="academic-course-code-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Course Code</label>
              <Input
                id="academic-course-code-field"
                placeholder="e.g. CS-201"
                value={formData.courseCode}
                onChange={(e) => setFormData({ ...formData, courseCode: e.target.value.toUpperCase() })}
                required
                className="font-mono text-xs"
              />
            </div>

            <div>
              <label htmlFor="academic-course-title-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Course Title</label>
              <Input
                id="academic-course-title-field"
                placeholder="e.g. Data Structures"
                value={formData.courseName}
                onChange={(e) => setFormData({ ...formData, courseName: e.target.value })}
                required
                className="text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="academic-attendance-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Attendance Percentage (%)</label>
              <Input
                id="academic-attendance-field"
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={formData.attendancePercentage}
                onChange={(e) =>
                  setFormData({ ...formData, attendancePercentage: parseFloat(e.target.value) || 0 })
                }
                required
                className="text-xs"
              />
            </div>

            <div>
              <label htmlFor="academic-midterm-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Midterm Exam Score (%)</label>
              <Input
                id="academic-midterm-field"
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={formData.midtermScore}
                onChange={(e) => setFormData({ ...formData, midtermScore: parseFloat(e.target.value) || 0 })}
                className="text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="academic-completed-assignments-field" className="block text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Assignments Done</label>
              <Input
                id="academic-completed-assignments-field"
                type="number"
                min={0}
                value={formData.assignmentsCompleted}
                onChange={(e) =>
                  setFormData({ ...formData, assignmentsCompleted: parseInt(e.target.value) || 0 })
                }
                required
                className="text-xs"
              />
            </div>

            <div>
              <label htmlFor="academic-total-assignments-field" className="block text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Total Assignments</label>
              <Input
                id="academic-total-assignments-field"
                type="number"
                min={0}
                value={formData.totalAssignments}
                onChange={(e) =>
                  setFormData({ ...formData, totalAssignments: parseInt(e.target.value) || 0 })
                }
                required
                className="text-xs"
              />
            </div>

            <div>
              <label htmlFor="academic-grade-estimate-field" className="block text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Grade Estimate</label>
              <Input
                id="academic-grade-estimate-field"
                placeholder="A / B+ / C"
                value={formData.estimatedGrade}
                onChange={(e) => setFormData({ ...formData, estimatedGrade: e.target.value.toUpperCase() })}
                className="text-xs"
              />
            </div>
          </div>

          <div>
            <label htmlFor="academic-lms-hours-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">LMS Activity Avg (Hrs/Wk)</label>
            <Input
              id="academic-lms-hours-field"
              type="number"
              step="0.5"
              min={0}
              value={formData.lmsActivityHoursPerWeek}
              onChange={(e) =>
                setFormData({ ...formData, lmsActivityHoursPerWeek: parseFloat(e.target.value) || 0 })
              }
              className="text-xs"
            />
          </div>

          {/* Modal Actions */}
          <div className="pt-4 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] flex items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Saving...
                </>
              ) : (
                "Save Academic Record"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
