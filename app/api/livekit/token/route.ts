import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { liveKitConfig } from "@/lib/server/livekit";

/**
 * Issues a short-lived LiveKit token for one room (spec §6.6: room tokens are short-lived
 * JWTs scoped to one room). Guests can join without an account, as the spec requires.
 * The API secret stays on the server and never reaches the browser.
 */
export async function GET(request: Request) {
  const { key, secret, url: wsUrl, missing } = liveKitConfig();
  if (missing.length) {
    return NextResponse.json({ error: { code: "not_configured", message: `Calls aren’t set up yet. Missing in Vercel: ${missing.join(", ")}. Add them, then redeploy.` } }, { status: 503 });
  }
  const url = new URL(request.url);
  const room = (url.searchParams.get("room") ?? "").trim();
  const name = (url.searchParams.get("name") ?? "").trim().slice(0, 60) || "Guest";
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(room)) {
    return NextResponse.json({ error: { code: "bad_room", message: "That meeting link is not valid." } }, { status: 400 });
  }
  const at = new AccessToken(key, secret, { identity: `${name.replace(/\s+/g, "-").toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`, name, ttl: "2h" });
  at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true });
  return NextResponse.json({ token: await at.toJwt(), url: wsUrl });
}

