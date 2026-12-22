import React from "react";
import { cn } from "@/lib/utils";

const sizeClasses = {
  sm: "size-4 border-2",
  md: "size-6 border-2",
  lg: "size-8 border-[3px]",
  xl: "size-12 border-[3px]",
};

const LoadingSpinner = React.memo(({ size = "md", className = "" }) => (
  <span
    role="status"
    aria-label="Loading"
    className={cn(
      "inline-block shrink-0 animate-spin rounded-full border-current border-t-transparent",
      sizeClasses[size] || sizeClasses.md,
      className,
    )}
  />
));

LoadingSpinner.displayName = "LoadingSpinner";

export default LoadingSpinner;
