"use client";

import * as React from "react";
import {
  Users,
  Search,
  Filter,
  Shield,
  ShieldCheck,
  UserCheck,
  GraduationCap,
  Briefcase,
  AlertCircle,
  AlertTriangle,
  RotateCcw,
  UserX,
  CheckCircle,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SelectDropdown } from "@/components/ui/select-dropdown";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { useAuth } from "@/contexts/auth-context";

export interface InstitutionUser {
  id: string;
  name: string;
  email: string;
  role: string;
  department?: string;
  status: string;
  createdAt?: string;
}

interface UserRosterTableProps {
  users: InstitutionUser[];
  isLoading: boolean;
  onRefresh: () => void;
}

export function UserRosterTable({ users, isLoading, onRefresh }: UserRosterTableProps) {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === "INSTITUTION_ADMIN" || currentUser?.role === "SUPER_ADMIN";

  const [searchQuery, setSearchQuery] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("ALL");
  const [deptFilter, setDeptFilter] = React.useState("ALL");

  // Deactivation dialog state
  const [targetUser, setTargetUser] = React.useState<InstitutionUser | null>(null);
  const [targetAction, setTargetAction] = React.useState<"INACTIVE" | "ACTIVE">("INACTIVE");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);

  // Derive unique departments from users
  const departments = React.useMemo(() => {
    const set = new Set<string>();
    users.forEach((u) => {
      if (u.department) set.add(u.department);
    });
    return Array.from(set).sort();
  }, [users]);

  // Filtered users
  const filteredUsers = React.useMemo(() => {
    return users.filter((user) => {
      const matchesSearch =
        searchQuery === "" ||
        user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.email.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesRole = roleFilter === "ALL" || user.role === roleFilter;

      const matchesDept =
        deptFilter === "ALL" ||
        (user.department && user.department === deptFilter) ||
        (deptFilter === "NONE" && !user.department);

      return matchesSearch && matchesRole && matchesDept;
    });
  }, [users, searchQuery, roleFilter, deptFilter]);

  const handleStatusChange = async () => {
    if (!targetUser) return;
    setIsSubmitting(true);
    setActionError(null);

    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: targetUser.id,
          status: targetAction,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Failed to update account status");
      }

      setTargetUser(null);
      onRefresh();
    } catch (err: any) {
      setActionError(err.message || "An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getRoleBadgeVariant = (role: string): "default" | "secondary" | "navy" | "warning" | "outline" => {
    switch (role) {
      case "SUPER_ADMIN":
      case "INSTITUTION_ADMIN":
        return "navy";
      case "DEPARTMENT_HEAD":
        return "secondary";
      case "MENTOR":
      case "FACULTY_MENTOR":
        return "warning";
      default:
        return "outline";
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case "SUPER_ADMIN":
      case "INSTITUTION_ADMIN":
        return <ShieldCheck className="w-3 h-3 text-[#255446] dark:text-emerald-400" />;
      case "DEPARTMENT_HEAD":
        return <Briefcase className="w-3 h-3 text-blue-600 dark:text-blue-400" />;
      case "MENTOR":
      case "FACULTY_MENTOR":
        return <GraduationCap className="w-3 h-3 text-[#DD7228] dark:text-amber-400" />;
      default:
        return <UserCheck className="w-3 h-3 text-[#59645E] dark:text-[#95A59C]" />;
    }
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-[22px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-olvara">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#59645E] dark:text-[#95A59C] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            type="search"
            placeholder="Search by staff name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-4 text-xs bg-[#EDF0EC] dark:bg-[#121E1A] border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[21px] text-[#16201B] dark:text-[#E9EFEA] placeholder:text-[#59645E]/60 dark:placeholder:text-[#95A59C]/60 focus:bg-[#FBFCFA] dark:focus:bg-[#1E312B]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SelectDropdown
            value={roleFilter}
            onChange={(val) => setRoleFilter(val)}
            widthClass="w-full sm:w-44"
            size="sm"
            options={[
              { value: "ALL", label: `All Roles (${users.length})` },
              { value: "INSTITUTION_ADMIN", label: "Institution Admin" },
              { value: "DEPARTMENT_HEAD", label: "Department Head" },
              { value: "FACULTY_MEMBER", label: "Faculty Member" },
              { value: "FACULTY_MENTOR", label: "Mentor" },
            ]}
          />

          {departments.length > 0 && (
            <SelectDropdown
              value={deptFilter}
              onChange={(val) => setDeptFilter(val)}
              widthClass="w-full sm:w-52"
              size="sm"
              options={[
                { value: "ALL", label: "All Departments" },
                ...departments.map((d) => ({ value: d, label: d })),
              ]}
            />
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            className="btn-pill-secondary text-xs gap-1.5 h-8 font-medium"
            title="Refresh user roster"
          >
            <RotateCcw className="w-3 h-3 text-[#59645E] dark:text-[#95A59C]" />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Roster Table Card */}
      <Card className="card-olvara overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse" role="table">
            <thead>
              <tr className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#F8F9F7] dark:bg-[#121E1A] text-[#59645E] dark:text-[#95A59C] font-medium">
                <th scope="col" className="px-5 py-3.5">Staff Member</th>
                <th scope="col" className="px-4 py-3.5">Assigned Role</th>
                <th scope="col" className="px-4 py-3.5">Department / Scope</th>
                <th scope="col" className="px-4 py-3.5">Account Status</th>
                <th scope="col" className="px-4 py-3.5">Provisioned</th>
                {isAdmin && <th scope="col" className="px-5 py-3.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(20,32,27,0.06)] dark:divide-white/[0.06]">
              {isLoading ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="py-12 text-center text-[#59645E] dark:text-[#95A59C]">
                    <div className="flex items-center justify-center gap-2">
                      <span className="w-4 h-4 border-2 border-[#255446] dark:border-emerald-400 border-t-transparent rounded-full animate-spin" />
                      <span>Loading institutional user roster...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="py-12 text-center text-[#59645E] dark:text-[#95A59C]">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertCircle className="w-8 h-8 text-[#59645E] dark:text-[#95A59C]" />
                      <p className="text-sm font-medium text-[#16201B] dark:text-[#E9EFEA]">No matching user accounts found</p>
                      <p className="text-xs text-[#59645E] dark:text-[#95A59C]">
                        Try clearing search terms or selecting another role filter.
                      </p>
                      {(searchQuery || roleFilter !== "ALL" || deptFilter !== "ALL") && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSearchQuery("");
                            setRoleFilter("ALL");
                            setDeptFilter("ALL");
                          }}
                          className="mt-2 btn-pill-secondary text-xs"
                        >
                          Clear Filters
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const roleBadgeVariant = getRoleBadgeVariant(user.role);
                  const roleIcon = getRoleIcon(user.role);
                  const isSelf =
                    user.email.toLowerCase() === currentUser?.email?.toLowerCase() ||
                    user.id === currentUser?.userId;
                  const isActive = user.status === "ACTIVE";

                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B]/60 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] dark:text-[#E9EFEA] font-semibold flex items-center justify-center text-[12px] flex-shrink-0">
                            {user.name ? user.name.charAt(0).toUpperCase() : "U"}
                          </div>
                          <div>
                            <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA] block">{user.name}</span>
                            <span className="text-[11px] font-mono text-[#59645E] dark:text-[#95A59C] block">{user.email}</span>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <Badge variant={roleBadgeVariant} className="text-[10px] gap-1 py-0.5">
                          {roleIcon}
                          <span>{user.role.replace(/_/g, " ")}</span>
                        </Badge>
                      </td>

                      <td className="px-4 py-3.5 text-[#16201B] dark:text-[#E9EFEA]">
                        {user.department ? (
                          <span className="inline-block bg-[#F3F5F1] dark:bg-[#1E312B] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[#16201B] dark:text-[#E9EFEA] px-2 py-0.5 rounded-[6px] text-[11px] font-mono">
                            {user.department}
                          </span>
                        ) : (
                          <span className="text-[#59645E] dark:text-[#95A59C] text-[11px] italic">
                            Campus-Wide Oversight
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/50">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                            ACTIVE
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#59645E] dark:text-[#95A59C] bg-[#F3F5F1] dark:bg-[#121E1A] px-2.5 py-0.5 rounded-full border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12]">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
                            INACTIVE
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 font-mono text-[11px] text-[#59645E] dark:text-[#95A59C]">
                        {user.createdAt
                          ? new Date(user.createdAt).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : "2026-09-01"}
                      </td>

                      {isAdmin && (
                        <td className="px-5 py-3.5 text-right">
                          {isSelf ? (
                            <span className="text-[11px] text-[#59645E] dark:text-[#95A59C] italic">Current User</span>
                          ) : isActive ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setTargetUser(user);
                                setTargetAction("INACTIVE");
                                setActionError(null);
                              }}
                              className="text-rose-600 dark:text-rose-300 hover:text-rose-700 dark:hover:text-rose-200 hover:bg-rose-50 dark:hover:bg-rose-950/40 border-rose-200 dark:border-rose-800/50 text-xs h-7 px-2.5 rounded-[8px]"
                              title="Deactivate account"
                            >
                              <UserX className="w-3 h-3 mr-1" />
                              <span>Deactivate</span>
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setTargetUser(user);
                                setTargetAction("ACTIVE");
                                setActionError(null);
                              }}
                              className="text-emerald-600 dark:text-emerald-300 hover:text-emerald-700 dark:hover:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/50 text-xs h-7 px-2.5 rounded-[8px]"
                              title="Reactivate account"
                            >
                              <CheckCircle className="w-3 h-3 mr-1" />
                              <span>Reactivate</span>
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#F8F9F7]/60 dark:bg-[#121E1A]/60 text-xs text-[#59645E] dark:text-[#95A59C]">
          <span>
            Showing <strong className="text-[#16201B] dark:text-[#E9EFEA]">{filteredUsers.length}</strong> of{" "}
            <strong className="text-[#16201B] dark:text-[#E9EFEA]">{users.length}</strong> registered staff accounts
          </span>
          <span className="text-[11px] font-mono">
            MIT-ADT Institutional User Directory
          </span>
        </div>
      </Card>

      {/* Confirmation Modal */}
      {targetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#FBFCFA] dark:bg-[#172621] rounded-[20px] shadow-xl border border-[rgba(20,32,27,0.12)] dark:border-white/[0.08] p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                  targetAction === "INACTIVE"
                    ? "bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400"
                    : "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {targetAction === "INACTIVE" ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <CheckCircle className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                  {targetAction === "INACTIVE" ? "Deactivate Staff Account" : "Reactivate Staff Account"}
                </h3>
                <p className="text-xs text-[#59645E] dark:text-[#95A59C]">
                  {targetAction === "INACTIVE"
                    ? "Confirm immediate revocation of portal access"
                    : "Confirm reinstatement of portal access"}
                </p>
              </div>
            </div>

            <div className="bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[12px] p-3 text-xs space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-[#59645E] dark:text-[#95A59C]">Name:</span>
                <span className="text-[#16201B] dark:text-[#E9EFEA] font-medium">{targetUser.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#59645E] dark:text-[#95A59C]">Email:</span>
                <span className="text-[#16201B] dark:text-[#E9EFEA]">{targetUser.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#59645E] dark:text-[#95A59C]">Role:</span>
                <span className="text-[#16201B] dark:text-[#E9EFEA]">{targetUser.role}</span>
              </div>
              {targetUser.department && (
                <div className="flex justify-between">
                  <span className="text-[#59645E] dark:text-[#95A59C]">Department:</span>
                  <span className="text-[#16201B] dark:text-[#E9EFEA]">{targetUser.department}</span>
                </div>
              )}
            </div>

            <p className="text-xs text-[#59645E] dark:text-[#95A59C] leading-relaxed">
              {targetAction === "INACTIVE"
                ? "Deactivating this staff account will prevent the user from logging in to EDU-INSIGHT. Historical academic records, class structures, and audit trails remain preserved."
                : "Reactivating this account will restore active login privileges for this staff member."}
            </p>

            {actionError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/40 rounded-[10px] text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTargetUser(null)}
                disabled={isSubmitting}
                className="text-xs rounded-[10px]"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleStatusChange}
                disabled={isSubmitting}
                className={`text-xs rounded-[10px] ${
                  targetAction === "INACTIVE"
                    ? "bg-rose-600 hover:bg-rose-700 text-white"
                    : "bg-emerald-600 hover:bg-emerald-700 text-white"
                }`}
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Processing...</span>
                  </span>
                ) : targetAction === "INACTIVE" ? (
                  "Confirm Deactivation"
                ) : (
                  "Confirm Activation"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
