import { NextResponse } from "next/server";
import { z } from "zod";
import { adminAuth, adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { hashCode } from "@/lib/server/auth-code";

/** Flow 10 step 3: check the code. A known address signs in; a new one gets an account. */
const body = z.object({ email: z.email(), code: z.string().regex(/^\d{6}$/) });

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured) return NextResponse.json({ error: "Sign-in isn’t set up yet." }, { status: 503 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "That code isn’t right." }, { status: 400 });
  const email = parsed.data.email.trim().toLowerCase();
  const ref = adminDb().collection("auth_codes").doc(email);
  const snap = await ref.get();
  const row = snap.data() as { hash: string; expires: number; tries: number } | undefined;
  if (!row || row.expires < Date.now() || row.tries >= 5) return NextResponse.json({ error: "That code has run out. Ask for a new one.", used: true }, { status: 400 });
  if (row.hash !== hashCode(email, parsed.data.code)) {
    await ref.update({ tries: row.tries + 1 });
    return NextResponse.json({ error: "That code isn’t right.", used: row.tries + 1 >= 5 }, { status: 400 });
  }
  await ref.delete();
  const auth = adminAuth();
  const user = await auth.getUserByEmail(email).catch(() => null) ?? (await auth.createUser({ email, emailVerified: true }));
  const profile = await adminDb().collection("profiles").doc(user.uid).get();
  const token = await auth.createCustomToken(user.uid);
  return NextResponse.json({ token, isNew: !profile.exists || !profile.data()?.full_name });
}
