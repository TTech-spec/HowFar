import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/server/auth";
import { appUrl, emailConfigured, sendEmail } from "@/lib/server/notify";
import { rateLimit } from "@/lib/server/security";

const body = z.object({ name: z.string().trim().max(80).optional(), email: z.string().trim().email().max(200).optional().or(z.literal("")), role: z.enum(["host", "helper"]) });

/** Owner invites someone to their team. Returns a link to share; also emails it when an email is given. */
export async function POST(request: Request) {
  const { user, supabase } = await currentUser();
  if (!user || !supabase) return NextResponse.json({ error: { code: "unauthorized", message: "Log in again." } }, { status: 401 });
  const rl = rateLimit(`invite:${user.id}`, 20, 60 * 60_000);
  if (!rl.ok) return NextResponse.json({ error: { code: "rate_limited", message: "That’s a lot of invites. Try again later." } }, { status: 429 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: { code: "invalid", message: "Check the email address." } }, { status: 400 });
  const { name, email, role } = parsed.data;
  const { data, error } = await supabase
    .from("team_members")
    .insert({ owner_id: user.id, invite_name: name || null, invite_email: email || null, role })
    .select("id, token")
    .single();
  if (error) return NextResponse.json({ error: { code: "save", message: /team_members/.test(error.message) ? "Run migration 0015 in Supabase first." : error.message } }, { status: 500 });
  const link = `${appUrl()}/team/${data.token}`;
  let emailed = false;
  if (email && emailConfigured()) {
    const { data: me } = await supabase.from("profiles").select("full_name, email").eq("id", user.id).maybeSingle();
    const who = me?.full_name ?? "Someone";
    const r = await sendEmail(
      email,
      `${who} invited you to their HowFar team`,
      `Hi${name ? ` ${name}` : ""},\n\n${who} invited you to join their team on HowFar as a ${role === "host" ? "Host (you can run meetings and manage bookings)" : "Helper (you can help run meetings and see bookings)"}.\n\nAccept here: ${link}\n\nYou'll keep your own HowFar account.`,
      { replyTo: me?.email, button: { text: "Join the team", url: link } }
    );
    emailed = r.ok;
  }
  return NextResponse.json({ id: data.id, link, emailed });
}
