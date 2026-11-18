"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X, Loader2, AlertCircle, User, GraduationCap, BarChart2, HeartHandshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { FacultyAutocomplete } from "@/components/ui/faculty-autocomplete";
import { CANONICAL_DEPARTMENTS } from "@/lib/academic/cohort-validator";
import {
  buildInitialStudentFormState,
  buildStudentPatchPayload,
  buildStudentCreatePayload,
  formatStudentApiError,
  isCanonicalAcademicStanding,
  type StudentFormState,
} from "@/lib/students/student-edit-utils";

interface StudentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialData?: any;
  userDepartment?: string;
  isDepartmentHead?: boolean;
}

const SPECIALIZATION_OPTIONS = [
  "Common Engineering Foundation",
  "Artificial Intelligence and Analytics (AIA)",
  "Computer Science and Engineering — Core",
  "Blockchain Technology",
  "Cloud Computing",
  "Cybersecurity",
  "Data Science",
];

const ACADEMIC_YEAR_OPTIONS = [
  { value: "FY", label: "First Year (FY)" },
  { value: "SY", label: "Second Year (SY)" },
  { value: "TY", label: "Third Year (TY)" },
  { value: "LY", label: "Last Year (LY)" },
  { value: "Final Year", label: "Final Year (B.Tech 4th Yr)" },
];

export function StudentFormModal({
  isOpen,
  onClose,
  onSuccess,
  initialData,
  userDepartment,
  isDepartmentHead,
}: StudentFormModalProps) {
  const isEditing = Boolean(initialData);

  const initialFormState = React.useMemo<StudentFormState>(
    () =>
      buildInitialStudentFormState(initialData, {
        userDepartment,
        isDepartmentHead,
      }),
    [initialData, userDepartment, isDepartmentHead]
  );

  const [formData, setFormData] = React.useState<StudentFormState>(initialFormState);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [errorList, setErrorList] = React.useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    setFormData(initialFormState);
    setErrorMsg(null);
    setErrorList([]);
    setFieldErrors({});
  }, [initialFormState, isOpen]);

  // Handle Escape key to close modal
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  // Lock body scroll while modal is active
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const updateField = (field: keyof StudentFormState, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Auto-adjust cohort & specialization ONLY when creating a new student;
  // in edit mode preserve the student's existing cohort, semester, and specialization.
  const handleYearChange = (year: string) => {
    if (isEditing) {
      updateField("academicYear", year);
      return;
    }

    let cohort = formData.cohort;
    let semester = formData.semester;
    let spec = formData.specialization;

    if (year === "FY") {
      cohort = "2024-2028";
      semester = "1";
      spec = "Common Engineering Foundation";
    } else if (year === "SY") {
      cohort = "2023-2027";
      semester = "3";
      spec = "Common Engineering Foundation";
    } else if (year === "TY") {
      cohort = "2022-2026";
      semester = "5";
      if (spec === "Common Engineering Foundation") {
        spec = "Computer Science and Engineering — Core";
      }
    } else if (year === "LY" || year === "Final Year") {
      cohort = "2021-2025";
      semester = "7";
      if (spec === "Common Engineering Foundation") {
        spec = "Computer Science and Engineering — Core";
      }
    }

    setFormData((prev) => ({
      ...prev,
      academicYear: year,
      cohort,
      semester,
      specialization: spec,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);
    setErrorList([]);
    setFieldErrors({});

    try {
      const url = isEditing
        ? `/api/students/${initialData.studentId || initialData._id || initialData.id}`
        : "/api/students";
      const method = isEditing ? "PATCH" : "POST";

      const payload = isEditing
        ? buildStudentPatchPayload(initialFormState, formData)
        : buildStudentCreatePayload(formData);

      // In edit mode, if no fields were modified, close cleanly without an unnecessary write
      if (isEditing && Object.keys(payload).length === 0) {
        onClose();
        return;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const formatted = formatStudentApiError(data, "Failed to save student record.");
        setErrorMsg(formatted.summary);
        setErrorList(formatted.errorList);
        setFieldErrors(formatted.fieldErrors);
        return;
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Network error. Please check connection.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (typeof document === "undefined") return null;

  const hasLegacyStanding =
    isEditing &&
    initialFormState.academicStanding.trim() !== "" &&
    !isCanonicalAcademicStanding(initialFormState.academicStanding);

  const hasCustomDepartment =
    formData.department.trim() !== "" &&
    !(CANONICAL_DEPARTMENTS as readonly string[]).includes(formData.department);

  const hasCustomAcademicYear =
    formData.academicYear.trim() !== "" &&
    !ACADEMIC_YEAR_OPTIONS.some((opt) => opt.value === formData.academicYear);

  const hasCustomSpecialization =
    formData.specialization.trim() !== "" &&
    !SPECIALIZATION_OPTIONS.includes(formData.specialization);

  const renderFieldError = (field: string) =>
    fieldErrors[field] ? (
      <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-rose-400" role="alert">
        {fieldErrors[field]}
      </p>
    ) : null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#18181B]/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="bg-[#FBFCFA] dark:bg-[#172621] rounded-[22px] shadow-2xl border border-[rgba(20,32,27,0.12)] dark:border-white/[0.08] max-w-2xl w-full max-h-[92vh] overflow-y-auto flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#F8F8FA]/60 dark:bg-[#121E1A]/60">
          <div>
            <h3 id="student-modal-title" className="text-base font-semibold text-[#16201B] dark:text-[#E9EFEA]">
              {isEditing ? "Edit Student Profile" : "Register New Student"}
            </h3>
            <p className="text-xs text-[#59645E] dark:text-[#95A59C]">
              {isEditing
                ? `Updating verified record for ${initialData?.studentId}`
                : "MIT Art, Design and Technology University — Student Roster"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[10px] text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#EDEDF0] dark:hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255446]"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 flex-1">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 bg-red-50 dark:bg-rose-950/40 border border-red-200 dark:border-rose-800/40 rounded-lg text-xs text-red-700 dark:text-rose-300 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">{errorMsg}</p>
                {errorList.length > 1 && (
                  <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                    {errorList.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Section 1: Student & Institutional Identity */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider">
              <User className="w-3.5 h-3.5 text-[#255446] dark:text-emerald-400" />
              <span>1. Student Identity</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="student-id-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                  Student ID / PRN <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <Input
                  id="student-id-field"
                  placeholder="e.g. ADT24SOCB1075"
                  value={formData.studentId}
                  onChange={(e) => updateField("studentId", e.target.value.toUpperCase())}
                  disabled={isEditing}
                  required
                  className="font-mono text-xs"
                />
                {renderFieldError("studentId")}
              </div>

              <div>
                <label htmlFor="student-email-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                  Institutional Email <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <Input
                  id="student-email-field"
                  type="email"
                  placeholder="student@mitadt.edu.in"
                  value={formData.email}
                  onChange={(e) => updateField("email", e.target.value.toLowerCase())}
                  required
                  className="text-xs"
                />
                {renderFieldError("email")}
              </div>

              <div>
                <label htmlFor="student-firstname-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                  First Name <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <Input
                  id="student-firstname-field"
                  placeholder="First name"
                  value={formData.firstName}
                  onChange={(e) => updateField("firstName", e.target.value)}
                  required
                  className="text-xs"
                />
                {renderFieldError("firstName")}
              </div>

              <div>
                <label htmlFor="student-lastname-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                  Last Name <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <Input
                  id="student-lastname-field"
                  placeholder="Last name"
                  value={formData.lastName}
                  onChange={(e) => updateField("lastName", e.target.value)}
                  required
                  className="text-xs"
                />
                {renderFieldError("lastName")}
              </div>

              <div>
                <label htmlFor="student-department-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                  Department <span className="text-rose-600 dark:text-rose-400">*</span>
                  {isDepartmentHead && (
                    <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] font-normal ml-1">(Assigned)</span>
                  )}
                </label>
                <Select
                  id="student-department-field"
                  value={formData.department}
                  onChange={(e) => updateField("department", e.target.value)}
                  disabled={Boolean(isDepartmentHead)}
                  className="text-xs"
                >
                  {hasCustomDepartment && (
                    <option value={formData.department}>{formData.department}</option>
                  )}
                  {CANONICAL_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </Select>
                {renderFieldError("department")}
              </div>

              <div>
                <label htmlFor="student-program-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                  Degree Program
                </label>
                <Input
                  id="student-program-field"
                  placeholder="e.g. B.Tech Computer Science and Engineering"
                  value={formData.program}
                  onChange={(e) => updateField("program", e.target.value)}
                  className="text-xs"
                />
                {renderFieldError("program")}
              </div>
            </div>
          </div>

          {/* Section 2: Academic Enrollment */}
          <div className="space-y-3 pt-3 border-t border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider">
              <GraduationCap className="w-3.5 h-3.5 text-[#255446] dark:text-emerald-400" />
              <span>2. Academic Enrollment</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="student-academic-year-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Academic Year</label>
                <Select
                  id="student-academic-year-field"
                  value={formData.academicYear}
                  onChange={(e) => handleYearChange(e.target.value)}
                  className="text-xs"
                >
                  {hasCustomAcademicYear && (
                    <option value={formData.academicYear}>{formData.academicYear}</option>
                  )}
                  {ACADEMIC_YEAR_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
                {renderFieldError("academicYear")}
              </div>

              <div>
                <label htmlFor="student-semester-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">
                  Semester (1 - 16) <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <Input
                  id="student-semester-field"
                  type="number"
                  min={1}
                  max={16}
                  value={formData.semester}
                  onChange={(e) => updateField("semester", e.target.value)}
                  required
                  className="text-xs"
                />
                {renderFieldError("semester")}
              </div>

              <div>
                <label htmlFor="student-status-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Status</label>
                <Select
                  id="student-status-field"
                  value={formData.status}
                  onChange={(e) => updateField("status", e.target.value)}
                  className="text-xs"
                >
                  <option value="ENROLLED">Enrolled (Active)</option>
                  <option value="ON_LEAVE">On Leave</option>
                  <option value="WITHDRAWN">Withdrawn / Archived</option>
                  <option value="GRADUATED">Graduated</option>
                  {isEditing && formData.status === "ARCHIVED" && (
                    <option value="ARCHIVED">Archived</option>
                  )}
                </Select>
                {renderFieldError("status")}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="student-specialization-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Specialization Track</label>
                <Select
                  id="student-specialization-field"
                  value={formData.specialization}
                  onChange={(e) => updateField("specialization", e.target.value)}
                  className="text-xs"
                >
                  {(isEditing || formData.specialization === "") && (
                    <option value="">Unrecorded / Not Specified</option>
                  )}
                  {hasCustomSpecialization && (
                    <option value={formData.specialization}>{formData.specialization}</option>
                  )}
                  {SPECIALIZATION_OPTIONS.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec}
                    </option>
                  ))}
                </Select>
                {renderFieldError("specialization")}
              </div>

              <div>
                <label htmlFor="student-cohort-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Cohort Batch</label>
                <Input
                  id="student-cohort-field"
                  placeholder="e.g. 2024-2028"
                  value={formData.cohort}
                  onChange={(e) => updateField("cohort", e.target.value)}
                  required
                  className="text-xs"
                />
                {renderFieldError("cohort")}
              </div>
            </div>
          </div>

          {/* Section 3: Baseline Metrics */}
          <div className="space-y-3 pt-3 border-t border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider">
              <BarChart2 className="w-3.5 h-3.5 text-[#16A34A] dark:text-emerald-400" />
              <span>3. Academic CBCS 10-Point Metrics &amp; Credits</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="student-cgpa-field" className="block text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Cumulative CGPA (0-10.0)</label>
                <Input
                  id="student-cgpa-field"
                  type="number"
                  step="0.01"
                  min={0.0}
                  max={10.0}
                  placeholder="Unrecorded"
                  value={formData.currentCgpa}
                  onChange={(e) => updateField("currentCgpa", e.target.value)}
                  className="text-xs font-mono"
                />
                {renderFieldError("currentCgpa")}
              </div>

              <div>
                <label htmlFor="student-sgpa-field" className="block text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Current SGPA (0-10.0)</label>
                <Input
                  id="student-sgpa-field"
                  type="number"
                  step="0.01"
                  min={0.0}
                  max={10.0}
                  placeholder="Unrecorded"
                  value={formData.currentSgpa}
                  onChange={(e) => updateField("currentSgpa", e.target.value)}
                  className="text-xs font-mono"
                />
                {renderFieldError("currentSgpa")}
              </div>

              <div>
                <label htmlFor="student-earned-credits-field" className="block text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Credits Earned</label>
                <Input
                  id="student-earned-credits-field"
                  type="number"
                  step="1"
                  min={0}
                  placeholder="Unrecorded"
                  value={formData.totalCreditsEarned}
                  onChange={(e) => updateField("totalCreditsEarned", e.target.value)}
                  className="text-xs font-mono"
                />
                {renderFieldError("totalCreditsEarned")}
              </div>

              <div>
                <label htmlFor="student-reg-credits-field" className="block text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Credits Registered</label>
                <Input
                  id="student-reg-credits-field"
                  type="number"
                  step="1"
                  min={0}
                  placeholder="Unrecorded"
                  value={formData.totalCreditsRegistered}
                  onChange={(e) => updateField("totalCreditsRegistered", e.target.value)}
                  className="text-xs font-mono"
                />
                {renderFieldError("totalCreditsRegistered")}
              </div>

              <div>
                <label htmlFor="student-attendance-field" className="block text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Attendance Rate (%)</label>
                <Input
                  id="student-attendance-field"
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  placeholder="Unrecorded"
                  value={formData.attendanceRate}
                  onChange={(e) => updateField("attendanceRate", e.target.value)}
                  className="text-xs font-mono"
                />
                {renderFieldError("attendanceRate")}
              </div>

              <div>
                <label htmlFor="student-assignments-field" className="block text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Assignments Done (%)</label>
                <Input
                  id="student-assignments-field"
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  placeholder="Unrecorded"
                  value={formData.assignmentSubmissionRate}
                  onChange={(e) => updateField("assignmentSubmissionRate", e.target.value)}
                  className="text-xs font-mono"
                />
                {renderFieldError("assignmentSubmissionRate")}
              </div>

              <div>
                <label htmlFor="student-lms-field" className="block text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">LMS Activity (Hrs/Wk)</label>
                <Input
                  id="student-lms-field"
                  type="number"
                  step="0.5"
                  min={0}
                  placeholder="Unrecorded"
                  value={formData.lmsActivityHoursPerWeek}
                  onChange={(e) => updateField("lmsActivityHoursPerWeek", e.target.value)}
                  className="text-xs font-mono"
                />
                {renderFieldError("lmsActivityHoursPerWeek")}
              </div>

              <div>
                <label htmlFor="student-standing-field" className="block text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Academic Standing</label>
                <Select
                  id="student-standing-field"
                  value={formData.academicStanding}
                  onChange={(e) => updateField("academicStanding", e.target.value)}
                  className="text-xs"
                >
                  {hasLegacyStanding && (
                    <option value={initialFormState.academicStanding}>
                      {initialFormState.academicStanding} (Imported Grade-Card Record)
                    </option>
                  )}
                  <option value="GOOD_STANDING">Good Standing (&ge; 5.0)</option>
                  <option value="ACADEMIC_WARNING">Warning (5.0 - 6.25)</option>
                  <option value="ACADEMIC_PROBATION">Probation (&lt; 5.0)</option>
                  <option value="NOT_EVALUATED">Not Evaluated</option>
                </Select>
                {hasLegacyStanding && formData.academicStanding === initialFormState.academicStanding && (
                  <p className="mt-1 text-[10px] text-[#59645E] dark:text-[#95A59C]">
                    Stored imported result preserved unless changed.
                  </p>
                )}
                {renderFieldError("academicStanding")}
              </div>
            </div>
          </div>

          {/* Section 4: Faculty Mentorship Assignment */}
          <div className="space-y-3 pt-3 border-t border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider">
              <HeartHandshake className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
              <span>4. Assigned Mentor / Advisor</span>
            </div>
            <FacultyAutocomplete
              id="student-mentor-autocomplete"
              label="Smart Faculty & Mentor Lookup"
              helperText="Type a faculty or mentor name, email, or department to autofill verified staff details."
              valueName={formData.assignedMentorName}
              valueEmail={formData.assignedMentorEmail}
              departmentFilter={formData.department}
              onSelect={(staff) => {
                if (staff) {
                  setFormData((prev) => ({
                    ...prev,
                    assignedMentorName: staff.name,
                    assignedMentorEmail: staff.email,
                  }));
                }
              }}
              onManualChange={({ name, email }) => {
                setFormData((prev) => ({
                  ...prev,
                  assignedMentorName: name,
                  assignedMentorEmail: email !== undefined ? email : prev.assignedMentorEmail,
                }));
              }}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="student-mentor-name-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Mentor Name</label>
                <Input
                  id="student-mentor-name-field"
                  placeholder="e.g. Prof. Ananya Roy"
                  value={formData.assignedMentorName}
                  onChange={(e) => updateField("assignedMentorName", e.target.value)}
                  className="text-xs"
                />
                {renderFieldError("assignedMentorName")}
              </div>
              <div>
                <label htmlFor="student-mentor-email-field" className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] mb-1">Mentor Institutional Email</label>
                <Input
                  id="student-mentor-email-field"
                  type="email"
                  placeholder="mentor.sharma@mitadt.edu.in"
                  value={formData.assignedMentorEmail}
                  onChange={(e) => updateField("assignedMentorEmail", e.target.value.toLowerCase())}
                  className="text-xs font-mono"
                />
                {renderFieldError("assignedMentorEmail")}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-4 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] flex items-center justify-end gap-2.5">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Saving...
                </>
              ) : isEditing ? (
                "Save Profile Changes"
              ) : (
                "Register Student"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
