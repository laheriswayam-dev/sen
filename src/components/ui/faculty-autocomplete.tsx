"use client";

import * as React from "react";
import {
  Search,
  UserCheck,
  Mail,
  Building2,
  ShieldCheck,
  AlertCircle,
  X,
  Loader2,
  Check,
  ChevronDown,
} from "lucide-react";
import { resolveCanonicalDepartmentCode, resolveCanonicalDepartmentName } from "@/lib/search/search-normalizer";

export interface StaffOption {
  id: string;
  name: string;
  email: string;
  role: string;
  department?: string;
  status?: string;
  assignedClassId?: string;
  assignedDivision?: string;
  assignedAcademicYear?: string;
}

export interface FacultyAutocompleteProps {
  valueName?: string;
  valueEmail?: string;
  valueId?: string;
  onSelect: (staff: StaffOption | null) => void;
  onManualChange?: (fields: { name: string; email: string; id?: string; role?: string; department?: string }) => void;
  departmentFilter?: string;
  roleFilter?: string;
  placeholder?: string;
  label?: string;
  helperText?: string;
  disabled?: boolean;
  allowManualEntry?: boolean;
  allowInactive?: boolean;
  checkDuplicateEmailMode?: boolean;
  onDuplicateEmailDetected?: (existingStaff: StaffOption | null) => void;
  id?: string;
}

const ROLE_LABELS: Record<string, string> = {
  INSTITUTION_ADMIN: "Institution Admin",
  DEPARTMENT_HEAD: "HOD",
  FACULTY_MEMBER: "Class Faculty",
  FACULTY_MENTOR: "Faculty Mentor",
  MENTOR: "Mentor",
  SUPER_ADMIN: "Super Admin",
};

export function FacultyAutocomplete({
  valueName = "",
  valueEmail = "",
  valueId = "",
  onSelect,
  onManualChange,
  departmentFilter,
  roleFilter,
  placeholder = "Search faculty or mentor by name, email, department, or class...",
  label,
  helperText,
  disabled = false,
  allowManualEntry = true,
  allowInactive = false,
  checkDuplicateEmailMode = false,
  onDuplicateEmailDetected,
  id = "faculty-autocomplete",
}: FacultyAutocompleteProps) {
  const [query, setQuery] = React.useState(valueName || valueEmail || "");
  const [options, setOptions] = React.useState<StaffOption[]>([]);
  const [isOpen, setIsOpen] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [highlightedIndex, setHighlightedIndex] = React.useState(0);
  const [selectedStaff, setSelectedStaff] = React.useState<StaffOption | null>(null);
  const [inactiveWarning, setInactiveWarning] = React.useState<string | null>(null);

  const containerRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listboxId = `${id}-listbox`;

  // Sync external controlled values
  React.useEffect(() => {
    if (valueName && !selectedStaff) {
      setQuery(valueName);
    } else if (!valueName && !valueEmail && selectedStaff) {
      setSelectedStaff(null);
      setQuery("");
    }
  }, [valueName, valueEmail, selectedStaff]);

  // Fetch RBAC-scoped staff options with 200ms debounce
  React.useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          mode: "autocomplete",
          includeInactive: "true",
        });
        if (query.trim()) {
          params.set("search", query.trim());
        }
        if (
          departmentFilter &&
          departmentFilter !== "ALL" &&
          departmentFilter !== "All Departments"
        ) {
          params.set("department", departmentFilter);
        }
        if (roleFilter && roleFilter !== "ALL") {
          params.set("role", roleFilter);
        }

        const res = await fetch(`/api/users?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          if (active) setOptions([]);
          return;
        }
        const json = await res.json();
        const list: StaffOption[] = Array.isArray(json.users) ? json.users : [];
        if (!active) return;

        setOptions(list);
        setHighlightedIndex(0);

        // If a valueEmail or valueId is already set, match it to hydrate selectedStaff
        if (!selectedStaff && (valueEmail || valueId)) {
          const match = list.find(
            (u) =>
              (valueId && u.id === valueId) ||
              (valueEmail && u.email?.toLowerCase() === valueEmail.toLowerCase().trim())
          );
          if (match) {
            setSelectedStaff(match);
          }
        }

        // Duplicate email check for Admin user provisioning
        if (checkDuplicateEmailMode && onDuplicateEmailDetected) {
          const qLower = query.trim().toLowerCase();
          const exactEmailMatch = list.find(
            (u) => u.email?.toLowerCase() === qLower || (valueEmail && u.email?.toLowerCase() === valueEmail.toLowerCase().trim())
          );
          onDuplicateEmailDetected(exactEmailMatch || null);
        }
      } catch (err: any) {
        if (err?.name !== "AbortError" && active) {
          setOptions([]);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, departmentFilter, roleFilter, valueEmail, valueId, checkDuplicateEmailMode]);

  // Close dropdown on outside click
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectOption = (staff: StaffOption) => {
    const isActive = !staff.status || staff.status === "ACTIVE";
    if (!isActive && !allowInactive) {
      setInactiveWarning(
        `${staff.name} (${staff.email}) is currently marked ${staff.status} and cannot be assigned.`
      );
      return;
    }
    setInactiveWarning(null);
    setSelectedStaff(staff);
    setQuery(staff.name);
    setIsOpen(false);
    onSelect(staff);
    if (onManualChange) {
      onManualChange({
        id: staff.id,
        name: staff.name,
        email: staff.email,
        role: staff.role,
        department: staff.department ? resolveCanonicalDepartmentName(staff.department) : undefined,
      });
    }
  };

  const handleClear = () => {
    setSelectedStaff(null);
    setQuery("");
    setInactiveWarning(null);
    onSelect(null);
    if (onManualChange) {
      onManualChange({ name: "", email: "", id: undefined, role: undefined, department: undefined });
    }
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      setIsOpen(true);
      return;
    }

    if (!isOpen) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (options.length > 0 ? (prev + 1) % options.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        options.length > 0 ? (prev - 1 + options.length) % options.length : 0
      );
    } else if (e.key === "Enter" && options[highlightedIndex]) {
      e.preventDefault();
      handleSelectOption(options[highlightedIndex]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  const formatScopeTag = (staff: StaffOption) => {
    const deptCode = resolveCanonicalDepartmentCode(staff.department) || staff.department || "MIT-ADT";
    if (staff.assignedAcademicYear && staff.assignedDivision) {
      return `${deptCode} · ${staff.assignedAcademicYear}-${staff.assignedDivision}`;
    }
    return deptCode;
  };

  return (
    <div ref={containerRef} className="relative w-full space-y-1.5">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA]"
        >
          {label}
        </label>
      )}

      <div className="relative">
        <Search
          className="w-3.5 h-3.5 text-[#59645E] dark:text-[#95A59C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          disabled={disabled}
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            setSelectedStaff(null);
            setInactiveWarning(null);
            setIsOpen(true);
            if (allowManualEntry && onManualChange) {
              onManualChange({
                name: val,
                email: valueEmail,
                id: undefined,
              });
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full h-9 pl-8 pr-16 text-xs rounded-[12px] border border-[rgba(20,32,27,0.14)] dark:border-white/[0.12] bg-[#FBFCFA] dark:bg-[#101C18] text-[#16201B] dark:text-[#E9EFEA] placeholder:text-[#87948D] dark:placeholder:text-[#697A71] focus:outline-none focus:ring-2 focus:ring-[#255446]/30 dark:focus:ring-[#34D399]/30 focus:border-[#255446] dark:focus:border-[#34D399] transition-all"
        />

        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {isLoading && (
            <Loader2 className="w-3.5 h-3.5 text-[#59645E] dark:text-[#95A59C] animate-spin" />
          )}
          {(query || selectedStaff) && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear selected faculty"
              className="p-1 rounded-full text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[rgba(20,32,27,0.06)] dark:hover:bg-white/[0.08] transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label="Toggle faculty suggestions"
            className="p-1 rounded-full text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA]"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      {/* Selected Staff Pill Summary */}
      {selectedStaff && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 text-[11px]">
          <div className="flex items-center gap-2 min-w-0">
            <UserCheck className="w-3.5 h-3.5 text-[#255446] dark:text-[#34D399] shrink-0" />
            <span className="font-bold text-[#16201B] dark:text-[#E9EFEA] truncate">
              {selectedStaff.name}
            </span>
            <span className="font-mono text-[#59645E] dark:text-[#95A59C] truncate">
              ({selectedStaff.email})
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="px-2 py-0.5 rounded-[8px] bg-[#255446]/10 dark:bg-[#34D399]/15 text-[#255446] dark:text-[#34D399] font-semibold text-[10px]">
              {ROLE_LABELS[selectedStaff.role] || selectedStaff.role} · {formatScopeTag(selectedStaff)}
            </span>
          </div>
        </div>
      )}

      {/* Inactive Warning */}
      {inactiveWarning && (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-[11px]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{inactiveWarning}</span>
        </div>
      )}

      {helperText && !selectedStaff && !inactiveWarning && (
        <p className="text-[11px] text-[#59645E] dark:text-[#95A59C]">{helperText}</p>
      )}

      {/* Suggestions Dropdown Listbox */}
      {isOpen && !disabled && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Institutional Faculty & Mentor Directory"
          className="absolute z-50 left-0 right-0 mt-1 max-h-64 overflow-y-auto rounded-[14px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#FBFCFA] dark:bg-[#172621] shadow-[0_18px_40px_-15px_rgba(10,24,18,0.35)] dark:shadow-[0_18px_40px_-15px_rgba(0,0,0,0.75)] divide-y divide-[rgba(20,32,27,0.05)] dark:divide-white/[0.06]"
        >
          {options.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-[#59645E] dark:text-[#95A59C]">
              {isLoading ? (
                <span>Searching institutional staff directory...</span>
              ) : (
                <div className="space-y-1">
                  <p className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                    No matching faculty or mentors found
                  </p>
                  <p className="text-[11px]">
                    {allowManualEntry
                      ? "You may continue typing to enter name and email manually."
                      : "Try searching by first name, surname, @mitadt.edu.in email, or department code."}
                  </p>
                </div>
              )}
            </div>
          ) : (
            options.slice(0, 20).map((staff, idx) => {
              const isHighlighted = idx === highlightedIndex;
              const isSelected =
                selectedStaff?.id === staff.id ||
                (Boolean(valueEmail) && staff.email?.toLowerCase() === valueEmail.toLowerCase());
              const isActive = !staff.status || staff.status === "ACTIVE";
              const canonicalDept = staff.department
                ? resolveCanonicalDepartmentName(staff.department)
                : "Administration";

              return (
                <div
                  key={staff.id || staff.email}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onMouseDown={(e) => {
                    // Prevent input blur before selection completes
                    e.preventDefault();
                    handleSelectOption(staff);
                  }}
                  className={`px-3.5 py-2.5 cursor-pointer transition-colors flex items-start justify-between gap-3 ${
                    isHighlighted
                      ? "bg-[#EBDFC6]/45 dark:bg-white/[0.08]"
                      : "hover:bg-[rgba(20,32,27,0.03)] dark:hover:bg-white/[0.04]"
                  } ${!isActive ? "opacity-60" : ""}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-[#16201B] dark:text-[#E9EFEA] truncate">
                        {staff.name}
                      </span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[#255446] dark:text-[#34D399] shrink-0" />
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5 text-[11px] text-[#59645E] dark:text-[#95A59C]">
                      <span className="font-mono inline-flex items-center gap-1 truncate">
                        <Mail className="w-3 h-3 opacity-70 shrink-0" />
                        {staff.email}
                      </span>
                      <span className="inline-flex items-center gap-1 truncate">
                        <Building2 className="w-3 h-3 opacity-70 shrink-0" />
                        {canonicalDept}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[8px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#16201B] dark:text-[#E9EFEA] font-semibold text-[10px]">
                      <ShieldCheck className="w-2.5 h-2.5 text-[#255446] dark:text-[#34D399]" />
                      {ROLE_LABELS[staff.role] || staff.role} · {formatScopeTag(staff)}
                    </span>
                    <span
                      className={`inline-flex items-center px-1.5 py-0.2 rounded-[6px] font-mono text-[9.5px] font-bold uppercase ${
                        isActive
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                      }`}
                    >
                      {staff.status || "ACTIVE"}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
