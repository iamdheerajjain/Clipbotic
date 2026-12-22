"use client";
import { useEffect, useState } from "react";

/**
 * Whether a scroll container has moved off its top edge, read once per frame.
 * Used so chrome can gain its material and its divider only when content
 * actually starts passing underneath it.
 */
export function useScrolled({ threshold = 8, containerRef } = {}) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const node = containerRef?.current ?? null;
    const target = node ?? window;
    let frame = 0;
    let committed = false;

    const read = () => {
      frame = 0;
      const offset = node ? node.scrollTop : window.scrollY;
      const next = offset > threshold;
      if (next === committed) return;
      committed = next;
      setScrolled(next);
    };

    const onScroll = () => {
      // Coalesce a burst of scroll events into the next frame
      if (frame) return;
      frame = requestAnimationFrame(read);
    };

    target.addEventListener("scroll", onScroll, { passive: true });
    // One read on the next frame picks up a restored scroll position
    frame = requestAnimationFrame(read);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      target.removeEventListener("scroll", onScroll);
    };
  }, [threshold, containerRef]);

  return scrolled;
}
