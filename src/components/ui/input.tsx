import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-[14px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#F3F5F1] dark:bg-[#121E1A] px-3.5 py-2 text-[13px] text-[#16201B] dark:text-[#E9EFEA] placeholder:text-[#59645E]/60 dark:placeholder:text-[#95A59C]/60 shadow-xs transition-all file:border-0 file:bg-transparent file:text-xs file:font-medium focus:bg-[#FBFCFA] dark:focus:bg-[#172621] focus-visible:outline-none focus-visible:border-[#255446] dark:focus-visible:border-emerald-500 focus-visible:ring-2 focus-visible:ring-[#255446]/20 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
