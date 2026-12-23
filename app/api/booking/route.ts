import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { fbHost } from "@/lib/server/fb-host";
import { clientIp, rateLimit } from "@/lib/server/security";

export const dynamic = "force-dynamic";
const noStore = { headers: { "Cache-Control": "no-store" } };
const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });
type Doc = Record<string, unknown>;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The date, weekday and minutes-past-midnight of an instant, as the host's clock shows it. */
function localParts(at: Date, tz: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "long" }).formatToParts(at).map((x) => [x.type, x.value]));
  return { ymd: `${p.year}-${p.month}-${p.day}`, day: p.weekday, mins: Number(p.hour) * 60 + Number(p.minute) };
}
const byCreated = (a: Doc, b: Doc) => String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""));

/**
 * Bookings on Firebase.
 *  GET ?host=<username>     the public booking page: who it is, their booking types and hours (no sign-in)
 *  GET ?mine=events|bookings|availability   the signed-in host's own
 */
export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured) return fail("not_configured", 503);
  const q = new URL(request.url).searchParams;
  const db = adminDb();
  const username = q.get("host")?.toLowerCase();
  if (username) {
    if (!/^[a-z0-9-]{3,30}$/.test(username)) return NextResponse.json({ host: null }, noStore);
    const found = await db.collection("profiles").where("username", "==", username).limit(1).get();
    const p = found.docs[0];
    if (!p) return NextResponse.json({ host: null }, noStore);
    const [ev, av] = await Promise.all([db.collection("event_types").where("owner_id", "==", p.id).get(), db.collection("availability").doc(p.id).get()]);
    const d = p.data();
    const a = av.data();
    return NextResponse.json(
      {
        host: { id: p.id, full_name: d.full_name ?? null, username, avatar_url: d.avatar_url ?? null, headline: d.headline ?? null, bio: d.bio ?? null, languages: d.languages ?? null, website: d.website ?? null, timezone: a?.timezone ?? d.timezone ?? null },
        events: ev.docs.map((x) => x.data()).filter((e) => e.is_active).sort(byCreated),
        availability: a ? { weekly: a.weekly, timezone: a.timezone, days_off: a.days_off ?? [] } : null,
      },
      noStore
    );
  }
  const h = await fbHost(request);
  if (!h) return fail("Log in first.", 401);
  const me = { uid: h.owner };
  const mine = q.get("mine");
  if (mine === "events") return NextResponse.json({ rows: (await db.collection("event_types").where("owner_id", "==", me.uid).get()).docs.map((x) => x.data()).sort(byCreated) }, noStore);
  if (mine === "bookings") return NextResponse.json({ rows: (await db.collection("bookings").where("host_id", "==", me.uid).get()).docs.map((x) => x.data()).sort((a, b) => String(a.start_at).localeCompare(String(b.start_at))) }, noStore);
  if (mine === "availability") return NextResponse.json({ row: (await db.collection("availability").doc(me.uid).get()).data() ?? null }, noStore);
  return fail("Bad request");
}

const hours = z.record(z.string(), z.array(z.object({ from: z.string().regex(/^\d\d:\d\d$/), to: z.string().regex(/^\d\d:\d\d$/) })).max(8));
const post = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("createEvent"),
    values: z.object({
      title: z.string().trim().min(1).max(120), slug: z.string().regex(/^[a-z0-9-]{1,60}$/), description: z.string().max(2000).optional(), duration: z.number().int().min(5).max(720), location: z.string().max(200), kind: z.string().max(40),
      capacity: z.number().int().min(1).max(1000).optional(), paid: z.boolean(), price: z.number().min(0).optional(), currency: z.string().max(8), requiresApproval: z.boolean(),
      bufferBefore: z.number().min(0).max(240), bufferAfter: z.number().min(0).max(240), minNoticeHours: z.number().min(0).max(24 * 60), questions: z.array(z.unknown()).max(30), settings: z.record(z.string(), z.unknown()),
    }),
  }),
  z.object({ action: z.literal("setActive"), id: z.string().min(4).max(80), active: z.boolean() }),
  z.object({ action: z.literal("saveAvailability"), weekly: hours, timezone: z.string().min(1).max(60), daysOff: z.array(z.string().regex(/^\d{4}-\d\d-\d\d$/)).max(400) }),
  z.object({ action: z.literal("setStatus"), id: z.string().min(4).max(80), status: z.enum(["pending_payment", "pending_approval", "confirmed", "cancelled", "completed", "no_show"]) }),
  z.object({ action: z.literal("whatsappSent"), id: z.string().min(4).max(80) }),
  z.object({
    action: z.literal("saveProfile"),
    full_name: z.string().trim().min(1).max(80), username: z.string().regex(/^[a-z0-9-]{3,30}$/), timezone: z.string().max(60),
    headline: z.string().max(120).nullable(), bio: z.string().max(1000).nullable(), languages: z.string().max(120).nullable(), website: z.string().max(200).nullable(),
  }),
  z.object({
    action: z.literal("book"),
    eventTypeId: z.string().min(4).max(80), start: z.string().datetime(), name: z.string().trim().min(1).max(80), email: z.string().trim().email().max(160),
    phone: z.string().max(30).optional(), answers: z.record(z.string(), z.union([z.string().max(2000), z.boolean()])).optional(), method: z.string().max(40).optional(),
  }),
  z.object({ action: z.literal("cancel"), id: z.string().min(4).max(80), email: z.string().trim().email() }),
]);

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured) return fail("not_configured", 503);
  if (!rateLimit(`booking:${clientIp(request)}`, 40, 60_000).ok) return fail("Too many tries. Wait a minute.", 429);
  const parsed = post.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Some details aren’t right. Check them and try again.");
  const b = parsed.data;
  const db = adminDb();
  const now = new Date().toISOString();

  /* ----- Anyone with the link ----- */
  if (b.action === "book") {
    const et = (await db.collection("event_types").doc(b.eventTypeId).get()).data();
    if (!et || !et.is_active) return fail("This event is not available");
    const start = new Date(b.start);
    const dur = Number(et.duration_min) || 30;
    const end = new Date(+start + dur * 60000);
    if (+start < Date.now() + (Number(et.min_notice_hours) || 0) * 3600000) return fail("Pick a later time");
    const host = String(et.owner_id);
    const av = (await db.collection("availability").doc(host).get()).data();
    if (av) {
      const tz = (av.timezone as string) || "Africa/Lagos";
      const s = localParts(start, tz);
      const e = localParts(end, tz);
      if (((av.days_off as string[] | undefined) ?? []).includes(s.ymd)) return fail("The host is not available that day");
      const ranges = ((av.weekly as Record<string, { from: string; to: string }[]> | undefined)?.[s.day]) ?? [];
      const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
      if (!(e.ymd === s.ymd && ranges.some((r) => s.mins >= m(r.from) && e.mins <= m(r.to)))) return fail("That time is outside the host’s working hours");
    }
    const ref = db.collection("bookings").doc();
    const status = Number(et.price_minor) > 0 ? "pending_payment" : et.requires_approval ? "pending_approval" : "confirmed";
    try {
      // Checked and saved together, so two people can't take the same time.
      await db.runTransaction(async (tx) => {
        const taken = await tx.get(db.collection("bookings").where("host_id", "==", host));
        const seats = et.kind === "group" ? Number(et.capacity) || 1 : 1;
        const clash = taken.docs.map((x) => x.data()).filter((x) => x.status !== "cancelled" && Date.parse(x.start_at) < +end && Date.parse(x.end_at) > +start);
        const sameSlot = clash.filter((x) => x.event_type_id === b.eventTypeId && Date.parse(x.start_at) === +start).length;
        if (clash.length > sameSlot || sameSlot >= seats) throw new Error("taken");
        tx.set(ref, {
          id: ref.id, event_type_id: b.eventTypeId, event_title: et.title ?? "Booking", host_id: host, invitee_name: b.name, invitee_email: b.email.toLowerCase(), invitee_phone: b.phone ?? null, answers: b.answers ?? {},
          start_at: start.toISOString(), end_at: end.toISOString(), status, amount_minor: Number(et.price_minor) || 0, currency: et.currency ?? "NGN", payment_method: b.method ?? null, whatsapp_sent_at: null, confirmation_sent_at: null, created_at: now,
        });
      });
    } catch (e) {
      if ((e as Error).message === "taken") return fail("Someone just booked this time. Please pick another.", 409);
      throw e;
    }
    return NextResponse.json({ id: ref.id });
  }
  if (b.action === "cancel") {
    const ref = db.collection("bookings").doc(b.id);
    const x = (await ref.get()).data();
    if (!x || x.invitee_email !== b.email.toLowerCase() || x.status === "cancelled" || Date.parse(x.start_at) <= Date.now()) return fail("Booking not found, already cancelled, or already started", 404);
    await ref.update({ status: "cancelled" });
    return NextResponse.json({ ok: true });
  }

  /* ----- The signed-in host ----- */
  const h = await fbHost(request);
  if (!h) return fail("Log in first.", 401);
  // Your profile is always your own; everything else belongs to the workspace you are in.
  const me = { uid: b.action === "saveProfile" ? h.me.uid : h.owner };
  if (h.role === "helper" && b.action !== "saveProfile" && b.action !== "whatsappSent") return fail("Helpers can see bookings but not change them.", 403);
  if (b.action === "createEvent") {
    const v = b.values;
    const mine = await db.collection("event_types").where("owner_id", "==", me.uid).get();
    if (mine.docs.some((d) => d.data().slug === v.slug)) return fail("You already have an event with this link. Change the link.", 409);
    const ref = db.collection("event_types").doc();
    await ref.set({
      id: ref.id, owner_id: me.uid, slug: v.slug, title: v.title, description: v.description ?? null, duration_min: v.duration, location: v.location, kind: v.kind, capacity: v.kind === "group" ? v.capacity ?? null : null,
      price_minor: v.paid ? Math.round((v.price ?? 0) * 100) : 0, currency: v.currency, is_active: true, requires_approval: v.requiresApproval, buffer_before: v.bufferBefore, buffer_after: v.bufferAfter, min_notice_hours: v.minNoticeHours,
      questions: v.questions, settings: v.settings, created_at: now,
    });
    return NextResponse.json({ id: ref.id });
  }
  if (b.action === "saveAvailability") {
    await db.collection("availability").doc(me.uid).set({ owner_id: me.uid, weekly: b.weekly, timezone: b.timezone, days_off: b.daysOff, updated_at: now });
    return NextResponse.json({ ok: true });
  }
  if (b.action === "saveProfile") {
    const same = await db.collection("profiles").where("username", "==", b.username).limit(2).get();
    if (same.docs.some((d) => d.id !== me.uid)) return fail("That username is taken", 409);
    const { action: _a, ...patch } = b;
    void _a;
    await db.collection("profiles").doc(me.uid).set({ id: me.uid, ...patch }, { merge: true });
    return NextResponse.json({ ok: true });
  }
  // The rest change one of the host's own records.
  const ref = db.collection(b.action === "setActive" ? "event_types" : "bookings").doc(b.id);
  const cur = (await ref.get()).data();
  if (!cur || (cur.owner_id ?? cur.host_id) !== me.uid) return fail("Not found", 404);
  if (b.action === "setActive") await ref.update({ is_active: b.active });
  else if (b.action === "setStatus") await ref.update({ status: b.status });
  else await ref.update({ whatsapp_sent_at: now });
  return NextResponse.json({ ok: true });
}
