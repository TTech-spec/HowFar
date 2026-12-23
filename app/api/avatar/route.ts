import { NextResponse } from "next/server";
import { adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { fbCaller } from "@/lib/server/fb-notify";

/** Saves the signed-in person's profile photo (a small JPEG the app already shrank). */
export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const me = await fbCaller(request);
  if (!me) return NextResponse.json({ error: "Sign in again to add a photo." }, { status: 401 });
  const buf = Buffer.from(await request.arrayBuffer());
  const jpeg = buf[0] === 0xff && buf[1] === 0xd8;
  const png = buf[0] === 0x89 && buf[1] === 0x50;
  if (!jpeg && !png) return NextResponse.json({ error: "Pick a JPG or PNG picture." }, { status: 400 });
  if (buf.length > 600_000) return NextResponse.json({ error: "That picture is too big. Try another one." }, { status: 413 });
  const at = Date.now();
  const url = `/api/avatar/${me.uid}?v=${at}`;
  const db = adminDb();
  await db.collection("avatars").doc(me.uid).set({ type: jpeg ? "image/jpeg" : "image/png", data: buf.toString("base64"), updated_at: new Date(at).toISOString() });
  await db.collection("profiles").doc(me.uid).set({ id: me.uid, avatar_url: url }, { merge: true });
  return NextResponse.json({ url });
}
