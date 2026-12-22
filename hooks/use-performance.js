import { useCallback, useEffect, useRef } from "react";

const isDev = process.env.NODE_ENV === "development";

/**
 * Timing helpers for the paths that can actually drop a frame: a query, a
 * deletion, a batch of list processing.
 *
 * The watchdog below is a dev-only diagnostic. A render gap past one frame is
 * the number that matters for fluidity — anything above ~50ms is a visible
 * hitch — so that is the only thing reported, and it never runs in production.
 */
export function usePerformance(componentName) {
  const lastRender = useRef(0);

  // Runs after commit, so the clock is read outside of rendering. The first
  // pass has no previous frame to compare against.
  useEffect(() => {
    if (!isDev) return;
    const now = performance.now();
    const previous = lastRender.current;
    lastRender.current = now;
    if (!previous) return;

    const gap = now - previous;
    if (gap > 50) {
      console.warn(
        `[${componentName}] ${gap.toFixed(0)}ms gap between renders`,
      );
    }
  });

  const report = useCallback(
    (operationName, duration, failed) => {
      if (isDev) {
        console.log(
          `[${componentName}] ${operationName} ${failed ? "failed after" : "in"} ${duration.toFixed(2)}ms`,
        );
      }
      // A slow committed action is worth knowing about even in production
      if (failed || duration > 800) {
        console.warn(
          `[${componentName}] ${operationName} took ${duration.toFixed(0)}ms`,
        );
      }
    },
    [componentName],
  );

  const measureAsync = useCallback(
    async (operationName, asyncFn) => {
      const start = performance.now();
      try {
        const result = await asyncFn();
        report(operationName, performance.now() - start, false);
        return result;
      } catch (error) {
        report(operationName, performance.now() - start, true);
        console.error(`[${componentName}] ${operationName} failed:`, error);
        throw error;
      }
    },
    [report, componentName],
  );

  const measureSync = useCallback(
    (operationName, syncFn) => {
      const start = performance.now();
      const result = syncFn();
      report(operationName, performance.now() - start, false);
      return result;
    },
    [report],
  );

  return { measureAsync, measureSync };
}
