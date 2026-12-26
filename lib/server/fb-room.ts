import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { fbCaller } from "@/lib/server/fb-notify";

export type RoomRole = "host" | "cohost" | null;
type MeetingDoc = { title?: string; host_id?: string | null; scheduled_for?: string | null; started_at?: string | null; ended_at?: string | null; cohosts?: string[] };

/** Who the caller is in this room on Firebase: the meeting's host, one of its co-hosts, or neither. */
export async function fbRoomRole(request: Request, room: string) {
  const [me, snap] = await Promise.all([fbCaller(request), adminDb().collection("meetings").doc(room).get()]);
  const meeting = (snap.data() as MeetingDoc | undefined) ?? null;
  const hostId = meeting?.host_id ?? null;
  const role: RoomRole = me && hostId && me.uid === hostId ? "host" : me && meeting?.cohosts?.includes(me.uid) ? "cohost" : null;
  return { me, meeting, hostId, role, ref: snap.ref };
}
