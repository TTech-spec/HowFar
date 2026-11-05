import { NextResponse } from "next/server";
import { AUDIUS_APP, audiusHost, resetAudiusHost, type AudiusTrack } from "@/lib/server/audius";

/** GET /api/music/search?q=burna+boy  (empty q = trending songs) */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 80) ?? "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const host = await audiusHost();
      const path = q ? `/v1/tracks/search?query=${encodeURIComponent(q)}&limit=25` : `/v1/tracks/trending?time=week&limit=25`;
      const res = await fetch(`${host}${path}&app_name=${AUDIUS_APP}`, { next: { revalidate: q ? 300 : 1800 } });
      if (!res.ok) throw new Error(`Audius ${res.status}`);
      const data = ((await res.json()) as { data?: AudiusTrack[] }).data ?? [];
      const tracks = data
        .filter((t) => t.is_streamable !== false)
        .map((t) => ({
          id: t.id,
          title: t.title,
          artist: t.user?.name ?? "Unknown artist",
          duration: t.duration,
          artwork: t.artwork?.["150x150"] ?? null,
          link: t.permalink ? `https://audius.co${t.permalink}` : null,
          stream: `${host}/v1/tracks/${encodeURIComponent(t.id)}/stream?app_name=${AUDIUS_APP}`,
        }));
      return NextResponse.json({ tracks });
    } catch (e) {
      resetAudiusHost();
      if (attempt === 1) return NextResponse.json({ error: { message: (e as Error).message } }, { status: 502 });
    }
  }
}
