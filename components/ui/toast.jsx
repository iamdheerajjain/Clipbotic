"use client";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSwipeDismiss } from "@/hooks/use-swipe-dismiss";
import { haptic, prefersReducedMotion } from "@/lib/fluid-motion";

const toastTypes = {
  success: { icon: CheckCircle2, tone: "text-positive" },
  error: { icon: XCircle, tone: "text-destructive" },
  warning: { icon: AlertTriangle, tone: "text-warning" },
  info: { icon: Info, tone: "text-text-secondary" },
};

const EXIT_MS = 220;

function Toast({ toast, onRemove }) {
  const [entered, setEntered] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const remaining = useRef(toast.duration ?? 4000);
  const startedAt = useRef(0);
  const removed = useRef(false);

  const { icon: Icon, tone } = toastTypes[toast.type] || toastTypes.info;

  const dismiss = useCallback(() => {
    if (removed.current) return;
    removed.current = true;
    setLeaving(true);
    setTimeout(onRemove, EXIT_MS);
  }, [onRemove]);

  const { swipeHandlers, wasDragged } = useSwipeDismiss({ onDismiss: dismiss });

  // The first paint has to be the un-entered state, then it travels in
  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Time runs down only while nobody is reading or aiming at the toast, and
  // what is left over survives a pause
  useEffect(() => {
    if (paused || leaving) return;

    startedAt.current = performance.now();
    const timer = setTimeout(dismiss, remaining.current);

    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(
        800,
        remaining.current - (performance.now() - startedAt.current),
      );
    };
  }, [paused, leaving, dismiss]);

  // A swipe that turned into a drag must not also fire the button under the finger
  const handleDismissClick = (event) => {
    if (wasDragged()) {
      event.preventDefault();
      return;
    }
    dismiss();
  };

  const swipable = !prefersReducedMotion();

  return (
    <div
      className="grid w-fit grid-rows-[1fr] transition-[grid-template-rows] duration-200 ease-fluid data-[leaving=true]:grid-rows-[0fr]"
      data-leaving={leaving ? "true" : undefined}
    >
      <div className="min-h-0 overflow-hidden pb-2">
        <div
          {...(swipable ? swipeHandlers : {})}
          role="status"
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={() => setPaused(false)}
          className={cn(
            "pointer-events-auto flex h-11 touch-pan-y select-none items-center gap-2.5 rounded-md border border-border pl-3 pr-2 text-sm text-foreground",
            "material-popover transition-[transform,opacity] duration-[280ms] ease-fluid motion-safe:cursor-grab active:motion-safe:cursor-grabbing",
            entered && !leaving
              ? "translate-x-0 opacity-100"
              : "translate-x-4 opacity-0",
          )}
        >
          <Icon
            aria-hidden="true"
            className={cn("size-4 shrink-0", tone)}
            strokeWidth={1.5}
          />
          <span className="truncate">{toast.message}</span>
          <button
            type="button"
            onClick={handleDismissClick}
            aria-label="Dismiss"
            className="hit-pad press relative flex size-7 shrink-0 items-center justify-center rounded-sm text-text-muted hover:bg-surface-raised hover:text-foreground"
          >
            <X className="size-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastContainer({ toasts, removeToast }) {
  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {(toasts || []).map((toast) => (
        <Toast
          key={toast.id}
          toast={toast}
          onRemove={() => removeToast(toast.id)}
        />
      ))}
    </div>
  );
}

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = "info", duration = 4000) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, message, type, duration }]);
    // The moment that matters, not every pixel: success and failure get a tap
    haptic(type === "error" ? [10, 40, 10] : 8);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      <ToastContainer toasts={toasts} removeToast={removeToast} />
    </ToastContext.Provider>
  );
}

/** Works from any component: the host lives in the providers, not per page. */
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    return { addToast: () => {} };
  }
  return context;
}
