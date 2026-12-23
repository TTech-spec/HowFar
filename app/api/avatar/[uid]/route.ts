import { adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

/** A person's profile photo. The link changes each time they pick a new one, so it can be kept for a long time. */
export async function GET(_req: Request, { params }: { params: Promise<{ uid: string }> }) {
  const { uid } = await params;
  if (!isFirebaseAdminConfigured || !/^[0-9a-zA-Z-]{20,40}$/.test(uid)) return new Response(null, { status: 404 });
  const a = (await adminDb().collection("avatars").doc(uid).get()).data() as { type?: string; data?: string } | undefined;
  if (!a?.data) return new Response(null, { status: 404 });
  return new Response(Buffer.from(a.data, "base64"), { headers: { "Content-Type": a.type === "image/png" ? "image/png" : "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
}
