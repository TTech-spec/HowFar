"use client";
import * as React from "react";
import { motion } from "framer-motion";
import { cn, initials } from "@/lib/utils";

/** A Figma icon from public/zora, painted in the current text colour. */
export function ZIcon({ name, className }: { name: string; className?: string }) {
  return <span aria-hidden className={cn("zicon size-6", className)} style={{ "--zicon": `url(/zora/${name}.svg)` } as React.CSSProperties} />;
}

// Figma "Avatar": person initials, with a colour set per person until there is a photo.
const AVATAR_COLOURS = ["#8c8a5e", "#c98b6e", "#5e8a7a", "#6a7f8a", "#9a6f7a", "#6a7fa0", "#7c6f9a", "#a07a5a", "#7a5a66", "#8a8496"];
export function personColour(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_COLOURS[h % AVATAR_COLOURS.length];
}

export function PersonAvatar({ name, src, size = 40, ring = false, className }: { name: string; src?: string | null; size?: number; ring?: boolean; className?: string }) {
  const font = size >= 96 ? 28 : size >= 64 ? 20 : size >= 48 ? 14 : size >= 40 ? 12 : size >= 36 ? 11 : size >= 30 ? 10 : 8;
  return (
    <span
      className={cn("grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold text-white", ring && "ring-2 ring-surface", className)}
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
    <div role="tablist" className={cn("flex rounded-full bg-surface-sunk p-1", className)}>
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)} className={cn("relative h-10 flex-1 rounded-full text-sm transition-colors", value === o.value ? "font-semibold text-ink" : "text-ink-muted")}>
          {value === o.value && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-full bg-surface" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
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
