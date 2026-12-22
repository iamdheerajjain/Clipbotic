import React from "react";
import { cn } from "@/lib/utils";

const Sidebar = React.forwardRef(({ className, children, ...props }, ref) => (
  <aside
    ref={ref}
    className={cn(
      // Collapsing is a move, not a reflow: the rail glides to its new width
      "flex h-full shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-[280ms] ease-fluid",
      className,
    )}
    {...props}
  >
    {children}
  </aside>
));
Sidebar.displayName = "Sidebar";

const SidebarHeader = React.forwardRef(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "flex h-14 shrink-0 items-center border-b border-sidebar-border px-3",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  ),
);
SidebarHeader.displayName = "SidebarHeader";

const SidebarContent = React.forwardRef(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "scroll-contained flex-1 overflow-y-auto px-3 py-4",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  ),
);
SidebarContent.displayName = "SidebarContent";

const SidebarFooter = React.forwardRef(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("shrink-0 border-t border-sidebar-border p-3", className)}
      {...props}
    >
      {children}
    </div>
  ),
);
SidebarFooter.displayName = "SidebarFooter";

const SidebarGroup = React.forwardRef(
  ({ className, children, ...props }, ref) => (
    <div ref={ref} className={cn("space-y-1", className)} {...props}>
      {children}
    </div>
  ),
);
SidebarGroup.displayName = "SidebarGroup";

/** Section label: 24 above, 8 below, sentence case, no tracking. */
const SidebarLabel = React.forwardRef(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn(
      "pb-2 pt-6 text-xs text-text-muted transition-opacity duration-150 ease-out-quart first:pt-0",
      className,
    )}
    {...props}
  />
));
SidebarLabel.displayName = "SidebarLabel";

/** One row height, one icon column, labels aligned on one line. */
const SidebarItem = React.forwardRef(
  ({ className, children, active = false, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="sidebar-item"
      data-active={active ? "true" : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm press",
        active
          ? "bg-surface-raised text-foreground"
          : "text-text-secondary hover:bg-surface-raised/60 hover:text-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  ),
);
SidebarItem.displayName = "SidebarItem";

/** Fixed 20px icon box so every label starts on the same line. */
const SidebarIcon = React.forwardRef(
  ({ className, children, ...props }, ref) => (
    <span
      ref={ref}
      aria-hidden="true"
      className={cn("flex w-5 shrink-0 items-center justify-center", className)}
      {...props}
    >
      {children}
    </span>
  ),
);
SidebarIcon.displayName = "SidebarIcon";

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarIcon,
  SidebarItem,
  SidebarLabel,
};
