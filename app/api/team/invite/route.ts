import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/server/auth";
import { appUrl, emailConfigured, sendEmail } from "@/lib/server/notify";
import { rateLimit } from "@/lib/server/security";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { fbCaller } from "@/lib/server/fb-notify";

const body = z.object({ name: z.string().trim().max(80).optional(), email: z.string().trim().email().max(200).optional().or(z.literal("")), role: z.enum(["host", "helper"]) });

async function firebaseInvite(request: Request) {
  if (!isFirebaseAdminConfigured) return NextResponse.json({ error: { message: "not_configured" } }, { status: 503 });
  const me = await fbCaller(request);
  if (!me) return NextResponse.json({ error: { code: "unauthorized", message: "Log in again." } }, { status: 401 });
  if (!rateLimit(`invite:${me.uid}`, 20, 60 * 60_000).ok) return NextResponse.json({ error: { code: "rate_limited", message: "That’s a lot of invites. Try again later." } }, { status: 429 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: { code: "invalid", message: "Check the email address." } }, { status: 400 });
  const { name, email, role } = parsed.data;
  // The doc id is the invite link's secret: long and random.
  const ref = adminDb().collection("team_members").doc();
  await ref.set({ id: ref.id, token: ref.id, owner_id: me.uid, member_id: null, invite_name: name || null, invite_email: email || null, role, status: "invited", created_at: new Date().toISOString() });
  const link = `${appUrl()}/team/${ref.id}`;
  let emailed = false;
  if (email && emailConfigured()) {
    const who = me.name ?? "Someone";
    const r = await sendEmail(email, `${who} invited you to their Zora team`, `Hi${name ? ` ${name}` : ""},\n\n${who} invited you to join their team on Zora as a ${role === "host" ? "Host (you can run meetings and manage bookings)" : "Helper (you can help run meetings and see bookings)"}.\n\nAccept here: ${link}\n\nYou'll keep your own Zora account.`, { replyTo: me.email, button: { text: "Join the team", url: link } });
    emailed = r.ok;
  }
  return NextResponse.json({ id: ref.id, link, emailed });
}

/** Owner invites someone to their team. Returns a link to share; also emails it when an email is given. */
export async function POST(request: Request) {
  if (isFirebaseConfigured) return firebaseInvite(request);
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
      `${who} invited you to their Zora team`,
      `Hi${name ? ` ${name}` : ""},\n\n${who} invited you to join their team on Zora as a ${role === "host" ? "Host (you can run meetings and manage bookings)" : "Helper (you can help run meetings and see bookings)"}.\n\nAccept here: ${link}\n\nYou'll keep your own Zora account.`,
      { replyTo: me?.email, button: { text: "Join the team", url: link } }
    );
    emailed = r.ok;
  }
  return NextResponse.json({ id: data.id, link, emailed });
}
