import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/server/admin";
import { appUrl, formatWhen, sendEmail, sendSms } from "@/lib/server/notify";

/**
 * Sends the 24-hour and 1-hour reminders. Call on a schedule (vercel.json cron, or any
 * external cron) with `Authorization: Bearer <CRON_SECRET>`. Each reminder goes once.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: { code: "unauthorized", message: "Missing or wrong cron secret" } }, { status: 401 });
  }
  const admin = getAdmin();
  if (!admin) return NextResponse.json({ error: { code: "not_configured", message: "SUPABASE_SERVICE_ROLE_KEY is not set" } }, { status: 503 });

  const now = Date.now();
  const windows = [
    { key: "reminded_24h_at", label: "tomorrow", from: now + 22 * 3600e3, to: now + 25 * 3600e3 },
    { key: "reminded_1h_at", label: "in about an hour", from: now + 15 * 60e3, to: now + 75 * 60e3 },
  ] as const;

  let sent = 0;
  for (const w of windows) {
    const { data: due } = await admin
      .from("bookings")
      .select("id, host_id, invitee_name, invitee_email, invitee_phone, answers, start_at, event_types(title), profiles!bookings_host_id_fkey(full_name, timezone, notify_prefs)")
      .eq("status", "confirmed")
      .is(w.key, null)
      .gte("start_at", new Date(w.from).toISOString())
      .lte("start_at", new Date(w.to).toISOString())
      .limit(200);
    for (const b of due ?? []) {
      const et = (Array.isArray(b.event_types) ? b.event_types[0] : b.event_types) as { title: string } | null;
      const host = (Array.isArray(b.profiles) ? b.profiles[0] : b.profiles) as { full_name: string | null; timezone: string | null; notify_prefs?: { starting?: boolean } | null } | null;
      const title = et?.title ?? "your meeting";
      const when = formatWhen(b.start_at, host?.timezone ?? "Africa/Lagos");
      const join = `${appUrl()}/room/${b.id}`;
      const line = `Reminder: ${title} with ${host?.full_name ?? "your host"} is ${w.label} (${when}). Join: ${join}`;
      await Promise.all([
        sendEmail(b.invitee_email, `Reminder: ${title} ${w.label}`, `Hi ${b.invitee_name},\n\n${line}\n\nNeed to change it? Reply to this email.`),
        b.invitee_phone && (b.answers as { whatsapp?: boolean } | null)?.whatsapp !== false ? sendSms(b.invitee_phone, `HowFar: ${line}`, "whatsapp") : Promise.resolve(null),
      ]);
      // Tell the host too (shows in the bell, and on their phone if alerts are on).
      if (w.key === "reminded_1h_at" && host?.notify_prefs?.starting !== false)
        await admin.from("notifications").insert({ user_id: b.host_id, kind: "starting", title: `${title} with ${b.invitee_name} starts ${w.label}`, body: when, href: `/room/${b.id}` });
      await admin.from("bookings").update({ [w.key]: new Date().toISOString() }).eq("id", b.id);
      sent++;
    }
  }
  return NextResponse.json({ sent });
}
