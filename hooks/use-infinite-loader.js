"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Reveal a long client-side list a page at a time. The sentinel sits after the
 * last rendered row; when it comes into view the next slice is added.
 *
 * `visible` always shows at least one page, so filtering the source array down
 * needs no reset effect - the slice clamps on its own.
 */
export function useInfiniteLoader(
  items,
  { pageSize = 24, rootMargin = "600px" } = {},
) {
  const [loaded, setLoaded] = useState(pageSize);
  const sentinel = useRef(null);

  const total = Array.isArray(items) ? items.length : 0;
  const shown = Math.min(Math.max(loaded, pageSize), total);
  const visible = shown >= total ? items : items.slice(0, shown);
  const hasMore = shown < total;

  const loadMore = useCallback(() => {
    setLoaded((current) =>
      current >= total ? current : Math.max(current, pageSize) + pageSize,
    );
  }, [pageSize, total]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || typeof IntersectionObserver === "undefined")
      return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) loadMore();
      },
      { rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadMore, rootMargin]);

  const sentinelRef = useCallback((node) => {
    sentinel.current = node;
  }, []);

  return { visible, hasMore, loaded: shown, total, loadMore, sentinelRef };
}
