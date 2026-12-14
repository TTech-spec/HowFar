import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/server/admin";
import { appUrl, formatWhen, sendEmail, sendSms } from "@/lib/server/notify";
import { sendTelegram } from "@/lib/server/telegram";
import { safeEqual } from "@/lib/server/security";
import { flushPushes } from "@/lib/server/push";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { fbNotify, fbUidByEmail, fbWants } from "@/lib/server/fb-notify";

type Prefs = { email?: boolean; day?: boolean; hour?: boolean; ten?: boolean };
type Host = { full_name: string | null; email: string | null; timezone: string | null; notify_prefs?: { starting?: boolean } | null; reminder_prefs?: Prefs | null; telegram_chat_id?: number | null };

/**
 * Sends reminders 1 day, 1 hour and 10 minutes before (each host chooses which). Free channels:
 * email from Zora, Telegram, phone alerts, and a "WhatsApp reminders ready" nudge for the host's one-tap send.
 * Call every 15 minutes with `Authorization: Bearer <CRON_SECRET>` (or ?secret=<CRON_SECRET> for simple cron sites).
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? new URL(request.url).searchParams.get("secret");
  if (!safeEqual(given, secret)) {
    return NextResponse.json({ error: { code: "unauthorized", message: "Missing or wrong cron secret" } }, { status: 401 });
  }
  if (isFirebaseConfigured) {
    try {
      return await firebaseReminders();
    } catch (e) {
      const m = (e as Error).message ?? "";
      console.error("cron/reminders", m);
      const why = /NOT_FOUND|does not exist/i.test(m)
        ? "The Firestore database isn’t created yet (Firebase console → Firestore Database → Create database)."
        : /private key|DECODER|PEM|invalid_grant|credential|UNAUTHENTICATED/i.test(m)
          ? "The Firebase key in Vercel is wrong. Check FIREBASE_PRIVATE_KEY and FIREBASE_CLIENT_EMAIL."
          : /PERMISSION_DENIED|API has not been used|disabled/i.test(m)
            ? "Firestore isn’t switched on for this Firebase project yet."
            : "Firebase didn’t answer.";
      return NextResponse.json({ error: { code: "firebase", message: why, detail: m.slice(0, 300) } }, { status: 500 });
    }
  }
  const admin = getAdmin();
  if (!admin) return NextResponse.json({ error: { code: "not_configured", message: "SUPABASE_SERVICE_ROLE_KEY is not set" } }, { status: 503 });

  const now = Date.now();
  const windows = [
    { key: "reminded_24h_at", pref: "day", label: "tomorrow", from: now + 22 * 3600e3, to: now + 25 * 3600e3 },
    { key: "reminded_1h_at", pref: "hour", label: "in about an hour", from: now + 15 * 60e3, to: now + 75 * 60e3 },
    { key: "reminded_10m_at", pref: "ten", label: "in 10 minutes", from: now, to: now + 15 * 60e3 },
  ] as const;

  let sent = 0;
  const waReady = new Map<string, number>();
  for (const w of windows) {
    const { data: due } = await admin
      .from("bookings")
      .select(`id, host_id, invitee_name, invitee_email, invitee_phone, answers, start_at, telegram_chat_id, ${w.key}, event_types(title), profiles!bookings_host_id_fkey(full_name, email, timezone, notify_prefs, reminder_prefs, telegram_chat_id)`)
      .eq("status", "confirmed")
      .is(w.key, null)
      .gte("start_at", new Date(w.from).toISOString())
      .lte("start_at", new Date(w.to).toISOString())
      .limit(200);
    for (const raw of due ?? []) {
      const b = raw as unknown as { id: string; host_id: string; invitee_name: string; invitee_email: string; invitee_phone: string | null; answers: { whatsapp?: boolean } | null; start_at: string; telegram_chat_id: number | null; event_types: { title: string } | { title: string }[] | null; profiles: Host | Host[] | null };
      const et = Array.isArray(b.event_types) ? b.event_types[0] : b.event_types;
      const host = (Array.isArray(b.profiles) ? b.profiles[0] : b.profiles) ?? null;
      const prefs: Prefs = { email: true, day: true, hour: true, ten: false, ...(host?.reminder_prefs ?? {}) };
      // Mark it done first so a slow run never sends twice.
      await admin.from("bookings").update({ [w.key]: new Date().toISOString() }).eq("id", b.id);
      if (!prefs[w.pref]) continue;

      const title = et?.title ?? "your meeting";
      const hostName = host?.full_name ?? "your host";
      const when = formatWhen(b.start_at, host?.timezone ?? "Africa/Lagos");
      const join = `${appUrl()}/room/${b.id}`;
      const line = `Reminder: ${title} with ${hostName} is ${w.label} (${when}).`;
      await Promise.all([
        prefs.email !== false ? sendEmail(b.invitee_email, `Reminder: ${title} ${w.label}`, `Hi ${b.invitee_name},\n\n${line}\n\nJoin: ${join}\n\nNeed to change it? Reply to this email.`, { replyTo: host?.email, button: { text: "Join the call", url: join } }) : null,
        b.telegram_chat_id ? sendTelegram(b.telegram_chat_id, `⏰ ${line}`, { text: "Join the call", url: join }) : null,
        b.invitee_phone && process.env.TERMII_API_KEY && b.answers?.whatsapp !== false ? sendSms(b.invitee_phone, `Zora: ${line} Join: ${join}`, "whatsapp") : null,
      ]);

      // Host side: Telegram + bell/phone alert before it starts.
      if (w.key !== "reminded_24h_at") {
        if (host?.telegram_chat_id) await sendTelegram(host.telegram_chat_id, `⏰ ${title} with ${b.invitee_name} starts ${w.label}.`, { text: "Open the call", url: join });
        if (host?.notify_prefs?.starting !== false)
          await admin.from("notifications").insert({ user_id: b.host_id, kind: "starting", title: `${title} with ${b.invitee_name} starts ${w.label}`, body: when, href: `/room/${b.id}` });
      }
      // Free WhatsApp is one tap from the host: count what's ready to send.
      if (b.invitee_phone && b.answers?.whatsapp !== false && !process.env.TERMII_API_KEY) waReady.set(b.host_id, (waReady.get(b.host_id) ?? 0) + 1);
      sent++;
    }
  }

  for (const [hostId, n] of waReady) {
    const title = n === 1 ? "1 WhatsApp reminder ready" : `${n} WhatsApp reminders ready`;
    // The bell notification also goes to their phone through the push webhook.
    await admin.from("notifications").insert({ user_id: hostId, kind: "starting", title, body: "Tap to send them from your WhatsApp.", href: "/bookings?whatsapp=1" });
  }
  // Meetings (not only bookings): "starts in 10 minutes" for the host and everyone invited.
  const alerts = await admin.rpc("hf_meeting_alerts");
  await flushPushes().catch(() => {});
  return NextResponse.json({ sent, meetingAlerts: alerts.error ? 0 : alerts.data, whatsappReady: Object.fromEntries(waReady) });
}

/**
 * Firebase: meetings starting in the next 15 minutes ring a "starts soon" alert for the host and
 * everyone invited (email for people without Zora), once per meeting time; items due tomorrow nudge
 * the person doing them, once a day.
 */
async function firebaseReminders() {
  if (!isFirebaseAdminConfigured) return NextResponse.json({ error: { code: "not_configured", message: "FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY are not set" } }, { status: 503 });
  const db = adminDb();
  const now = Date.now();
  let meetingAlerts = 0;
  let emails = 0;
  const soon = await db
    .collection("meetings")
    .where("scheduled_for", ">=", new Date(now - 60e3).toISOString())
    .where("scheduled_for", "<=", new Date(now + 15 * 60e3).toISOString())
    .limit(300)
    .get();
  for (const d of soon.docs) {
    const m = d.data() as { title?: string; host_id?: string; scheduled_for: string; ended_at?: string | null; cancelled_at?: string | null; alerted_for?: string | null };
    if (m.ended_at || m.cancelled_at || m.alerted_for === m.scheduled_for) continue;
    await d.ref.update({ alerted_for: m.scheduled_for }); // first, so a slow run never sends twice
    const mins = Math.max(0, Math.round((Date.parse(m.scheduled_for) - now) / 60e3));
    const label = mins <= 1 ? "is starting now" : `starts in ${mins} minutes`;
    const title = m.title ?? "Your meeting";
    const note = { kind: "starting", title: `${title} ${label}`, body: null, href: `/room/${d.id}` };
    const people = new Set<string>();
    if (m.host_id) people.add(m.host_id);
    const invites = await db.collection("meeting_invites").where("room", "==", d.id).get();
    for (const i of invites.docs) {
      const inv = i.data() as { email?: string | null; name?: string | null; status?: string };
      if (inv.status === "declined" || !inv.email) continue;
      const uid = await fbUidByEmail(inv.email);
      if (uid) people.add(uid);
      else {
        const join = `${appUrl()}/room/${d.id}`;
        await sendEmail(inv.email, `${title} ${label}`, `Hi ${(inv.name ?? "there").split(" ")[0]},\n\n${title} ${label} (${formatWhen(m.scheduled_for, "Africa/Lagos")}).\n\nJoin: ${join}`, { button: { text: "Join the call", url: join } }).catch(() => null);
        emails++;
      }
    }
    for (const uid of people) if (await fbWants(uid, "starting")) meetingAlerts += +(await fbNotify(uid, note, `soon-${d.id}-${uid}-${m.scheduled_for}`.replace(/[/:.]/g, "")));
  }

  // Items due tomorrow → the person doing them, once.
  const today = new Date(now).toISOString().slice(0, 10);
  const tomorrow = new Date(now + 86400e3).toISOString().slice(0, 10);
  let itemNudges = 0;
  const due = await db.collection("items").where("due_on", "==", tomorrow).limit(500).get();
  for (const d of due.docs) {
    const it = d.data() as { title?: string; owner_id?: string; assignee_email?: string | null; assignee_name?: string | null; done_at?: string | null; nudged_on?: string | null };
    if (it.done_at || it.nudged_on === today) continue;
    await d.ref.update({ nudged_on: today });
    const who = (await fbUidByEmail(it.assignee_email)) ?? (it.assignee_name ? null : it.owner_id ?? null);
    if (who && (await fbWants(who, "meetings"))) itemNudges += +(await fbNotify(who, { kind: "item", title: "Due tomorrow", body: it.title ?? null, href: `/items?item=${d.id}` }, `due-${d.id}-${today}`));
  }
  return NextResponse.json({ meetingAlerts, emails, itemNudges });
}
