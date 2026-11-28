"use client";
/** Each person's own call view: layout, colours and join defaults. Only changes their screen. */
import * as React from "react";
import { getSupabase } from "@/lib/supabase/client";

export type CallLayoutMode = "auto" | "gallery" | "speaker" | "focus";
export type CallTheme = "glass" | "night" | "cream" | "ocean" | "forest";
export type CallPrefs = {
  layout: CallLayoutMode;
  tiles: 4 | 9 | 16;
  selfView: boolean;
  hideNoVideo: boolean;
  mirror: boolean;
  theme: CallTheme;
  accent: string;
  joinCam: boolean;
  joinMic: boolean;
  saver: boolean;
  noise: boolean;
};

export const DEFAULT_CALL_PREFS: CallPrefs = { layout: "auto", tiles: 16, selfView: true, hideNoVideo: false, mirror: true, theme: "glass", accent: "#f2c9b6", joinCam: true, joinMic: true, saver: false, noise: true };

export const THEMES: Record<CallTheme, { label: string; stage: string; tile: string; light?: boolean }> = {
  glass: { label: "Glass", stage: "transparent", tile: "rgba(255,255,255,0.62)", light: true },
  night: { label: "Night", stage: "#141310", tile: "#24221c" },
  cream: { label: "Cream", stage: "#f6f2ee", tile: "#ede7e0", light: true },
  ocean: { label: "Dusk", stage: "#1a2328", tile: "#28363d" },
  forest: { label: "Olive", stage: "#1c1f17", tile: "#2c3124" },
};
/** Soft, earthy highlights that sit with Zora's cream, ink and yellow. */
export const ACCENTS = [
  { label: "Yellow", value: "#f2c9b6" },
  { label: "Sand", value: "#e6cf9a" },
  { label: "Sage", value: "#a8b89a" },
  { label: "Clay", value: "#c99a76" },
  { label: "Mist", value: "#a9b6bd" },
];

const KEY = "hf-call-prefs";
const read = (): Partial<CallPrefs> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
};

/** CSS variables that recolour the call screen. */
export function themeVars(p: CallPrefs): React.CSSProperties {
  const t = THEMES[p.theme] ?? THEMES.night;
  return { ["--stage" as string]: t.stage, ["--stage-tile" as string]: t.tile, ["--accent" as string]: p.accent, ["--ring" as string]: p.accent } as React.CSSProperties;
}

const allowed = new Set(ACCENTS.map((a) => a.value));
const clean = (p0: CallPrefs): CallPrefs => {
  // Night was the old default; everyone moves to the soft glass call unless they chose another look.
  const p = !THEMES[p0.theme] || p0.theme === "night" ? { ...p0, theme: "glass" as CallTheme } : p0;
  return allowed.has(p.accent) ? p : { ...p, accent: DEFAULT_CALL_PREFS.accent };
};

export function useCallPrefs() {
  const [prefs, setState] = React.useState<CallPrefs>(DEFAULT_CALL_PREFS);
  const [userId, setUserId] = React.useState<string | null>(null);
  React.useEffect(() => {
    const stored = read();
    if (stored.accent && !allowed.has(stored.accent)) {
      try {
        localStorage.setItem(KEY, JSON.stringify({ ...stored, accent: DEFAULT_CALL_PREFS.accent }));
      } catch {}
    }
    setState((p) => clean({ ...p, ...stored }));
    const supabase = getSupabase();
    supabase?.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      setUserId(data.user.id);
      const { data: row } = await supabase.from("profiles").select("call_prefs").eq("id", data.user.id).maybeSingle();
      const saved = (row as { call_prefs?: Partial<CallPrefs> } | null)?.call_prefs;
      if (saved && Object.keys(saved).length) setState((p) => clean({ ...p, ...saved }));
    });
  }, []);
  /** Change for this call (remembered on this device). */
  const set = React.useCallback((patch: Partial<CallPrefs>) => {
    setState((p) => {
      const next = { ...p, ...patch };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);
  /** Save as the default for every call, on every device. */
  const saveDefault = React.useCallback(
    async (p: CallPrefs) => {
      try {
        localStorage.setItem(KEY, JSON.stringify(p));
      } catch {}
      if (!userId) return { synced: false };
      const { error } = (await getSupabase()?.from("profiles").update({ call_prefs: p }).eq("id", userId)) ?? { error: null };
      if (error) throw new Error(/call_prefs/.test(error.message) ? "Run supabase/migrations/0011_call_prefs.sql in Supabase first." : error.message);
      return { synced: true };
    },
    [userId]
  );
  return { prefs, set, saveDefault, signedIn: !!userId };
}
