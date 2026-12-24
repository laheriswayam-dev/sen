"use client";

import React, { useRef, useLayoutEffect } from "react";
import gsap from "gsap";
import { isReducedMotion } from "@/lib/motion/gsap-motion";

export interface ProgressRingProps {
  value: number; // 0 to 1
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: React.ReactNode;
  className?: string;
}

export function ProgressRing({
  value,
  size = 110,
  stroke = 9,
  color = "#255446",
  track = "rgba(20, 32, 27, 0.08)",
  children,
  className = "",
}: ProgressRingProps) {
  const circleRef = useRef<SVGCircleElement>(null);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedVal = Math.max(0, Math.min(1, value));

  useLayoutEffect(() => {
    const circle = circleRef.current;
    if (!circle) return;

    const targetOffset = circumference * (1 - clampedVal);

    if (isReducedMotion()) {
      circle.style.strokeDashoffset = `${targetOffset}`;
      return;
    }

    gsap.fromTo(
      circle,
      { strokeDashoffset: circumference },
      {
        strokeDashoffset: targetOffset,
        duration: 1.2,
        delay: 0.3,
        ease: "power3.out",
      }
    );
  }, [clampedVal, circumference]);

  return (
    <div
      className={`ring relative inline-flex items-center justify-center flex-shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
        className="-rotate-90"
      >
        {/* Background Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={track === "rgba(20, 32, 27, 0.08)" ? undefined : track}
          className={track === "rgba(20, 32, 27, 0.08)" ? "stroke-[rgba(20,32,27,0.08)] dark:stroke-white/[0.08]" : ""}
          strokeWidth={stroke}
        />
        {/* Animated Progress Circle */}
        <circle
          ref={circleRef}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference}
        />
      </svg>
      {children && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          {children}
        </div>
      )}
    </div>
  );
}

