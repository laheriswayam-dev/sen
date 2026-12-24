"use client";

import React, { useRef, useState, useLayoutEffect } from "react";
import gsap from "gsap";
import { isReducedMotion } from "@/lib/motion/gsap-motion";

export interface BarChartItem {
  id: string;
  label: string;
  value: number;
  secondaryValue?: number;
  color?: string;
}

export interface InteractiveBarChartProps {
  data: BarChartItem[];
  height?: number;
  format?: (val: number) => string;
  secondaryFormat?: (val: number) => string;
  yFormat?: (val: number) => string;
  yMaxOverride?: number;
  primaryColor?: string;
  secondaryColor?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  className?: string;
  showSecondary?: boolean;
}

export function InteractiveBarChart({
  data,
  height = 220,
  format = (v) => v.toString(),
  secondaryFormat,
  yFormat,
  yMaxOverride,
  primaryColor = "#255446",
  secondaryColor = "#D39447",
  primaryLabel,
  secondaryLabel,
  className = "",
  showSecondary = false,
}: InteractiveBarChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const barsRef = useRef<(SVGRectElement | null)[]>([]);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setWidth(el.clientWidth || 600);

    const ro = new ResizeObserver(() => {
      if (el.clientWidth) setWidth(el.clientWidth);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const maxVal = Math.max(
    1,
    ...data.map((d) => (showSecondary && d.secondaryValue ? Math.max(d.value, d.secondaryValue) : d.value))
  );
  const yMax = yMaxOverride ?? Math.ceil(maxVal * 1.15);

  const paddingLeft = 56;
  const paddingRight = 14;
  const paddingTop = 14;
  const paddingBottom = 28;
  const innerHeight = height - paddingTop - paddingBottom;
  const innerWidth = Math.max(10, width - paddingLeft - paddingRight);

  const barCount = data.length;
  const slotWidth = innerWidth / Math.max(1, barCount);
  const barWidth = Math.max(8, Math.min(34, slotWidth * (showSecondary ? 0.35 : 0.55)));

  // GSAP baseline growth animation
  useLayoutEffect(() => {
    if (isReducedMotion()) return;

    barsRef.current.filter(Boolean).forEach((bar, idx) => {
      if (!bar) return;
      gsap.fromTo(
        bar,
        { scaleY: 0, transformOrigin: "50% 100%" },
        {
          scaleY: 1,
          duration: 0.75,
          delay: 0.12 + idx * 0.04,
          ease: "power3.out",
        }
      );
    });
  }, [data, width]);

  const yTicks = [0, 0.5, 1].map((pct) => Math.round(yMax * pct));

  return (
    <div
      ref={containerRef}
      className={`chart relative w-full select-none ${className}`}
      style={{ height }}
      onPointerLeave={() => setHoveredIdx(null)}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Bar chart"
      >
        {/* Horizontal Gridlines & Y-Ticks */}
        {yTicks.map((val, idx) => {
          const yPos = paddingTop + (1 - val / yMax) * innerHeight;
          return (
            <g key={idx}>
              <line
                x1={paddingLeft}
                x2={width - paddingRight}
                y1={yPos}
                y2={yPos}
                className="chart__grid"
              />
              <text
                x={paddingLeft - 8}
                y={yPos + 4}
                className="chart__tick font-mono"
                textAnchor="end"
              >
                {(yFormat ?? ((v: number) => Math.round(v).toString()))(val)}
              </text>
            </g>
          );
        })}

        {/* Bars and X Labels */}
        {data.map((item, idx) => {
          const centerX = paddingLeft + idx * slotWidth + slotWidth / 2;
          const barHeight = Math.max(2, (item.value / yMax) * innerHeight);
          const yPos = paddingTop + innerHeight - barHeight;

          const isHovered = hoveredIdx === idx;
          const barColor = item.color || primaryColor;

          return (
            <g
              key={item.id}
              className="cursor-pointer"
              onPointerEnter={() => setHoveredIdx(idx)}
              onPointerMove={() => setHoveredIdx(idx)}
            >
              {/* Subtle Hover Column Slot Highlight */}
              {isHovered && (
                <rect
                  x={paddingLeft + idx * slotWidth + 4}
                  y={paddingTop}
                  width={Math.max(4, slotWidth - 8)}
                  height={innerHeight}
                  rx={8}
                  className="fill-[rgba(20,32,27,0.035)] dark:fill-white/[0.04]"
                />
              )}

              {/* Primary Bar */}
              <rect
                ref={(el) => {
                  barsRef.current[idx] = el;
                }}
                x={showSecondary ? centerX - barWidth - 1.5 : centerX - barWidth / 2}
                y={yPos}
                width={barWidth}
                height={barHeight}
                rx={6}
                ry={6}
                fill={barColor}
                opacity={isHovered ? 1 : 0.88}
                className="transition-opacity duration-150"
              />

              {/* Optional Secondary Bar */}
              {showSecondary && item.secondaryValue !== undefined && (
                <rect
                  x={centerX + 1.5}
                  y={paddingTop + innerHeight - Math.max(2, (item.secondaryValue / yMax) * innerHeight)}
                  width={barWidth}
                  height={Math.max(2, (item.secondaryValue / yMax) * innerHeight)}
                  rx={6}
                  ry={6}
                  fill={secondaryColor}
                  opacity={isHovered ? 1 : 0.88}
                  className="transition-opacity duration-150"
                />
              )}

              {/* X Axis Label */}
              <text
                x={centerX}
                y={height - 8}
                className={`chart__tick ${isHovered ? "active" : ""}`}
                textAnchor="middle"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Porcelain / Dark-Forest Hover Tooltip */}
      {hoveredIdx !== null && data[hoveredIdx] && (
        <div
          className="chart__tip"
          style={{
            left: Math.min(
              Math.max(paddingLeft + hoveredIdx * slotWidth + slotWidth / 2, 85),
              width - 85
            ),
          }}
        >
          <small>{data[hoveredIdx].label}</small>
          <span>
            <i style={{ background: data[hoveredIdx].color || primaryColor }} />
            {primaryLabel && `${primaryLabel}: `}
            <b className="font-mono">{format(data[hoveredIdx].value)}</b>
          </span>
          {showSecondary && data[hoveredIdx].secondaryValue !== undefined && (
            <span>
              <i style={{ background: secondaryColor }} />
              {secondaryLabel && `${secondaryLabel}: `}
              <b className="font-mono">{(secondaryFormat ?? format)(data[hoveredIdx].secondaryValue!)}</b>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

