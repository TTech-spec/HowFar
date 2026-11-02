import { cn } from "@/lib/utils";

/** HowFar mark: a speech bubble whose tail is a location pin — "how far?" = hello + distance. */
export function Logo({ className, withText = true }: { className?: string; withText?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <span className="relative grid size-8 place-items-center rounded-[10px] bg-primary text-primary-foreground shadow-sm">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden>
          <path d="M4 10.5C4 6.9 7.6 4 12 4s8 2.9 8 6.5S16.4 17 12 17c-.6 0-1.2 0-1.8-.1L7 20v-4.1C5.2 14.7 4 12.7 4 10.5Z" fill="currentColor" opacity=".95" />
          <circle cx="12" cy="10.5" r="2.2" className="fill-accent" />
        </svg>
      </span>
      {withText && <span className="text-lg">HowFar</span>}
    </span>
  );
}
