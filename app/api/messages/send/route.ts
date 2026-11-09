import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/server/auth";
import { sendEmail, sendSms } from "@/lib/server/notify";
import { rateLimit } from "@/lib/server/security";

const body = z.object({
  audience: z.enum(["all", "upcoming", "past"]),
  channels: z.array(z.enum(["email", "sms", "whatsapp"])).min(1),
  subject: z.string().max(120).optional(),
  body: z.string().min(2).max(1000),
});

/** Sends a broadcast to the signed-in host's invitees and logs it. */
export async function POST(request: Request) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return NextResponse.json({ error: { code: "unauthorized", message: "Log in to send messages" } }, { status: 401 });
  const rl = rateLimit(`broadcast:${user.id}`, 5, 60 * 60_000);
  if (!rl.ok) return NextResponse.json({ error: { code: "rate_limited", message: `You’ve sent a lot of messages. Try again in ${Math.ceil(rl.retryAfter / 60)} min.` } }, { status: 429 });
  const parsed = body.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: { code: "invalid", message: "Check the message", details: parsed.error.issues } }, { status: 400 });
  const v = parsed.data;

  let q = supabase.from("bookings").select("invitee_name, invitee_email, invitee_phone, start_at").eq("host_id", user.id).in("status", ["confirmed", "completed", "pending_approval"]);
  const nowIso = new Date().toISOString();
  if (v.audience === "upcoming") q = q.gte("start_at", nowIso);
  if (v.audience === "past") q = q.lt("start_at", nowIso);
  const { data: rows, error } = await q.limit(1000);
  if (error) return NextResponse.json({ error: { code: "db", message: error.message } }, { status: 500 });

  // One message per person, even if they booked several times.
  const people = new Map<string, { name: string; email: string; phone: string | null }>();
  for (const r of rows ?? []) people.set(r.invitee_email.toLowerCase(), { name: r.invitee_name, email: r.invitee_email, phone: r.invitee_phone });

  let delivered = 0;
  const skipped = new Set<string>();
  for (const p of people.values()) {
    const text = v.body.replaceAll("{{invitee_name}}", p.name.split(" ")[0]);
    const results = await Promise.all([
      v.channels.includes("email") ? sendEmail(p.email, v.subject || text.split("\n")[0].slice(0, 80), text) : null,
      v.channels.includes("sms") && p.phone ? sendSms(p.phone, text, "sms") : null,
      v.channels.includes("whatsapp") && p.phone ? sendSms(p.phone, text, "whatsapp") : null,
    ]);
    results.forEach((r) => r?.skipped && skipped.add(r.channel));
    if (results.some((r) => r?.ok)) delivered++;
  }

  await supabase.from("messages_sent").insert({ host_id: user.id, channels: v.channels, subject: v.subject, body: v.body, recipients: people.size, delivered });
  return NextResponse.json({ recipients: people.size, delivered, skippedChannels: [...skipped] });
}
