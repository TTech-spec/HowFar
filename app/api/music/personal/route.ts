import { NextResponse } from "next/server";

/**
 * Search for "Just for me" listening. Results open in Spotify's / Apple's own player
 * on the listener's device; nothing is sent into the call.
 *   GET /api/music/personal?service=apple&q=asake
 *   GET /api/music/personal?service=spotify&q=asake   (needs SPOTIFY_CLIENT_ID + SPOTIFY_CLIENT_SECRET)
 */
type Result = { id: string; title: string; artist: string; artwork: string | null; url: string; preview?: string | null };

async function apple(q: string, country: string): Promise<Result[]> {
  // Apple's public search: free, no key.
  const res = await fetch(`https://itunes.apple.com/search?${new URLSearchParams({ term: q, media: "music", entity: "song", limit: "20", country })}`, { next: { revalidate: 600 } });
  if (!res.ok) throw new Error(`Apple search ${res.status}`);
  const data = (await res.json()) as { results?: { trackId: number; trackName: string; artistName: string; artworkUrl100?: string; trackViewUrl?: string; previewUrl?: string }[] };
  return (data.results ?? [])
    .filter((r) => r.trackViewUrl)
    .map((r) => ({ id: String(r.trackId), title: r.trackName, artist: r.artistName, artwork: r.artworkUrl100 ?? null, url: r.trackViewUrl!.replace("://itunes.apple.com", "://music.apple.com").split("&uo=")[0], preview: r.previewUrl?.startsWith("https://") ? r.previewUrl : null }));
}

let spotifyToken: { value: string; until: number } | null = null;
async function spotifyAuth(): Promise<string | null> {
  const id = process.env.SPOTIFY_CLIENT_ID;
  const secret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !secret) return null;
  if (spotifyToken && Date.now() < spotifyToken.until) return spotifyToken.value;
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Spotify login ${res.status} (check SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET)`);
  const t = (await res.json()) as { access_token: string; expires_in: number };
  spotifyToken = { value: t.access_token, until: Date.now() + (t.expires_in - 60) * 1000 };
  return t.access_token;
}

async function spotify(q: string, country: string): Promise<Result[] | null> {
  const token = await spotifyAuth();
  if (!token) return null;
  const res = await fetch(`https://api.spotify.com/v1/search?${new URLSearchParams({ q, type: "track", limit: "20", market: country.toUpperCase() })}`, { headers: { Authorization: `Bearer ${token}` }, next: { revalidate: 600 } });
  if (res.status === 401) spotifyToken = null;
  if (!res.ok) throw new Error(`Spotify search ${res.status}`);
  const data = (await res.json()) as { tracks?: { items?: { id: string; name: string; artists: { name: string }[]; album?: { images?: { url: string; width: number }[] } }[] } };
  return (data.tracks?.items ?? []).map((t) => {
    const imgs = t.album?.images ?? [];
    return { id: t.id, title: t.name, artist: t.artists.map((a) => a.name).join(", "), artwork: (imgs[imgs.length - 1] ?? imgs[0])?.url ?? null, url: `https://open.spotify.com/track/${t.id}` };
  });
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const q = sp.get("q")?.trim().slice(0, 80) ?? "";
  const service = sp.get("service") === "spotify" ? "spotify" : "apple";
  const country = (req.headers.get("x-vercel-ip-country") || "us").toLowerCase().replace(/[^a-z]/g, "").slice(0, 2) || "us";
  if (!q) return NextResponse.json({ results: [] });
  try {
    if (service === "spotify") {
      const results = await spotify(q, country);
      if (!results) return NextResponse.json({ error: { code: "not_configured", message: "Spotify search isn’t set up yet." } }, { status: 501 });
      return NextResponse.json({ results });
    }
    return NextResponse.json({ results: await apple(q, country) });
  } catch (e) {
    return NextResponse.json({ error: { message: (e as Error).message } }, { status: 502 });
  }
}
