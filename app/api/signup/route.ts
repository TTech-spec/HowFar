import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdmin } from "@/lib/server/admin";
import { appUrl, emailConfigured, sendEmail } from "@/lib/server/notify";
import { clientIp, rateLimit } from "@/lib/server/security";

/**
 * Sign-up with email confirmation: the account can't be used until the person clicks the link we email
 * (sent from HowFar's own email). This stops anyone signing up with someone else's address.
 * If HowFar email isn't set up, answers 503 and the browser uses Supabase's own sign-up, which emails the link itself.
 */
const body = z.object({
  email: z.string().email().max(200),
  password: z.string().min(8).max(72),
  full_name: z.string().min(2).max(100),
  phone: z.string().max(30).optional(),
});

export async function POST(req: Request) {
  const admin = getAdmin();
  if (!admin || !emailConfigured()) return NextResponse.json({ error: { code: "not_configured" } }, { status: 503 });
  const rl = rateLimit(`signup:${clientIp(req)}`, 5, 10 * 60_000);
  if (!rl.ok) return NextResponse.json({ error: { message: "Too many sign-ups from this connection. Try again in a few minutes." } }, { status: 429 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: { message: "Check your details and try again." } }, { status: 400 });
  const { email, password, full_name, phone } = parsed.data;

  let { data, error } = await admin.auth.admin.generateLink({ type: "signup", email, password, options: { data: { full_name, phone } } });
  let existing = false;
  if (error && /already|registered|exists/i.test(error.message)) {
    // Same answer whether or not the email is taken (so nobody can test which emails have accounts);
    // the real owner gets a one-time login link instead.
    existing = true;
    ({ data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email }));
  }
  if (error || !data?.properties?.hashed_token) return NextResponse.json({ error: { message: error?.message ?? "Couldn’t create your account. Try again." } }, { status: 400 });

  const type = existing ? "magiclink" : "signup";
  const link = `${appUrl()}/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=${type}`;
  const first = full_name.split(" ")[0];
  const sent = await sendEmail(
    email,
    existing ? "Your HowFar login link" : "Confirm your email for HowFar",
    existing
      ? `Hi,\n\nSomeone (hopefully you) tried to sign up to HowFar with this email, but it already has an account. Tap below to log in.\n\nIf this wasn't you, ignore this email. Nothing has changed.`
      : `Hi ${first},\n\nWelcome to HowFar! Tap below to confirm your email and finish setting up.\n\nIf you didn't sign up, ignore this email.`,
    { button: { text: existing ? "Log in to HowFar" : "Confirm my email", url: link } }
  );
  if (!sent.ok) return NextResponse.json({ error: { message: "We couldn’t send the confirmation email. Try again in a minute." } }, { status: 502 });
  return NextResponse.json({ ok: true, confirm: true });
}
