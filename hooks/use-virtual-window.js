"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRafCallback } from "./use-throttled-callback";

/**
 * Windowing for a long, fixed-height list inside a scroll container: only the
 * rows near the viewport get DOM, with spacers holding the scrollbar honest.
 * The container measures itself through ResizeObserver, so it works at any
 * breakpoint without hard-coded heights.
 */
export function useVirtualWindow(ref, { count, itemHeight, overscan = 4 }) {
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(0);

  const onScroll = useRafCallback(() => {
    const el = ref.current;
    if (!el) return;
    setScrollTop(el.scrollTop);
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) setHeight(entry.contentRect.height);
    });
    observer.observe(el);
    el.addEventListener("scroll", onScroll, { passive: true });
    // Seed the first window without a synchronous setState in the effect body.
    Promise.resolve().then(onScroll);

    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", onScroll);
    };
  }, [ref, onScroll, count]);

  const viewport = height || 0;
  const perPage = viewport ? Math.ceil(viewport / itemHeight) : 10;
  const start = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
  const end = Math.min(count, start + perPage + overscan * 2);

  return {
    start,
    end,
    padTop: start * itemHeight,
    padBottom: Math.max(0, (count - end) * itemHeight),
    totalHeight: count * itemHeight,
    /** Rows can be positioned by the caller as an offset instead of padding. */
    itemHeight,
  };
}

/** Convenience for building the array of indices to render, stable per window. */
export function useWindowItems({ start, end }) {
  return useMemo(
    () => Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i),
    [start, end],
  );
}
