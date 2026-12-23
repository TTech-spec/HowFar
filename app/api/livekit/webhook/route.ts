import { NextResponse } from "next/server";
import { WebhookReceiver } from "livekit-server-sdk";
import { getAdmin } from "@/lib/server/admin";
import { liveKitConfig } from "@/lib/server/livekit";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

/**
 * LiveKit Cloud → Settings → Webhooks → https://<your-domain>/api/livekit/webhook
 * Records who joined each call and for how long (attendance is automatic).
 */
export async function POST(request: Request) {
  const { key, secret } = liveKitConfig();
  const admin = getAdmin();
  const fb = isFirebaseConfigured && isFirebaseAdminConfigured;
  if (!key || !secret || (!admin && !fb)) return NextResponse.json({ ok: false, reason: "not_configured" }, { status: 503 });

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

  if (fb) {
    const db = adminDb();
    const m = db.collection("meetings").doc(room);
    const p = event.participant;
    // One record per person per call, however many times they drop and come back.
    const who = p ? db.collection("attendance").doc(`${room}_${(p.name || p.identity).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80)}`) : null;
    if (event.event === "room_started") await m.set({ started_at: at, ended_at: null }, { merge: true });
    else if (event.event === "room_finished") await m.set({ ended_at: at }, { merge: true });
    else if (event.event === "participant_joined" && p && who) {
      const had = (await who.get()).data();
      await who.set(had ? { last_joined_at: at, left_at: null } : { id: who.id, room, identity: p.identity, display_name: p.name || p.identity, joined_at: at, last_joined_at: at, left_at: null, seconds_present: 0, status: "present", marked_manually: false }, { merge: true });
    } else if (event.event === "participant_left" && p && who) {
      const had = (await who.get()).data();
      if (had && !had.left_at) await who.update({ left_at: at, seconds_present: (Number(had.seconds_present) || 0) + Math.max(0, Math.round((Date.parse(at) - Date.parse(had.last_joined_at ?? had.joined_at)) / 1000)) });
    }
    return NextResponse.json({ ok: true });
  }
  if (!admin) return NextResponse.json({ ok: false }, { status: 503 });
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
