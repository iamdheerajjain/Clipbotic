"use client";
import React from "react";
import { Button } from "@/components/ui/button";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Error caught by boundary:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background px-6">
          <div className="motion-enter w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-card">
            <h1 className="text-[20px] leading-7 font-medium tracking-[-0.014em] text-foreground">
              This page stopped working
            </h1>
            <p className="mt-2 text-sm leading-6 text-text-secondary">
              The render did not finish. Reloading keeps your saved videos, only
              the current screen is lost.
            </p>
            {this.state.error?.message ? (
              <p className="mt-4 rounded-md border border-border bg-surface-sunken p-3 font-mono text-xs leading-5 break-words text-text-secondary">
                {this.state.error.message}
              </p>
            ) : null}
            <Button className="mt-5" onClick={() => window.location.reload()}>
              Reload page
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
