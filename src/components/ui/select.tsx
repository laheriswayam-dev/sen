import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div className="relative inline-block w-full">
        <select
          className={cn(
            "flex h-10 w-full appearance-none rounded-[14px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#F3F5F1] dark:bg-[#121E1A] px-3.5 py-2 pr-8 text-[13px] text-[#16201B] dark:text-[#E9EFEA] shadow-xs transition-all focus:bg-[#FBFCFA] dark:focus:bg-[#172621] focus-visible:outline-none focus-visible:border-[#255446] dark:focus-visible:border-emerald-500 focus-visible:ring-2 focus-visible:ring-[#255446]/20 disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
          ref={ref}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#59645E] dark:text-[#95A59C]"
          aria-hidden="true"
        />
      </div>
    );
  }
);
Select.displayName = "Select";

export { Select };
