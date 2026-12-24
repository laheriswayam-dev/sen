import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-[21px] text-[13.5px] font-semibold tracking-tight transition-all duration-180 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255446]/40 disabled:pointer-events-none disabled:opacity-40 select-none cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] hover:bg-[#255446] dark:hover:bg-[#2E6857] shadow-sm active:scale-[0.98]",
        primary:
          "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] hover:bg-[#255446] dark:hover:bg-[#2E6857] shadow-sm active:scale-[0.98]",
        institutional:
          "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] hover:bg-[#255446] dark:hover:bg-[#2E6857] shadow-sm active:scale-[0.98]",
        amber:
          "bg-[#9C5C16] text-[#FBFCFA] hover:bg-[#7D480F] font-bold shadow-sm active:scale-[0.98]",
        forest:
          "bg-[#255446] hover:bg-[#1D4237] text-[#FBFCFA] shadow-sm active:scale-[0.98]",
        destructive:
          "bg-[#B23A2A] text-white hover:bg-[#922D20] shadow-sm active:scale-[0.98]",
        outline:
          "border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#FBFCFA] dark:bg-[#172621] text-[#16201B] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B] shadow-[0_1px_2px_rgba(20,32,27,0.04)] active:scale-[0.98]",
        secondary:
          "bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA] hover:bg-[rgba(20,32,27,0.09)] dark:hover:bg-white/[0.1] border border-transparent active:scale-[0.98]",
        ghost:
          "bg-transparent text-[#16201B] dark:text-[#E9EFEA] hover:bg-[rgba(20,32,27,0.06)] dark:hover:bg-white/[0.06] border-transparent active:scale-[0.98]",
        link:
          "text-[#255446] dark:text-emerald-400 underline-offset-4 hover:underline p-0 h-auto border-none",
        glass:
          "bg-[#FBFCFA]/90 dark:bg-[#172621]/90 border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[#16201B] dark:text-[#E9EFEA] hover:bg-[#FBFCFA] dark:hover:bg-[#172621] shadow-sm active:scale-[0.98]",
        premium:
          "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] hover:bg-[#255446] dark:hover:bg-[#2E6857] shadow-sm active:scale-[0.98]",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 rounded-[18px] px-3.5 text-[12px]",
        lg: "h-11 rounded-[23px] px-7 text-[14.5px]",
        icon: "h-9 w-9 p-0 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isLoading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, isLoading, children, disabled, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin mr-2 shrink-0" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
