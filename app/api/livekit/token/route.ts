import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { liveKitConfig } from "@/lib/server/livekit";
import { getServerSupabase } from "@/lib/supabase/server";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { fbRoomRole } from "@/lib/server/fb-room";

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

  // host / cohost come straight in; everyone else needs an admitted join request.
  let role: "host" | "cohost" | null = null;
  let uid: string | null = null;
  const supabase = isFirebaseConfigured ? null : await getServerSupabase();
  if (isFirebaseConfigured) {
    if (!isFirebaseAdminConfigured) return NextResponse.json({ error: { code: "not_configured", message: "Calls need the Firebase server key in Vercel." } }, { status: 503 });
    const r = await fbRoomRole(request, room);
    uid = r.me?.uid ?? null;
    role = r.role;
    // A room nobody created can't be used: stops strangers running free calls with made-up room names.
    if (!r.meeting) return NextResponse.json({ error: { code: "bad_room", message: "This meeting link isn’t valid. Ask the host for the right link." } }, { status: 404 });
    if (!role) {
      if (!requestId) return NextResponse.json({ error: { code: "needs_request", message: "Ask the host to let you in." } }, { status: 403 });
      const jr = (await adminDb().collection("join_requests").doc(requestId).get()).data() as { room?: string; status?: string } | undefined;
      const status = jr?.room === room ? jr.status : null;
      if (status !== "admitted") {
        return NextResponse.json({ error: { code: status === "rejected" ? "rejected" : "waiting", message: status === "rejected" ? "The host didn’t let you in." : "Waiting for the host." } }, { status: 403 });
      }
    }
  } else if (supabase) {
    const [{ data: host }, { data: auth }, { data: myRole }] = await Promise.all([
      supabase.rpc("room_host", { p_room: room }),
      supabase.auth.getUser(),
      supabase.rpc("my_room_role", { p_room: room }),
    ]);
    const hostId = (host as string | null) ?? null;
    uid = auth.user?.id ?? null;
    // my_room_role needs migration 0015; before that, fall back to "is this the host".
    role = (myRole as "host" | "cohost" | null) ?? (hostId && uid === hostId ? "host" : null);
    // A room nobody created (no meeting or booking on record) can't be used: stops strangers
    // running free calls on Zora's LiveKit bill with made-up room names.
    if (!hostId) return NextResponse.json({ error: { code: "bad_room", message: "This meeting link isn’t valid. Ask the host for the right link." } }, { status: 404 });
    if (!role) {
      if (!requestId) return NextResponse.json({ error: { code: "needs_request", message: "Ask the host to let you in." } }, { status: 403 });
      const { data: status } = await supabase.rpc("join_status", { p_id: requestId });
      if (status !== "admitted") {
        return NextResponse.json({ error: { code: status === "rejected" ? "rejected" : "waiting", message: status === "rejected" ? "The host didn’t let you in." : "Waiting for the host." } }, { status: 403 });
      }
    }
  }
  const isHost = role === "host";

  const at = new AccessToken(key, secret, {
    identity: `${name.replace(/\s+/g, "-").toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`,
    name,
    ttl: "2h",
    metadata: JSON.stringify({ host: isHost, role, uid }),
  });
  at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true, roomAdmin: !!role });
  return NextResponse.json({ token: await at.toJwt(), url: wsUrl, isHost, role });
}
