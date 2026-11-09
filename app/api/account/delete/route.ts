import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { getAdmin } from "@/lib/server/admin";

/**
 * Deletes the signed-in person's account for good: their photos, then their login.
 * Everything else (profile, event types, availability, bookings, meetings, attendance,
 * notifications, team links) goes with it through "on delete cascade".
 */
export async function POST(request: Request) {
  const { confirm } = (await request.json().catch(() => ({}))) as { confirm?: string };
  if (confirm !== "DELETE") return NextResponse.json({ error: { code: "confirm", message: "Type DELETE to confirm." } }, { status: 400 });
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
