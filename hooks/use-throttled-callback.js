"use client";
import { useCallback, useEffect, useRef } from "react";

/**
 * Cap how often a handler can run. Pointer and scroll events arrive far faster
 * than a frame is painted, so the extra calls only cost work.
 */

/** Collapse a burst of calls into one per painted frame. */
export function useRafCallback(fn) {
  const fnRef = useRef(fn);
  const frame = useRef(0);
  const pending = useRef(null);

  useEffect(() => {
    fnRef.current = fn;
  }, [fn]);

  useEffect(
    () => () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    },
    [],
  );

  return useCallback((...args) => {
    pending.current = args;
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      fnRef.current(...pending.current);
    });
  }, []);
}

/**
 * Run at most once per `wait` ms, always keeping a trailing call so the final
 * value of a drag or resize still lands.
 */
export function useThrottledCallback(fn, wait = 100) {
  const fnRef = useRef(fn);
  const lastRun = useRef(0);
  const timer = useRef(0);
  const trailing = useRef(null);

  useEffect(() => {
    fnRef.current = fn;
  }, [fn]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return useCallback(
    (...args) => {
      const now = Date.now();
      const remaining = wait - (now - lastRun.current);

      if (remaining <= 0) {
        if (timer.current) {
          clearTimeout(timer.current);
          timer.current = 0;
        }
        lastRun.current = now;
        trailing.current = null;
        fnRef.current(...args);
        return;
      }

      trailing.current = args;
      if (timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = 0;
        lastRun.current = Date.now();
        const queued = trailing.current ?? [];
        trailing.current = null;
        fnRef.current(...queued);
      }, remaining);
    },
    [wait],
  );
}
