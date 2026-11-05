import { AUDIUS_APP, audiusHost } from "@/lib/server/audius";

/**
 * Backup: streams an Audius song through HowFar, for browsers that won't let a
 * song from another site be mixed into the call. Forwards Range so seeking works.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9]{1,20}$/.test(id)) return new Response("Bad id", { status: 400 });
  const host = await audiusHost();
  const range = req.headers.get("range");
  const upstream = await fetch(`${host}/v1/tracks/${id}/stream?app_name=${AUDIUS_APP}`, { headers: range ? { range } : {}, redirect: "follow" });
  if (!upstream.ok && upstream.status !== 206) return new Response("Song unavailable", { status: 502 });
  const headers = new Headers();
  for (const h of ["content-type", "content-length", "content-range", "accept-ranges"]) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  headers.set("cache-control", "public, max-age=3600");
  return new Response(upstream.body, { status: upstream.status, headers });
}
