import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Figma "Button": Primary commits, Dark closes a finished flow, Danger ends something for others,
// Secondary is the other choice. Large (60) sits at the bottom of a screen, Medium (56) inside sheets, Small (44) inline.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-[18px] shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        dark: "bg-ink text-background hover:bg-ink/90",
        accent: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-line-strong bg-transparent font-normal text-foreground hover:bg-surface",
        secondary: "border border-line-strong bg-transparent font-normal text-foreground hover:bg-surface",
        ghost: "font-medium hover:bg-muted",
        link: "text-accent-text underline-offset-4 hover:underline",
        stage: "bg-white/10 text-white hover:bg-white/20 backdrop-blur",
        surface: "bg-surface text-ink hover:bg-surface/90",
      },
      size: {
        default: "h-11 px-[18px]",
        sm: "h-9 px-3.5 text-[13px]",
        lg: "h-14 px-6 text-base font-medium",
        xl: "h-[60px] px-6 text-[17px]",
        icon: "size-11",
        "icon-sm": "size-9",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
