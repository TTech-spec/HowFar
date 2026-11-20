import { NextResponse } from "next/server";
import { AUDIUS_APP, audiusHost, resetAudiusHost, type AudiusTrack } from "@/lib/server/audius";
import { searchJamendo, type FoundTrack } from "@/lib/server/jamendo";

async function searchAudius(q: string): Promise<FoundTrack[]> {
  for (let attempt = 0; ; attempt++) {
    try {
      const host = await audiusHost();
      const path = q ? `/v1/tracks/search?query=${encodeURIComponent(q)}&limit=25` : `/v1/tracks/trending?time=week&limit=25`;
      const res = await fetch(`${host}${path}&app_name=${AUDIUS_APP}`, { next: { revalidate: q ? 300 : 1800 } });
      if (!res.ok) throw new Error(`Audius ${res.status}`);
      const data = ((await res.json()) as { data?: AudiusTrack[] }).data ?? [];
      return data
        .filter((t) => t.is_streamable !== false)
        .map((t) => ({
          id: t.id,
          title: t.title,
          artist: t.user?.name ?? "Unknown artist",
          duration: t.duration,
          artwork: t.artwork?.["150x150"] ?? null,
          link: t.permalink ? `https://audius.co${t.permalink}` : null,
          stream: `${host}/v1/tracks/${encodeURIComponent(t.id)}/stream?app_name=${AUDIUS_APP}`,
          fallback: `/api/music/stream/${t.id}`,
          source: "audius" as const,
        }));
    } catch (e) {
      resetAudiusHost();
      if (attempt >= 1) throw e;
    }
  }
}

/** Mixes two result lists one-by-one so both sources show near the top. */
function interleave<T>(a: T[], b: T[]): T[] {
  const out: T[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (i < a.length) out.push(a[i]);
    if (i < b.length) out.push(b[i]);
  }
  return out;
}

/** GET /api/music/search?q=burna+boy  (empty q = trending songs). Searches Audius and Jamendo together. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 80) ?? "";
  const [audius, jamendo] = await Promise.allSettled([searchAudius(q), searchJamendo(q)]);
  if (audius.status === "rejected" && jamendo.status === "rejected") {
    return NextResponse.json({ error: { message: (audius.reason as Error).message } }, { status: 502 });
  }
  for (const r of [audius, jamendo]) if (r.status === "rejected") console.warn("[HowFar] music source failed:", (r.reason as Error).message);
  const tracks = interleave(audius.status === "fulfilled" ? audius.value : [], jamendo.status === "fulfilled" ? jamendo.value : []);
  return NextResponse.json({ tracks });
}
