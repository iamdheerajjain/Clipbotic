"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { haptic } from "@/lib/fluid-motion";

const EXIT_MS = 170;

/**
 * The state a confirmation passes through on its way out, so the panel can
 * retract along the path it arrived on instead of disappearing between frames.
 */
export function useConfirmDialog() {
  const [payload, setPayload] = useState(null);
  const [closing, setClosing] = useState(false);
  const openRef = useRef(false);
  const timerRef = useRef(0);
  const lastFocusRef = useRef(null);

  const open = useCallback((value) => {
    clearTimeout(timerRef.current);
    // Where the hands were, so the dialog can hand the focus back afterwards
    lastFocusRef.current = document.activeElement;
    openRef.current = true;
    setClosing(false);
    setPayload(value);
  }, []);

  const close = useCallback(() => {
    if (!openRef.current) return;
    openRef.current = false;
    setClosing(true);
    clearTimeout(timerRef.current);
    // The words stay on the panel for the length of the exit, so it reads as the
    // same dialog travelling back rather than an empty shell
    timerRef.current = setTimeout(() => {
      setClosing(false);
      setPayload(null);
    }, EXIT_MS);
  }, []);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  return {
    payload,
    isOpen: !closing && payload !== null,
    closing,
    mounted: payload !== null,
    lastFocusRef,
    open,
    close,
  };
}

/**
 * A modal that dims the page behind it, takes the focus to the safe choice,
 * keeps the focus inside while it is open, and gives it back on the way out.
 */
export default function ConfirmDialog({
  dialog,
  title,
  description,
  icon = null,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  destructive = true,
  busy = false,
  onConfirm,
}) {
  const panelRef = useRef(null);
  const cancelRef = useRef(null);
  const { mounted, closing, lastFocusRef, close } = dialog;

  // The common path is getting out, so that is where the caret starts
  useEffect(() => {
    if (!dialog.isOpen) return;
    cancelRef.current?.focus();
  }, [dialog.isOpen]);

  useEffect(() => {
    if (!mounted) return;
    lastFocusRef.current?.focus?.();
  }, [mounted, lastFocusRef]);

  // Nothing behind the dialog scrolls or chains while it is up
  useEffect(() => {
    if (!dialog.isOpen) return;

    const body = document.body;
    const prevOverflow = body.style.overflow;
    const prevOverscroll = body.style.overscrollBehavior;
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";

    return () => {
      body.style.overflow = prevOverflow;
      body.style.overscrollBehavior = prevOverscroll;
    };
  }, [dialog.isOpen]);

  useEffect(() => {
    if (!dialog.isOpen) return;

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        if (busy) return;
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab") return;

      const panel = panelRef.current;
      if (!panel) return;
      const focusable = Array.from(
        panel.querySelectorAll(
          "button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])",
        ),
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [dialog.isOpen, busy, close]);

  if (!mounted) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) close();
      }}
    >
      {/* The dim arrives on its own clock so the panel reads as moving forward */}
      <span
        aria-hidden="true"
        className={`absolute inset-0 bg-[var(--scrim)] transition-opacity duration-200 ease-out-quart ${
          closing ? "opacity-0" : "fade-in opacity-100"
        }`}
      />
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-description"
        style={{ "--enter-y": "10px" }}
        className={`relative w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-float motion-reduce:transform-none ${
          closing ? "materialize-out" : "materialize"
        }`}
      >
        <h3
          id="confirm-dialog-title"
          className="flex items-start gap-2.5 text-[15px] font-medium leading-5 text-foreground"
        >
          {icon ? (
            <span className="mt-px shrink-0 text-warning" aria-hidden="true">
              {icon}
            </span>
          ) : null}
          {title}
        </h3>
        <p
          id="confirm-dialog-description"
          className="mt-2 text-sm leading-6 text-text-secondary"
        >
          {description}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button
            variant="outline"
            ref={cancelRef}
            onClick={close}
            disabled={busy}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            onClick={() => {
              haptic(10);
              onConfirm();
            }}
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
            ) : null}
            {busy ? "Working" : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
