"use client";
import { useCallback, useEffect, useRef } from "react";
import {
  clamp,
  currentX,
  prefersReducedMotion,
  project,
  rubberband,
  spring,
} from "@/lib/fluid-motion";

/** Pixels of travel before a tap becomes a drag. */
const HYSTERESIS = 10;
/** How much of the surface has to go before the gesture counts as thrown. */
const COMMIT_RATIO = 0.45;
/** Past this the edge starts pushing back instead of following. */
const FREE_RATIO = 0.75;

/**
 * A surface you can grab. It tracks the pointer one to one from wherever it
 * already is, keeps the last few samples so the release can hand its velocity
 * to the spring, projects where a flick is going, and either carries it off or
 * springs it back — never both at once, and never locked against the hand.
 */
export function useSwipeDismiss({ onDismiss, disabled = false } = {}) {
  const nodeRef = useRef(null);
  const gesture = useRef({
    id: null,
    startX: 0,
    from: 0,
    moved: false,
    history: [],
    anim: null,
  });

  const paint = useCallback((node, value, width) => {
    node.style.transform = `translate3d(${value}px, 0, 0)`;
    // A little resistance in the fade tells you it is leaving, not drifting
    node.style.opacity = String(
      clamp(1 - Math.abs(value) / (width * 1.6), 0.25, 1),
    );
  }, []);

  const settle = useCallback(
    (velocity) => {
      const node = nodeRef.current;
      if (!node) return;

      const { from } = gesture.current;
      // Measured once at grab time — the surface cannot resize mid-gesture, and
      // reading it per frame would force layout
      const width = gesture.current.width || node.offsetWidth || 1;
      const projected = from + project(velocity);
      const commit = Math.abs(projected) > width * COMMIT_RATIO;
      const direction = Math.sign(projected || velocity || 1);
      const target = commit ? direction * (width + 48) : 0;

      gesture.current.anim = spring({
        from,
        to: target,
        velocity,
        // Returning home can overshoot a touch because the hand gave it the
        // energy; a throw simply leaves
        damping: commit ? 1 : 0.82,
        response: commit ? 0.3 : 0.36,
        onUpdate: (value) => paint(node, value, width),
        onComplete: () => {
          if (commit) {
            onDismiss?.();
            return;
          }
          // Home again: give the class-driven styles back so a later exit works
          node.style.transform = "";
          node.style.opacity = "";
        },
      });
    },
    [onDismiss, paint],
  );

  const release = useCallback(
    (event) => {
      const node = nodeRef.current;
      const state = gesture.current;
      if (state.id !== event.pointerId) return;

      state.id = null;
      const wasMoved = state.moved;
      state.moved = false;
      if (!node) return;

      node.style.willChange = "";
      if (node.hasPointerCapture?.(event.pointerId)) {
        node.releasePointerCapture(event.pointerId);
      }
      if (!wasMoved) return;
      if (state.anim) state.anim.cancel();
      settle(event.type === "pointercancel" ? 0 : velocityOf(state.history));
    },
    [settle],
  );

  const onPointerDown = useCallback(
    (event) => {
      if (disabled || prefersReducedMotion()) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;

      const node = nodeRef.current;
      if (!node) return;

      const state = gesture.current;
      if (state.anim) state.anim.cancel();

      state.id = event.pointerId;
      state.startX = event.clientX;
      // Grab from the presentation value, so an interrupt has no seam
      state.from = currentX(node);
      state.width = node.offsetWidth || 1;
      state.moved = false;
      state.history = [[performance.now(), state.from]];

      node.style.transition = "none";
      node.style.willChange = "transform";
      node.setPointerCapture?.(event.pointerId);
    },
    [disabled],
  );

  const onPointerMove = useCallback(
    (event) => {
      const state = gesture.current;
      if (state.id !== event.pointerId) return;

      const node = nodeRef.current;
      if (!node) return;

      const delta = event.clientX - state.startX;
      if (!state.moved) {
        // A tap that wobbles stays a tap
        if (Math.abs(delta) < HYSTERESIS) return;
        state.moved = true;
      }

      const width = state.width || node.offsetWidth || 1;
      const bound = width * FREE_RATIO;
      const raw = state.from + delta;
      const value =
        raw > bound
          ? bound + rubberband(raw - bound, width)
          : raw < -bound
            ? -bound + rubberband(raw + bound, width)
            : raw;

      state.history.push([performance.now(), value]);
      if (state.history.length > 6) state.history.shift();
      // Keep the live position so a release settles from here, not from the grab
      state.from = value;

      paint(node, value, width);
    },
    [paint],
  );

  const onPointerUp = useCallback((event) => release(event), [release]);

  useEffect(
    () => () => {
      gesture.current.anim?.cancel();
    },
    [],
  );

  return {
    nodeRef,
    /** Spread onto the draggable surface. */
    swipeHandlers: {
      ref: nodeRef,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
    },
    /** True right after a drag, so the click that follows is ignored. */
    wasDragged: () =>
      gesture.current.moved || Math.abs(currentX(nodeRef.current)) > HYSTERESIS,
  };
}

/** Pointer px/s over the most recent stretch of the gesture. */
function velocityOf(history) {
  if (history.length < 2) return 0;

  const [endAt, endX] = history[history.length - 1];
  let anchor = history[0];
  for (let i = history.length - 2; i >= 0; i -= 1) {
    anchor = history[i];
    if (endAt - anchor[0] > 90) break;
  }

  const dt = endAt - anchor[0];
  if (dt <= 0) return 0;
  return ((endX - anchor[1]) / dt) * 1000;
}
