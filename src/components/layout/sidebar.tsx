"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Users,
  AlertTriangle,
  HeartHandshake,
  FileBarChart2,
  SlidersHorizontal,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  GraduationCap,
  ShieldCheck,
  Server,
  LogOut,
  HelpCircle,
  Activity,
  Sun,
  Moon,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Permission } from "@/lib/auth/rbac";
import { useTheme } from "@/contexts/theme-context";

interface NavSubItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  badgeVariant?: "critical" | "warning" | "neutral";
  requiredPermission?: Permission;
}

interface NavGroup {
  id: string;
  title: string;
  items: NavSubItem[];
  requiredPermission?: Permission;
}

const NAVIGATION_GROUPS: NavGroup[] = [
  {
    id: "campus",
    title: "Campus",
    items: [
      { title: "Overview", href: "/", icon: LayoutDashboard },
      { title: "Students", href: "/students", icon: Users, requiredPermission: "students:view_assigned" },
      { title: "Faculty Directory", href: "/faculty", icon: GraduationCap },
    ],
  },
  {
    id: "academic",
    title: "Academic",
    items: [
      { title: "Risk & Trends", href: "/analytics", icon: AlertTriangle, requiredPermission: "risk:view_assigned" },
      { title: "Reports", href: "/reports", icon: FileBarChart2, requiredPermission: "students:export_reports" },
      { title: "AI Advisor (Demo)", href: "/ai-advisor", icon: Sparkles },
    ],
  },
  {
    id: "support",
    title: "Student Support",
    items: [
      { title: "Support Cases", href: "/interventions", icon: HeartHandshake, requiredPermission: "interventions:manage_assigned" },
    ],
  },
  {
    id: "governance",
    title: "Governance",
    items: [
      { title: "Administration", href: "/admin", icon: SlidersHorizontal, requiredPermission: "users:manage" },
      { title: "ERP Connector", href: "/erp-integration", icon: Server, requiredPermission: "institution:configure" },
      { title: "System Status", href: "/system-status", icon: Activity },
      { title: "Settings", href: "/settings", icon: Settings },
    ],
  },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const { user, hasPermission, logout } = useAuth();
  const { theme, resolvedTheme, toggleTheme } = useTheme();

  // Expanded categories state
  const [expandedGroups, setExpandedGroups] = React.useState<Record<string, boolean>>({
    campus: true,
    academic: true,
    support: true,
    governance: true,
  });

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  // Filter groups and items based on actual authenticated permissions
  const visibleGroups = React.useMemo(() => {
    return NAVIGATION_GROUPS.map((group) => {
      const visibleItems = group.items.filter((item) => {
        if (!item.requiredPermission) return true;
        return hasPermission(item.requiredPermission);
      });
      return {
        ...group,
        items: visibleItems,
      };
    }).filter((group) => group.items.length > 0);
  }, [hasPermission]);

  const getRoleLabel = () => {
    switch (user?.role) {
      case "SUPER_ADMIN":
        return "Super Administrator";
      case "INSTITUTION_ADMIN":
        return "Campus Administrator";
      case "DEPARTMENT_HEAD":
        return user.department ? `HOD — ${user.department}` : "Department Head";
      case "FACULTY_MEMBER":
        return "Faculty Member";
      case "MENTOR":
      case "FACULTY_MENTOR":
        return "Academic Mentor";
      default:
        return "Authorized Staff";
    }
  };

  return (
    <aside
      aria-label="Primary Navigation"
      className={cn(
        "hidden md:flex flex-col flex-shrink-0 h-full transition-all duration-300 ease-in-out select-none z-30",
        "p-3.5 pl-3.5 pr-1",
        collapsed ? "w-[88px]" : "w-[260px]"
      )}
    >
      {/* Floating Curved Dark Forest Capsule Panel (Signature Olvara element) */}
      <div
        className={cn(
          "flex-1 flex flex-col h-full bg-[#15241F] dark:bg-[#0A120F] text-[#FBFCFA] rounded-[26px]",
          "border border-white/[0.08] dark:border-white/[0.06] shadow-[0_24px_50px_-30px_rgba(10,24,18,0.55)] dark:shadow-[0_24px_50px_-30px_rgba(0,0,0,0.8)]",
          "p-3.5 transition-all duration-300 overflow-hidden relative"
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            "flex-shrink-0 flex items-center pb-3.5 mb-2 border-b border-white/[0.08] dark:border-white/[0.06]",
            collapsed ? "justify-center" : "justify-between px-1"
          )}
        >
          <Link
            href="/"
            className={cn(
              "flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-[14px]",
              collapsed && "justify-center"
            )}
            aria-label="MIT-ADT EDU-INSIGHT Home"
          >
            {/* Logo Mark Capsule */}
            <div className="flex-shrink-0 flex h-9 w-9 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#512A74] to-[#255446] border border-[#FFCB50]/30 text-white shadow-sm">
              <GraduationCap className="h-5 w-5 text-[#FFCB50]" aria-hidden="true" />
            </div>

            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className="font-semibold text-[13.5px] tracking-tight text-white leading-tight">
                  MIT-ADT
                </span>
                <span className="text-[10px] text-white/50 tracking-wide font-medium">
                  EDU-INSIGHT
                </span>
              </div>
            )}
          </Link>

          {/* Sidebar Collapse Toggle Button */}
          {!collapsed && (
            <button
              type="button"
              onClick={onToggle}
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-[10px] text-white/40 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Collapsed Expand Button */}
        {collapsed && (
          <div className="flex justify-center mb-2">
            <button
              type="button"
              onClick={onToggle}
              aria-label="Expand sidebar"
              className="p-1.5 rounded-[10px] text-white/40 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Navigation Groups List */}
        <nav className="flex-1 min-h-0 overflow-y-auto space-y-3 py-1 pr-0.5 custom-scrollbar" aria-label="Main menu">
          {visibleGroups.map((group) => {
            const isExpanded = expandedGroups[group.id] ?? true;

            return (
              <div key={group.id} className="space-y-1">
                {/* Group Heading with Accordion Toggle */}
                {!collapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="w-full flex items-center justify-between px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-white/40 hover:text-white/70 transition-colors"
                    aria-expanded={isExpanded}
                  >
                    <span>{group.title}</span>
                    <ChevronDown
                      className={cn(
                        "w-3 h-3 text-white/40 transition-transform duration-200",
                        isExpanded ? "transform rotate-0" : "transform -rotate-90"
                      )}
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <div className="w-full h-px bg-white/[0.08] my-2" />
                )}

                {/* Group Items */}
                <AnimatePresence initial={false}>
                  {(collapsed || isExpanded) && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18, ease: "easeInOut" }}
                      className="space-y-0.5 overflow-hidden"
                    >
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive =
                          item.href === "/"
                            ? pathname === "/"
                            : pathname.startsWith(item.href);

                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            title={collapsed ? item.title : undefined}
                            aria-current={isActive ? "page" : undefined}
                            className={cn(
                              "relative flex items-center gap-3 px-3 py-2 text-[13px] font-medium rounded-[14px] transition-colors group",
                              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50",
                              collapsed && "justify-center px-0 py-2.5",
                              isActive
                                ? "text-[#15241F] font-semibold"
                                : "text-white/70 hover:text-white hover:bg-white/[0.06]"
                            )}
                          >
                            {/* Active Floating Pill Background with Framer Motion Layout Transition */}
                            {isActive && (
                              <motion.div
                                layoutId="activeNavPill"
                                transition={{
                                  type: "spring",
                                  stiffness: 380,
                                  damping: 32,
                                }}
                                className="absolute inset-0 bg-[#EBDFC6] text-[#15241F] rounded-[14px] shadow-sm z-0"
                              />
                            )}

                            {/* Nav Item Content (Z-10 to sit above animated active pill) */}
                            <span className="relative z-10 flex items-center justify-center">
                              <Icon
                                className={cn(
                                  "h-4 w-4 transition-transform group-hover:scale-105",
                                  isActive ? "text-[#15241F]" : "text-white/60 group-hover:text-white"
                                )}
                                aria-hidden="true"
                              />
                            </span>

                            {!collapsed && (
                              <span className="relative z-10 truncate leading-none">
                                {item.title}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>

        {/* User Profile Card & Action Bar (Anchored inside the capsule footer) */}
        <div className="pt-3 mt-auto flex-shrink-0 border-t border-white/[0.08] dark:border-white/[0.06]">
          <div
            className={cn(
              "flex flex-col gap-2 p-2 rounded-[16px] bg-white/[0.04] dark:bg-white/[0.02] border border-white/[0.06] dark:border-white/[0.04]",
              collapsed && "items-center"
            )}
          >
            {/* User Info Row */}
            <div className={cn("flex items-center gap-2.5 min-w-0", collapsed && "justify-center")}>
              <div className="h-8 w-8 rounded-full bg-[#255446] border border-white/20 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                {user?.name ? user.name.slice(0, 2).toUpperCase() : (user?.role ? user.role.slice(0, 2) : "AU")}
              </div>

              {!collapsed && (
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="text-[12.5px] font-semibold text-white truncate leading-tight">
                    {user?.name || getRoleLabel()}
                  </span>
                  <span className="text-[10px] text-white/60 font-medium leading-tight mt-0.5" title={getRoleLabel()}>
                    {getRoleLabel()}
                  </span>
                </div>
              )}
            </div>

            {/* Bottom Actions Row: Theme, Settings, Help, Sign Out */}
            {!collapsed ? (
              <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.06] text-white/50 text-xs">
                <button
                  type="button"
                  onClick={toggleTheme}
                  title={`Switch to ${resolvedTheme === "light" ? "dark" : "light"} theme`}
                  className="p-1 rounded-[8px] hover:text-white hover:bg-white/10 transition-colors"
                >
                  {resolvedTheme === "dark" ? (
                    <Sun className="h-3.5 w-3.5 text-[#FFCB50]" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" />
                  )}
                </button>

                <Link
                  href="/settings"
                  title="Institutional Settings"
                  className="p-1 rounded-[8px] hover:text-white hover:bg-white/10 transition-colors"
                >
                  <Settings className="h-3.5 w-3.5" />
                </Link>

                <Link
                  href="/system-status"
                  title="System Status & Health"
                  className="p-1 rounded-[8px] hover:text-white hover:bg-white/10 transition-colors"
                >
                  <Activity className="h-3.5 w-3.5" />
                </Link>

                <button
                  type="button"
                  onClick={logout}
                  title="Sign out of EDU-INSIGHT"
                  className="p-1 rounded-[8px] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={toggleTheme}
                  title="Toggle theme"
                  className="p-1.5 rounded-[8px] text-white/50 hover:text-white hover:bg-white/10 transition-colors"
                >
                  {resolvedTheme === "dark" ? (
                    <Sun className="h-3.5 w-3.5 text-[#FFCB50]" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={logout}
                  title="Sign out"
                  className="p-1.5 rounded-[8px] text-white/50 hover:text-rose-400 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
