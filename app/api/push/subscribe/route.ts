import { NextResponse } from "next/server";
import { z } from "zod";
import { fbCaller, fbDropSubscription, fbSaveSubscription } from "@/lib/server/fb-notify";

const sub = z.object({ endpoint: z.string().url().max(1000), p256dh: z.string().max(200), auth: z.string().max(100) });

/** Saves (POST) or forgets (DELETE) this device's phone alerts for the signed-in person (Firebase). */
export async function POST(request: Request) {
  const me = await fbCaller(request);
  if (!me) return NextResponse.json({ ok: false }, { status: 401 });
  const p = sub.safeParse(await request.json().catch(() => null));
  if (!p.success) return NextResponse.json({ ok: false }, { status: 400 });
  await fbSaveSubscription(me.uid, p.data);
  return NextResponse.json({ ok: true });
}
export async function DELETE(request: Request) {
  const me = await fbCaller(request);
  if (!me) return NextResponse.json({ ok: false }, { status: 401 });
  const p = z.object({ endpoint: z.string().max(1000) }).safeParse(await request.json().catch(() => null));
  if (p.success) await fbDropSubscription(me.uid, p.data.endpoint);
  return NextResponse.json({ ok: true });
}
