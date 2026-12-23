import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/server/admin";
import { flushPushes } from "@/lib/server/push";
import { appUrl, formatWhen, sendEmail, sendSms } from "@/lib/server/notify";
import { bookingIcs } from "@/lib/server/ics";
import { sendTelegram } from "@/lib/server/telegram";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { adminAuth, adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { fbNotify } from "@/lib/server/fb-notify";

/** Firebase: open the booking's call room, tell the host on their phone, and email both sides. Sends once. */
async function firebaseNotify(id: string) {
  if (!isFirebaseAdminConfigured) return NextResponse.json({ sent: false, reason: "not_configured" });
  const db = adminDb();
  const ref = db.collection("bookings").doc(id);
  // Claimed first, so two calls at once can't both send.
  const b = await db.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data();
    if (!d || d.confirmation_sent_at) return d ? ("sent" as const) : null;
    tx.update(ref, { confirmation_sent_at: new Date().toISOString() });
    return d;
  });
  if (!b) return NextResponse.json({ error: { code: "not_found", message: "Booking not found" } }, { status: 404 });
  if (b === "sent") return NextResponse.json({ sent: false, reason: "already_sent" });
  const host = (await db.collection("profiles").doc(b.host_id).get()).data() as { full_name?: string; email?: string; timezone?: string } | undefined;
  const hostEmail = host?.email ?? (await adminAuth().getUser(b.host_id).then((u) => u.email ?? null).catch(() => null));
  const title = (b.event_title as string) ?? "Meeting";
  const when = formatWhen(b.start_at, host?.timezone ?? "Africa/Lagos");
  const join = `${appUrl()}/room/${id}`;
  const mins = Math.round((Date.parse(b.end_at) - Date.parse(b.start_at)) / 60000);
  await db.collection("meetings").doc(id).set({ room: id, host_id: b.host_id, booking_id: id, title: `${title} with ${b.invitee_name}`, scheduled_for: b.start_at, duration_min: mins, purpose: null, agenda: [], decisions: [], repeats: "never", overrides: {}, share_by_link: true, group_id: null, cancelled_at: null, cancel_note: null, started_at: null, ended_at: null, created_at: new Date().toISOString() }, { merge: true });
  const pending = b.status === "pending_payment" ? "\n\nYour spot is held until payment is confirmed." : b.status === "pending_approval" ? "\n\nThe host will confirm shortly." : "";
  const hostName = host?.full_name ?? "your host";
  const ics = bookingIcs({ id, title, start: b.start_at, end: b.end_at, hostName, hostEmail, join });
  const results = await Promise.all([
    sendEmail(b.invitee_email, `Booked: ${title} on ${when}`, `Hi ${b.invitee_name},\n\nYou're booked for ${title} with ${hostName} on ${when}.${pending}\n\nTap "Add to calendar" on the invite so your phone reminds you.\n\nJoin from any phone: ${join}`, { replyTo: hostEmail, ics, button: { text: "Join the call", url: join } }),
    hostEmail ? sendEmail(hostEmail, `New booking: ${b.invitee_name}`, `${b.invitee_name} (${b.invitee_email}) booked ${title} on ${when}.\n\nJoin: ${join}`, { replyTo: b.invitee_email, ics, button: { text: "Open the call", url: join } }) : Promise.resolve(null),
    fbNotify(b.host_id, { kind: "booked", title: `New booking: ${b.invitee_name}`, body: `${title} on ${when}`, href: `/bookings/${id}` }, `booking-${id}`).then(() => null).catch(() => null),
  ]);
  return NextResponse.json({ sent: true, results: results.filter(Boolean) });
}

/**
 * Sends the booking confirmation once (to the invitee and the host) and opens the
 * booking's call room. Safe to call more than once: it only sends the first time.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isFirebaseConfigured) return firebaseNotify(id);
  const admin = getAdmin();
  if (!admin) return NextResponse.json({ sent: false, reason: "not_configured" });

  const { data: b } = await admin
    .from("bookings")
    .select("id, host_id, invitee_name, invitee_email, invitee_phone, answers, start_at, end_at, status, confirmation_sent_at, event_types(title), profiles!bookings_host_id_fkey(full_name, email, timezone, telegram_chat_id)")
    .eq("id", id)
    .maybeSingle();
  await flushPushes().catch(() => {}); // the host's phone alert for this booking
  if (!b) return NextResponse.json({ error: { code: "not_found", message: "Booking not found" } }, { status: 404 });
  if (b.confirmation_sent_at) return NextResponse.json({ sent: false, reason: "already_sent" });

  const et = (Array.isArray(b.event_types) ? b.event_types[0] : b.event_types) as { title: string } | null;
  const host = (Array.isArray(b.profiles) ? b.profiles[0] : b.profiles) as { full_name: string | null; email: string | null; timezone: string | null; telegram_chat_id: number | null } | null;
  const title = et?.title ?? "Meeting";
  const when = formatWhen(b.start_at, host?.timezone ?? "Africa/Lagos");
  const join = `${appUrl()}/room/${b.id}`;

  await admin.from("meetings").upsert({ room: b.id, host_id: b.host_id, booking_id: b.id, title }, { onConflict: "room" });

  const pending = b.status === "pending_payment" ? "\n\nYour spot is held until payment is confirmed." : b.status === "pending_approval" ? "\n\nThe host will confirm shortly." : "";
  const hostName = host?.full_name ?? "your host";
  const ics = bookingIcs({ id: b.id, title, start: b.start_at, end: b.end_at, hostName, hostEmail: host?.email, join });
  const results = await Promise.all([
    sendEmail(
      b.invitee_email,
      `Booked: ${title} on ${when}`,
      `Hi ${b.invitee_name},\n\nYou're booked for ${title} with ${hostName} on ${when}.${pending}\n\nTap "Add to calendar" on the invite so your phone reminds you. We'll also email you a day and an hour before.\n\nJoin from any phone: ${join}`,
      { replyTo: host?.email, ics, button: { text: "Join the call", url: join } }
    ),
    // Paid WhatsApp/SMS only if Termii is set up; otherwise the host sends WhatsApp in one tap from Bookings.
    b.invitee_phone && process.env.TERMII_API_KEY && (b.answers as { whatsapp?: boolean } | null)?.whatsapp !== false ? sendSms(b.invitee_phone, `Zora: ${title} with ${hostName} on ${when}. Join: ${join}`, "whatsapp") : Promise.resolve(null),
    host?.email ? sendEmail(host.email, `New booking: ${b.invitee_name}`, `${b.invitee_name} (${b.invitee_email}) booked ${title} on ${when}.\n\nJoin: ${join}`, { replyTo: b.invitee_email, ics, button: { text: "Open the call", url: join } }) : Promise.resolve(null),
    host?.telegram_chat_id ? sendTelegram(host.telegram_chat_id, `📅 New booking: ${b.invitee_name} booked ${title} on ${when}.`, { text: "Open the call", url: join }) : Promise.resolve(null),
  ]);


  await admin.from("bookings").update({ confirmation_sent_at: new Date().toISOString() }).eq("id", b.id);
  return NextResponse.json({ sent: true, results: results.filter(Boolean) });
}
