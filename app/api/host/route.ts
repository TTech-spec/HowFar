import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { fbHost } from "@/lib/server/fb-host";

export const dynamic = "force-dynamic";
const noStore = { headers: { "Cache-Control": "no-store" } };
const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });
const newest = (a: FirebaseFirestore.DocumentData, b: FirebaseFirestore.DocumentData) => String(b.created_at).localeCompare(String(a.created_at));

/** The rooms out of `rooms` that this workspace hosts. */
async function ownRooms(owner: string, rooms: string[]) {
  const db = adminDb();
  const ok = rooms.filter((r) => /^[a-zA-Z0-9_-]{3,80}$/.test(r)).slice(0, 200);
  if (!ok.length) return [];
  const snaps = await db.getAll(...ok.map((r) => db.collection("meetings").doc(r)));
  return snaps.filter((s) => s.data()?.host_id === owner).map((s) => s.id);
}

/** The host's own records on Firebase: attendance, scorecards, messages sent. GET ?get=attendance&rooms=a,b | scorecards | messages */
export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured) return fail("not_configured", 503);
  const h = await fbHost(request);
  if (!h) return fail("Log in again.", 401);
  const q = new URL(request.url).searchParams;
  const db = adminDb();
  const get = q.get("get");
  if (get === "attendance") {
    const rooms = await ownRooms(h.owner, (q.get("rooms") ?? "").split(","));
    const rows: FirebaseFirestore.DocumentData[] = [];
    for (let i = 0; i < rooms.length; i += 30) rows.push(...(await db.collection("attendance").where("room", "in", rooms.slice(i, i + 30)).get()).docs.map((d) => d.data()));
    return NextResponse.json({ rows: rows.sort((a, b) => String(a.joined_at).localeCompare(String(b.joined_at))) }, noStore);
  }
  if (get === "scorecards") return NextResponse.json({ rows: (await db.collection("scorecards").where("host_id", "==", h.owner).get()).docs.map((d) => d.data()).sort(newest).slice(0, 100) }, noStore);
  if (get === "messages") return NextResponse.json({ rows: (await db.collection("messages_sent").where("host_id", "==", h.owner).get()).docs.map((d) => d.data()).sort(newest).slice(0, 5) }, noStore);
  return fail("Bad request");
}

const n = z.number().min(0).max(5);
const post = z.discriminatedUnion("action", [
  z.object({ action: z.literal("attendanceStatus"), id: z.string().min(4).max(220), status: z.enum(["present", "late", "absent", "excused"]) }),
  z.object({ action: z.literal("scorecard"), booking_id: z.string().min(4).max(80), candidate_name: z.string().max(120), skills: n, communication: n, culture: n, experience: n, decision: z.enum(["hire", "maybe", "no"]), note: z.string().max(2000).nullable() }),
]);

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured) return fail("not_configured", 503);
  const h = await fbHost(request);
  if (!h) return fail("Log in again.", 401);
  const parsed = post.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Bad request");
  const b = parsed.data;
  const db = adminDb();
  if (b.action === "attendanceStatus") {
    const ref = db.collection("attendance").doc(b.id);
    const a = (await ref.get()).data();
    if (!a || !(await ownRooms(h.owner, [a.room])).length) return fail("Not found", 404);
    await ref.update({ status: b.status, marked_manually: true });
    return NextResponse.json({ ok: true });
  }
  const { action: _a, ...card } = b;
  void _a;
  const ref = db.collection("scorecards").doc(`${h.owner}_${b.booking_id}`);
  const had = (await ref.get()).data();
  await ref.set({ id: ref.id, host_id: h.owner, ...card, created_at: had?.created_at ?? new Date().toISOString() });
  return NextResponse.json({ ok: true });
}
