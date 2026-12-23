import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { getAdmin } from "@/lib/server/admin";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { adminAuth, adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { fbCaller } from "@/lib/server/fb-notify";

/**
 * Deletes the signed-in person's account for good: their photos, then their login.
 * Everything else (profile, event types, availability, bookings, meetings, attendance,
 * notifications, team links) goes with it through "on delete cascade".
 */
export async function POST(request: Request) {
  const { confirm } = (await request.json().catch(() => ({}))) as { confirm?: string };
  if (confirm !== "DELETE") return NextResponse.json({ error: { code: "confirm", message: "Type DELETE to confirm." } }, { status: 400 });
  if (isFirebaseConfigured) {
    if (!isFirebaseAdminConfigured) return NextResponse.json({ error: { code: "not_configured", message: "Account deletion needs the Firebase server key in Vercel." } }, { status: 503 });
    const me = await fbCaller(request);
    if (!me) return NextResponse.json({ error: { code: "unauthorized", message: "Log in again, then try once more." } }, { status: 401 });
    const db = adminDb();
    // Everything this person owns, by the field that names them.
    const owned: [string, string][] = [["event_types", "owner_id"], ["bookings", "host_id"], ["meetings", "host_id"], ["meeting_invites", "owner_id"], ["meet_requests", "from_id"], ["items", "owner_id"], ["contacts", "owner_id"], ["groups", "owner_id"], ["notifications", "user_id"], ["push_subscriptions", "user_id"], ["team_members", "owner_id"], ["team_members", "member_id"], ["scorecards", "host_id"], ["messages_sent", "host_id"]];
    const refs = [db.collection("profiles").doc(me.uid), db.collection("availability").doc(me.uid), db.collection("avatars").doc(me.uid)];
    for (const [col, field] of owned) refs.push(...(await db.collection(col).where(field, "==", me.uid).get()).docs.map((d) => d.ref));
    for (let i = 0; i < refs.length; i += 400) {
      const batch = db.batch();
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }
    try {
      await adminAuth().deleteUser(me.uid);
    } catch (e) {
      return NextResponse.json({ error: { code: "delete_failed", message: (e as Error).message } }, { status: 500 });
    }
    const res = NextResponse.json({ deleted: true });
    res.cookies.delete("__session");
    return res;
  }
  const { user } = await currentUser();
  if (!user) return NextResponse.json({ error: { code: "unauthorized", message: "Log in again, then try once more." } }, { status: 401 });
  const admin = getAdmin();
  if (!admin) return NextResponse.json({ error: { code: "not_configured", message: "Account deletion isn’t switched on yet (SUPABASE_SERVICE_ROLE_KEY is missing)." } }, { status: 503 });

  // Photos live in storage, which the database cascade can't reach.
  try {
    const { data: files } = await admin.storage.from("avatars").list(user.id, { limit: 1000 });
    if (files?.length) await admin.storage.from("avatars").remove(files.map((f) => `${user.id}/${f.name}`));
  } catch {
    // No avatars bucket yet (migration 0012 not run): nothing to remove.
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return NextResponse.json({ error: { code: "delete_failed", message: error.message } }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
