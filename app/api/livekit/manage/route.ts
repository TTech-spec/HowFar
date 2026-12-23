import { NextResponse } from "next/server";
import { z } from "zod";
import { RoomServiceClient, TrackSource } from "livekit-server-sdk";
import { liveKitConfig } from "@/lib/server/livekit";
import { getServerSupabase } from "@/lib/supabase/server";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { FieldValue } from "firebase-admin/firestore";
import { fbRoomRole } from "@/lib/server/fb-room";

const body = z.object({
  room: z.string().regex(/^[a-zA-Z0-9_-]{3,80}$/),
  action: z.enum(["cohost", "uncohost", "mute", "muteAll", "remove"]),
  identity: z.string().max(120).optional(),
});

type Meta = { host?: boolean; role?: "host" | "cohost" | null; uid?: string | null };
const meta = (s?: string): Meta => {
  try {
    return JSON.parse(s || "{}");
  } catch {
    return {};
  }
};

/**
 * Host tools in a call, checked on the server: make/unmake co-host (host only),
 * mute someone, mute everyone, remove someone (host or co-host). The host can't be muted or removed by a co-host.
 */
export async function POST(request: Request) {
  const { key, secret, url, missing } = liveKitConfig();
  if (missing.length) return NextResponse.json({ error: { code: "not_configured", message: "Calls aren’t set up." } }, { status: 503 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: { code: "invalid", message: "Bad request" } }, { status: 400 });
  const { room, action, identity } = parsed.data;

  const supabase = isFirebaseConfigured ? null : await getServerSupabase();
  const fb = isFirebaseConfigured ? await fbRoomRole(request, room) : null;
  const { data: myRole } = fb ? { data: fb.role } : ((await supabase?.rpc("my_room_role", { p_room: room })) ?? { data: null });
  if (!myRole) return NextResponse.json({ error: { code: "forbidden", message: "Only the host or a co-host can do that." } }, { status: 403 });
  if ((action === "cohost" || action === "uncohost") && myRole !== "host") return NextResponse.json({ error: { code: "forbidden", message: "Only the host can choose co-hosts." } }, { status: 403 });

  const svc = new RoomServiceClient(url.replace(/^wss:/, "https:").replace(/^ws:/, "http:"), key, secret);
  try {
    if (action === "muteAll") {
      const people = await svc.listParticipants(room);
      let n = 0;
      for (const p of people) {
        const m = meta(p.metadata);
        if (m.role === "host" || m.role === "cohost") continue;
        for (const t of p.tracks) if (t.source === TrackSource.MICROPHONE && !t.muted) {
          await svc.mutePublishedTrack(room, p.identity, t.sid, true);
          n++;
        }
      }
      return NextResponse.json({ ok: true, muted: n });
    }
    if (!identity) return NextResponse.json({ error: { code: "invalid", message: "Who?" } }, { status: 400 });
    const target = await svc.getParticipant(room, identity);
    const tm = meta(target.metadata);
    if (tm.role === "host" && myRole !== "host") return NextResponse.json({ error: { code: "forbidden", message: "Co-hosts can’t do that to the host." } }, { status: 403 });

    if (action === "mute") {
      for (const t of target.tracks) if (t.source === TrackSource.MICROPHONE) await svc.mutePublishedTrack(room, identity, t.sid, true);
      return NextResponse.json({ ok: true });
    }
    if (action === "remove") {
      await svc.removeParticipant(room, identity);
      return NextResponse.json({ ok: true });
    }
    // co-host on/off: only signed-in people (we need their account to remember it).
    if (!tm.uid) return NextResponse.json({ error: { code: "guest", message: "Only people signed in to Zora can be co-hosts." } }, { status: 400 });
    const on = action === "cohost";
    if (fb) {
      await fb.ref.update({ cohosts: on ? FieldValue.arrayUnion(tm.uid) : FieldValue.arrayRemove(tm.uid) });
      await svc.updateParticipant(room, identity, { metadata: JSON.stringify({ ...tm, role: on ? "cohost" : null }) });
      return NextResponse.json({ ok: true });
    }
    const { error } = (await supabase!.rpc("set_cohost", { p_room: room, p_user: tm.uid, p_on: on })) ?? {};
    if (error) return NextResponse.json({ error: { code: "save", message: /set_cohost/.test(error.message) ? "Run migration 0015 in Supabase first." : error.message } }, { status: 500 });
    await svc.updateParticipant(room, identity, { metadata: JSON.stringify({ ...tm, role: on ? "cohost" : null }) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: { code: "livekit", message: (e as Error).message } }, { status: 502 });
  }
}
