"use client";
import { collection, deleteDoc, doc, documentId, getDoc, getDocs, query, setDoc, updateDoc, where, writeBatch, type DocumentData } from "firebase/firestore";
import { currentFbUser, fbDb } from "./client";

/**
 * Firestore version of Zora's tables. Each table is a collection; each row is a document whose id is the
 * row's key (meetings: room, everything else: id). Who may read and write what is in firestore.rules.
 */
const OWNER: Record<string, string> = { meetings: "host_id", meet_requests: "from_id" };
const ownerField = (t: string) => OWNER[t] ?? "owner_id";
/** Firestore refuses undefined values. */
const clean = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

async function rows(q: ReturnType<typeof query>) {
  const s = await getDocs(q);
  return s.docs.map((d) => d.data() as DocumentData);
}
const uniq = (list: DocumentData[], key: string) => [...new Map(list.map((r) => [r[key], r])).values()];
const chunks = <T,>(a: T[], n = 30) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export type FbProfile = { full_name: string | null; username: string | null; avatar_url: string | null };

/** Everything the signed-in person can see: what they own, plus what is addressed to their email. */
export async function fbLoad() {
  const user = await currentFbUser();
  if (!user) return null;
  const db = fbDb()!;
  const uid = user.uid;
  const email = user.email?.toLowerCase() ?? null;
  const col = (t: string) => collection(db, t);
  const mine = (t: string) => rows(query(col(t), where(ownerField(t), "==", uid)));
  const toMe = (t: string, f: string) => (email ? rows(query(col(t), where(f, "==", email))) : Promise.resolve([]));
  const [profileSnap, meetings, invitesMine, invitesToMe, reqMine, reqToMe, itemsMine, itemsToMe, contacts, contactsToMe, groups, members] = await Promise.all([
    getDoc(doc(db, "profiles", uid)),
    mine("meetings"),
    mine("meeting_invites"),
    toMe("meeting_invites", "email"),
    mine("meet_requests"),
    toMe("meet_requests", "to_email"),
    mine("items"),
    toMe("items", "assignee_email"),
    mine("contacts"),
    toMe("contacts", "email"),
    mine("groups"),
    mine("group_members"),
  ]);
  // Meetings I'm invited to, and everyone else invited to them.
  const rooms = [...new Set(invitesToMe.map((i) => i.room as string))].filter((r) => !meetings.some((m) => m.room === r));
  const extraMeetings: DocumentData[] = [];
  const extraInvites: DocumentData[] = [];
  for (const part of chunks(rooms)) {
    extraMeetings.push(...(await rows(query(col("meetings"), where(documentId(), "in", part)))));
    extraInvites.push(...(await rows(query(col("meeting_invites"), where("room", "in", part)))));
  }
  const byNew = (a: DocumentData, b: DocumentData) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""));
  return {
    user: { uid, email: user.email ?? null },
    profile: (profileSnap.exists() ? profileSnap.data() : null) as FbProfile | null,
    tables: {
      meetings: [...meetings, ...extraMeetings].sort(byNew),
      meeting_invites: uniq([...invitesMine, ...invitesToMe, ...extraInvites], "id").sort(byNew),
      meet_requests: uniq([...reqMine, ...reqToMe], "id").sort(byNew),
      items: uniq([...itemsMine, ...itemsToMe], "id").sort(byNew),
      contacts: uniq([...contacts, ...contactsToMe], "id").sort(byNew),
      groups: groups.sort(byNew),
      group_members: members,
    },
  };
}

export async function fbInsert(table: string, key: string, list: Record<string, unknown>[]) {
  const db = fbDb()!;
  const b = writeBatch(db);
  for (const r of list) b.set(doc(db, table, String(r[key])), clean(r));
  await b.commit();
}
export const fbUpdate = (table: string, id: string, patch: Record<string, unknown>) => updateDoc(doc(fbDb()!, table, id), clean(patch));
export const fbRemove = (table: string, id: string) => deleteDoc(doc(fbDb()!, table, id));
export const fbSaveProfile = async (patch: Partial<FbProfile> & Record<string, unknown>) => {
  const u = await currentFbUser();
  if (u) await setDoc(doc(fbDb()!, "profiles", u.uid), clean(patch), { merge: true });
};
/** Someone on Zora, found by their @username. */
export async function fbProfileByUsername(username: string) {
  const r = await rows(query(collection(fbDb()!, "profiles"), where("username", "==", username)));
  return r[0] ? { id: String(r[0].id ?? ""), full_name: (r[0].full_name as string) ?? null } : null;
}
