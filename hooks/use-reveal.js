"use client";
import { useEffect, useRef } from "react";

/**
 * Content rises once as it comes into view and then stays put — scrolling back
 * up must not replay the entrance. The hidden starting state lives in CSS on
 * `[data-reveal]`, so this only ever adds the revealed class.
 */
export function useReveal({ stagger = 70, max = 6 } = {}) {
  const containerRef = useRef(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const items = Array.from(root.querySelectorAll("[data-reveal]"));
    if (items.length === 0) return;

    if (typeof IntersectionObserver === "undefined") {
      items.forEach((item) => item.classList.add("is-revealed"));
      return;
    }

    // Depth of the group sets the beat, so a long list never dribbles in
    items.forEach((item, index) => {
      item.style.transitionDelay = `${Math.min(index, max) * stagger}ms`;
    });

    const pending = new Set(items);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-revealed");
          // One-shot: the delay would otherwise linger into later transitions
          entry.target.style.transitionDelay = "0ms";
          observer.unobserve(entry.target);
          pending.delete(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.1 },
    );

    items.forEach((item) => observer.observe(item));

    // A jump-scroll — an anchor link, a flicked wheel, a restored position — can
    // pass a group between two sampled frames, so the observer never hears about
    // it. Sweep anything left behind the top of the viewport and let it appear.
    let frame = 0;

    const sweepNow = () => {
      frame = 0;
      const limit = window.innerHeight;
      for (const item of Array.from(pending)) {
        if (item.getBoundingClientRect().top < limit) {
          item.classList.add("is-revealed");
          item.style.transitionDelay = "0ms";
          observer.unobserve(item);
          pending.delete(item);
        }
      }
      // Nothing left to reveal: stop measuring on every scroll event
      if (pending.size === 0) {
        window.removeEventListener("scroll", sweep, { capture: true });
      }
    };

    function sweep() {
      if (pending.size === 0 || frame) return;
      frame = requestAnimationFrame(sweepNow);
    }

    window.addEventListener("scroll", sweep, { passive: true, capture: true });

    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", sweep, { capture: true });
    };
  }, [stagger, max]);

  return containerRef;
}
