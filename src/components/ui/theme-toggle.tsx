"use client";

import * as React from "react";
import { Sun, Moon, Laptop } from "lucide-react";
import { useTheme, ThemeMode } from "@/contexts/theme-context";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  className?: string;
  variant?: "button" | "dropdown" | "compact";
}

export function ThemeToggle({ className, variant = "button" }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();
  const [isOpen, setIsOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  // Close dropdown on outside click or Escape
  React.useEffect(() => {
    if (!isOpen) return;
    const handleDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isOpen]);

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={`Switch to ${resolvedTheme === "light" ? "dark" : "light"} mode`}
        title={`Switch to ${resolvedTheme === "light" ? "dark" : "light"} mode`}
        className={cn(
          "p-2 rounded-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255446]/50",
          "text-[#59645E] hover:text-[#16201B] hover:bg-[rgba(20,32,27,0.06)]",
          "dark:text-[#95A59C] dark:hover:text-[#E9EFEA] dark:hover:bg-white/[0.08]",
          className
        )}
      >
        {resolvedTheme === "dark" ? (
          <Sun className="w-4 h-4 text-[#FFCB50] transition-transform rotate-0 scale-100" />
        ) : (
          <Moon className="w-4 h-4 text-[#255446] transition-transform rotate-0 scale-100" />
        )}
      </button>
    );
  }

  if (variant === "dropdown") {
    return (
      <div className={cn("relative inline-block text-left", className)} ref={menuRef}>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-haspopup="true"
          aria-label="Theme settings"
          className="flex items-center gap-2 px-2.5 py-1.5 rounded-[12px] bg-[rgba(20,32,27,0.04)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA] hover:bg-[rgba(20,32,27,0.08)] dark:hover:bg-white/[0.1] text-xs font-semibold transition-colors"
        >
          {resolvedTheme === "dark" ? (
            <Moon className="w-3.5 h-3.5 text-[#FFCB50]" />
          ) : (
            <Sun className="w-3.5 h-3.5 text-[#D39447]" />
          )}
          <span className="capitalize text-[11px] font-medium">{theme}</span>
        </button>

        {isOpen && (
          <div className="absolute right-0 mt-2 w-36 rounded-[16px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.1)] dark:border-white/[0.1] shadow-lg py-1 z-50 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setTheme("light");
                setIsOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors",
                theme === "light"
                  ? "bg-[#EBDFC6] text-[#15241F] font-semibold"
                  : "text-[#16201B] dark:text-[#E9EFEA] hover:bg-[rgba(20,32,27,0.04)] dark:hover:bg-white/[0.06]"
              )}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTheme("dark");
                setIsOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors",
                theme === "dark"
                  ? "bg-[#255446] text-[#FBFCFA] font-semibold"
                  : "text-[#16201B] dark:text-[#E9EFEA] hover:bg-[rgba(20,32,27,0.04)] dark:hover:bg-white/[0.06]"
              )}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTheme("system");
                setIsOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors",
                theme === "system"
                  ? "bg-[#255446] text-[#FBFCFA] font-semibold"
                  : "text-[#16201B] dark:text-[#E9EFEA] hover:bg-[rgba(20,32,27,0.04)] dark:hover:bg-white/[0.06]"
              )}
            >
              <Laptop className="w-3.5 h-3.5" />
              <span>System</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // Default "button" variant: pill button with icon and label
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${resolvedTheme === "light" ? "dark" : "light"} mode`}
      title={`Current: ${resolvedTheme} mode. Click to toggle.`}
      className={cn(
        "inline-flex items-center gap-2 px-3 py-1.5 rounded-[14px] text-xs font-semibold transition-all",
        "bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]",
        "text-[#16201B] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B]",
        "shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255446]/50",
        className
      )}
    >
      {resolvedTheme === "dark" ? (
        <>
          <Sun className="w-3.5 h-3.5 text-[#FFCB50]" />
          <span>Light Mode</span>
        </>
      ) : (
        <>
          <Moon className="w-3.5 h-3.5 text-[#255446]" />
          <span>Dark Mode</span>
        </>
      )}
    </button>
  );
}

