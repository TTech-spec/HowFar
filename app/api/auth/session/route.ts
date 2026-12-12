import { NextResponse } from "next/server";
import { z } from "zod";
import { adminAuth, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { SESSION_COOKIE } from "@/lib/firebase/config";

const DAYS = 14;
/** Turns a Firebase ID token into an httpOnly session cookie, so server pages know who's signed in. */
export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured) return NextResponse.json({ ok: false }, { status: 503 });
  const parsed = z.object({ idToken: z.string().min(20) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    const cookie = await adminAuth().createSessionCookie(parsed.data.idToken, { expiresIn: DAYS * 86400_000 });
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, cookie, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: DAYS * 86400 });
    return res;
  } catch {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
}
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
