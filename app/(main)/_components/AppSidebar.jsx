"use client";
import React, { useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import {
  ChevronDown,
  Clapperboard,
  LayoutDashboard,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sun,
  User,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarIcon,
  SidebarItem,
  SidebarLabel,
} from "@/components/ui/sidebar";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import Wordmark from "@/components/Wordmark";
import { useAuthContext } from "@/app/providers";
import { useFluidMenu } from "@/hooks/use-fluid-menu";
import { useSlidingIndicator } from "@/hooks/use-sliding-indicator";
import { useThemeToggle } from "@/hooks/use-theme-toggle";

const menuItem =
  "press flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-sm text-text-secondary hover:bg-surface-raised hover:text-foreground";

function AppSidebar({ isOpen = true, onToggle }) {
  const pathname = usePathname();
  const { user, signOut } = useAuthContext();
  const router = useRouter();
  const { theme, toggle } = useThemeToggle();
  const {
    isOpen: menuOpen,
    closing: menuClosing,
    mounted: menuMounted,
    rootRef: menuRootRef,
    triggerRef: menuTriggerRef,
    toggle: toggleMenu,
    hide: hideMenu,
  } = useFluidMenu();

  // The current page is marked by a rail that travels between rows, so leaving
  // one section shows you where you went rather than just repainting
  const navRef = useRef(null);
  const railRef = useRef(null);
  useSlidingIndicator({
    containerRef: navRef,
    markerRef: railRef,
    activeSelector: '[data-slot="sidebar-item"][data-active="true"]',
    axis: "y",
  });

  const navigationItems = [
    {
      href: "/dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      active: pathname === "/dashboard",
    },
    {
      href: "/dashboard/videos",
      label: "Videos",
      icon: Clapperboard,
      active: pathname.startsWith("/dashboard/videos"),
    },
  ];

  return (
    <Sidebar className={isOpen ? "w-[264px]" : "w-16"}>
      <SidebarHeader>
        <div className="flex h-full w-full items-center justify-between gap-2">
          <Link
            href="/"
            aria-label="Clipbotic home"
            className="min-w-0 text-text-secondary"
          >
            <Wordmark size="sm" showLabel={isOpen} />
          </Link>

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggle}
            aria-label={isOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            {isOpen ? (
              <PanelLeftClose className="size-4" strokeWidth={1.5} />
            ) : (
              <PanelLeftOpen className="size-4" strokeWidth={1.5} />
            )}
          </Button>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <Link
          href="/dashboard/create"
          aria-label="Create a new video"
          className={cn(
            buttonVariants({ size: isOpen ? "default" : "icon" }),
            isOpen ? "w-full" : "mx-auto flex justify-center",
          )}
        >
          <Plus className="size-4" strokeWidth={1.5} />
          {isOpen ? "New video" : null}
        </Link>

        <SidebarGroup className="mt-8">
          {isOpen ? <SidebarLabel>Workspace</SidebarLabel> : null}

          <div ref={navRef} className="relative flex flex-col gap-1">
            <span
              ref={railRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 z-10 h-9 w-[3px] rounded-r-full bg-primary opacity-0 transition-[transform,opacity,height] duration-[280ms] ease-fluid"
            />

            {navigationItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href}>
                  <SidebarItem active={item.active}>
                    <SidebarIcon>
                      <Icon className="size-4" strokeWidth={1.5} />
                    </SidebarIcon>
                    <span
                      className={cn(
                        "truncate transition-opacity duration-150 ease-out-quart",
                        isOpen ? "opacity-100 delay-100" : "opacity-0",
                      )}
                    >
                      {item.label}
                    </span>
                  </SidebarItem>
                </Link>
              );
            })}
          </div>
        </SidebarGroup>
      </SidebarContent>

      {user ? (
        <SidebarFooter>
          <div className="relative w-full" ref={menuRootRef}>
            <button
              ref={menuTriggerRef}
              type="button"
              onClick={toggleMenu}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className={`press flex w-full items-center rounded-md p-2 text-start hover:bg-surface-raised ${
                isOpen ? "gap-3" : "justify-center"
              }`}
            >
              <Image
                src={user?.photoURL || "/default-avatar.png"}
                alt=""
                width={28}
                height={28}
                className="size-7 shrink-0 rounded-full border border-border object-cover"
                onError={(e) => {
                  e.currentTarget.src = "/default-avatar.png";
                }}
              />
              {isOpen ? (
                <>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm text-foreground">
                      {user.displayName || "User"}
                    </span>
                    <span className="truncate text-xs text-text-muted">
                      {user.email}
                    </span>
                  </span>
                  <ChevronDown
                    className={`size-4 shrink-0 text-text-muted transition-transform duration-200 ease-fluid ${
                      menuOpen ? "rotate-180" : ""
                    }`}
                    strokeWidth={1.5}
                  />
                </>
              ) : null}
            </button>

            {menuMounted && isOpen ? (
              <div
                role="menu"
                style={{ "--enter-y": "8px" }}
                className={`material-popover absolute bottom-full left-0 right-0 z-20 mb-2 rounded-lg border border-border p-1 origin-bottom ${
                  menuClosing ? "materialize-out" : "materialize"
                }`}
              >
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    hideMenu();
                    router.push("/dashboard/profile");
                  }}
                  className={menuItem}
                >
                  <User className="size-4" strokeWidth={1.5} />
                  Profile
                </button>
                <button
                  role="menuitem"
                  type="button"
                  onClick={toggle}
                  className={menuItem}
                >
                  {theme === "light" ? (
                    <Moon className="size-4" strokeWidth={1.5} />
                  ) : (
                    <Sun className="size-4" strokeWidth={1.5} />
                  )}
                  {theme === "light" ? "Dark mode" : "Light mode"}
                </button>
                <div className="my-1 h-px bg-border" />
                <button
                  role="menuitem"
                  type="button"
                  onClick={async () => {
                    hideMenu();
                    try {
                      await signOut();
                      router.push("/");
                    } catch (error) {
                      // Signing out twice, or with a dead session, lands the same place
                    }
                  }}
                  className={`${menuItem} text-destructive hover:text-destructive`}
                >
                  <LogOut className="size-4" strokeWidth={1.5} />
                  Sign out
                </button>
              </div>
            ) : null}
          </div>
        </SidebarFooter>
      ) : null}
    </Sidebar>
  );
}

export default AppSidebar;
