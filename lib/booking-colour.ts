import type { EventTypeRow } from "@/lib/data";

export const TYPE_COLOURS = ["#5b5cf0", "#e5484d", "#f08c00", "#2f9e44", "#1c7ed6", "#ae3ec9", "#0ca678", "#d6336c", "#495057"];

/** A booking type's colour: the one picked on its page, else its saved colour, else by its place in the list. */
export function typeColour(types: EventTypeRow[], titleOrId: string): string {
  const i = types.findIndex((t) => t.id === titleOrId || t.title === titleOrId);
  if (i < 0) return TYPE_COLOURS[0];
  const t = types[i];
  try {
    const picked = typeof window !== "undefined" ? localStorage.getItem(`zora:type-colour:${t.id}`) : null;
    if (picked) return JSON.parse(picked);
  } catch {}
  return t.color && t.color.startsWith("#") ? t.color : TYPE_COLOURS[i % TYPE_COLOURS.length];
}
