"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";

import { cn } from "@/lib/utils";
import { useSlidingIndicator } from "@/hooks/use-sliding-indicator";

function Tabs({ className, ...props }) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-4", className)}
      {...props}
    />
  );
}

/**
 * The selected tab is a surface that travels, not a highlight that blinks: it
 * leaves the old label and arrives at the new one along the line between them.
 */
function TabsList({ className, children, ...props }) {
  const listRef = React.useRef(null);
  const indicatorRef = React.useRef(null);

  useSlidingIndicator({
    containerRef: listRef,
    markerRef: indicatorRef,
    activeSelector: '[data-slot="tabs-trigger"][data-state="active"]',
  });

  return (
    <TabsPrimitive.List
      ref={listRef}
      data-slot="tabs-list"
      className={cn(
        "relative inline-flex h-10 w-fit items-center gap-1 rounded-md border border-border bg-surface-raised p-1",
        className,
      )}
      {...props}
    >
      <span
        ref={indicatorRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-1 left-0 w-0 rounded-sm border border-border bg-card opacity-0 shadow-card transition-[transform,width,opacity] duration-[280ms] ease-fluid"
      />
      {children}
    </TabsPrimitive.List>
  );
}

function TabsTrigger({ className, ...props }) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex h-full flex-1 items-center justify-center gap-2 px-3 text-sm text-text-secondary outline-none press focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-60 data-[state=active]:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 outline-none fade-in", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
