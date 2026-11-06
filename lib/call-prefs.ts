"use client";
/** Each person's own call view: layout, colours and join defaults. Only changes their screen. */
import * as React from "react";
import { getSupabase } from "@/lib/supabase/client";

export type CallLayoutMode = "auto" | "gallery" | "speaker" | "focus";
export type CallTheme = "night" | "cream" | "ocean" | "forest";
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
};

export const DEFAULT_CALL_PREFS: CallPrefs = { layout: "auto", tiles: 16, selfView: true, hideNoVideo: false, mirror: true, theme: "night", accent: "#f7d21e", joinCam: true, joinMic: true, saver: false };

export const THEMES: Record<CallTheme, { label: string; stage: string; tile: string; light?: boolean }> = {
  night: { label: "Night", stage: "#141310", tile: "#24221c" },
  cream: { label: "Cream", stage: "#fdf6e7", tile: "#ece2c8", light: true },
  ocean: { label: "Ocean", stage: "#0c2233", tile: "#163a52" },
  forest: { label: "Forest", stage: "#16211a", tile: "#243a2b" },
};
export const ACCENTS = [
  { label: "Yellow", value: "#f7d21e" },
  { label: "Green", value: "#2fbf71" },
  { label: "Blue", value: "#3b82f6" },
  { label: "Pink", value: "#ec4899" },
  { label: "Orange", value: "#f97316" },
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

export function useCallPrefs() {
  const [prefs, setState] = React.useState<CallPrefs>(DEFAULT_CALL_PREFS);
  const [userId, setUserId] = React.useState<string | null>(null);
  React.useEffect(() => {
    setState((p) => ({ ...p, ...read() }));
    const supabase = getSupabase();
    supabase?.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      setUserId(data.user.id);
      const { data: row } = await supabase.from("profiles").select("call_prefs").eq("id", data.user.id).maybeSingle();
      const saved = (row as { call_prefs?: Partial<CallPrefs> } | null)?.call_prefs;
      if (saved && Object.keys(saved).length) setState((p) => ({ ...p, ...saved }));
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
