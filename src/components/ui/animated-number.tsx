"use client";

import * as React from "react";
import gsap from "gsap";
import { isReducedMotion } from "@/lib/motion/gsap-motion";
import { cn } from "@/lib/utils";

export interface AnimatedNumberProps {
  value: number | string;
  from?: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  formatIndian?: boolean;
  isLoading?: boolean;
  className?: string;
}

/**
 * Parses any incoming number or formatted string into numeric target, prefix, and suffix.
 * Handles inputs like:
 *   - 960 -> { num: 960, pre: "", suf: "", decimals: 0 }
 *   - "78.5%" -> { num: 78.5, pre: "", suf: "%", decimals: 1 }
 *   - "8.45 / 10" -> { num: 8.45, pre: "", suf: " / 10", decimals: 2 }
 *   - "₹ 45,000" -> { num: 45000, pre: "₹ ", suf: "", decimals: 0 }
 */
function parseNumericValue(raw: number | string): {
  num: number | null;
  prefix: string;
  suffix: string;
  decimals: number;
  isStringFallback: boolean;
} {
  if (typeof raw === "number") {
    if (isNaN(raw)) return { num: null, prefix: "", suffix: "", decimals: 0, isStringFallback: true };
    const decStr = raw.toString().split(".")[1];
    return {
      num: raw,
      prefix: "",
      suffix: "",
      decimals: decStr ? decStr.length : 0,
      isStringFallback: false,
    };
  }

  const str = String(raw).trim();
  if (!str || str === "..." || str === "---") {
    return { num: null, prefix: "", suffix: str, decimals: 0, isStringFallback: true };
  }

  // Regex matches optional prefix, clean number (with optional commas and decimal), and trailing suffix
  const match = str.match(/^([^\d\-+.]*?)([+-]?[\d,]+(?:\.\d+)?)(.*)$/);
  if (!match) {
    return { num: null, prefix: "", suffix: str, decimals: 0, isStringFallback: true };
  }

  const [, rawPrefix, numStr, rawSuffix] = match;
  const cleanNumStr = numStr.replace(/,/g, "");
  const num = parseFloat(cleanNumStr);

  if (isNaN(num)) {
    return { num: null, prefix: "", suffix: str, decimals: 0, isStringFallback: true };
  }

  const decPart = cleanNumStr.split(".")[1];
  const detectedDecimals = decPart ? decPart.length : 0;

  return {
    num,
    prefix: rawPrefix,
    suffix: rawSuffix,
    decimals: detectedDecimals,
    isStringFallback: false,
  };
}

/**
 * Format a number according to Indian or International numbering system.
 */
function formatNumberLocale(val: number, decimals: number, formatIndian: boolean): string {
  if (formatIndian) {
    return val.toLocaleString("en-IN", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }
  return val.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Hook to smoothly animate a number counting up from zero or previous target.
 */
export function useCountUp(
  targetValue: number | string,
  options: {
    from?: number;
    duration?: number;
    decimals?: number;
    formatIndian?: boolean;
  } = {}
) {
  const parsed = parseNumericValue(targetValue);
  const { from = 0, duration = 1.2, decimals: explicitDecimals, formatIndian = false } = options;
  const targetNum = parsed.num;
  const decCount = explicitDecimals !== undefined ? explicitDecimals : parsed.decimals;

  const [currentVal, setCurrentVal] = React.useState<number>(() => {
    if (isReducedMotion() || targetNum === null) return targetNum ?? 0;
    return from;
  });

  const prevTargetRef = React.useRef<number | null>(null);
  const currentValRef = React.useRef<number>(from);

  React.useEffect(() => {
    if (targetNum === null || isNaN(targetNum)) return;

    if (isReducedMotion()) {
      setCurrentVal(targetNum);
      currentValRef.current = targetNum;
      prevTargetRef.current = targetNum;
      return;
    }

    if (prevTargetRef.current === targetNum) return;

    const startVal = currentValRef.current;
    prevTargetRef.current = targetNum;

    const state = { val: startVal };
    const tween = gsap.to(state, {
      val: targetNum,
      duration,
      ease: "power2.out",
      onUpdate: () => {
        setCurrentVal(state.val);
        currentValRef.current = state.val;
      },
      onComplete: () => {
        setCurrentVal(targetNum);
        currentValRef.current = targetNum;
      },
    });

    return () => {
      tween.kill();
    };
  }, [targetNum, duration]);

  const formattedDisplay =
    parsed.isStringFallback || targetNum === null
      ? String(targetValue)
      : `${parsed.prefix}${formatNumberLocale(currentVal, decCount, formatIndian)}${parsed.suffix}`;

  const finalTargetString =
    parsed.isStringFallback || targetNum === null
      ? String(targetValue)
      : `${parsed.prefix}${formatNumberLocale(targetNum, decCount, formatIndian)}${parsed.suffix}`;

  return {
    value: currentVal,
    formatted: formattedDisplay,
    finalString: finalTargetString,
    isNonNumeric: parsed.isStringFallback,
  };
}

/**
 * Universal AnimatedNumber Component (Part 8 Specification)
 * Animates numerical values counting up from zero to their actual source value.
 * Supports integers, decimals, percentages ("78.5%"), ratios ("8.45 / 10"), prefixes ("₹", "$").
 * Automatically prevents layout shift via tabular numerals and respects prefers-reduced-motion.
 */
export function AnimatedNumber({
  value,
  from = 0,
  duration = 1.2,
  decimals,
  prefix: extraPrefix = "",
  suffix: extraSuffix = "",
  formatIndian = false,
  isLoading = false,
  className = "",
}: AnimatedNumberProps) {
  const parsed = parseNumericValue(value);

  const nodeRef = React.useRef<HTMLSpanElement>(null);
  const currentValRef = React.useRef<number>(from);
  const prevTargetRef = React.useRef<number | null>(null);

  const decCount = decimals !== undefined ? decimals : parsed.decimals;
  const targetNum = parsed.num;

  const [displayValue, setDisplayValue] = React.useState<number>(() => {
    if (isReducedMotion() || targetNum === null) return targetNum ?? 0;
    return from;
  });

  React.useEffect(() => {
    if (isLoading || targetNum === null || isNaN(targetNum)) return;

    if (isReducedMotion()) {
      setDisplayValue(targetNum);
      currentValRef.current = targetNum;
      prevTargetRef.current = targetNum;
      return;
    }

    if (prevTargetRef.current === targetNum) return;

    const startVal = currentValRef.current;
    prevTargetRef.current = targetNum;

    const el = nodeRef.current;
    let tween: gsap.core.Tween | null = null;

    const runTween = () => {
      const state = { val: startVal };
      tween = gsap.to(state, {
        val: targetNum,
        duration,
        ease: "power2.out",
        onUpdate: () => {
          setDisplayValue(state.val);
          currentValRef.current = state.val;
        },
        onComplete: () => {
          setDisplayValue(targetNum);
          currentValRef.current = targetNum;
        },
      });
    };

    if (typeof IntersectionObserver !== "undefined" && el) {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            runTween();
            observer.disconnect();
          }
        },
        { threshold: 0.1 }
      );
      observer.observe(el);
      return () => {
        observer.disconnect();
        if (tween) tween.kill();
      };
    } else {
      runTween();
      return () => {
        if (tween) tween.kill();
      };
    }
  }, [targetNum, duration, isLoading]);

  if (isLoading) {
    return (
      <span
        className={cn(
          "inline-block animate-pulse font-mono tabular-nums opacity-60 bg-black/5 dark:bg-white/10 rounded px-1",
          className
        )}
      >
        {extraPrefix}---{extraSuffix}
      </span>
    );
  }

  // Non-numeric fallback (e.g., "Not recorded", "Pending", "N/A")
  if (parsed.isStringFallback || targetNum === null) {
    return <span className={cn("inline-block", className)}>{String(value)}</span>;
  }

  const formattedNum = formatNumberLocale(displayValue, decCount, formatIndian);
  const finalNum = formatNumberLocale(targetNum, decCount, formatIndian);
  const fullPrefix = `${extraPrefix}${parsed.prefix}`;
  const fullSuffix = `${parsed.suffix}${extraSuffix}`;
  const fullFinalString = `${fullPrefix}${finalNum}${fullSuffix}`;

  return (
    <span
      ref={nodeRef}
      aria-label={fullFinalString}
      className={cn("tabular-nums font-mono inline-block", className)}
    >
      <span aria-hidden="true">
        {fullPrefix}
        {formattedNum}
        {fullSuffix}
      </span>
    </span>
  );
}

