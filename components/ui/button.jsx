import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  // Press physics live in .press: feedback on the down, a softer release,
  // and no scale at all when the system asks for reduced motion
  "relative inline-flex select-none touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium press disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(31,28,24,0.12)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border border-border bg-surface text-foreground hover:bg-surface-raised hover:border-border-strong",
        secondary:
          "bg-secondary text-secondary-foreground border border-transparent hover:border-border hover:bg-surface-raised",
        ghost:
          "text-text-secondary hover:bg-surface-raised hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 has-[>svg]:px-3",
        sm: "h-8 rounded-md gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-12 rounded-md px-6 has-[>svg]:px-5",
        // Small targets keep their drawn size but borrow 7px of hit area
        icon: "hit-pad size-9 px-0",
        "icon-sm": "hit-pad size-8 px-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({ className, variant, size, asChild = false, ...props }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
