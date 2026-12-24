"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Menu,
  Search,
  Bell,
  Calendar,
  Clock,
  X,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { RiskBadge } from "@/components/ui/badge";
import { SelectDropdown } from "@/components/ui/select-dropdown";

const ACADEMIC_TERMS = [
  "AY 2024-25 (Odd)",
  "AY 2024-25 (Even)",
  "AY 2023-24 (Even)",
  "AY 2023-24 (Odd)",
];

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const router = useRouter();
  const [selectedTerm, setSelectedTerm] = React.useState(ACADEMIC_TERMS[0]);
  const [showNotifications, setShowNotifications] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<any[]>([]);
  const [searchTotal, setSearchTotal] = React.useState(0);
  const [partialSuggestions, setPartialSuggestions] = React.useState<any[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = React.useState(false);
  const [highlightedIdx, setHighlightedIdx] = React.useState(-1);
  const [currentTime, setCurrentTime] = React.useState<string>("");

  const notifRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLFormElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) +
        " · " +
        now.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  // Close notifications & search dropdown on outside click or Escape key; Cmd/Ctrl+K shortcut
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setShowSearchDropdown(true);
      }
      if (e.key === "Escape") {
        setShowNotifications(false);
        setShowSearchDropdown(false);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSearchDropdown(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Debounced live student search in Global Header
  React.useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchTotal(0);
      setIsSearching(false);
      return;
    }

    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/students?search=${encodeURIComponent(q)}&limit=8`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const json = await res.json();
        if (!active) return;
        setSearchResults(Array.isArray(json.data) ? json.data : []);
        setSearchTotal(json.pagination?.total ?? (json.data?.length || 0));
        setPartialSuggestions(Array.isArray(json.partialSuggestions) ? json.partialSuggestions : []);
        setHighlightedIdx(-1);
      } catch {
        // ignore abort
      } finally {
        if (active) setIsSearching(false);
      }
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  // Synchronize live reassessment updates dispatched from profile or background processes
  React.useEffect(() => {
    const handleReassessEvent = (e: Event) => {
      const custom = e as CustomEvent<{ studentId: string; riskScore: number; riskClassification: string }>;
      if (!custom?.detail?.studentId) return;
      const { studentId, riskScore, riskClassification } = custom.detail;
      setSearchResults((prev) =>
        prev.map((s) => {
          if ((s.studentId || s.id || "").toUpperCase() === studentId.toUpperCase()) {
            return {
              ...s,
              currentRiskScore: riskScore,
              currentRiskLevel: riskClassification,
              riskScore,
              riskLevel: riskClassification,
              riskClassification,
            };
          }
          return s;
        })
      );
    };

    window.addEventListener("student-risk-reassessed", handleReassessEvent);
    return () => window.removeEventListener("student-risk-reassessed", handleReassessEvent);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (highlightedIdx >= 0 && searchResults[highlightedIdx]) {
      const target = searchResults[highlightedIdx];
      setShowSearchDropdown(false);
      router.push(`/students/${target.studentId || target.id}`);
      return;
    }
    if (searchQuery.trim()) {
      setShowSearchDropdown(false);
      router.push(`/students?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-[72px] w-full items-center justify-between px-4 sm:px-6 lg:px-8 bg-transparent">
      {/* Left section: Hamburger (mobile) + Floating Search Capsule (Olvara style) */}
      <div className="flex items-center gap-3 sm:gap-4 flex-1 max-w-xl">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open mobile navigation menu"
          className="md:hidden rounded-[14px] p-2 bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-sm text-[#16201B] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255446]/40"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        {/* Olvara Signature Pill Search */}
        <form
          ref={searchRef}
          onSubmit={handleSearchSubmit}
          className="relative w-full max-w-md hidden sm:block"
        >
          <div className="relative flex items-center">
            <Search className="absolute left-3.5 h-4 w-4 text-[#59645E] dark:text-[#95A59C] pointer-events-none" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setShowSearchDropdown(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSearchDropdown(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" && searchResults.length > 0) {
                  e.preventDefault();
                  setHighlightedIdx((prev) => (prev + 1) % searchResults.length);
                } else if (e.key === "ArrowUp" && searchResults.length > 0) {
                  e.preventDefault();
                  setHighlightedIdx((prev) =>
                    prev <= 0 ? searchResults.length - 1 : prev - 1
                  );
                }
              }}
              placeholder="Search students by name, PRN, email, or class…"
              aria-label="Global student and cohort search"
              className="w-full h-10 pl-10 pr-16 text-[13.5px] font-medium bg-[#FBFCFA] dark:bg-[#172621] text-[#16201B] dark:text-[#E9EFEA] placeholder:text-[#59645E]/60 dark:placeholder:text-[#95A59C]/60 border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[23px] shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)] dark:shadow-[0_4px_20px_-10px_rgba(0,0,0,0.5)] focus:outline-none focus:ring-2 focus:ring-[#255446]/20 focus:border-[#255446] transition-all"
            />
            <div className="absolute right-3 flex items-center gap-1.5">
              {isSearching && (
                <Loader2 className="w-3.5 h-3.5 text-[#59645E] dark:text-[#95A59C] animate-spin" />
              )}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchResults([]);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear global search"
                  className="p-0.5 rounded-full text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <kbd className="hidden lg:inline-flex h-5 items-center px-1.5 text-[10px] font-mono font-medium text-[#59645E] dark:text-[#95A59C] bg-[#EDF0EC] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[6px]">
                ⌘K
              </kbd>
            </div>
          </div>

          <AnimatePresence>
            {showSearchDropdown && searchQuery.trim().length > 0 && (
              <motion.div
                role="listbox"
                aria-label="Global Student Search Results"
                initial={{ opacity: 0, scale: 0.98, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="absolute left-0 right-0 mt-2 rounded-[20px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] shadow-[0_24px_50px_-20px_rgba(10,24,18,0.45)] dark:shadow-[0_24px_50px_-20px_rgba(0,0,0,0.85)] overflow-hidden z-50"
              >
              <div className="px-4 py-2 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] flex items-center justify-between text-[11px] font-semibold text-[#59645E] dark:text-[#95A59C]">
                <span>
                  {isSearching
                    ? "Searching institutional roster..."
                    : `${searchTotal} matching student${searchTotal === 1 ? "" : "s"}`}
                </span>
                <span className="font-mono text-[10px]">RBAC Scoped</span>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-[rgba(20,32,27,0.05)] dark:divide-white/[0.06]">
                {searchResults.length > 0 ? (
                  searchResults.map((stu, idx) => (
                    <button
                      key={stu.studentId || stu.id}
                      type="button"
                      role="option"
                      aria-selected={idx === highlightedIdx}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setShowSearchDropdown(false);
                        router.push(`/students/${stu.studentId || stu.id}`);
                      }}
                      className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                        idx === highlightedIdx
                          ? "bg-[#EBDFC6]/45 dark:bg-white/[0.08]"
                          : "hover:bg-[rgba(20,32,27,0.03)] dark:hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-xs text-[#16201B] dark:text-[#E9EFEA] truncate">
                          {stu.firstName} {stu.lastName}
                        </div>
                        <div className="text-[11px] font-mono text-[#59645E] dark:text-[#95A59C] truncate">
                          {stu.studentId} · {stu.department} · {stu.academicYear || "TY"} Div {stu.division || "1"}
                        </div>
                      </div>
                      <RiskBadge
                        level={(stu.riskClassification || stu.currentRiskLevel || stu.riskLevel || "LOW") as any}
                        size="sm"
                        isInsufficientData={Boolean(stu.isInsufficientData)}
                      />
                    </button>
                  ))
                ) : !isSearching ? (
                  partialSuggestions.length > 0 ? (
                    <div className="p-3">
                      <div className="px-2 py-1 text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                        No full-name match found for &ldquo;{searchQuery.trim()}&rdquo;.
                      </div>
                      <div className="px-2 pb-2 text-[10.5px] text-[#59645E] dark:text-[#95A59C]">
                        Possible individual-token matches (students matching words separately):
                      </div>
                      <div className="divide-y divide-[rgba(20,32,27,0.05)] dark:divide-white/[0.06]">
                        {partialSuggestions.map((item) => (
                          <button
                            key={item.studentId}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setShowSearchDropdown(false);
                              router.push(`/students/${item.studentId}`);
                            }}
                            className="w-full text-left px-2 py-2 flex items-center justify-between gap-2 hover:bg-[rgba(20,32,27,0.03)] dark:hover:bg-white/[0.04] rounded-lg transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-xs text-[#16201B] dark:text-[#E9EFEA] truncate">
                                {item.name}
                              </div>
                              <div className="text-[10.5px] font-mono text-[#59645E] dark:text-[#95A59C] truncate">
                                {item.studentId} · {item.department}
                              </div>
                            </div>
                            <span className="px-2 py-0.5 text-[9.5px] font-semibold bg-[#EBDFC6]/60 dark:bg-white/[0.1] text-[#255446] dark:text-[#34D399] rounded-full shrink-0">
                              Matches &ldquo;{item.matchedToken}&rdquo;
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="px-4 py-6 text-center text-xs text-[#59645E] dark:text-[#95A59C]">
                      No students found matching &ldquo;{searchQuery.trim()}&rdquo;
                    </div>
                  )
                ) : null}
              </div>

              <button
                type="submit"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setShowSearchDropdown(false);
                  router.push(`/students?search=${encodeURIComponent(searchQuery.trim())}`);
                }}
                className="w-full px-4 py-2.5 bg-[#F3F5F1] dark:bg-[#121E1A] hover:bg-[#EBDFC6]/40 dark:hover:bg-white/[0.06] border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] flex items-center justify-between text-xs font-semibold text-[#255446] dark:text-[#34D399]"
              >
                <span>View all results for &ldquo;{searchQuery.trim()}&rdquo; in Student Directory</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              </motion.div>
            )}
          </AnimatePresence>
        </form>
      </div>

      {/* Right Section: Campus Clock + Term Selector + Theme Toggle + Notifications + User Profile */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Olvara Clock Badge */}
        {currentTime && (
          <div className="hidden xl:flex items-center gap-1.5 px-3.5 py-1.5 bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[21px] text-[12px] font-medium text-[#16201B] dark:text-[#E9EFEA] shadow-sm">
            <Clock className="w-3.5 h-3.5 text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
            <span>{currentTime}</span>
            <span className="text-[#59645E] dark:text-[#95A59C] text-[11px]">· Pune</span>
          </div>
        )}

        {/* Academic Term Selector Pill with Smooth SelectDropdown */}
        <div className="hidden lg:block">
          <SelectDropdown
            value={selectedTerm}
            onChange={(val) => setSelectedTerm(val)}
            icon={Calendar}
            size="sm"
            widthClass="w-48"
            options={ACADEMIC_TERMS.map((term) => ({
              value: term,
              label: term,
            }))}
          />
        </div>

        {/* Notifications Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setShowNotifications(!showNotifications)}
            aria-label="View system notifications"
            aria-expanded={showNotifications}
            className="flex h-10 w-10 items-center justify-center rounded-[20px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[#16201B] dark:text-[#E9EFEA] shadow-sm hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B] transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255446]/40 cursor-pointer"
          >
            <Bell className="h-4 w-4 text-[#59645E] dark:text-[#95A59C]" aria-hidden="true" />
          </button>

          <AnimatePresence>
            {showNotifications && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="absolute right-0 mt-2 w-80 rounded-[22px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] p-3 shadow-[0_24px_50px_-20px_rgba(20,40,32,0.35)] dark:shadow-[0_24px_50px_-20px_rgba(0,0,0,0.85)] z-50 overflow-hidden"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] px-1">
                  <span className="text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA]">System Notifications</span>
                  <span className="text-[11px] font-mono text-[#59645E] dark:text-[#95A59C]">3 New</span>
                </div>
                <div className="py-2 space-y-1.5 text-xs">
                  <div className="p-2 rounded-[14px] bg-[#F3F5F1] dark:bg-[#121E1A] hover:bg-[#EDF0EC] dark:hover:bg-[#1A2A24] transition-colors cursor-pointer">
                    <div className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">AY 2024-25 Assessment Synced</div>
                    <div className="text-[11px] text-[#59645E] dark:text-[#95A59C]">Full cohort risk re-scored across 6 departments.</div>
                  </div>
                  <div className="p-2 rounded-[14px] bg-[#FDF2F2] dark:bg-rose-950/30 hover:bg-[#FCE8E8] dark:hover:bg-rose-950/50 transition-colors cursor-pointer">
                    <div className="font-semibold text-[#991B1B] dark:text-rose-400">12 Critical Attendance Alerts</div>
                    <div className="text-[11px] text-[#991B1B]/80 dark:text-rose-400/80">Students fallen below 75% threshold in CSE.</div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Theme Switcher */}
        <ThemeToggle variant="compact" />
      </div>
    </header>
  );
}
