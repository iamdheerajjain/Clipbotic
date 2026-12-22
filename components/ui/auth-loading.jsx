import React from "react";
import LoadingSpinner from "./LoadingSpinner";
import Wordmark from "@/components/Wordmark";

/**
 * The gate before the app. Its pieces arrive in reading order with a small
 * overlap so the screen reads as building itself, not as blinking on.
 */
const AuthLoading = ({ message = "Signing you in" }) => {
  return (
    <div className="fade-in flex min-h-screen items-center justify-center bg-background">
      <div className="flex w-64 flex-col gap-6">
        <span className="motion-enter block" style={{ animationDelay: "40ms" }}>
          <Wordmark size="sm" />
        </span>
        <div
          className="motion-enter flex items-center gap-3"
          style={{ animationDelay: "120ms" }}
        >
          <LoadingSpinner size="md" className="text-primary" />
          <p className="text-sm text-text-secondary">{message}</p>
        </div>
      </div>
    </div>
  );
};

export default AuthLoading;
