"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  AlertTriangle,
  HeartHandshake,
  FileBarChart2,
  SlidersHorizontal,
  Settings,
  X,
  GraduationCap,
  LogOut,
  Server,
  Activity,
  Sun,
  Moon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Permission } from "@/lib/auth/rbac";
import { useTheme } from "@/contexts/theme-context";

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
}

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredPermission?: Permission;
}

const allNavItems: NavItem[] = [
  { title: "Overview", href: "/", icon: LayoutDashboard },
  { title: "Students", href: "/students", icon: Users, requiredPermission: "students:view_assigned" },
  { title: "Faculty Directory", href: "/faculty", icon: GraduationCap },
  { title: "Support Cases", href: "/interventions", icon: HeartHandshake, requiredPermission: "interventions:manage_assigned" },
  { title: "Risk & Trends", href: "/analytics", icon: AlertTriangle, requiredPermission: "risk:view_assigned" },
  { title: "Reports", href: "/reports", icon: FileBarChart2, requiredPermission: "students:export_reports" },
  { title: "Administration", href: "/admin", icon: SlidersHorizontal, requiredPermission: "users:manage" },
  { title: "ERP Connector", href: "/erp-integration", icon: Server, requiredPermission: "institution:configure" },
  { title: "System Status", href: "/system-status", icon: Activity },
  { title: "Settings", href: "/settings", icon: Settings },
];

export function MobileNav({ isOpen, onClose }: MobileNavProps) {
  const pathname = usePathname();
  const drawerRef = React.useRef<HTMLDivElement>(null);
  const { user, hasPermission, logout } = useAuth();
  const { theme, resolvedTheme, toggleTheme } = useTheme();

  const visibleNavItems = allNavItems.filter((item) => {
    if (!item.requiredPermission) return true;
    return hasPermission(item.requiredPermission);
  });

  const getRoleLabel = () => {
    switch (user?.role) {
      case "SUPER_ADMIN":
        return "Super Administrator";
      case "INSTITUTION_ADMIN":
        return "Campus Administrator";
      case "DEPARTMENT_HEAD":
        return user?.department ? `HOD — ${user.department}` : "Department Head";
      case "FACULTY_MEMBER":
        return "Faculty Member";
      case "MENTOR":
      case "FACULTY_MENTOR":
        return "Academic Mentor";
      default:
        return "Authorized Staff";
    }
  };

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 md:hidden flex p-3 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile Navigation"
        className="w-full max-w-xs h-[calc(100vh-24px)] flex flex-col bg-[#15241F] dark:bg-[#0A120F] text-[#FBFCFA] rounded-[26px] border border-white/[0.08] dark:border-white/[0.06] shadow-2xl p-4 animate-in slide-in-from-left duration-250"
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/[0.08] dark:border-white/[0.06] flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#512A74] to-[#255446] border border-[#FFCB50]/30 text-white">
              <GraduationCap className="h-5 w-5 text-[#FFCB50]" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-bold text-white leading-tight">MIT-ADT</div>
              <div className="text-[10px] text-white/50 uppercase tracking-wider font-semibold">EDU-INSIGHT</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="p-2 rounded-[12px] text-white/50 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation items */}
        <nav className="flex-1 min-h-0 overflow-y-auto py-3 space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2.5 text-[14px] font-semibold rounded-[14px] transition-colors",
                  isActive
                    ? "bg-[#ebdfc6] text-[#15241F] shadow-sm"
                    : "text-white/65 hover:text-white hover:bg-white/[0.06]"
                )}
              >
                <Icon className={cn("h-4 w-4", isActive ? "text-[#15241F]" : "text-white/60")} />
                <span>{item.title}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Card & Actions (Anchored at footer) */}
        <div className="pt-3 mt-auto flex-shrink-0 border-t border-white/[0.08] dark:border-white/[0.06] space-y-2">
          <div className="flex items-center justify-between p-2 rounded-[14px] bg-white/[0.04] dark:bg-white/[0.02] border border-white/[0.06] dark:border-white/[0.04]">
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-8 w-8 rounded-full bg-[#255446] border border-white/20 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                {user?.name ? user.name.slice(0, 2).toUpperCase() : (user?.role ? user.role.slice(0, 2) : "AU")}
              </div>
              <div className="truncate">
                <div className="text-xs font-semibold text-white truncate">{user?.name || getRoleLabel()}</div>
                <div className="text-[10px] text-white/50 truncate leading-tight mt-0.5">{getRoleLabel()}</div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleTheme}
                title="Toggle Theme"
                className="p-1.5 text-white/60 hover:text-white"
              >
                {resolvedTheme === "dark" ? (
                  <Sun className="h-4 w-4 text-[#FFCB50]" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  logout();
                }}
                className="p-1.5 text-rose-400 hover:text-rose-300"
                title="Sign Out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
