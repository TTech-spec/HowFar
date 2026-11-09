import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdmin } from "@/lib/server/admin";
import { clientIp, rateLimit } from "@/lib/server/security";

/**
 * Creates the account already confirmed, so people go straight in without
 * clicking an email link. Needs SUPABASE_SERVICE_ROLE_KEY; without it the
 * browser falls back to the normal Supabase sign-up.
 */
const body = z.object({
  email: z.string().email().max(200),
  password: z.string().min(8).max(72),
  full_name: z.string().min(2).max(100),
  phone: z.string().max(30).optional(),
});

export async function POST(req: Request) {
  const admin = getAdmin();
  if (!admin) return NextResponse.json({ error: { code: "not_configured" } }, { status: 503 });
  const rl = rateLimit(`signup:${clientIp(req)}`, 5, 10 * 60_000);
  if (!rl.ok) return NextResponse.json({ error: { message: "Too many sign-ups from this connection. Try again in a few minutes." } }, { status: 429 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: { message: "Check your details and try again." } }, { status: 400 });
  const { email, password, full_name, phone } = parsed.data;
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name, phone } });
  if (error) {
    const taken = /already|registered|exists/i.test(error.message);
    return NextResponse.json({ error: { message: taken ? "An account with this email already exists. Log in instead." : error.message } }, { status: taken ? 409 : 400 });
  }
  return NextResponse.json({ ok: true });
}
