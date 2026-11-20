import "server-only";

/**
 * Jamendo: ~600k songs from independent artists under Creative Commons, with a free API.
 * Free key: https://developer.jamendo.com  →  set JAMENDO_CLIENT_ID. Without it, Jamendo is skipped.
 * Docs: https://developer.jamendo.com/v3.0/tracks
 */
export const JAMENDO_ID = process.env.JAMENDO_CLIENT_ID || "";

export type FoundTrack = { id: string; title: string; artist: string; duration: number; artwork: string | null; link: string | null; stream: string; fallback?: string; source: "audius" | "jamendo" };

type JamendoTrack = { id: string; name: string; artist_name: string; duration: number; image?: string; album_image?: string; shareurl?: string; audio?: string; audiodownload_allowed?: boolean };

/** Direct MP3 address for a Jamendo song (fixed host, so the proxy can't be pointed elsewhere). */
export const jamendoAudio = (id: string) => `https://prod-1.storage.jamendo.com/?trackid=${id}&format=mp31`;

export async function searchJamendo(q: string): Promise<FoundTrack[]> {
  if (!JAMENDO_ID) return [];
  const params = new URLSearchParams({ client_id: JAMENDO_ID, format: "json", limit: "25", audioformat: "mp31", include: "musicinfo", imagesize: "100" });
  if (q) (params.set("search", q), params.set("order", "relevance"));
  else params.set("order", "popularity_week");
  const res = await fetch(`https://api.jamendo.com/v3.0/tracks/?${params}`, { next: { revalidate: q ? 300 : 1800 } });
  if (!res.ok) throw new Error(`Jamendo ${res.status}`);
  const body = (await res.json()) as { headers?: { status?: string; error_message?: string }; results?: JamendoTrack[] };
  if (body.headers?.status && body.headers.status !== "success") throw new Error(`Jamendo: ${body.headers.error_message || body.headers.status}`);
  return (body.results ?? [])
    .filter((t) => /^\d+$/.test(String(t.id)))
    .map((t) => ({
      id: `jm${t.id}`,
      title: t.name,
      artist: t.artist_name || "Unknown artist",
      duration: Number(t.duration) || 0,
      artwork: t.image || t.album_image || null,
      link: t.shareurl ?? `https://www.jamendo.com/track/${t.id}`,
      stream: t.audio || jamendoAudio(String(t.id)),
      fallback: `/api/music/jamendo/${t.id}`,
      source: "jamendo" as const,
    }));
}
