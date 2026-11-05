import { NextResponse } from "next/server";
import { WebhookReceiver } from "livekit-server-sdk";
import { getAdmin } from "@/lib/server/admin";
import { liveKitConfig } from "@/lib/server/livekit";

/**
 * LiveKit Cloud → Settings → Webhooks → https://<your-domain>/api/livekit/webhook
 * Records who joined each call and for how long (attendance is automatic).
 */
export async function POST(request: Request) {
  const { key, secret } = liveKitConfig();
  const admin = getAdmin();
  if (!key || !secret || !admin) return NextResponse.json({ ok: false, reason: "not_configured" }, { status: 503 });

  const body = await request.text();
  let event;
  try {
    event = await new WebhookReceiver(key, secret).receive(body, request.headers.get("authorization") ?? undefined);
  } catch {
    return NextResponse.json({ error: { code: "bad_signature", message: "Invalid webhook signature" } }, { status: 401 });
  }

  const room = event.room?.name;
  if (!room) return NextResponse.json({ ok: true });
  const at = new Date(Number(event.createdAt ?? Math.floor(Date.now() / 1000)) * 1000).toISOString();

  if (event.event === "room_started") {
    await admin.from("meetings").upsert({ room, started_at: at }, { onConflict: "room" });
  } else if (event.event === "room_finished") {
    await admin.from("meetings").update({ ended_at: at }).eq("room", room);
  } else if (event.event === "participant_joined" && event.participant) {
    await admin.from("meetings").upsert({ room }, { onConflict: "room", ignoreDuplicates: true });
    const { identity, name } = event.participant;
    const { data: existing } = await admin.from("attendance").select("id").eq("room", room).eq("identity", identity).maybeSingle();
    if (existing) await admin.from("attendance").update({ left_at: null }).eq("id", existing.id);
    else await admin.from("attendance").insert({ room, identity, display_name: name || identity, joined_at: at });
  } else if (event.event === "participant_left" && event.participant) {
    const { data: row } = await admin.from("attendance").select("id, joined_at, seconds_present").eq("room", room).eq("identity", event.participant.identity).maybeSingle();
    if (row) {
      const secs = Math.max(0, Math.round((Date.parse(at) - Date.parse(row.joined_at)) / 1000));
      await admin.from("attendance").update({ left_at: at, seconds_present: Math.max(row.seconds_present, secs) }).eq("id", row.id);
    }
  }
  return NextResponse.json({ ok: true });
}
