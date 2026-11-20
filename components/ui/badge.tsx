import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Figma "Tag": Positive = confirmed, Attention = needs action, Neutral = info.
const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border border-transparent px-2.5 py-1 text-xs leading-none font-semibold whitespace-nowrap [&_svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-surface-sunk text-ink-muted",
        secondary: "bg-surface-sunk text-ink-muted",
        outline: "border-line-strong text-foreground",
        success: "bg-success-soft text-success",
        warning: "bg-accent-soft text-accent-text",
        destructive: "bg-accent-soft text-destructive",
        info: "bg-surface-sunk text-ink-muted",
        accent: "bg-accent-soft text-accent-text",
        live: "bg-primary text-white",
        call: "bg-[#17151a99] font-normal text-call-ink",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}
export { Badge, badgeVariants };
