import { jamendoAudio } from "@/lib/server/jamendo";

/** Backup: streams a Jamendo song through HowFar for browsers that won't mix a song from another site into the call. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return new Response("Bad id", { status: 400 });
  const range = req.headers.get("range");
  const upstream = await fetch(jamendoAudio(id), { headers: range ? { range } : {}, redirect: "follow" });
  if (!upstream.ok && upstream.status !== 206) return new Response("Song unavailable", { status: 502 });
  const headers = new Headers();
  for (const h of ["content-type", "content-length", "content-range", "accept-ranges"]) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  headers.set("cache-control", "public, max-age=3600");
  return new Response(upstream.body, { status: upstream.status, headers });
}
