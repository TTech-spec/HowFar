import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { fbCaller } from "@/lib/server/fb-notify";

/**
 * Who is calling, and whose workspace they are working in. People on a team may send
 * X-Zora-Workspace with the owner's id; it only counts if they are an active member.
 */
export async function fbHost(request: Request) {
  const me = await fbCaller(request);
  if (!me) return null;
  const as = request.headers.get("x-zora-workspace");
  if (!as || as === me.uid || !/^[0-9a-zA-Z-]{20,40}$/.test(as)) return { me, owner: me.uid, role: "owner" as const };
  const m = await adminDb().collection("team_members").where("owner_id", "==", as).where("member_id", "==", me.uid).limit(1).get();
  const t = m.docs[0]?.data();
  return t?.status === "active" ? { me, owner: as, role: t.role as "host" | "helper" } : { me, owner: me.uid, role: "owner" as const };
}
