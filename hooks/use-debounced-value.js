"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Hold back a fast-changing value so the expensive work downstream of it runs
 * once, not on every keystroke. The input keeps the immediate value so the
 * field never feels laggy; only the derived list reads the debounced one.
 */
export function useDebouncedValue(value, delay = 250) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    if (value === debounced) return undefined;
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay, debounced]);

  return debounced;
}

/**
 * Delay a callback until the calls stop. The latest arguments win, so a
 * search-as-you-type request never runs with a stale term.
 */
export function useDebouncedCallback(fn, delay = 250) {
  const fnRef = useRef(fn);
  const timer = useRef(0);

  useEffect(() => {
    fnRef.current = fn;
  }, [fn]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const cancel = useCallback(() => clearTimeout(timer.current), []);

  const run = useCallback(
    (...args) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => fnRef.current(...args), delay);
    },
    [delay],
  );

  /** Fire whatever is pending right now, e.g. on submit. */
  const flush = useCallback((...args) => {
    clearTimeout(timer.current);
    fnRef.current(...args);
  }, []);

  return [run, cancel, flush];
}
