"use client";

import * as React from "react";
import { AnimatedNumber, AnimatedNumberProps } from "./animated-number";

export type AnimatedCounterProps = AnimatedNumberProps;

/**
 * Re-exporting AnimatedNumber as AnimatedCounter for 100% backward compatibility.
 */
export function AnimatedCounter(props: AnimatedCounterProps) {
  return <AnimatedNumber {...props} />;
}

export { AnimatedNumber };
