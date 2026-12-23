import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { fbCaller } from "@/lib/server/fb-notify";
import { fbRoomRole } from "@/lib/server/fb-room";
import { clientIp, rateLimit } from "@/lib/server/security";

export const dynamic = "force-dynamic";
const ROOM = /^[a-zA-Z0-9_-]{3,80}$/;
const noStore = { headers: { "Cache-Control": "no-store" } };

/**
 * The waiting room on Firebase.
 *  GET ?room=…            who is hosting and what it's called (for the join screen; anyone with the link)
 *  GET ?status=<id>       has the host decided on my request to join
 *  GET ?room=…&requests=1 the people waiting (host and co-hosts only)
 */
export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const q = new URL(request.url).searchParams;
  const db = adminDb();
  const statusId = q.get("status");
  if (statusId) {
    const r = (await db.collection("join_requests").doc(statusId).get()).data();
    return NextResponse.json({ status: (r?.status as string | undefined) ?? null }, noStore);
  }
  const room = q.get("room") ?? "";
  if (!ROOM.test(room)) return NextResponse.json({ error: "bad_room" }, { status: 400 });
  if (q.get("requests")) {
    const { role } = await fbRoomRole(request, room);
    if (!role) return NextResponse.json({ requests: [] }, noStore);
    const snap = await db.collection("join_requests").where("room", "==", room).get();
    const requests = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as { name: string; status: string; created_at: string }) }))
      .filter((r) => r.status === "waiting")
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map(({ id, name, created_at }) => ({ id, name, created_at }));
    return NextResponse.json({ requests }, noStore);
  }
  const m = (await db.collection("meetings").doc(room).get()).data() as { title?: string; host_id?: string; scheduled_for?: string | null; chat?: boolean } | undefined;
  if (!m) return NextResponse.json({ info: null }, noStore);
  const host = m.host_id ? ((await db.collection("profiles").doc(m.host_id).get()).data() as { full_name?: string } | undefined) : undefined;
  return NextResponse.json({ info: { title: m.title ?? "Meeting", host_name: host?.full_name ?? null, starts_at: m.scheduled_for ?? null } }, noStore);
}

const post = z.union([
  z.object({ action: z.literal("request"), room: z.string().regex(ROOM), name: z.string().trim().min(1).max(60) }),
  z.object({ action: z.literal("decide"), id: z.string().min(4).max(80), status: z.enum(["admitted", "rejected"]) }),
]);

/** POST request: ask to join (anyone with the link). POST decide: the host or a co-host lets them in or not. */
export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  if (!rateLimit(`room:${clientIp(request)}`, 40, 60_000).ok) return NextResponse.json({ error: "Too many tries. Wait a minute." }, { status: 429 });
  const parsed = post.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const db = adminDb();
  if (parsed.data.action === "request") {
    const { room, name } = parsed.data;
    if (!(await db.collection("meetings").doc(room).get()).exists) return NextResponse.json({ error: "This meeting link isn’t valid." }, { status: 404 });
    const me = await fbCaller(request);
    const ref = db.collection("join_requests").doc();
    await ref.set({ room, name, uid: me?.uid ?? null, status: "waiting", created_at: new Date().toISOString() });
    return NextResponse.json({ id: ref.id });
  }
  const ref = db.collection("join_requests").doc(parsed.data.id);
  const r = (await ref.get()).data() as { room?: string } | undefined;
  if (!r?.room) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { role } = await fbRoomRole(request, r.room);
  if (!role) return NextResponse.json({ error: "Only the host or a co-host can do that." }, { status: 403 });
  await ref.update({ status: parsed.data.status, decided_at: new Date().toISOString() });
  return NextResponse.json({ ok: true });
}
