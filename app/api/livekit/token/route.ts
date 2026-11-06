import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { liveKitConfig } from "@/lib/server/livekit";
import { getServerSupabase } from "@/lib/supabase/server";

/**
 * Issues a short-lived LiveKit token for one room. The API secret never reaches the browser.
 * Waiting room: the room's host gets in straight away; everyone else needs a join request
 * the host has admitted (?request=<id>). Rooms with no host on record stay open.
 */
export async function GET(request: Request) {
  const { key, secret, url: wsUrl, missing } = liveKitConfig();
  if (missing.length) {
    return NextResponse.json({ error: { code: "not_configured", message: `Calls aren’t set up yet. Missing in Vercel: ${missing.join(", ")}. Add them, then redeploy.` } }, { status: 503 });
  }
  const url = new URL(request.url);
  const room = (url.searchParams.get("room") ?? "").trim();
  const name = (url.searchParams.get("name") ?? "").trim().slice(0, 60) || "Guest";
  const requestId = url.searchParams.get("request");
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(room)) {
    return NextResponse.json({ error: { code: "bad_room", message: "That meeting link is not valid." } }, { status: 400 });
  }

  let isHost = false;
  const supabase = await getServerSupabase();
  if (supabase) {
    const [{ data: host }, { data: auth }] = await Promise.all([supabase.rpc("room_host", { p_room: room }), supabase.auth.getUser()]);
    const hostId = (host as string | null) ?? null;
    isHost = !!hostId && auth.user?.id === hostId;
    if (hostId && !isHost) {
      if (!requestId) return NextResponse.json({ error: { code: "needs_request", message: "Ask the host to let you in." } }, { status: 403 });
      const { data: status } = await supabase.rpc("join_status", { p_id: requestId });
      if (status !== "admitted") {
        return NextResponse.json({ error: { code: status === "rejected" ? "rejected" : "waiting", message: status === "rejected" ? "The host didn’t let you in." : "Waiting for the host." } }, { status: 403 });
      }
    }
  }

  const at = new AccessToken(key, secret, {
    identity: `${name.replace(/\s+/g, "-").toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`,
    name,
    ttl: "2h",
    metadata: JSON.stringify({ host: isHost }),
  });
  at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true, roomAdmin: isHost });
  return NextResponse.json({ token: await at.toJwt(), url: wsUrl, isHost });
}
