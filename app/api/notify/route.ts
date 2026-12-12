import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { fbCaller, fbNotify, fbUidByEmail, fbWants } from "@/lib/server/fb-notify";
import { appUrl, sendEmail } from "@/lib/server/notify";
import { clientIp, rateLimit } from "@/lib/server/security";

const body = z.union([
  z.object({ ring: z.string().min(1).max(120) }),
  z.object({ table: z.enum(["meeting_invites", "meet_requests", "items"]), ids: z.array(z.string().min(1).max(120)).min(1).max(60), event: z.enum(["insert", "update"]) }),
]);

type Doc = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : null);
const first = (n: string | null) => (n ?? "Someone").split(" ")[0];

/**
 * After the app saves something that concerns another person (an invite, a request to meet, an item,
 * an answer) it calls this, and the server tells that person: in the bell, on their phone, and by
 * email when they don't have Zora yet. `ring` rings everyone invited when the host opens the call.
 * Only rows the caller owns (or is addressed to) count, so nobody can make alerts for others.
 */
export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured) return NextResponse.json({ ok: false, reason: "not_configured" }, { status: 503 });
  if (!rateLimit(`notify:${clientIp(request)}`, 60, 60_000).ok) return NextResponse.json({ ok: false }, { status: 429 });
  const me = await fbCaller(request);
  if (!me) return NextResponse.json({ ok: false }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const db = adminDb();
  const meetingTitle = async (room: string) => s((await db.collection("meetings").doc(room).get()).data()?.title) ?? "a meeting";
  let n = 0;

  if ("ring" in parsed.data) {
    const room = parsed.data.ring;
    const m = (await db.collection("meetings").doc(room).get()).data() as Doc | undefined;
    if (!m || m.host_id !== me.uid) return NextResponse.json({ ok: false, reason: "not_host" }, { status: 403 });
    const invites = await db.collection("meeting_invites").where("room", "==", room).get();
    const emails = [...new Set(invites.docs.filter((d) => d.data().status !== "declined").map((d) => s(d.data().email)?.toLowerCase()).filter(Boolean) as string[])];
    const bucket = Math.floor(Date.now() / 180_000); // once per person every 3 minutes
    for (const e of emails) {
      const uid = await fbUidByEmail(e);
      if (!uid || uid === me.uid || !(await fbWants(uid, "starting"))) continue;
      const fresh = await fbNotify(uid, { kind: "calling", title: `${me.name ?? "Someone"} is calling · ${s(m.title) ?? "Meeting"}`, body: "The call has started. Tap to join.", href: `/room/${room}` }, `call-${room}-${uid}-${bucket}`);
      if (fresh) n++;
    }
    return NextResponse.json({ ok: true, rang: n });
  }

  const { table, ids, event } = parsed.data;
  const snaps = await db.getAll(...ids.map((id) => db.collection(table).doc(id)));
  for (const snap of snaps) {
    const r = snap.data() as Doc | undefined;
    if (!r) continue;
    const id = snap.id;

    if (table === "meeting_invites") {
      const room = s(r.room) ?? "";
      if (event === "insert" && r.owner_id === me.uid) {
        const title = await meetingTitle(room);
        const uid = await fbUidByEmail(s(r.email));
        if (uid && uid !== me.uid) {
          if (await fbWants(uid, "meetings")) n += +(await fbNotify(uid, { kind: "invite", title: `${first(me.name)} invited you to ${title}`, body: null, href: `/meetings/${room}` }, `inv-${id}`));
        } else if (!uid && s(r.email)) {
          const link = `${appUrl()}/meetings/${room}`;
          await sendEmail(s(r.email)!, `${me.name ?? "Someone"} invited you to ${title}`, `Hi ${first(s(r.name))},\n\n${me.name ?? "Someone"} invited you to ${title} on Zora.\n\nOpen it: ${link}`, { replyTo: me.email, button: { text: "Open the invite", url: link } }).catch(() => null);
          n++;
        }
      } else if (event === "update" && me.email && s(r.email)?.toLowerCase() === me.email && s(r.owner_id) && r.owner_id !== me.uid) {
        const host = s(r.owner_id)!;
        const title = await meetingTitle(room);
        const what = r.suggested_for ? `${first(me.name)} wants to move ${title}` : r.status === "accepted" ? `${first(me.name)} is coming to ${title}` : r.status === "declined" ? `${first(me.name)} can’t make ${title}` : null;
        if (what && (await fbWants(host, "meetings"))) n += +(await fbNotify(host, { kind: "reply", title: what, href: `/meetings/${room}` }, `rep-${id}-${s(r.status)}-${s(r.suggested_for) ?? ""}`.slice(0, 140)));
      }
    } else if (table === "meet_requests") {
      if (event === "insert" && r.from_id === me.uid) {
        const uid = await fbUidByEmail(s(r.to_email));
        if (uid && uid !== me.uid) {
          if (await fbWants(uid, "meetings")) n += +(await fbNotify(uid, { kind: "request", title: `${first(me.name)} wants to meet`, body: s(r.about), href: `/requests/${id}` }, `req-${id}`));
        } else if (!uid && s(r.to_email)) {
          const link = `${appUrl()}/requests/${id}`;
          await sendEmail(s(r.to_email)!, `${me.name ?? "Someone"} wants to meet`, `Hi ${first(s(r.to_name))},\n\n${me.name ?? "Someone"} would like to meet${s(r.about) ? `: ${s(r.about)}` : ""}.\n\nPick a time: ${link}`, { replyTo: me.email, button: { text: "Pick a time", url: link } }).catch(() => null);
          n++;
        }
      } else if (event === "update" && me.email && s(r.to_email)?.toLowerCase() === me.email && s(r.from_id) && r.status !== "pending") {
        const from = s(r.from_id)!;
        if (await fbWants(from, "meetings")) n += +(await fbNotify(from, { kind: "reply", title: `${first(me.name)} ${r.status === "accepted" ? "picked a time" : "can’t meet"}`, href: `/requests/${id}` }, `ans-${id}-${s(r.status)}`));
      }
    } else if (table === "items" && event === "insert" && r.owner_id === me.uid) {
      const uid = await fbUidByEmail(s(r.assignee_email));
      if (uid && uid !== me.uid && (await fbWants(uid, "meetings"))) n += +(await fbNotify(uid, { kind: "item", title: `${first(me.name)} gave you an item`, body: s(r.title), href: `/items?item=${id}` }, `item-${id}`));
    }
  }
  return NextResponse.json({ ok: true, sent: n });
}
