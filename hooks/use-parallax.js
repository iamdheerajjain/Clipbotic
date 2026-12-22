"use client";
import { useEffect, useRef } from "react";
import { prefersReducedMotion, spring } from "@/lib/fluid-motion";

/**
 * A surface that leans toward the pointer. Two independent springs, one per
 * axis, so a fast horizontal move never drags the vertical one along, and each
 * one retargets from wherever it currently is — the card is always grabbable,
 * never waiting for a scripted path to finish.
 */
export function useParallax({ strength = 6, response = 0.4 } = {}) {
  const ref = useRef(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    if (prefersReducedMotion()) return undefined;
    // A finger has no resting position to lean toward
    if (window.matchMedia?.("(pointer: coarse)").matches) return undefined;

    let x = 0;
    let y = 0;
    const paint = () => {
      node.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    };

    const xs = spring({
      from: 0,
      to: 0,
      response,
      onUpdate: (value) => {
        x = value;
        paint();
      },
    });
    const ys = spring({
      from: 0,
      to: 0,
      response,
      onUpdate: (value) => {
        y = value;
        paint();
      },
    });

    // Pointer events arrive far faster than the display refreshes, and each one
    // would otherwise read layout. Coalesce to a single measurement per frame.
    let frame = 0;
    let queued = null;

    const onMove = (event) => {
      queued = { x: event.clientX, y: event.clientY };
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const point = queued;
        queued = null;
        if (!point) return;
        const bounds = node.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        const nx = (point.x - bounds.left) / bounds.width - 0.5;
        const ny = (point.y - bounds.top) / bounds.height - 0.5;
        xs.retarget(nx * strength);
        ys.retarget(ny * strength);
      });
    };

    const onLeave = () => {
      queued = null;
      xs.retarget(0);
      ys.retarget(0);
    };

    node.addEventListener("pointermove", onMove);
    node.addEventListener("pointerleave", onLeave);
    return () => {
      node.removeEventListener("pointermove", onMove);
      node.removeEventListener("pointerleave", onLeave);
      if (frame) cancelAnimationFrame(frame);
      xs.cancel();
      ys.cancel();
      node.style.transform = "";
    };
  }, [response, strength]);

  return ref;
}
