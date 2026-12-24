"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Check, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { isReducedMotion } from "@/lib/motion/gsap-motion";

export interface SelectOption {
  value: string;
  label: string;
  badge?: string;
  description?: string;
  disabled?: boolean;
}

export interface SelectDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  label?: string;
  icon?: React.ComponentType<{ className?: string }>;
  searchable?: boolean;
  disabled?: boolean;
  widthClass?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

/**
 * Reusable, smooth SelectDropdown component.
 * Replaces crude native HTML select tags with a tactile, accessible, beautifully styled dropdown.
 */
export function SelectDropdown({
  value,
  onChange,
  options,
  placeholder = "Select an option",
  label,
  icon: Icon,
  searchable = false,
  disabled = false,
  widthClass = "w-full min-w-[160px]",
  className = "",
  size = "md",
}: SelectDropdownProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [highlightedIdx, setHighlightedIdx] = React.useState(-1);

  const containerRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  const filteredOptions = React.useMemo(() => {
    if (!searchable || !searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase().trim();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description && opt.description.toLowerCase().includes(q))
    );
  }, [options, searchable, searchQuery]);

  const toggle = () => {
    if (disabled) return;
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setSearchQuery("");
        const selectedIdx = filteredOptions.findIndex((opt) => opt.value === value);
        setHighlightedIdx(selectedIdx >= 0 ? selectedIdx : 0);
        setTimeout(() => searchInputRef.current?.focus(), 50);
      }
      return next;
    });
  };

  const close = () => {
    setIsOpen(false);
    setSearchQuery("");
    setHighlightedIdx(-1);
  };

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
        setHighlightedIdx((prev) => (prev + 1) % filteredOptions.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIdx((prev) => (prev <= 0 ? filteredOptions.length - 1 : prev - 1));
      } else if (e.key === "Enter" && highlightedIdx >= 0) {
        e.preventDefault();
        const selected = filteredOptions[highlightedIdx];
        if (selected && !selected.disabled) {
          onChange(selected.value);
          close();
        }
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, filteredOptions, highlightedIdx, onChange]);

  const sizeClasses =
    size === "sm"
      ? "h-8 px-2.5 text-xs rounded-[10px]"
      : size === "lg"
      ? "h-11 px-4 text-sm rounded-[14px]"
      : "h-9 px-3 text-[13px] rounded-[12px]";

  const reduceMotion = isReducedMotion();

  return (
    <div ref={containerRef} className={cn("relative inline-block text-left", widthClass, className)}>
      {label && (
        <label className="text-[11px] font-mono font-semibold uppercase text-[#59645E] dark:text-[#95A59C] block mb-1">
          {label}
        </label>
      )}

      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={cn(
          "w-full flex items-center justify-between gap-2 transition-all font-medium",
          "bg-[#FBFCFA] dark:bg-[#172621] text-[#16201B] dark:text-[#E9EFEA]",
          "border border-[rgba(20,32,27,0.1)] dark:border-white/[0.12]",
          "shadow-[0_1px_2px_rgba(20,32,27,0.04)] hover:border-[#255446]/40",
          "focus:outline-none focus:ring-2 focus:ring-[#255446]/20 focus:border-[#255446]",
          disabled && "opacity-50 cursor-not-allowed",
          sizeClasses
        )}
      >
        <div className="flex items-center gap-2 truncate min-w-0">
          {Icon && <Icon className="w-4 h-4 text-[#59645E] dark:text-[#95A59C] flex-shrink-0" />}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>

        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 text-[#59645E] dark:text-[#95A59C] transition-transform duration-200 flex-shrink-0",
            isOpen && "transform rotate-180"
          )}
          aria-hidden="true"
        />
      </button>

      {/* Animated Dropdown Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="listbox"
            tabIndex={-1}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              "absolute left-0 mt-1.5 w-full min-w-[180px] rounded-[16px]",
              "bg-[#FBFCFA] dark:bg-[#172621]",
              "border border-[rgba(20,32,27,0.12)] dark:border-white/[0.14]",
              "shadow-[0_18px_40px_-10px_rgba(20,32,27,0.22),0_4px_12px_rgba(20,32,27,0.06)] dark:shadow-[0_24px_50px_-20px_rgba(0,0,0,0.85)]",
              "p-1.5 z-50 overflow-hidden"
            )}
          >
            {searchable && (
              <div className="relative mb-1 px-1 pt-1">
                <Search className="w-3.5 h-3.5 text-[#59645E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter options..."
                  className="w-full h-8 pl-8 pr-2.5 text-xs rounded-[8px] bg-[#F3F5F1] dark:bg-[#121E1A] text-[#16201B] dark:text-[#E9EFEA] border-none focus:outline-none focus:ring-1 focus:ring-[#255446]"
                />
              </div>
            )}

            <div className="max-h-60 overflow-y-auto space-y-0.5 custom-scrollbar">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIdx;

                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onClick={() => {
                        if (!opt.disabled) {
                          onChange(opt.value);
                          close();
                        }
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2 rounded-[10px] text-[12.5px] font-medium",
                        "flex items-center justify-between gap-2 transition-colors",
                        opt.disabled
                          ? "opacity-40 cursor-not-allowed"
                          : isSelected
                          ? "bg-[#255446] text-[#FBFCFA] font-semibold"
                          : isHighlighted
                          ? "bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.08] text-[#16201B] dark:text-[#E9EFEA]"
                          : "text-[#16201B] dark:text-[#E9EFEA] hover:bg-[rgba(20,32,27,0.04)] dark:hover:bg-white/[0.05]"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{opt.label}</div>
                        {opt.description && (
                          <div
                            className={cn(
                              "text-[10.5px] truncate font-normal mt-0.5",
                              isSelected
                                ? "text-white/80"
                                : "text-[#59645E] dark:text-[#95A59C]"
                            )}
                          >
                            {opt.description}
                          </div>
                        )}
                      </div>

                      {isSelected && (
                        <Check className="w-3.5 h-3.5 flex-shrink-0 text-white" aria-hidden="true" />
                      )}
                    </button>
                  );
                })
              ) : (
                <div className="px-3 py-4 text-center text-xs text-[#59645E] dark:text-[#95A59C]">
                  No options found
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

