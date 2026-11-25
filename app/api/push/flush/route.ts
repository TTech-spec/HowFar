import { NextResponse } from "next/server";
import { flushPushes } from "@/lib/server/push";
import { clientIp, rateLimit } from "@/lib/server/security";

/**
 * Sends waiting notifications to people's phones. The app calls this right after something
 * happens (an invite, a reply, a booking), so alerts arrive without a database webhook.
 * It returns nothing about the notifications themselves.
 */
export async function POST(request: Request) {
  const rl = rateLimit(`push-flush:${clientIp(request)}`, 40, 60_000);
  if (!rl.ok) return NextResponse.json({ ok: false }, { status: 429 });
  const out = await flushPushes();
  return NextResponse.json({ ok: !out.skipped });
}
