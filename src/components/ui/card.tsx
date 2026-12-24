import * as React from "react";
import { cn } from "@/lib/utils";

const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { variant?: "porcelain" | "ink" | "tile"; lift?: boolean; dataLift?: boolean }
>(({ className, variant = "porcelain", lift = false, dataLift = false, ...props }, ref) => {
  const variantStyles = {
    porcelain: "card-olvara bg-[#FBFCFA] dark:bg-[#172621] text-[#16201B] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.078)] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)] dark:shadow-[0_18px_40px_-28px_rgba(0,0,0,0.5)]",
    ink: "card-ink bg-[#15241F] dark:bg-[#0A120F] text-[#FBFCFA] border border-white/[0.08] dark:border-white/[0.06] shadow-[0_24px_50px_-30px_rgba(10,24,18,0.55)] dark:shadow-[0_24px_50px_-30px_rgba(0,0,0,0.8)]",
    tile: "tile-muted bg-[rgba(20,32,27,0.055)] dark:bg-[#121E1A] text-[#16201B] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.04)] dark:border-white/[0.06]",
  };

  const shouldLift = lift || dataLift;

  return (
    <div
      ref={ref}
      data-lift={shouldLift ? "" : undefined}
      className={cn(
        "rounded-[22px] transition-all duration-200",
        variantStyles[variant],
        className
      )}
      {...props}
    />
  );
});
Card.displayName = "Card";

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-1.5 p-5 sm:p-6", className)}
    {...props}
  />
));
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      "text-[17px] sm:text-[19px] font-semibold tracking-tight text-inherit",
      className
    )}
    {...props}
  />
));
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-[13px] font-medium leading-relaxed text-[#59645E] dark:text-[#95A59C]", className)}
    {...props}
  />
));
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-5 sm:p-6 pt-0", className)} {...props} />
));
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center p-5 sm:p-6 pt-0", className)}
    {...props}
  />
));
CardFooter.displayName = "CardFooter";

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
