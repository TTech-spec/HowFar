import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/server/admin";
import { appUrl, formatWhen, sendEmail, sendSms } from "@/lib/server/notify";

/**
 * Sends the booking confirmation once (to the invitee and the host) and opens the
 * booking's call room. Safe to call more than once: it only sends the first time.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = getAdmin();
  if (!admin) return NextResponse.json({ sent: false, reason: "not_configured" });

  const { data: b } = await admin
    .from("bookings")
    .select("id, host_id, invitee_name, invitee_email, invitee_phone, answers, start_at, status, confirmation_sent_at, event_types(title), profiles!bookings_host_id_fkey(full_name, email, timezone)")
    .eq("id", id)
    .maybeSingle();
  if (!b) return NextResponse.json({ error: { code: "not_found", message: "Booking not found" } }, { status: 404 });
  if (b.confirmation_sent_at) return NextResponse.json({ sent: false, reason: "already_sent" });

  const et = (Array.isArray(b.event_types) ? b.event_types[0] : b.event_types) as { title: string } | null;
  const host = (Array.isArray(b.profiles) ? b.profiles[0] : b.profiles) as { full_name: string | null; email: string | null; timezone: string | null } | null;
  const title = et?.title ?? "Meeting";
  const when = formatWhen(b.start_at, host?.timezone ?? "Africa/Lagos");
  const join = `${appUrl()}/room/${b.id}`;

  await admin.from("meetings").upsert({ room: b.id, host_id: b.host_id, booking_id: b.id, title }, { onConflict: "room" });

  const pending = b.status === "pending_payment" ? "\n\nYour spot is held until payment is confirmed." : b.status === "pending_approval" ? "\n\nThe host will confirm shortly." : "";
  const results = await Promise.all([
    sendEmail(b.invitee_email, `Booked: ${title} on ${when}`, `Hi ${b.invitee_name},\n\nYou're booked for ${title} with ${host?.full_name ?? "your host"} on ${when}.${pending}\n\nJoin from any phone: ${join}\n\nHowFar? Let's meet.`),
    b.invitee_phone && (b.answers as { whatsapp?: boolean } | null)?.whatsapp !== false ? sendSms(b.invitee_phone, `HowFar: ${title} with ${host?.full_name ?? "your host"} on ${when}. Join: ${join}`, "whatsapp") : Promise.resolve(null),
    host?.email ? sendEmail(host.email, `New booking: ${b.invitee_name}`, `${b.invitee_name} (${b.invitee_email}) booked ${title} on ${when}.\n\nJoin: ${join}`) : Promise.resolve(null),
  ]);

  await admin.from("bookings").update({ confirmation_sent_at: new Date().toISOString() }).eq("id", b.id);
  return NextResponse.json({ sent: true, results: results.filter(Boolean) });
}
