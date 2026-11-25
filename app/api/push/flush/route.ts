import { NextResponse } from "next/server";
import { flushPushes, rememberSite } from "@/lib/server/push";
import { clientIp, rateLimit } from "@/lib/server/security";

/**
 * Sends waiting notifications to people's phones. The app calls this right after something
 * happens (an invite, a reply, a booking), so alerts arrive without a database webhook.
 * It returns nothing about the notifications themselves.
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rl = rateLimit(`push-flush:${clientIp(request)}`, 40, 60_000);
  if (!rl.ok) return NextResponse.json({ ok: false }, { status: 429 });
  await rememberSite(request.url).catch(() => {});
  const out = await flushPushes();
  return NextResponse.json({ ok: !out.skipped });
}

/** Open in a browser to send waiting alerts now and see why not, if it can't. Shows counts only. */
export async function GET(request: Request) {
  const rl = rateLimit(`push-flush:${clientIp(request)}`, 40, 60_000);
  if (!rl.ok) return NextResponse.json({ ok: false, reason: "Too many tries. Wait a minute." }, { status: 429 });
  await rememberSite(request.url).catch(() => {});
  const out = await flushPushes();
  return NextResponse.json({ ok: !out.skipped, waiting: out.waiting, sent: out.sent, reason: out.reason ?? null }, { headers: { "Cache-Control": "no-store" } });
}
