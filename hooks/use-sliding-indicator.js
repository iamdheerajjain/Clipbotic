"use client";
import { useEffect } from "react";

/**
 * Slides a marker onto whichever control in a group is active — the tab
 * underline, the sidebar rail. It writes straight to the element, so following
 * the selection never costs a render, and it re-measures whenever the group or
 * the viewport changes size.
 *
 * The container has to be the marker's offset parent (`relative`), and the
 * marker has to be positioned, or the translate lands somewhere else.
 */
export function useSlidingIndicator({
  containerRef,
  markerRef,
  activeSelector,
  axis = "x",
}) {
  useEffect(() => {
    const container = containerRef.current;
    const marker = markerRef.current;
    if (!container || !marker) return;

    let measured = false;

    const measure = () => {
      const active = container.querySelector(activeSelector);
      if (!active) {
        marker.style.opacity = "0";
        return;
      }

      marker.style.opacity = "1";
      if (axis === "x") {
        marker.style.width = `${active.offsetWidth}px`;
        marker.style.transform = `translateX(${active.offsetLeft}px)`;
      } else {
        marker.style.height = `${active.offsetHeight}px`;
        marker.style.transform = `translateY(${active.offsetTop}px)`;
      }

      if (!measured) {
        measured = true;
        // Take the starting position on the first frame instead of sliding in
        marker.style.transition = "none";
        requestAnimationFrame(() => {
          marker.style.transition = "";
        });
      }
    };

    const mutations = new MutationObserver(measure);
    mutations.observe(container, {
      attributes: true,
      attributeFilter: ["data-state", "aria-current", "class"],
      childList: true,
      subtree: true,
    });

    const sizes =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measure)
        : null;
    sizes?.observe(container);

    measure();

    return () => {
      mutations.disconnect();
      sizes?.disconnect();
    };
  }, [containerRef, markerRef, activeSelector, axis]);
}
