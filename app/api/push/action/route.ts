import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/server/auth";
import { clientIp, rateLimit } from "@/lib/server/security";
import { flushPushes } from "@/lib/server/push";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { adminDb } from "@/lib/firebase/admin";
import { fbCaller, fbNotify, fbWants } from "@/lib/server/fb-notify";

const body = z.object({
  kind: z.string().max(20),
  action: z.enum(["accept", "decline", "done", "tomorrow"]),
  href: z.string().max(300),
});

/**
 * A button pressed on a phone alert (Accept, Mark done, Tomorrow…), without opening the app.
 * Runs as the signed-in person, so they can only do what they could do inside Zora.
 */
export async function POST(request: Request) {
  if (!rateLimit(`push-action:${clientIp(request)}`, 30, 60_000).ok) return NextResponse.json({ ok: false }, { status: 429 });
  if (isFirebaseConfigured) return firebaseAction(request);
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return NextResponse.json({ ok: false, reason: "signed_out" }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const { kind, action, href } = parsed.data;
  const url = new URL(href, "https://zora.local");
  let error: { message: string } | null = null;

  if (kind === "request" && url.searchParams.get("request") && (action === "accept" || action === "decline")) {
    ({ error } = await supabase.rpc("answer_contact", { p_id: url.searchParams.get("request"), p_accept: action === "accept" }));
  } else if (kind === "invite" && url.pathname.startsWith("/meetings/") && (action === "accept" || action === "decline")) {
    const room = url.pathname.split("/")[2];
    // Only the invite addressed to me matches (row-level security does the checking).
    const mine = await supabase.from("meeting_invites").select("id").eq("room", room).neq("owner_id", user.id);
    const ids = (mine.data ?? []).map((r) => r.id as string);
    if (!ids.length) error = { message: "Invite not found" };
    else ({ error } = await supabase.from("meeting_invites").update({ status: action === "accept" ? "accepted" : "declined", suggested_for: null, responded_at: new Date().toISOString() }).in("id", ids));
  } else if (kind === "item" && url.searchParams.get("item") && (action === "done" || action === "tomorrow")) {
    const id = url.searchParams.get("item")!;
    if (action === "done") ({ error } = await supabase.from("items").update({ done_at: new Date().toISOString() }).eq("id", id));
    else {
      // "Tomorrow": push the date a day and allow one more nudge.
      const d = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
      ({ error } = await supabase.from("items").update({ due_on: d, nudged_on: null }).eq("id", id));
    }
  } else return NextResponse.json({ ok: false, reason: "unknown" }, { status: 400 });

  if (error) return NextResponse.json({ ok: false, reason: error.message }, { status: 400 });
  await flushPushes().catch(() => {}); // the other person hears about it straight away
  return NextResponse.json({ ok: true });
}

/** The same buttons on Firebase: only rows addressed to (or owned by) the signed-in person change. */
async function firebaseAction(request: Request) {
  const me = await fbCaller(request);
  if (!me) return NextResponse.json({ ok: false, reason: "signed_out" }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const { kind, action, href } = parsed.data;
  const url = new URL(href, "https://zora.local");
  const db = adminDb();
  const at = new Date().toISOString();

  if (kind === "request" && url.searchParams.get("request") && (action === "accept" || action === "decline")) {
    const ref = db.collection("contacts").doc(url.searchParams.get("request")!);
    const c = (await ref.get()).data();
    if (!c || String(c.email ?? "").toLowerCase() !== me.email) return NextResponse.json({ ok: false, reason: "Request not found" }, { status: 400 });
    await ref.update({ status: action === "accept" ? "accepted" : "declined" });
  } else if (kind === "invite" && url.pathname.startsWith("/meetings/") && (action === "accept" || action === "decline")) {
    const room = url.pathname.split("/")[2];
    const mine = (await db.collection("meeting_invites").where("room", "==", room).get()).docs.filter((d) => String(d.data().email ?? "").toLowerCase() === me.email);
    if (!mine.length) return NextResponse.json({ ok: false, reason: "Invite not found" }, { status: 400 });
    const status = action === "accept" ? "accepted" : "declined";
    await Promise.all(mine.map((d) => d.ref.update({ status, suggested_for: null, responded_at: at })));
    const host = String(mine[0].data().owner_id ?? "");
    const title = String((await db.collection("meetings").doc(room).get()).data()?.title ?? "a meeting");
    const first = (me.name ?? "Someone").split(" ")[0];
    if (host && host !== me.uid && (await fbWants(host, "meetings")))
      await fbNotify(host, { kind: "reply", title: status === "accepted" ? `${first} is coming to ${title}` : `${first} can’t make ${title}`, href: `/meetings/${room}` }, `rep-${mine[0].id}-${status}-`);
  } else if (kind === "item" && url.searchParams.get("item") && (action === "done" || action === "tomorrow")) {
    const ref = db.collection("items").doc(url.searchParams.get("item")!);
    const it = (await ref.get()).data();
    if (!it || (it.owner_id !== me.uid && String(it.assignee_email ?? "").toLowerCase() !== me.email)) return NextResponse.json({ ok: false, reason: "Item not found" }, { status: 400 });
    if (action === "done") await ref.update({ done_at: at });
    else await ref.update({ due_on: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10), nudged_on: null });
  } else return NextResponse.json({ ok: false, reason: "unknown" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
