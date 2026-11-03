import { cn } from "@/lib/utils";

/** HowFar mark: a yellow speech bubble with ink outline and "waving" lines — matches the landing page. */
export function Logo({ className, withText = true }: { className?: string; withText?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-extrabold tracking-tight", className)}>
      <svg viewBox="0 0 52 52" className="size-9 shrink-0" aria-hidden>
        <path
          d="M11 24c0-8.3 7.2-14 16-14s16 5.7 16 14-7.2 14-16 14c-1.4 0-2.8-.1-4-.4L15 43v-8c-2.5-2.8-4-6.6-4-11Z"
          fill="#f7d21e"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <circle cx="27" cy="24" r="4.2" fill="currentColor" />
        <path d="M5 12l4 3M3 20h5M9 5l3 5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      </svg>
      {withText && <span className="text-xl">HowFar</span>}
    </span>
  );
}
