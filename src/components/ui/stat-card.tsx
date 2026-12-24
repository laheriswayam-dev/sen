import * as React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { StatSparkline } from "@/components/charts/stat-sparkline";
import { AnimatedNumber } from "@/components/ui/animated-number";

interface StatCardProps {
  title: string;
  value: string | number;
  description?: React.ReactNode;
  trend?: {
    value: React.ReactNode;
    isPositive?: boolean;
    label?: string;
  };
  sparkline?: number[];
  icon?: LucideIcon;
  badge?: React.ReactNode;
  variant?: "porcelain" | "ink" | "tile";
  accentColor?: "forest" | "amber" | "blue" | "red" | "emerald" | "slate";
  dataLift?: boolean;
  className?: string;
}

export function StatCard({
  title,
  value,
  description,
  trend,
  sparkline,
  icon: Icon,
  badge,
  variant = "porcelain",
  accentColor = "forest",
  dataLift = true,
  className,
}: StatCardProps) {
  const isInk = variant === "ink";

  return (
    <div
      data-lift={dataLift ? "" : undefined}
      className={cn(
        "kpi relative rounded-[22px] p-4 xl:p-6 transition-all duration-200 flex flex-col justify-between",
        isInk
          ? "card-ink bg-[#15241F] dark:bg-[#121E1A] text-[#FBFCFA] border border-white/[0.08] dark:border-white/[0.12] shadow-[0_24px_50px_-30px_rgba(10,24,18,0.55)]"
          : "card-olvara bg-[#FBFCFA] dark:bg-[#172621] text-[#16201B] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)] dark:shadow-[0_4px_20px_-10px_rgba(0,0,0,0.5)]",
        className
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span
            className={cn(
              "text-[13px] font-semibold tracking-tight",
              isInk ? "text-white/70" : "text-[#59645E] dark:text-[#95A59C]"
            )}
          >
            {title}
          </span>
          {Icon && (
            <div
              className={cn(
                "p-2 rounded-[14px] flex items-center justify-center flex-shrink-0",
                isInk
                  ? "bg-white/[0.08] text-white"
                  : "bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA]"
              )}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2">
            <span
              className={cn(
                "text-[28px] sm:text-[32px] font-bold tracking-tight leading-none",
                isInk ? "text-white" : "text-[#16201B] dark:text-[#E9EFEA]"
              )}
            >
              <AnimatedNumber value={value} />
            </span>
            {badge}
          </div>

          {sparkline && sparkline.length > 1 && (
            <StatSparkline
              values={sparkline}
              color={isInk ? "#E9EEE9" : accentColor === "amber" ? "#D39447" : "#255446"}
              width={76}
              height={28}
            />
          )}
        </div>
      </div>

      {(trend || description) && (
        <div className="mt-4 pt-3 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] flex items-center justify-between gap-1 sm:gap-2 text-xs">
          {trend && (
            <span
              className={cn(
                "inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-[12px] text-[10.5px] sm:text-[11.5px] font-semibold shrink-0 whitespace-nowrap",
                trend.isPositive
                  ? isInk
                    ? "bg-emerald-400/20 text-emerald-300"
                    : "bg-[rgba(42,115,73,0.08)] text-[#2A7349] border border-[rgba(42,115,73,0.2)]"
                  : isInk
                  ? "bg-rose-400/20 text-rose-300"
                  : "bg-[rgba(178,58,42,0.08)] text-[#B23A2A] border border-[rgba(178,58,42,0.2)]"
              )}
            >
              {trend.value}
            </span>
          )}
          {description && (
            <span
              className={cn(
                "text-[10.5px] sm:text-[11.5px] font-medium truncate min-w-0 text-right tracking-tight",
                isInk ? "text-white/60" : "text-[#59645E] dark:text-[#95A59C]"
              )}
            >
              {description}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
