"use client";

import * as React from "react";
import { Filter, Lock, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectDropdown } from "@/components/ui/select-dropdown";

interface ReportScopeFiltersProps {
  department: string;
  onDepartmentChange: (val: string) => void;
  cohort: string;
  onCohortChange: (val: string) => void;
  academicYear?: string;
  onAcademicYearChange?: (val: string) => void;
  classCode?: string;
  onClassCodeChange?: (val: string) => void;
  semester: string;
  onSemesterChange: (val: string) => void;
  riskLevel: string;
  onRiskLevelChange: (val: string) => void;
  userRole?: string;
  userDepartment?: string;
  assignedClassCode?: string;
  onReset: () => void;
  disabled?: boolean;
}

export const MITADT_DEPARTMENTS = [
  "Computer Science & Engineering",
  "Information Technology",
  "Electronics & Telecommunication",
  "Mechanical Engineering",
  "Civil Engineering",
  "Applied Sciences",
] as const;

export const ACADEMIC_YEARS = [
  { value: "FY", label: "First Year (FY)" },
  { value: "SY", label: "Second Year (SY)" },
  { value: "TY", label: "Third Year (TY)" },
  { value: "LY", label: "Final Year (LY)" },
];

export const CLASS_CODES = [
  "FY-1", "FY-2",
  "SY-1", "SY-2",
  "TY-1", "TY-2",
  "LY-1", "LY-2",
];

export function ReportScopeFilters({
  department,
  onDepartmentChange,
  cohort,
  onCohortChange,
  academicYear = "ALL",
  onAcademicYearChange,
  classCode = "ALL",
  onClassCodeChange,
  semester,
  onSemesterChange,
  riskLevel,
  onRiskLevelChange,
  userRole,
  userDepartment,
  assignedClassCode,
  onReset,
  disabled = false,
}: ReportScopeFiltersProps) {
  const isDeptHead = userRole === "DEPARTMENT_HEAD";
  const isFaculty = userRole === "FACULTY_MEMBER";

  const hasActiveFilters =
    (!isDeptHead && !isFaculty && department !== "ALL") ||
    academicYear !== "ALL" ||
    (!isFaculty && classCode !== "ALL") ||
    semester !== "ALL" ||
    riskLevel !== "ALL";

  return (
    <div className="card-olvara bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-[14px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] text-[#15241F] dark:text-[#E9EFEA]">
              <Filter className="w-4 h-4 text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
            </div>
            <h2 className="text-[16px] font-semibold text-[#16201B] dark:text-[#E9EFEA] tracking-tight">
              Report Scope &amp; Target Class Filters
            </h2>
          </div>
          <p className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1">
            Filter student performance rosters, attendance compliance, and examination summaries by department, year, class, and semester.
          </p>
        </div>

        {hasActiveFilters && (
          <Button
            variant="outline"
            size="sm"
            onClick={onReset}
            disabled={disabled}
            className="btn-pill-secondary text-xs font-mono h-8 gap-1.5 self-start sm:self-auto text-[#59645E] dark:text-[#95A59C]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Filters
          </Button>
        )}
      </div>

      {isDeptHead && (
        <div className="mb-4 p-3 rounded-[16px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-xs text-[#15241F] dark:text-[#E9EFEA] flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 flex-shrink-0 text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
          <span>
            <strong>Department Scope Locked:</strong> As Department Head, your reports are restricted to <strong>{userDepartment || "Assigned Department"}</strong> across its 8 authorized classes (FY-1 through LY-2).
          </span>
        </div>
      )}

      {isFaculty && (
        <div className="mb-4 p-3 rounded-[16px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-xs text-[#15241F] dark:text-[#E9EFEA] flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 flex-shrink-0 text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
          <span>
            <strong>Faculty Class Scope Locked:</strong> You are authorized to generate and export reports strictly for your assigned class <strong>{assignedClassCode || "Assigned Class"}</strong>.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* 1. Department Selection */}
        <div>
          <label className="text-xs font-medium text-[#59645E] dark:text-[#95A59C] block mb-1.5">
            Department
          </label>
          {isDeptHead || isFaculty ? (
            <div className="w-full text-xs font-mono bg-[#EDF0EC] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[14px] px-3 py-2 text-[#59645E] dark:text-[#95A59C] flex items-center justify-between cursor-not-allowed">
              <span className="truncate">{userDepartment || "Computer Science & Engineering"}</span>
              <Lock className="w-3 h-3 text-[#59645E] dark:text-[#95A59C] flex-shrink-0" aria-hidden="true" />
            </div>
          ) : (
            <SelectDropdown
              value={department}
              onChange={(val) => onDepartmentChange(val)}
              disabled={disabled}
              widthClass="w-full"
              size="sm"
              options={[
                { value: "ALL", label: "All Departments" },
                ...MITADT_DEPARTMENTS.map((dept) => ({ value: dept, label: dept })),
              ]}
            />
          )}
        </div>

        {/* 2. Academic Year Selection (FY, SY, TY, LY) */}
        <div>
          <label className="text-xs font-medium text-[#59645E] dark:text-[#95A59C] block mb-1.5">
            Academic Year
          </label>
          <SelectDropdown
            value={academicYear}
            onChange={(val) => onAcademicYearChange && onAcademicYearChange(val)}
            disabled={disabled || isFaculty}
            widthClass="w-full"
            size="sm"
            options={[
              { value: "ALL", label: "All Years (FY–LY)" },
              ...ACADEMIC_YEARS.map((yr) => ({ value: yr.value, label: yr.label })),
            ]}
          />
        </div>

        {/* 3. Class Selection (e.g. FY-1, FY-2, etc.) */}
        <div>
          <label className="text-xs font-medium text-[#59645E] dark:text-[#95A59C] block mb-1.5">
            Class / Division
          </label>
          {isFaculty ? (
            <div className="w-full text-xs font-mono bg-[#EDF0EC] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[14px] px-3 py-2 text-[#59645E] dark:text-[#95A59C] flex items-center justify-between cursor-not-allowed">
              <span className="truncate">{assignedClassCode || "Assigned Class"}</span>
              <Lock className="w-3 h-3 text-[#59645E] dark:text-[#95A59C] flex-shrink-0" aria-hidden="true" />
            </div>
          ) : (
            <SelectDropdown
              value={classCode}
              onChange={(val) => onClassCodeChange && onClassCodeChange(val)}
              disabled={disabled}
              widthClass="w-full"
              size="sm"
              options={[
                { value: "ALL", label: "All Classes" },
                ...CLASS_CODES.map((c) => ({ value: c, label: `Class ${c}` })),
              ]}
            />
          )}
        </div>

        {/* 4. Semester Selection */}
        <div>
          <label className="text-xs font-medium text-[#59645E] dark:text-[#95A59C] block mb-1.5">
            Semester
          </label>
          <SelectDropdown
            value={semester}
            onChange={(val) => onSemesterChange(val)}
            disabled={disabled}
            widthClass="w-full"
            size="sm"
            options={[
              { value: "ALL", label: "All Semesters (1–8)" },
              ...[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: String(s), label: `Semester ${s}` })),
            ]}
          />
        </div>

        {/* 5. Risk Level Selection */}
        <div>
          <label className="text-xs font-medium text-[#59645E] dark:text-[#95A59C] block mb-1.5">
            Risk Priority
          </label>
          <SelectDropdown
            value={riskLevel}
            onChange={(val) => onRiskLevelChange(val)}
            disabled={disabled}
            widthClass="w-full"
            size="sm"
            options={[
              { value: "ALL", label: "All Risk Standings" },
              { value: "CRITICAL", label: "Critical Priority (≥ 60)" },
              { value: "MODERATE", label: "Moderate Priority (30–59)" },
              { value: "LOW", label: "Low Standing (< 30)" },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
