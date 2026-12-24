"use client";

import * as React from "react";
import {
  X,
  UserPlus,
  Shield,
  Key,
  Mail,
  User,
  Building,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Eye,
  EyeOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectDropdown } from "@/components/ui/select-dropdown";
import type { InstitutionUser } from "./user-roster-table";

interface AddUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserAdded: (user: InstitutionUser) => void;
}

const DEPARTMENTS = [
  "Computer Science & Engineering",
  "Information Technology",
  "Electronics & Telecommunication",
  "Mechanical Engineering",
  "Civil Engineering",
  "Applied Sciences",
];

const ROLE_OPTIONS = [
  { value: "FACULTY_MEMBER", label: "Faculty Member" },
  { value: "MENTOR", label: "Mentor / Counselor" },
  { value: "DEPARTMENT_HEAD", label: "Department Head" },
  { value: "INSTITUTION_ADMIN", label: "Institution Administrator" },
];

export function AddUserModal({ isOpen, onClose, onUserAdded }: AddUserModalProps) {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState("FACULTY_MEMBER");
  const [department, setDepartment] = React.useState(DEPARTMENTS[0]);
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});
  const [duplicateUserMatch, setDuplicateUserMatch] = React.useState<any | null>(null);

  const requiresDepartment = role !== "SUPER_ADMIN" && role !== "INSTITUTION_ADMIN";

  React.useEffect(() => {
    if (isOpen) {
      setName("");
      setEmail("");
      setRole("FACULTY_MEMBER");
      setDepartment(DEPARTMENTS[0]);
      setPassword("");
      setShowPassword(false);
      setErrorMessage(null);
      setFieldErrors({});
      setDuplicateUserMatch(null);
    }
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen || (!email.trim() && !name.trim())) {
      setDuplicateUserMatch(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const q = email.trim() || name.trim();
        if (q.length < 3) {
          setDuplicateUserMatch(null);
          return;
        }
        const res = await fetch(`/api/users?mode=autocomplete&search=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = await res.json();
        const list = Array.isArray(json.users) ? json.users : [];
        const exactEmail = email.trim()
          ? list.find((u: any) => u.email?.toLowerCase() === email.trim().toLowerCase())
          : null;
        setDuplicateUserMatch(exactEmail || null);
      } catch {
        // ignore abort
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, email, name]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    // Client-side quick validation
    if (!name.trim() || name.trim().length < 2) {
      setErrorMessage("Full name must be at least 2 characters.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Please provide a valid institutional email address.");
      return;
    }
    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters in length.");
      return;
    }
    if (requiresDepartment && !department) {
      setErrorMessage("Department assignment is mandatory for academic and mentor roles.");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: Record<string, any> = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role,
        password,
      };

      if (requiresDepartment) {
        payload.department = department;
      }

      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.details) {
          setFieldErrors(data.details);
        }
        setErrorMessage(data.message || data.error || "Failed to provision user account.");
        return;
      }

      if (data.user) {
        onUserAdded(data.user);
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Network error while creating account.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-user-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in"
    >
      <div className="relative w-full max-w-lg bg-[#FBFCFA] dark:bg-[#172621] rounded-[22px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.08] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#F8F8FA]/60 dark:bg-[#121E1A]/60">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#15241F] text-[#FBFCFA]">
              <UserPlus className="h-4 w-4 text-[#ebdfc6]" />
            </div>
            <div>
              <h2 id="add-user-modal-title" className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                Provision Institutional User Account
              </h2>
              <p className="text-[11px] text-[#59645E] dark:text-[#95A59C]">
                Assign university credentials and role-based permissions
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-8 w-8 rounded-full flex items-center justify-center text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div className="p-3 bg-red-50 dark:bg-rose-950/40 border border-red-200 dark:border-rose-800/40 rounded-[10px] text-xs text-red-800 dark:text-rose-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Full Name */}
          <div>
            <label className="block text-xs font-medium text-[#16201B] dark:text-[#E9EFEA] mb-1">
              Full Name
            </label>
            <div className="relative">
              <User className="w-3.5 h-3.5 text-[#59645E] dark:text-[#95A59C] absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                type="text"
                required
                placeholder="e.g. Prof. Rajesh Kulkarni"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isSubmitting}
                className="pl-9 text-xs rounded-[10px]"
              />
            </div>
            {fieldErrors.name && (
              <span className="text-[10px] text-red-600 mt-0.5 block">{fieldErrors.name[0]}</span>
            )}
          </div>

          {/* Institutional Email */}
          <div>
            <label className="block text-xs font-medium text-[#16201B] dark:text-[#E9EFEA] mb-1">
              Institutional Email Address
            </label>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-[#59645E] dark:text-[#95A59C] absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                type="email"
                required
                placeholder="e.g. r.kulkarni@mituniversity.ac.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isSubmitting}
                className="pl-9 text-xs font-mono rounded-[10px]"
              />
            </div>
            {fieldErrors.email && (
              <span className="text-[10px] text-red-600 mt-0.5 block">{fieldErrors.email[0]}</span>
            )}
            {duplicateUserMatch && (
              <div className="mt-1.5 p-2 rounded-[10px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Duplicate email detected: <strong>{duplicateUserMatch.name}</strong> ({duplicateUserMatch.email}) is already registered in {duplicateUserMatch.department || "Administration"}.
                </span>
              </div>
            )}
          </div>

          {/* Role and Department Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Institutional Role
              </label>
              <SelectDropdown
                value={role}
                onChange={(val) => setRole(val)}
                disabled={isSubmitting}
                options={ROLE_OPTIONS}
                widthClass="w-full"
                size="sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#16201B] dark:text-[#E9EFEA] mb-1">
                Department Assignment
              </label>
              {requiresDepartment ? (
                <SelectDropdown
                  value={department}
                  onChange={(val) => setDepartment(val)}
                  disabled={isSubmitting}
                  options={DEPARTMENTS.map((d) => ({ value: d, label: d }))}
                  widthClass="w-full"
                  size="sm"
                />
              ) : (
                <div className="p-2.5 rounded-[10px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-xs text-[#59645E] dark:text-[#95A59C] italic">
                  Campus-Wide Oversight
                </div>
              )}
            </div>
          </div>

          {/* Temporary Password */}
          <div>
            <label className="block text-xs font-medium text-[#16201B] dark:text-[#E9EFEA] mb-1">
              Initial Password
            </label>
            <div className="relative">
              <Key className="w-3.5 h-3.5 text-[#59645E] dark:text-[#95A59C] absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                type={showPassword ? "text" : "password"}
                required
                placeholder="At least 8 characters..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isSubmitting}
                className="pl-9 pr-9 text-xs font-mono rounded-[10px]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA]"
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] mt-1 block">
              Password will be cryptographically hashed with bcrypt. User will be prompted to reset upon initial login.
            </span>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
              className="text-xs rounded-[10px]"
            >
              Cancel
            </Button>

            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className="bg-[#15241F] hover:bg-[#255446] text-[#FBFCFA] text-xs gap-1.5 rounded-[10px]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Provisioning Account...
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5 text-[#FFCB50]" />
                  Provision Account
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
