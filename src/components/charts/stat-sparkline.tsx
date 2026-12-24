"use client";

import React, { useRef, useLayoutEffect } from "react";
import gsap from "gsap";
import { isReducedMotion } from "@/lib/motion/gsap-motion";

export interface StatSparklineProps {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
  className?: string;
}

function generateSplinePath(points: [number, number][]): string {
  if (!points.length) return "";
  let d = `M${points[0][0].toFixed(1)},${points[0][1].toFixed(1)}`;
  const s = 0.16;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;

    const cp1x = p1[0] + (p2[0] - p0[0]) * s;
    const cp1y = Math.min(Math.max(p1[1] + (p2[1] - p0[1]) * s, Math.min(p1[1], p2[1])), Math.max(p1[1], p2[1]));
    const cp2x = p2[0] - (p3[0] - p1[0]) * s;
    const cp2y = Math.min(Math.max(p2[1] - (p3[1] - p1[1]) * s, Math.min(p1[1], p2[1])), Math.max(p1[1], p2[1]));

    d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

export function StatSparkline({
  values,
  color = "#255446",
  width = 88,
  height = 32,
  className = "",
}: StatSparklineProps) {
  const pathRef = useRef<SVGPathElement>(null);

  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;

  const points: [number, number][] = values.map((v, i) => [
    (i / Math.max(1, values.length - 1)) * (width - 6) + 3,
    height - 4 - ((v - min) / range) * (height - 8),
  ]);

  useLayoutEffect(() => {
    const path = pathRef.current;
    if (!path || isReducedMotion()) return;

    const len = path.getTotalLength();
    path.style.strokeDasharray = `${len}`;
    path.style.strokeDashoffset = `${len}`;

    gsap.to(path, {
      strokeDashoffset: 0,
      duration: 1.0,
      delay: 0.35,
      ease: "power2.inOut",
      onComplete: () => {
        path.style.strokeDasharray = "";
        path.style.strokeDashoffset = "";
      },
    });
  }, [values]);

  return (
    <svg
      className={`overflow-visible flex-shrink-0 ${className}`}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      aria-hidden="true"
    >
      <path
        ref={pathRef}
        d={generateSplinePath(points)}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </svg>
  );
}

