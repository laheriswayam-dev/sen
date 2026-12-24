import * as React from "react";
import { LucideIcon, FolderSearch } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon = FolderSearch,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-[18px] border border-dashed border-[#DCDCE0] bg-white/60 backdrop-blur-xs",
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[rgba(20,32,27,0.06)] border border-[rgba(20,32,27,0.08)] text-[#255446] mb-3.5 shadow-xs">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-[#18181B] font-display">{title}</h3>
      <p className="mt-1 text-[13px] text-[#6B6B70] max-w-sm leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
