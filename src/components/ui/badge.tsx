import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { AlertOctagon, AlertTriangle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { RiskLevel } from "@/types";

const badgeVariants = cva(
  "inline-flex items-center rounded-[16px] border px-2.5 py-0.5 text-[11.5px] font-semibold tracking-tight transition-colors focus:outline-none focus:ring-2 focus:ring-[#255446]/40 select-none",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-[#15241F] dark:bg-[#1E312B] text-[#FBFCFA] dark:text-[#E9EFEA] shadow-sm",
        secondary:
          "border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA]",
        destructive:
          "border-rose-200/60 dark:border-rose-800/50 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300",
        outline: "border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#FBFCFA] dark:bg-[#172621] text-[#16201B] dark:text-[#E9EFEA]",
        success: "border-emerald-200/60 dark:border-emerald-800/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300",
        warning: "border-amber-200/60 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300",
        forest: "border-[#255446]/20 dark:border-emerald-500/20 bg-[#255446]/10 dark:bg-emerald-500/10 text-[#255446] dark:text-emerald-300",
        navy: "border-[#15241F]/30 dark:border-white/10 bg-[#15241F] dark:bg-[#0A120F] text-[#ebdfc6]",
        purple: "border-[rgba(20,32,27,0.12)] dark:border-white/[0.08] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA]",
        amber: "border-[#9C5C16]/25 dark:border-amber-600/30 bg-[#9C5C16]/10 dark:bg-amber-950/30 text-[#9C5C16] dark:text-amber-300",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
  VariantProps<typeof badgeVariants> { }

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

interface RiskBadgeProps {
  level: RiskLevel;
  showIcon?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  isInsufficientData?: boolean;
}

export function RiskBadge({
  level,
  showIcon = true,
  size = "md",
  className,
  isInsufficientData = false,
}: RiskBadgeProps) {
  const sizeClasses = {
    sm: "px-2 py-0.5 text-[10.5px] gap-1 rounded-[14px]",
    md: "px-2.5 py-0.5 text-[11.5px] gap-1.5 rounded-[16px]",
    lg: "px-3.5 py-1 text-[12.5px] gap-2 rounded-[18px]",
  };

  if (
    isInsufficientData ||
    level === "INSUFFICIENT_DATA" ||
    (level as any) === "PENDING" ||
    (level as any) === "NOT_ASSESSED" ||
    (level as any) === "DATA_PENDING"
  ) {
    return (
      <span
        className={cn(
          "inline-flex items-center font-semibold bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.05] text-[#59645E] dark:text-[#95A59C] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]",
          sizeClasses[size],
          className
        )}
      >
        <span>Assessment Pending</span>
      </span>
    );
  }

  const configs: Record<
    string,
    {
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      style: string;
    }
  > = {
    CRITICAL: {
      label: "Critical Risk",
      icon: AlertOctagon,
      style: "bg-[rgba(178,58,42,0.08)] dark:bg-rose-950/40 text-[#B23A2A] dark:text-rose-300 border border-[rgba(178,58,42,0.22)] dark:border-rose-800/40 shadow-xs",
    },
    HIGH: {
      label: "Critical Risk",
      icon: AlertOctagon,
      style: "bg-[rgba(178,58,42,0.08)] dark:bg-rose-950/40 text-[#B23A2A] dark:text-rose-300 border border-[rgba(178,58,42,0.22)] dark:border-rose-800/40 shadow-xs",
    },
    MODERATE: {
      label: "Moderate Risk",
      icon: AlertTriangle,
      style: "bg-[rgba(143,90,0,0.08)] dark:bg-amber-950/40 text-[#8F5A00] dark:text-amber-300 border border-[rgba(143,90,0,0.22)] dark:border-amber-800/40 shadow-xs",
    },
    MEDIUM: {
      label: "Moderate Risk",
      icon: AlertTriangle,
      style: "bg-[rgba(143,90,0,0.08)] dark:bg-amber-950/40 text-[#8F5A00] dark:text-amber-300 border border-[rgba(143,90,0,0.22)] dark:border-amber-800/40 shadow-xs",
    },
    LOW: {
      label: "Low Risk",
      icon: CheckCircle2,
      style: "bg-[rgba(42,115,73,0.08)] dark:bg-emerald-950/40 text-[#2A7349] dark:text-emerald-300 border border-[rgba(42,115,73,0.22)] dark:border-emerald-800/40 shadow-xs",
    },
    INSUFFICIENT_DATA: {
      label: "Assessment Pending",
      icon: CheckCircle2,
      style: "bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.05] text-[#59645E] dark:text-[#95A59C] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]",
    },
  };

  const config = configs[level] || configs.LOW;
  const Icon = config.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center font-semibold",
        config.style,
        sizeClasses[size],
        className
      )}
    >
      {showIcon && <Icon className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />}
      <span>{config.label}</span>
    </span>
  );
}

export { Badge, badgeVariants };
