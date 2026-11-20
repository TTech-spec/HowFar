import { cn } from "@/lib/utils";

/** HowFar mark in the Figma style: a terracotta ring beside the name set in the display face. */
export function Logo({ className, withText = true }: { className?: string; withText?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-display font-bold tracking-[-0.4px] text-ink", className)}>
      <span className="size-[26px] shrink-0 rounded-full border-2 border-brand" aria-hidden />
      {withText && <span className="text-xl leading-none">HowFar</span>}
    </span>
  );
}
