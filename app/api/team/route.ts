import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { fbCaller } from "@/lib/server/fb-notify";

export const dynamic = "force-dynamic";
const noStore = { headers: { "Cache-Control": "no-store" } };
const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });
type P = { full_name?: string | null; username?: string | null; avatar_url?: string | null };

/**
 * Teams on Firebase.
 *  GET ?invite=<token>  who invited you (anyone with the link)
 *  GET ?list=members    the people on my team      GET ?list=teams   the teams I'm on
 */
export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured) return fail("not_configured", 503);
  const q = new URL(request.url).searchParams;
  const db = adminDb();
  const prof = async (uid: string) => ((await db.collection("profiles").doc(uid).get()).data() as P | undefined) ?? {};
  const token = q.get("invite");
  if (token) {
    const t = /^[0-9a-zA-Z]{16,40}$/.test(token) ? (await db.collection("team_members").doc(token).get()).data() : undefined;
    if (!t) return NextResponse.json({ info: null }, noStore);
    const o = await prof(t.owner_id);
    return NextResponse.json({ info: { owner_name: o.full_name ?? null, owner_avatar: o.avatar_url ?? null, role: t.role, status: t.status } }, noStore);
  }
  const me = await fbCaller(request);
  if (!me) return fail("Log in again.", 401);
  if (q.get("list") === "members") {
    const snap = await db.collection("team_members").where("owner_id", "==", me.uid).get();
    const rows = await Promise.all(
      snap.docs
        .map((d) => d.data())
        .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
        .map(async (m) => ({ ...m, profiles: m.member_id ? await prof(m.member_id).then((p) => ({ full_name: p.full_name ?? null, avatar_url: p.avatar_url ?? null })) : null }))
    );
    return NextResponse.json({ rows }, noStore);
  }
  const snap = await db.collection("team_members").where("member_id", "==", me.uid).get();
  const rows = await Promise.all(
    snap.docs
      .map((d) => d.data())
      .filter((m) => m.status === "active")
      .map(async (m) => {
        const o = await prof(m.owner_id);
        return { owner_id: m.owner_id, owner_name: o.full_name ?? null, owner_username: o.username ?? null, owner_avatar: o.avatar_url ?? null, role: m.role };
      })
  );
  return NextResponse.json({ rows }, noStore);
}

const post = z.discriminatedUnion("action", [
  z.object({ action: z.literal("setRole"), id: z.string().min(8).max(60), role: z.enum(["host", "helper"]) }),
  z.object({ action: z.literal("remove"), id: z.string().min(8).max(60) }),
  z.object({ action: z.literal("leave"), ownerId: z.string().min(8).max(60) }),
  z.object({ action: z.literal("accept"), token: z.string().regex(/^[0-9a-zA-Z]{16,40}$/) }),
]);

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured) return fail("not_configured", 503);
  const me = await fbCaller(request);
  if (!me) return fail("Log in again.", 401);
  const parsed = post.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Bad request");
  const b = parsed.data;
  const col = adminDb().collection("team_members");
  if (b.action === "leave") {
    const mine = await col.where("owner_id", "==", b.ownerId).where("member_id", "==", me.uid).get();
    await Promise.all(mine.docs.map((d) => d.ref.delete()));
    return NextResponse.json({ ok: true });
  }
  if (b.action === "accept") {
    const ref = col.doc(b.token);
    const t = (await ref.get()).data();
    if (!t) return fail("This invite link is not valid any more.", 404);
    if (t.owner_id === me.uid) return fail("This is your own team.");
    if (t.status === "active" && t.member_id !== me.uid) return fail("Someone already used this invite. Ask for a new one.", 409);
    // One membership per team: drop an older one before taking this.
    const old = await col.where("owner_id", "==", t.owner_id).where("member_id", "==", me.uid).get();
    await Promise.all(old.docs.filter((d) => d.id !== b.token).map((d) => d.ref.delete()));
    await ref.update({ member_id: me.uid, status: "active" });
    return NextResponse.json({ ownerId: t.owner_id });
  }
  const ref = col.doc(b.id);
  const t = (await ref.get()).data();
  if (!t || t.owner_id !== me.uid) return fail("Not found", 404);
  if (b.action === "setRole") await ref.update({ role: b.role });
  else await ref.delete();
  return NextResponse.json({ ok: true });
}
