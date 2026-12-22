"use client";
import { useCallback, useRef } from "react";
import { useTheme } from "next-themes";
import { prefersReducedMotion } from "@/lib/fluid-motion";

/**
 * Swapping themes changes the brightness of every pixel at once. Where the
 * browser supports it the change goes inside a view transition so the two
 * states cross-fade instead of snapping; everywhere else it is applied plain,
 * because an eased theme change is a nice thing to lose, not to fake.
 */
export function useThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const running = useRef(false);

  const toggle = useCallback(() => {
    const current = resolvedTheme ?? theme;
    const next = current === "light" ? "dark" : "light";

    if (running.current) return;
    running.current = true;

    const apply = () => setTheme(next);
    const settle = () => {
      running.current = false;
    };

    if (
      prefersReducedMotion() ||
      typeof document.startViewTransition !== "function"
    ) {
      apply();
      settle();
      return;
    }

    try {
      const transition = document.startViewTransition(apply);
      transition.finished.then(settle, settle);
    } catch {
      apply();
      settle();
    }
  }, [resolvedTheme, theme, setTheme]);

  return { theme: resolvedTheme ?? theme, toggle };
}
