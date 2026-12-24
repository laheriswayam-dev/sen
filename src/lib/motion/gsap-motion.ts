"use client";

import React, { useLayoutEffect, useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Ensure GSAP plugins are registered safely on client side
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

/**
 * Checks whether user has enabled prefers-reduced-motion in OS settings.
 */
export function isReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Returns duration adjusted for reduced motion (0 if reduced motion).
 */
export function dur(seconds: number): number {
  return isReducedMotion() ? 0 : seconds;
}

/**
 * Primary page entrance choreography inspired directly by Olvara's compiled runtime.
 * Coordinates title reveals, subtitle/crumbs, card staggered reveals, and list items.
 */
export function usePageEntrance(
  containerRef: React.RefObject<HTMLElement | null>,
  deps: React.DependencyList = []
) {
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (isReducedMotion()) {
      // Instant reveal for reduced-motion users
      const items = el.querySelectorAll(".head__title, .head__actions > *, .crumbs, .tabs, .card-olvara, .card-ink, .kpi, [data-reveal]");
      items.forEach((item) => {
        (item as HTMLElement).style.opacity = "1";
        (item as HTMLElement).style.transform = "none";
      });
      return;
    }

    const ctx = gsap.context(() => {
      // 1. Title entrance
      const titles = el.querySelectorAll(".head__title");
      if (titles.length) {
        gsap.fromTo(
          titles,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.65, ease: "power4.out", clearProps: "transform,opacity" }
        );
      }

      // 2. Subtitles, crumbs, action buttons, tabs
      const subElements = el.querySelectorAll(".crumbs, .head__sub, .head__actions > *, .tabs");
      if (subElements.length) {
        gsap.fromTo(
          subElements,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.55,
            ease: "power3.out",
            stagger: 0.04,
            delay: 0.08,
            clearProps: "transform,opacity",
          }
        );
      }

      // 3. Cards & KPI blocks (Olvara's signature container entrance)
      const cards = el.querySelectorAll(".card-olvara, .card-ink, .kpi, [data-card]");
      if (cards.length) {
        gsap.fromTo(
          cards,
          { opacity: 0, y: 24, scale: 0.985 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.75,
            ease: "power3.out",
            stagger: 0.06,
            delay: 0.12,
            clearProps: "transform,opacity",
          }
        );
      }

      // 4. Progressive list rows / table rows
      const listRows = el.querySelectorAll("[data-reveal]");
      if (listRows.length) {
        gsap.fromTo(
          listRows,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.5,
            ease: "power3.out",
            stagger: 0.03,
            delay: 0.25,
            clearProps: "transform,opacity",
          }
        );
      }
    }, el);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef, ...deps]);
}

/**
 * ScrollTrigger hook for viewport-triggered reveals.
 */
export function useScrollReveal(
  containerRef: React.RefObject<HTMLElement | null>,
  selector: string = "[data-scroll-reveal]"
) {
  useEffect(() => {
    const el = containerRef.current;
    if (!el || isReducedMotion()) return;

    const targets = el.querySelectorAll(selector);
    if (!targets.length) return;

    const ctx = gsap.context(() => {
      targets.forEach((target) => {
        gsap.fromTo(
          target,
          { opacity: 0, y: 28 },
          {
            opacity: 1,
            y: 0,
            duration: 0.75,
            ease: "power3.out",
            scrollTrigger: {
              trigger: target,
              start: "top 88%",
              once: true,
            },
            clearProps: "transform,opacity",
          }
        );
      });
    }, el);

    return () => ctx.revert();
  }, [containerRef, selector]);
}

/**
 * Attaches smooth card hover lift to elements marked with [data-lift].
 */
export function useCardLift(containerRef: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = containerRef.current;
    if (!el || isReducedMotion()) return;

    const liftItems = el.querySelectorAll<HTMLElement>("[data-lift]");
    const cleanups: (() => void)[] = [];

    liftItems.forEach((item) => {
      const onEnter = () => {
        gsap.to(item, {
          y: -3,
          duration: 0.35,
          ease: "power3.out",
          overwrite: "auto",
        });
      };
      const onLeave = () => {
        gsap.to(item, {
          y: 0,
          duration: 0.45,
          ease: "power3.out",
          overwrite: "auto",
          clearProps: "transform",
        });
      };

      item.addEventListener("pointerenter", onEnter);
      item.addEventListener("pointerleave", onLeave);

      cleanups.push(() => {
        item.removeEventListener("pointerenter", onEnter);
        item.removeEventListener("pointerleave", onLeave);
      });
    });

    return () => {
      cleanups.forEach((c) => c());
    };
  }, [containerRef]);
}

/**
 * Numerical count-up hook for KPI numbers.
 */
export function useAnimatedCounter(
  ref: React.RefObject<HTMLElement | null>,
  targetValue: number,
  formatter: (v: number) => string = (v) => Math.round(v).toLocaleString(),
  duration: number = 1.0
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (isReducedMotion()) {
      el.textContent = formatter(targetValue);
      return;
    }

    const state = { v: 0 };
    const tween = gsap.to(state, {
      v: targetValue,
      duration,
      ease: "power3.out",
      onUpdate: () => {
        if (el) el.textContent = formatter(state.v);
      },
      onComplete: () => {
        if (el) el.textContent = formatter(targetValue);
      },
    });

    return () => {
      tween.kill();
    };
  }, [ref, targetValue, formatter, duration]);
}

