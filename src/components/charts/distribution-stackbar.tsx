"use client";

import React, { useRef, useLayoutEffect } from "react";
import gsap from "gsap";
import { isReducedMotion } from "@/lib/motion/gsap-motion";

export interface StackbarPart {
  id: string;
  label: string;
  value: number;
  color: string;
}

export interface DistributionStackbarProps {
  parts: StackbarPart[];
  height?: number;
  className?: string;
  showLabels?: boolean;
}

export function DistributionStackbar({
  parts,
  height = 12,
  className = "",
  showLabels = false,
}: DistributionStackbarProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const total = parts.reduce((acc, p) => acc + Math.max(0, p.value), 0) || 1;

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el || isReducedMotion()) return;

    gsap.fromTo(
      el.children,
      { scaleX: 0 },
      {
        scaleX: 1,
        transformOrigin: "0 50%",
        duration: 0.85,
        stagger: 0.08,
        delay: 0.25,
        ease: "power3.out",
      }
    );
  }, [total]);

  return (
    <div className={`w-full flex flex-col gap-2 ${className}`}>
      <div
        ref={containerRef}
        className="stackbar flex w-full rounded-[10px] overflow-hidden bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] gap-0.5"
        style={{ height }}
        role="img"
        aria-label={parts.map((p) => `${p.label} ${Math.round((p.value / total) * 100)}%`).join(", ")}
      >
        {parts.map((part) => {
          const pct = (part.value / total) * 100;
          if (pct <= 0) return null;
          return (
            <span
              key={part.id}
              style={{
                flexGrow: part.value,
                backgroundColor: part.color,
                height: "100%",
              }}
              title={`${part.label}: ${part.value} (${pct.toFixed(1)}%)`}
              className="transition-all duration-300"
            />
          );
        })}
      </div>

      {showLabels && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
          {parts.map((part) => {
            const pct = Math.round((part.value / total) * 100);
            return (
              <div key={part.id} className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: part.color }} />
                <span className="text-[#59645E] dark:text-[#95A59C] font-medium">{part.label}</span>
                <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">{part.value} ({pct}%)</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

