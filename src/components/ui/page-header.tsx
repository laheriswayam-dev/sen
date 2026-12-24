import * as React from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  badge,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between pb-4 mb-6 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]",
        className
      )}
    >
      <div className="space-y-1 min-w-0 flex-1">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="head__title text-[24px] sm:text-[28px] lg:text-[32px] font-bold tracking-tight text-[#16201B] dark:text-[#E9EFEA] leading-tight break-words">
            {title}
          </h1>
          {badge}
        </div>
        {description && (
          <p className="head__sub text-[13.5px] text-[#59645E] dark:text-[#95A59C] font-medium leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-2.5 pt-1 lg:pt-0 shrink-0 flex-wrap">
          {actions}
        </div>
      )}
    </div>
  );
}
