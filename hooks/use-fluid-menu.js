"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Menus and popovers that answer on the press rather than the release, let you
 * get out with Escape or a tap anywhere else, and leave along the same path
 * they came in on instead of blinking out of existence.
 */
export function useFluidMenu({ exitDuration = 150 } = {}) {
  const [isOpen, setIsOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const openRef = useRef(false);
  const timerRef = useRef(0);

  const hide = useCallback(() => {
    if (!openRef.current) return;
    openRef.current = false;
    setIsOpen(false);
    setClosing(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setClosing(false), exitDuration);
  }, [exitDuration]);

  const show = useCallback(() => {
    clearTimeout(timerRef.current);
    openRef.current = true;
    setClosing(false);
    setIsOpen(true);
  }, []);

  const toggle = useCallback(() => {
    if (openRef.current) hide();
    else show();
  }, [hide, show]);

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) hide();
    };
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      hide();
      // Back to the control that opened it, so the hands do not lose their place
      triggerRef.current?.focus?.();
    };

    // pointerdown, not mousedown: a trackpad tap closes it just as fast
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, hide]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  return {
    isOpen,
    closing,
    /** Render the surface while it is leaving, so the exit can be seen. */
    mounted: isOpen || closing,
    rootRef,
    triggerRef,
    show,
    hide,
    toggle,
  };
}
