import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingSpinnerProps {
  label?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function LoadingSpinner({
  label = "Loading academic data...",
  size = "md",
  className,
}: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: "w-4 h-4",
    md: "w-6 h-6",
    lg: "w-8 h-8",
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex flex-col items-center justify-center p-8 gap-3", className)}
    >
      <Loader2 className={cn("animate-spin text-[#255446]", sizeClasses[size])} />
      {label && <span className="text-[13px] font-medium text-[#6B6B70]">{label}</span>}
      <span className="sr-only">{label}</span>
    </div>
  );
}
