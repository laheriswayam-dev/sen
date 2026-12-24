"use client";

import * as React from "react";
import {
  SlidersHorizontal,
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Unauthorized } from "@/components/ui/unauthorized";
import { useAuth } from "@/contexts/auth-context";
import { UserRosterTable, type InstitutionUser } from "@/components/admin/user-roster-table";
import { AddUserModal } from "@/components/admin/add-user-modal";

export default function AdminPage() {
  const { user } = useAuth();

  const [usersList, setUsersList] = React.useState<InstitutionUser[]>([]);
  const [loadingUsers, setLoadingUsers] = React.useState(true);
  const [showAddModal, setShowAddModal] = React.useState(false);
  const [notificationMsg, setNotificationMsg] = React.useState<string | null>(null);

  const isAuthorizedAdmin =
    user?.role === "SUPER_ADMIN" || user?.role === "INSTITUTION_ADMIN";

  const fetchUsers = React.useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await fetch("/api/users");
      if (res.ok) {
        const data = await res.json();
        setUsersList(data.users || []);
      }
    } catch {
      // In preview, maintain current state
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  React.useEffect(() => {
    if (isAuthorizedAdmin) {
      fetchUsers();
    }
  }, [isAuthorizedAdmin, fetchUsers]);

  const handleUserAdded = (newUser: InstitutionUser) => {
    setUsersList((prev) => [newUser, ...prev]);
    setNotificationMsg(`Account provisioned successfully for ${newUser.name} (${newUser.email}).`);
    setTimeout(() => setNotificationMsg(null), 6000);
  };

  // RBAC Boundary Protection
  if (!isAuthorizedAdmin) {
    return (
      <Unauthorized
        title="Administrator Privileges Required"
        description="Institutional administration and user provisioning workflows are restricted to authorized University and Institutional Administrators."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutional Administration & Staff Roster"
        description="Provision, monitor, and manage faculty, mentor, and departmental leadership accounts with strict role-based access control and tenant isolation"
        actions={
          <Button
            onClick={() => setShowAddModal(true)}
            className="btn-pill-primary h-9 gap-1.5 text-xs font-semibold shadow-xs"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#FF9100]" />
            <span>Provision New Staff Account</span>
          </Button>
        }
      />

      {/* Success Notification Banner */}
      {notificationMsg && (
        <div className="p-4 bg-[#F0FDF4] dark:bg-emerald-950/40 border border-[#BBF7D0] dark:border-emerald-800/40 rounded-[20px] text-xs text-[#16A34A] dark:text-emerald-300 flex items-start gap-2.5 shadow-sm animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 mt-0.5 shrink-0" />
          <span className="font-semibold">{notificationMsg}</span>
        </div>
      )}

      {/* Institutional Scoping Info Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-[22px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-xs shadow-olvara">
        <div className="flex items-center gap-3 text-[#16201B] dark:text-[#E9EFEA]">
          <div className="p-2 rounded-[14px] bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA]">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <span className="text-[#59645E] dark:text-[#95A59C]">
            Staff directory strictly scoped to:{" "}
            <strong className="text-[#16201B] dark:text-[#E9EFEA]">MIT Art, Design and Technology University, Pune</strong>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-[#59645E] dark:text-[#95A59C] bg-[#EDF0EC] dark:bg-[#121E1A] px-3 py-1 rounded-[14px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
            Total Provisioned Staff: <strong className="text-[#16201B] dark:text-[#E9EFEA] font-mono"><AnimatedNumber value={usersList.length} /> Accounts</strong>
          </span>
        </div>
      </div>

      {/* User Roster Table */}
      <UserRosterTable
        users={usersList}
        isLoading={loadingUsers}
        onRefresh={fetchUsers}
      />

      {/* Add User Modal */}
      <AddUserModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onUserAdded={handleUserAdded}
      />
    </div>
  );
}
