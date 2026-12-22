"use client";
import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import Authentication from "@/components/Authentication";
import Wordmark from "@/components/Wordmark";
import { useAuthContext } from "@/app/providers";
import { useRouter } from "next/navigation";
import { User, LogOut, Moon, Sun, ChevronDown } from "lucide-react";
import { useFluidMenu } from "@/hooks/use-fluid-menu";
import { useScrolled } from "@/hooks/use-scrolled";
import { useThemeToggle } from "@/hooks/use-theme-toggle";
import { cn } from "@/lib/utils";

const menuItem =
  "press flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-sm text-text-secondary hover:bg-surface-raised hover:text-foreground";

/** Both states stay mounted so the icon turns over instead of blinking. */
function ThemeIcon({ dark }) {
  return (
    <span className="relative block size-4">
      <Moon
        className={cn(
          "absolute inset-0 size-4 transition-[opacity,transform] duration-200 ease-fluid",
          dark
            ? "scale-75 opacity-0 -rotate-90"
            : "scale-100 opacity-100 rotate-0",
        )}
        strokeWidth={1.5}
      />
      <Sun
        className={cn(
          "absolute inset-0 size-4 transition-[opacity,transform] duration-200 ease-fluid",
          dark
            ? "scale-100 opacity-100 rotate-0"
            : "scale-75 opacity-0 rotate-90",
        )}
        strokeWidth={1.5}
      />
    </span>
  );
}

export default function Header() {
  const { user, signOut } = useAuthContext();
  const router = useRouter();
  const {
    isOpen,
    closing,
    mounted,
    rootRef,
    triggerRef,
    toggle: toggleMenu,
    hide,
  } = useFluidMenu();
  // Chrome earns its material and its edge only once content passes under it
  const scrolled = useScrolled({ threshold: 4 });
  const { theme, toggle } = useThemeToggle();
  const dark = theme === "dark";

  const handleSignOut = async () => {
    hide();
    try {
      // The auth context loads the firebase SDK on demand, so signing out does
      // not pull the SDK into the header's bundle for visitors who never use it
      await signOut();
      router.push("/");
    } catch (error) {
      // Signing out twice lands in the same place
    }
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-40 material-chrome transition-[border-color,box-shadow] duration-200 ease-out-quart",
        scrolled
          ? "border-b border-border shadow-[0_1px_12px_rgba(31,28,24,0.06)]"
          : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between px-6">
        <Link href="/" aria-label="Clipbotic home">
          <Wordmark />
        </Link>

        <nav className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={toggle}
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
          >
            <ThemeIcon dark={dark} />
          </Button>

          {!user ? (
            <Authentication>
              <Button>Get started</Button>
            </Authentication>
          ) : (
            <>
              <Link href="/dashboard">
                <Button variant="outline">Dashboard</Button>
              </Link>
              <div className="relative" ref={rootRef}>
                <button
                  ref={triggerRef}
                  type="button"
                  onClick={toggleMenu}
                  aria-haspopup="menu"
                  aria-expanded={isOpen}
                  className="press flex h-8 items-center gap-1.5 rounded-md pl-1 pr-1.5 hover:bg-surface-raised"
                >
                  <Image
                    src={user?.photoURL || "/default-avatar.png"}
                    alt=""
                    width={28}
                    height={28}
                    className="size-7 rounded-full border border-border object-cover"
                    onError={(e) => {
                      e.currentTarget.src = "/default-avatar.png";
                    }}
                  />
                  <ChevronDown
                    className={cn(
                      "size-4 text-text-muted transition-transform duration-200 ease-fluid",
                      isOpen && "rotate-180",
                    )}
                    strokeWidth={1.5}
                  />
                </button>

                {mounted ? (
                  <div
                    role="menu"
                    style={{ "--enter-y": "-6px" }}
                    className={cn(
                      "material-popover absolute end-0 top-full z-20 mt-2 w-56 origin-top-right rounded-lg border border-border p-1.5",
                      closing ? "materialize-out" : "materialize",
                    )}
                  >
                    <div className="flex h-9 items-center gap-2.5 border-b border-border px-2.5 pb-2">
                      <span className="truncate text-sm text-foreground">
                        {user.displayName || "User"}
                      </span>
                    </div>
                    <button
                      role="menuitem"
                      onClick={() => {
                        hide();
                        router.push("/dashboard/profile");
                      }}
                      className={menuItem}
                    >
                      <User className="size-4 shrink-0" strokeWidth={1.5} />
                      Profile
                    </button>
                    <button
                      role="menuitem"
                      onClick={handleSignOut}
                      className={`${menuItem} text-destructive hover:text-destructive`}
                    >
                      <LogOut className="size-4 shrink-0" strokeWidth={1.5} />
                      Sign out
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
