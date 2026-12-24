"use client";

import React, { useRef, useState, useLayoutEffect } from "react";
import gsap from "gsap";
import { isReducedMotion } from "@/lib/motion/gsap-motion";

export interface ChartSeries {
  id: string;
  name: string;
  color: string;
  values: number[];
  unit?: string;
  format?: (val: number) => string;
  yAxis?: "left" | "right";
}

export interface SplineAreaChartProps {
  series: ChartSeries[];
  labels: string[];
  height?: number;
  format?: (val: number) => string;
  yFormat?: (val: number) => string;
  yMaxOverride?: number;
  rightYFormat?: (val: number) => string;
  rightYMaxOverride?: number;
  leftAxisLabel?: string;
  rightAxisLabel?: string;
  benchmarkLine?: {
    value: number;
    label: string;
    color?: string;
    yAxis?: "left" | "right";
  };
  showLegend?: boolean;
  tipLabel?: (idx: number) => string;
  fill?: boolean;
  showX?: number;
  onScrub?: (idx: number | null) => void;
  className?: string;
}

/**
 * Catmull-Rom spline curve generator directly matching Olvara's algorithm.
 */
function generateSplinePath(points: [number, number][]): string {
  if (!points.length) return "";
  let d = `M${points[0][0].toFixed(1)},${points[0][1].toFixed(1)}`;
  const s = 0.16; // curvature tension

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

function niceMax(val: number): number {
  if (val <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(val));
  const f = val / exp;
  const mult = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return mult * exp;
}

export function SplineAreaChart({
  series,
  labels,
  height = 220,
  format = (v) => v.toFixed(1),
  yFormat,
  yMaxOverride,
  rightYFormat,
  rightYMaxOverride,
  leftAxisLabel,
  rightAxisLabel,
  benchmarkLine,
  showLegend = false,
  tipLabel,
  fill = true,
  showX = 6,
  onScrub,
  className = "",
}: SplineAreaChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [hiddenSeriesIds, setHiddenSeriesIds] = useState<string[]>([]);

  const linePathsRef = useRef<(SVGPathElement | null)[]>([]);
  const areaPathsRef = useRef<(SVGPathElement | null)[]>([]);

  // Responsive width tracking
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

  const visibleSeries = series.filter((s) => !hiddenSeriesIds.includes(s.id));
  const activeSeriesList = visibleSeries.length > 0 ? visibleSeries : series;

  const hasRightAxis = Boolean(rightYFormat) || series.some((s) => s.yAxis === "right");
  const leftSeries = activeSeriesList.filter((s) => (s.yAxis ?? "left") === "left");
  const rightSeries = activeSeriesList.filter((s) => s.yAxis === "right");

  const pointCount = labels.length;
  const maxLeftVal = Math.max(
    1,
    ...(leftSeries.length > 0 ? leftSeries : activeSeriesList).flatMap((s) => s.values)
  );
  const yMaxLeft = yMaxOverride ?? niceMax(maxLeftVal * 1.08);

  const maxRightVal = Math.max(
    1,
    ...(rightSeries.length > 0 ? rightSeries : activeSeriesList).flatMap((s) => s.values)
  );
  const yMaxRight = rightYMaxOverride ?? niceMax(maxRightVal * 1.08);

  const paddingLeft = 56;
  const paddingRight = hasRightAxis ? 58 : 16;
  const paddingTop = leftAxisLabel || rightAxisLabel ? 24 : 14;
  const paddingBottom = 26;
  const innerHeight = height - paddingTop - paddingBottom;
  const innerWidth = Math.max(10, width - paddingLeft - paddingRight);

  const getX = (i: number) => paddingLeft + (pointCount <= 1 ? 0 : (i / (pointCount - 1)) * innerWidth);
  const getYForAxis = (val: number, axis: "left" | "right" = "left") => {
    const maxForAxis = axis === "right" ? yMaxRight : yMaxLeft;
    const clamped = Math.max(0, Math.min(maxForAxis, val));
    return paddingTop + (1 - clamped / maxForAxis) * innerHeight;
  };

  // Compute spline coordinates for each visible series
  const seriesCoords: [number, number][][] = activeSeriesList.map((s) =>
    s.values.map((v, i) => [getX(i), getYForAxis(v, s.yAxis ?? "left")])
  );

  // Progressive GSAP stroke draw animation on mount / data change
  useLayoutEffect(() => {
    if (isReducedMotion()) return;

    linePathsRef.current.filter(Boolean).forEach((path) => {
      if (!path) return;
      const len = path.getTotalLength();
      path.style.strokeDasharray = `${len}`;
      path.style.strokeDashoffset = `${len}`;

      gsap.to(path, {
        strokeDashoffset: 0,
        duration: 1.05,
        delay: 0.15,
        ease: "power2.out",
        onComplete: () => {
          path.style.strokeDasharray = "";
          path.style.strokeDashoffset = "";
        },
      });
    });

    areaPathsRef.current.filter(Boolean).forEach((area) => {
      if (!area) return;
      gsap.fromTo(area, { opacity: 0 }, { opacity: 1, duration: 0.9, delay: 0.3, ease: "power2.out" });
    });
  }, [series, width, hiddenSeriesIds]);

  // Pointer scrubber
  const handlePointer = (clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const relX = clientX - rect.left - paddingLeft;
    const indexRatio = relX / innerWidth;
    const rawIdx = Math.round(indexRatio * (pointCount - 1));
    const clampedIdx = Math.max(0, Math.min(pointCount - 1, rawIdx));

    setActiveIndex(clampedIdx);
    onScrub?.(clampedIdx);
  };

  const toggleSeries = (id: string) => {
    setHiddenSeriesIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= series.length - 1) return prev;
      return [...prev, id];
    });
  };

  const yTicksLeft = [0, 0.5, 1].map((pct) => yMaxLeft * pct);
  const yTicksRight = [0, 0.5, 1].map((pct) => yMaxRight * pct);
  const xStep = Math.max(1, Math.ceil(pointCount / Math.min(showX, Math.max(2, Math.floor(innerWidth / 70)))));

  const formatSeriesValue = (s: ChartSeries, val: number) => {
    if (s.format) return s.format(val);
    if (s.unit) return `${val}${s.unit}`;
    return format(val);
  };

  return (
    <div className={`w-full ${className}`}>
      {showLegend && series.length > 1 && (
        <div className="flex flex-wrap items-center justify-end gap-2 mb-2">
          {series.map((s) => {
            const isHidden = hiddenSeriesIds.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => toggleSeries(s.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[12px] text-[11px] font-semibold transition-all border ${
                  isHidden
                    ? "opacity-45 bg-transparent border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[#59645E] dark:text-[#95A59C]"
                    : "bg-[#F3F5F1] dark:bg-[#121E1A] border-[rgba(20,32,27,0.08)] dark:border-white/[0.1] text-[#16201B] dark:text-[#E9EFEA]"
                }`}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                <span>{s.name}</span>
              </button>
            );
          })}
        </div>
      )}

      <div
        ref={containerRef}
        className="chart relative w-full select-none"
        style={{ height }}
        onPointerMove={(e) => handlePointer(e.clientX)}
        onPointerDown={(e) => handlePointer(e.clientX)}
        onPointerLeave={() => {
          setActiveIndex(null);
          onScrub?.(null);
        }}
      >
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Academic intelligence trend chart"
        >
          <defs>
            {activeSeriesList.map((s) => (
              <linearGradient key={s.id} id={`grad-${s.id}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity="0.24" />
                <stop offset="100%" stopColor={s.color} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>

          {/* Optional Axis Unit Headers */}
          {leftAxisLabel && (
            <text
              x={paddingLeft - 6}
              y={11}
              className="chart__tick font-mono text-[9.5px] uppercase tracking-wider font-semibold"
              textAnchor="start"
            >
              {leftAxisLabel}
            </text>
          )}
          {hasRightAxis && rightAxisLabel && (
            <text
              x={width - paddingRight + 6}
              y={11}
              className="chart__tick font-mono text-[9.5px] uppercase tracking-wider font-semibold"
              textAnchor="end"
            >
              {rightAxisLabel}
            </text>
          )}

          {/* Horizontal Gridlines & Left Y-Axis Ticks */}
          {yTicksLeft.map((val, idx) => {
            const yPos = getYForAxis(val, "left");
            return (
              <g key={`left-tick-${idx}`}>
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
                  {(yFormat ?? format)(val)}
                </text>
              </g>
            );
          })}

          {/* Optional Right Y-Axis Ticks (Dual-Unit Mode) */}
          {hasRightAxis &&
            yTicksRight.map((val, idx) => {
              const yPos = getYForAxis(val, "right");
              return (
                <text
                  key={`right-tick-${idx}`}
                  x={width - paddingRight + 8}
                  y={yPos + 4}
                  className="chart__tick font-mono"
                  textAnchor="start"
                >
                  {(rightYFormat ?? ((v: number) => `${Math.round(v)} pts`))(val)}
                </text>
              );
            })}

          {/* Optional Benchmark Reference Line */}
          {benchmarkLine && (
            <g>
              <line
                x1={paddingLeft}
                x2={width - paddingRight}
                y1={getYForAxis(benchmarkLine.value, benchmarkLine.yAxis ?? "left")}
                y2={getYForAxis(benchmarkLine.value, benchmarkLine.yAxis ?? "left")}
                stroke={benchmarkLine.color || "#2A7349"}
                strokeDasharray="4 4"
                strokeWidth={1.2}
                opacity={0.65}
              />
              <text
                x={width - paddingRight - 4}
                y={getYForAxis(benchmarkLine.value, benchmarkLine.yAxis ?? "left") - 5}
                fill={benchmarkLine.color || "#2A7349"}
                className="font-mono text-[9.5px] font-semibold"
                textAnchor="end"
              >
                {benchmarkLine.label}
              </text>
            </g>
          )}

          {/* X-Axis Labels */}
          {labels.map((lbl, idx) => {
            const isVisible = idx % xStep === 0 || idx === pointCount - 1;
            if (!isVisible) return null;
            return (
              <text
                key={idx}
                x={getX(idx)}
                y={height - 6}
                className={`chart__tick font-mono ${activeIndex === idx ? "active" : ""}`}
                textAnchor={idx === 0 ? "start" : idx === pointCount - 1 ? "end" : "middle"}
              >
                {lbl}
              </text>
            );
          })}

          {/* Gradient Area Paths */}
          {fill &&
            activeSeriesList.map((s, idx) => {
              const coords = seriesCoords[idx];
              if (!coords || !coords.length) return null;
              const linePath = generateSplinePath(coords);
              const areaPath = `${linePath} L${coords[coords.length - 1][0].toFixed(1)},${height - paddingBottom} L${coords[0][0].toFixed(1)},${height - paddingBottom} Z`;

              return (
                <path
                  key={`area-${s.id}`}
                  ref={(el) => {
                    areaPathsRef.current[idx] = el;
                  }}
                  d={areaPath}
                  fill={`url(#grad-${s.id})`}
                />
              );
            })}

          {/* Spline Stroke Paths */}
          {activeSeriesList.map((s, idx) => {
            const coords = seriesCoords[idx];
            if (!coords || !coords.length) return null;
            const linePath = generateSplinePath(coords);

            return (
              <path
                key={`line-${s.id}`}
                ref={(el) => {
                  linePathsRef.current[idx] = el;
                }}
                d={linePath}
                fill="none"
                stroke={s.color}
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            );
          })}

          {/* Hover Crosshair & Data Markers */}
          {activeIndex !== null && (
            <g className="chart__hover">
              <line
                x1={getX(activeIndex)}
                x2={getX(activeIndex)}
                y1={paddingTop}
                y2={height - paddingBottom}
              />
              {activeSeriesList.map((s) => {
                const cx = getX(activeIndex);
                const cy = getYForAxis(s.values[activeIndex] ?? 0, s.yAxis ?? "left");
                return (
                  <g key={`dot-${s.id}`}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={9}
                      fill={s.color}
                      opacity={0.18}
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={5}
                      fill={s.color}
                      className="stroke-[#FBFCFA] dark:stroke-[#172621]"
                      strokeWidth={2}
                    />
                  </g>
                );
              })}
            </g>
          )}
        </svg>

        {/* Floating Porcelain / Dark-Forest Tooltip Pill */}
        {activeIndex !== null && (
          <div
            className="chart__tip"
            style={{
              left: Math.min(Math.max(getX(activeIndex), 95), width - 95),
            }}
          >
            <small>{tipLabel ? tipLabel(activeIndex) : labels[activeIndex]}</small>
            {activeSeriesList.map((s) => (
              <span key={`tip-${s.id}`}>
                <i style={{ background: s.color }} />
                {activeSeriesList.length > 1 && `${s.name}: `}
                <b className="font-mono">{formatSeriesValue(s, s.values[activeIndex] ?? 0)}</b>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}


