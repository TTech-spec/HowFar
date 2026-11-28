"use client";
import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Figma "Button": Primary commits, Dark closes a finished flow, Danger ends something for others,
// Secondary is the other choice. Large (60) sits at the bottom of a screen, Medium (56) inside sheets, Small (44) inline.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[background-color,color,box-shadow,transform] duration-200 ease-out active:scale-[0.95] active:duration-100 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-[18px] shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-[0_6px_16px_rgba(91,92,240,0.28)] hover:bg-primary/92 active:shadow-none",
        dark: "bg-ink text-background hover:bg-ink/90",
        accent: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "bg-accent-soft text-accent-text hover:bg-accent-soft/80",
        secondary: "bg-accent-soft text-accent-text hover:bg-accent-soft/80",
        ghost: "font-medium hover:bg-accent-tint",
        link: "text-accent-text underline-offset-4 hover:underline",
        stage: "bg-white/10 text-white hover:bg-white/20 backdrop-blur",
        surface: "bg-surface text-ink hover:bg-surface/90",
      },
      size: {
        default: "h-11 px-[18px]",
        sm: "h-9 px-3.5 text-[13px]",
        lg: "h-[52px] px-6 text-[17px] font-semibold",
        xl: "h-[52px] px-6 text-[17px] font-semibold",
        icon: "size-11",
        "icon-sm": "size-9",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

/**
 * Every button is animated: a ripple spreads from where it was pressed, it springs back on release,
 * a soft light sweeps across on hover, and its icon gives a small nudge. (Styles: .btn-fx in globals.css.)
 */
function Button({
  className,
  variant,
  size,
  asChild = false,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  const plain = variant === "link";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }), !plain && "btn-fx")}
      onPointerDown={(e: React.PointerEvent<HTMLButtonElement>) => {
        const el = e.currentTarget;
        if (!plain) {
          const r = el.getBoundingClientRect();
          el.style.setProperty("--rx", `${e.clientX - r.left}px`);
          el.style.setProperty("--ry", `${e.clientY - r.top}px`);
          // Restart the ripple even on quick repeat presses.
          el.removeAttribute("data-ripple");
          void el.offsetWidth;
          el.setAttribute("data-ripple", "");
          el.removeAttribute("data-pop");
        }
        onPointerDown?.(e);
      }}
      onPointerUp={(e: React.PointerEvent<HTMLButtonElement>) => {
        if (!plain) e.currentTarget.setAttribute("data-pop", "");
        onPointerUp?.(e);
      }}
      onPointerLeave={(e: React.PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.removeAttribute("data-pop");
        onPointerLeave?.(e);
      }}
      {...props}
    />
  );
}

export { Button, buttonVariants };
