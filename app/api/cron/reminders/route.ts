import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/server/admin";
import { appUrl, formatWhen, sendEmail, sendSms } from "@/lib/server/notify";
import { sendTelegram } from "@/lib/server/telegram";
import { safeEqual } from "@/lib/server/security";
import { flushPushes } from "@/lib/server/push";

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
