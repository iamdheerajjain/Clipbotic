import React from "react";
import { cn } from "@/lib/utils";

/**
 * The product's own mark, drawn in currentColor so it works on either
 * theme. No tile, no gradient, no glow.
 */
function Wordmark({ size = "md", showLabel = true, className }) {
  const mark = size === "sm" ? "size-5" : "size-6";
  const label = size === "sm" ? "text-[15px]" : "text-base";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className={cn("shrink-0 bg-current", mark)}
        style={{
          maskImage: "url(/logo.svg)",
          WebkitMaskImage: "url(/logo.svg)",
          maskSize: "contain",
          WebkitMaskSize: "contain",
          maskRepeat: "no-repeat",
          WebkitMaskRepeat: "no-repeat",
          maskPosition: "center",
          WebkitMaskPosition: "center",
        }}
      />
      {showLabel ? (
        <span className={cn("font-medium leading-none text-foreground", label)}>
          Clipbotic
        </span>
      ) : null}
    </span>
  );
}

export default Wordmark;
