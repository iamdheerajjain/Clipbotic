"use client";
import { useEffect, useRef } from "react";

export function useKeyboardShortcuts(handlers) {
  // Held in a ref so the keydown listener is attached once instead of being
  // torn down and rebuilt on every render, while still calling the newest
  // version of each handler.
  const handlersRef = useRef(handlers);

  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const { onGenerateVideo, onSave, onUndo, onRedo } =
        handlersRef.current || {};

      // Shift changes the character in `key`, so compare the letter itself
      const key = event.key?.toLowerCase();
      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;

      // Only take the chord when something is listening for it — swallowing
      // Ctrl+S with no handler breaks the browser's own save
      if (key === "enter" && onGenerateVideo) {
        event.preventDefault();
        onGenerateVideo();
        return;
      }

      if (key === "s" && onSave) {
        event.preventDefault();
        onSave();
        return;
      }

      if (key === "z" && !event.shiftKey && onUndo) {
        event.preventDefault();
        onUndo();
        return;
      }

      if ((key === "z" && event.shiftKey) || key === "y") {
        if (!onRedo) return;
        event.preventDefault();
        onRedo();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);
}
