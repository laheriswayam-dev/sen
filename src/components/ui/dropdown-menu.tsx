"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { isReducedMotion } from "@/lib/motion/gsap-motion";

export interface DropdownMenuItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: string;
  badgeVariant?: "primary" | "warning" | "danger" | "neutral";
  disabled?: boolean;
  destructive?: boolean;
  onClick?: () => void;
  href?: string;
}

export interface DropdownMenuProps {
  trigger: React.ReactNode;
  items: DropdownMenuItem[];
  align?: "left" | "right" | "center";
  widthClass?: string;
  className?: string;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  closeOnSelect?: boolean;
}

/**
 * Polished, accessible dropdown menu with Framer Motion spring physics.
 * Features:
 *  - Subtle fade, scale, and y-axis translation
 *  - Click-outside and Escape key dismissal
 *  - Full keyboard navigation (ArrowUp, ArrowDown, Home, End, Enter)
 *  - High z-index (z-50) preventing clipping behind cards or containers
 *  - Reduced-motion accessibility compliance
 */
export function DropdownMenu({
  trigger,
  items,
  align = "right",
  widthClass = "w-56",
  className = "",
  header,
  footer,
  closeOnSelect = true,
}: DropdownMenuProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [highlightedIdx, setHighlightedIdx] = React.useState(-1);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const toggle = React.useCallback(() => {
    setIsOpen((prev) => {
      if (!prev) setHighlightedIdx(0);
      return !prev;
    });
  }, []);

  const close = React.useCallback(() => {
    setIsOpen(false);
    setHighlightedIdx(-1);
  }, []);

  // Click outside and Escape key handler
  React.useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        close();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIdx((prev) => (prev + 1) % items.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIdx((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
      } else if (e.key === "Home") {
        e.preventDefault();
        setHighlightedIdx(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setHighlightedIdx(items.length - 1);
      } else if (e.key === "Enter" || e.key === " ") {
        if (highlightedIdx >= 0 && highlightedIdx < items.length) {
          const selected = items[highlightedIdx];
          if (!selected.disabled && selected.onClick) {
            e.preventDefault();
            selected.onClick();
            if (closeOnSelect) close();
          }
        }
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, items, highlightedIdx, close, closeOnSelect]);

  const alignClass =
    align === "left"
      ? "left-0 origin-top-left"
      : align === "center"
      ? "left-1/2 -translate-x-1/2 origin-top"
      : "right-0 origin-top-right";

  const reduceMotion = isReducedMotion();

  return (
    <div ref={containerRef} className={cn("relative inline-block text-left", className)}>
      <div
        role="button"
        tabIndex={0}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
            e.preventDefault();
            toggle();
          }
        }}
        className="cursor-pointer inline-flex items-center"
      >
        {trigger}
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={menuRef}
            role="menu"
            aria-orientation="vertical"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: -4 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              "absolute mt-2 rounded-[18px] bg-[#FBFCFA] dark:bg-[#172621]",
              "border border-[rgba(20,32,27,0.1)] dark:border-white/[0.12]",
              "shadow-[0_20px_45px_-12px_rgba(20,32,27,0.18),0_4px_12px_rgba(20,32,27,0.06)] dark:shadow-[0_24px_50px_-20px_rgba(0,0,0,0.85)]",
              "p-1.5 focus:outline-none z-50 overflow-hidden",
              alignClass,
              widthClass
            )}
          >
            {header && (
              <div className="px-3 py-2 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] mb-1">
                {header}
              </div>
            )}

            <div className="space-y-0.5">
              {items.map((item, idx) => {
                const isHighlighted = idx === highlightedIdx;
                const Icon = item.icon;

                return (
                  <button
                    key={item.id}
                    role="menuitem"
                    type="button"
                    disabled={item.disabled}
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    onClick={() => {
                      if (!item.disabled && item.onClick) {
                        item.onClick();
                        if (closeOnSelect) close();
                      }
                    }}
                    className={cn(
                      "w-full text-left px-3 py-2 rounded-[12px] text-[13px] font-medium",
                      "flex items-center justify-between gap-2 transition-colors",
                      item.disabled
                        ? "opacity-40 cursor-not-allowed text-[#59645E]"
                        : item.destructive
                        ? "text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        : isHighlighted
                        ? "bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.08] text-[#16201B] dark:text-[#E9EFEA]"
                        : "text-[#16201B] dark:text-[#E9EFEA] hover:bg-[rgba(20,32,27,0.04)] dark:hover:bg-white/[0.05]"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {Icon && <Icon className="w-4 h-4 text-[#59645E] dark:text-[#95A59C] flex-shrink-0" />}
                      <span className="truncate">{item.label}</span>
                    </div>

                    {item.badge && (
                      <span
                        className={cn(
                          "px-1.5 py-0.5 text-[10px] font-semibold rounded-full shrink-0 font-mono",
                          item.badgeVariant === "primary"
                            ? "bg-[#255446]/10 text-[#255446] dark:bg-emerald-950/50 dark:text-emerald-300"
                            : item.badgeVariant === "warning"
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                            : item.badgeVariant === "danger"
                            ? "bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                            : "bg-[rgba(20,32,27,0.06)] text-[#59645E] dark:bg-white/10 dark:text-[#95A59C]"
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {footer && (
              <div className="mt-1 pt-1 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                {footer}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

