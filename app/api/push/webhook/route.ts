import { NextResponse } from "next/server";
import { pushNotification } from "@/lib/server/push";
import { safeEqual } from "@/lib/server/security";

/**
 * Supabase → Database → Webhooks: on INSERT into public.notifications, POST here with the
 * header  x-howfar-secret: <CRON_SECRET>. Each new notification becomes a phone alert.
 * Optional now: the app also sends them itself through /api/push/flush.
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!safeEqual(req.headers.get("x-howfar-secret"), secret)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { type?: string; record?: { id: string; user_id: string; title: string; body?: string | null; href?: string | null; kind?: string | null } } | null;
  const r = body?.record;
  if (body?.type !== "INSERT" || !r?.user_id) return NextResponse.json({ ok: true, ignored: true });
  const out = await pushNotification({ id: r.id, user_id: r.user_id, title: r.title, body: r.body ?? null, href: r.href ?? null, kind: r.kind ?? null });
  return NextResponse.json({ ok: true, ...out });
}
