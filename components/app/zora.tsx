"use client";
import * as React from "react";
import { motion } from "framer-motion";
import { cn, initials } from "@/lib/utils";

/** A Figma icon from public/zora, painted in the current text colour. */
export function ZIcon({ name, className }: { name: string; className?: string }) {
  return <span aria-hidden className={cn("zicon size-6", className)} style={{ "--zicon": `url(/zora/${name}.svg)` } as React.CSSProperties} />;
}

// Figma "Avatar": person initials, with a colour set per person until there is a photo.
// Soft glass: pastel discs with ink initials.
const AVATAR_COLOURS = ["#f9c9de", "#fdd3b8", "#c5ead3", "#c6e0f7", "#dcd6fb", "#fbe2a8", "#f6c7c7", "#cfe9e6", "#e3d2f4", "#d5e3c0"];
export function personColour(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_COLOURS[h % AVATAR_COLOURS.length];
}

export function PersonAvatar({ name, src, size = 40, ring = false, className }: { name: string; src?: string | null; size?: number; ring?: boolean; className?: string }) {
  const font = size >= 96 ? 30 : size >= 64 ? 22 : size >= 48 ? 16 : size >= 40 ? 14 : size >= 36 ? 12 : size >= 30 ? 11 : 9;
  return (
    <span
      className={cn("grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold text-[#1f1d2b]", ring && "ring-2 ring-surface", className)}
      style={{ width: size, height: size, fontSize: font, background: personColour(name) }}
    >
      {src ? <img src={src} alt="" className="size-full object-cover" /> : initials(name)}
    </span>
  );
}

/** Overlapping avatars, as in meeting rows and the next-meeting card. */
export function AvatarStack({ names, size = 28, max = 4, ring = false }: { names: string[]; size?: number; max?: number; ring?: boolean }) {
  return (
    <span className="flex items-center">
      {names.slice(0, max).map((n, i) => (
        <motion.span key={n + i} className={cn("grid", i && "-ml-2")} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.08 + i * 0.05, type: "spring", stiffness: 480, damping: 22 }}>
          <PersonAvatar name={n} size={size} ring={ring} />
        </motion.span>
      ))}
    </span>
  );
}

/** Small grey label above a group of rows ("Waiting on you", "Coming up"). */
export function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h2 className={cn("font-sans text-[13px] leading-4 font-semibold tracking-normal text-ink-muted", className)}>{children}</h2>;
}

/** Figma "Segmented control": switch between two views of one list. */
export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; className?: string }) {
  const id = React.useId();
  return (
    <div role="tablist" className={cn("flex rounded-full bg-accent-tint p-1", className)}>
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)} className={cn("relative h-10 flex-1 rounded-full text-[15px] transition-colors", value === o.value ? "font-semibold text-ink" : "font-medium text-ink-muted")}>
          {value === o.value && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-full bg-surface shadow-[0_2px_8px_rgba(60,50,120,0.12)]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/** True on screens wide enough for the desktop layouts (same breakpoint as the sidebar). */
export function useIsDesktop() {
  const [desktop, setDesktop] = React.useState(false);
  React.useEffect(() => {
    const m = window.matchMedia("(min-width: 1024px)");
    const on = () => setDesktop(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return desktop;
}

/** Soft glass: a frosted card that groups rows on the glowing ground. */
export function GlassCard({ className, children, ...props }: React.ComponentProps<"div">) {
  return (
    <div {...props} className={cn("glass rounded-[22px]", className)}>
      {children}
    </div>
  );
}
