"use client";
import * as React from "react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { loadTeams } from "@/lib/team";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { fbInsert, fbLoad, fbProfileByUsername, fbRemove, fbUpdate } from "@/lib/firebase/store";

/** Firebase: tell the server what was saved, so it alerts the people it concerns. */
const NOTIFY_TABLES = ["meeting_invites", "meet_requests", "items"];
export async function fbTell(body: Record<string, unknown>) {
  const { fbAuth } = await import("@/lib/firebase/client");
  const token = await fbAuth()?.currentUser?.getIdToken().catch(() => null);
  if (!token) return null;
  return fetch("/api/notify", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(body) })
    .then((r) => r.json() as Promise<{ ok: boolean; rang?: number; sent?: number; reason?: string }>)
    .catch(() => null);
}

/** After a save, ask the server to send any alerts it created to people's phones. */
const nudge = () => {
  if (typeof window !== "undefined") setTimeout(() => void fetch("/api/push/flush", { method: "POST", keepalive: true }).catch(() => {}), 900);
};

/**
 * Data for the redesigned app: meetings, invites, "ask to meet" requests, items, people and groups.
 * With Supabase configured it reads and writes the real tables (supabase/migrations/0016).
 * Without it (local preview), it keeps the same data in this browser so every flow still works.
 */

export type AgendaTopic = { title: string; mins: number; state?: "covered" | "moved" | null };
export type Repeats = "never" | "daily" | "weekly" | "biweekly" | "monthly";
export type Meeting = {
  room: string;
  host_id: string | null;
  title: string;
  scheduled_for: string | null;
  duration_min: number;
  purpose: string | null;
  agenda: AgendaTopic[];
  decisions: string[];
  repeats: Repeats;
  /** Where the call recording is kept (private storage), and how long it is. */
  recording_path?: string | null;
  recording_secs?: number | null;
  /** One-off moves in a series, keyed by the original date (YYYY-MM-DD). */
  overrides: Record<string, string>;
  share_by_link: boolean;
  group_id: string | null;
  cancelled_at: string | null;
  cancel_note: string | null;
  booking_id: string | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
};
export type Invite = { id: string; owner_id: string; room: string; contact_id: string | null; name: string; email: string | null; status: "pending" | "accepted" | "declined"; suggested_for: string | null; responded_at: string | null; created_at: string; only_for?: string | null; note?: string | null };
export type MeetRequest = { id: string; from_id: string; from_name: string; to_contact_id: string | null; to_name: string; to_email: string | null; about: string | null; duration_min: number; options: string[]; status: "pending" | "accepted" | "declined"; picked_for: string | null; room: string | null; created_at: string };
export type Item = { id: string; owner_id: string; room: string | null; meeting_title: string | null; title: string; assignee_name: string | null; assignee_email?: string | null; /** Someone else gave me this (shown on my side). */ given_by?: string | null; /** "Remind me": the day a reminder goes to the phone. */ remind_on?: string | null; due_on: string | null; done_at: string | null; created_at: string };
export type Contact = { id: string; owner_id: string; name: string; email: string | null; phone: string | null; created_at: string; /** Set when the person is on Zora: they were asked, and this is their answer. */ status?: "pending" | "accepted" | "declined" | null; owner_name?: string | null; answered_at?: string | null };
export type Group = { id: string; owner_id: string; name: string; created_at: string };
export type GroupMember = { id: string; owner_id: string; group_id: string; contact_id: string };
/** `id` is the workspace I am working in (mine, or a team's); `self` is always my own account. */
export type Me = { id: string; self: string; role: "owner" | "host" | "helper"; name: string; email: string | null; username: string | null; avatar: string | null };

type Tables = { meetings: Meeting[]; meeting_invites: Invite[]; meet_requests: MeetRequest[]; items: Item[]; contacts: Contact[]; groups: Group[]; group_members: GroupMember[] };
type TableName = keyof Tables;
type State = Tables & { me: Me | null; loading: boolean; demo: boolean; /** People who added me and are waiting for my answer. */ contact_requests: Contact[] };

const TABLES: TableName[] = ["meetings", "meeting_invites", "meet_requests", "items", "contacts", "groups", "group_members"];
const empty: Tables = { meetings: [], meeting_invites: [], meet_requests: [], items: [], contacts: [], groups: [], group_members: [] };
const KEY = (t: TableName) => (t === "meetings" ? "room" : "id");
const DEMO_KEY = "hf-demo-db-v1";

// What the server renders, and what the browser must start from so the two match.
const INITIAL: State = { ...empty, contact_requests: [], me: null, loading: true, demo: !isSupabaseConfigured && !isFirebaseConfigured };
let state: State = INITIAL;
let started = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  emit();
};

/** People added by username are stored as "<username>@zora.user", so nobody sees their real email. */
export const TAG = "@zora.user";
export const tagOf = (username: string) => `${username.toLowerCase()}${TAG}`;
/** What to show under a person's name: their @username, email or phone. */
export const contactLine = (c: { email: string | null; phone?: string | null }) => (c.email?.endsWith(TAG) ? `@${c.email.slice(0, -TAG.length)}` : c.email ?? c.phone ?? null);

export const uid = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
export const newRoom = () => uid().replace(/-/g, "").slice(0, 12);

/* ---------- demo data (this browser only) ---------- */

function at(days: number, hour: number, min = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
}
function seed(): Tables {
  const me = "demo";
  const c = (name: string, email: string | null, phone: string | null = null): Contact => ({ id: uid(), owner_id: me, name, email, phone, created_at: at(-30, 9) });
  const kemi = c("Kemi Eze", "kemi@example.com");
  const amara = c("Amara Obi", "amara@example.com");
  const femi = c("Femi Adeyemi", "femi@example.com");
  const tolu = c("Tolu Bello", "tolu@example.com");
  const daniel = c("Daniel Musa", "daniel@example.com");
  const sade = c("Sade Ade", "sade@example.com");
  const ibrahim = c("Ibrahim Bala", "ibrahim@example.com");
  const ngozi = c("Ngozi Nwosu", null, "+234 803 555 0142");
  const choir: Group = { id: uid(), owner_id: me, name: "Grace Chapel Choir", created_at: at(-40, 9) };
  const brand: Group = { id: uid(), owner_id: me, name: "Brand team", created_at: at(-20, 9) };
  const gm = (g: Group, x: Contact): GroupMember => ({ id: uid(), owner_id: me, group_id: g.id, contact_id: x.id });
  const m = (title: string, when: string, extra: Partial<Meeting> = {}): Meeting => ({ room: newRoom(), host_id: me, title, scheduled_for: when, duration_min: 30, purpose: null, agenda: [], decisions: [], repeats: "never", overrides: {}, share_by_link: true, group_id: null, cancelled_at: null, cancel_note: null, booking_id: null, started_at: null, ended_at: null, created_at: at(-7, 9), ...extra });
  const soon = new Date(Date.now() + 40 * 60000);
  soon.setSeconds(0, 0);
  const launch = m("Launch date", soon.toISOString(), { agenda: [{ title: "Launch date", mins: 30 }] });
  const choirPlan = m("Choir planning", at(1, 18), { repeats: "weekly", group_id: choir.id });
  const hiring = m("Hiring sync", at(6, 9), { repeats: "weekly" });
  const review = m("Brand review", at(-5, 10), {
    started_at: at(-5, 10),
    ended_at: at(-5, 10, 32),
    agenda: [{ title: "Logo shortlist", mins: 10, state: "covered" }, { title: "Pricing tiers", mins: 15, state: "covered" }, { title: "Launch date", mins: 5, state: "moved" }],
    decisions: ["Two tiers, not three", "Go with logo option B"],
  });
  const oneToOne = m("Kemi · one-to-one", at(-4, 14), { started_at: at(-4, 14), ended_at: at(-4, 14, 28) });
  const inv = (mt: Meeting, x: Contact, status: Invite["status"], suggested: string | null = null): Invite => ({ id: uid(), owner_id: me, room: mt.room, contact_id: x.id, name: x.name, email: x.email, status, suggested_for: suggested, responded_at: status === "pending" ? null : at(-2, 12), created_at: at(-6, 9) });
  const item = (title: string, mt: Meeting, assignee: string | null, due: number, done = false): Item => ({ id: uid(), owner_id: me, room: mt.room, meeting_title: mt.title, title, assignee_name: assignee, due_on: at(due, 12).slice(0, 10), done_at: done ? at(-1, 12) : null, created_at: at(-5, 11) });
  return {
    contacts: [kemi, amara, femi, tolu, daniel, sade, ibrahim, ngozi],
    groups: [choir, brand],
    group_members: [gm(choir, ibrahim), gm(choir, ngozi), gm(choir, sade), gm(choir, femi), gm(brand, amara), gm(brand, tolu), gm(brand, kemi), gm(brand, daniel)],
    meetings: [launch, choirPlan, hiring, review, oneToOne],
    meeting_invites: [
      inv(launch, amara, "accepted"), inv(launch, tolu, "accepted"), inv(launch, kemi, "accepted"), inv(launch, daniel, "accepted"), inv(launch, sade, "pending", at(1, 10)),
      inv(choirPlan, ibrahim, "accepted"), inv(choirPlan, ngozi, "pending"), inv(choirPlan, sade, "accepted"), inv(choirPlan, femi, "pending"),
      inv(hiring, daniel, "accepted"), inv(hiring, femi, "accepted"),
      inv(review, amara, "accepted"), inv(review, tolu, "accepted"), inv(review, kemi, "accepted"), inv(review, daniel, "accepted"),
      inv(oneToOne, kemi, "accepted"),
    ],
    meet_requests: [{ id: uid(), from_id: "femi", from_name: "Femi Adeyemi", to_contact_id: null, to_name: "You", to_email: null, about: "Pricing questions before the launch", duration_min: 30, options: [at(1, 16), at(3, 11), at(3, 14)], status: "pending", picked_for: null, room: null, created_at: at(-1, 9) }],
    items: [item("Share the venue shortlist", choirPlan, null, 0), item("Send the pricing deck to Kemi", review, null, -1, true), item("Mobile logo options", review, "Tolu Bello", -1), item("Book the venue", choirPlan, "Amara Obi", 2)],
  };
}
function demoLoad(): Tables {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) return { ...empty, ...(JSON.parse(raw) as Tables) };
  } catch {}
  const s = seed();
  demoSave(s);
  return s;
}
function demoSave(t: Tables) {
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify(t));
  } catch {}
}
const tablesOf = (s: State): Tables => Object.fromEntries(TABLES.map((t) => [t, s[t]])) as Tables;

/* ---------- loading ---------- */

const normMeeting = (m: Partial<Meeting>): Meeting => ({ room: "", host_id: null, title: "Meeting", scheduled_for: null, duration_min: 30, purpose: null, repeats: "never", share_by_link: true, group_id: null, cancelled_at: null, cancel_note: null, booking_id: null, started_at: null, ended_at: null, created_at: new Date().toISOString(), ...m, agenda: Array.isArray(m.agenda) ? m.agenda : [], decisions: Array.isArray(m.decisions) ? m.decisions : [], overrides: m.overrides && typeof m.overrides === "object" ? m.overrides : {} });

let warned = false;
function dbError(what: string, error: { message: string; code?: string }) {
  console.error(`[Zora] ${what} failed`, error);
  const missing = error.code === "42P01" || error.code === "42703" || error.code === "PGRST204" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message);
  if (missing && warned) return;
  if (missing) warned = true;
  toast.error(`Couldn’t ${what}`, { description: missing ? "Run the newest files in supabase/migrations (0016 to 0020) in the Supabase SQL Editor, then reload." : error.message, duration: 12000 });
}

/** Firebase: load what I own and what is addressed to me. Teams come in phase 2. */
async function reloadFirebase() {
  try {
    const got = await fbLoad();
    if (!got) return set({ ...empty, me: null, loading: false, demo: false });
    const { user, profile, tables } = got;
    const email = user.email?.toLowerCase() ?? null;
    const me: Me = { id: user.uid, self: user.uid, role: "owner", name: profile?.full_name || user.email?.split("@")[0] || "You", email: user.email, username: profile?.username ?? null, avatar: profile?.avatar_url ?? null };
    const next = { ...empty, ...(tables as unknown as Tables) };
    next.meetings = (tables.meetings as Partial<Meeting>[]).map(normMeeting);
    const toMe = (e: string | null | undefined) => !!email && e?.toLowerCase() === email;
    const contact_requests = next.contacts.filter((c) => c.owner_id !== user.uid && c.status === "pending" && toMe(c.email));
    next.contacts = next.contacts.filter((c) => c.owner_id === user.uid);
    next.items = next.items.map((i) => (i.owner_id !== user.uid ? { ...i, assignee_name: null, given_by: i.meeting_title || "someone" } : i));
    set({ ...next, contact_requests, me, loading: false, demo: false });
  } catch (e) {
    toast.error("Couldn’t load your meetings", { description: (e as Error).message });
    set({ ...empty, me: null, loading: false, demo: false });
  }
}

export async function reload() {
  if (isFirebaseConfigured) return reloadFirebase();
  if (!isSupabaseConfigured) {
    set({ ...demoLoad(), me: { id: "demo", self: "demo", role: "owner", name: "Joshua Olalekan", email: null, username: "joshua", avatar: null }, loading: false, demo: true });
    return;
  }
  const supabase = getSupabase()!;
  // The session is read from this browser (no network); the database still checks every row.
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return set({ ...empty, me: null, loading: false, demo: false });
  // Profile, teams and every table load at the same time instead of one after another.
  const tablesP = Promise.all(TABLES.map((t) => supabase.from(t).select("*").order("created_at", { ascending: false }).limit(500)));
  const [profileRes, teams] = await Promise.all([supabase.from("profiles").select("full_name, username, avatar_url").eq("id", user.id).maybeSingle(), loadTeams()]);
  const profile = profileRes.data as { full_name: string | null; username: string | null; avatar_url: string | null } | null;
  // Working in a team's workspace? Then everything is read from and saved to that owner.
  let acting: string | null = null;
  try {
    acting = localStorage.getItem("hf-acting");
  } catch {}
  const team = acting ? teams.find((t) => t.owner_id === acting) ?? null : null;
  const owner = team?.owner_id ?? user.id;
  const others = new Set([user.id, ...teams.map((t) => t.owner_id)].filter((id) => id !== owner));
  const email = user.email?.toLowerCase() ?? null;
  const me: Me = { id: owner, self: user.id, role: team?.role ?? "owner", name: profile?.full_name || user.email?.split("@")[0] || "You", email: user.email ?? null, username: profile?.username ?? null, avatar: profile?.avatar_url ?? null };
  const results = await tablesP;
  const next: Tables = { ...empty };
  results.forEach((r, i) => {
    const t = TABLES[i];
    if (r.error) {
      // group_members has no created_at; retry once without the order.
      if (t !== "group_members") dbError(`load ${t.replace("_", " ")}`, r.error);
      return;
    }
    (next[t] as unknown[]) = t === "meetings" ? (r.data as Partial<Meeting>[]).map(normMeeting) : (r.data ?? []);
  });
  if (results[TABLES.indexOf("group_members")].error) {
    const gm = await supabase.from("group_members").select("*");
    if (gm.error) dbError("load group members", gm.error);
    else next.group_members = gm.data as GroupMember[];
  }
  // Keep one workspace on screen at a time: hide what belongs to my other workspaces,
  // except meetings, invites and items that are addressed to me personally.
  // Things addressed to my username read as addressed to me (my email), so every screen treats them alike.
  const tag = profile?.username ? tagOf(profile.username) : null;
  if (tag && user.email) {
    next.meeting_invites = next.meeting_invites.map((i) => (i.email?.toLowerCase() === tag ? { ...i, email: user.email! } : i));
    next.meet_requests = next.meet_requests.map((r) => (r.to_email?.toLowerCase() === tag ? { ...r, to_email: user.email! } : r));
    next.items = next.items.map((i) => (i.assignee_email?.toLowerCase() === tag ? { ...i, assignee_email: user.email! } : i));
  }
  const toMe = (e: string | null | undefined) => !!email && e?.toLowerCase() === email;
  const myRooms = new Set(next.meeting_invites.filter((i) => toMe(i.email)).map((i) => i.room));
  next.meetings = next.meetings.filter((m) => !m.host_id || !others.has(m.host_id) || myRooms.has(m.room));
  next.meeting_invites = next.meeting_invites.filter((i) => !others.has(i.owner_id) || myRooms.has(i.room));
  next.meet_requests = next.meet_requests.filter((r) => !others.has(r.from_id) || toMe(r.to_email));
  // Rows in contacts that belong to someone else are requests: that person added me.
  const contact_requests = next.contacts.filter((c) => c.owner_id !== user.id && !others.has(c.owner_id) && c.owner_id !== owner && c.status === "pending" && (toMe(c.email) || (!!tag && c.email?.toLowerCase() === tag)));
  next.contacts = next.contacts.filter((c) => c.owner_id === owner);
  next.groups = next.groups.filter((g) => !others.has(g.owner_id));
  next.group_members = next.group_members.filter((g) => !others.has(g.owner_id));
  // Items someone else gave me read as mine: no assignee on my side, and a note of who asked.
  next.items = next.items
    .filter((i) => i.owner_id === owner || toMe(i.assignee_email))
    .map((i) => (i.owner_id !== owner ? { ...i, assignee_name: null, given_by: i.meeting_title || "someone" } : i));
  set({ ...next, contact_requests, me, loading: false, demo: false });
}

export function useZora() {
  const snap = React.useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => INITIAL
  );
  React.useEffect(() => {
    if (!started) {
      started = true;
      void reload();
      // Switching workspace (You → Team) swaps everything on screen.
      window.addEventListener("hf-workspace", () => void reload());
    }
  }, []);
  return snap;
}

/* ---------- writes ---------- */

async function insert<T extends TableName>(table: T, rows: Tables[T]) {
  if (!rows.length) return;
  if (state.demo) {
    set({ [table]: [...rows, ...state[table]] } as Partial<State>);
    return demoSave(tablesOf(state));
  }
  if (isFirebaseConfigured) {
    await fbInsert(table, KEY(table), rows as unknown as Record<string, unknown>[]).catch((e: Error) => (dbError("save", e), Promise.reject(e)));
    set({ [table]: [...rows, ...state[table]] } as Partial<State>);
    if (NOTIFY_TABLES.includes(table)) void fbTell({ table, event: "insert", ids: (rows as unknown as Record<string, unknown>[]).map((r) => String(r[KEY(table)])) });
    return;
  }
  const { error } = await getSupabase()!.from(table).insert(rows as unknown as Record<string, unknown>[]);
  if (error) {
    dbError("save", error);
    throw new Error(error.message);
  }
  set({ [table]: [...rows, ...state[table]] } as Partial<State>);
  nudge();
}
async function update<T extends TableName>(table: T, key: string, patch: Partial<Tables[T][number]>) {
  const k = KEY(table);
  const apply = () => set({ [table]: (state[table] as Record<string, unknown>[]).map((r) => (r[k] === key ? { ...r, ...patch } : r)) } as unknown as Partial<State>);
  if (state.demo) {
    apply();
    return demoSave(tablesOf(state));
  }
  if (isFirebaseConfigured) {
    await fbUpdate(table, key, patch as Record<string, unknown>).catch((e: Error) => (dbError("save", e), Promise.reject(e)));
    apply();
    if (table === "meeting_invites" || table === "meet_requests") void fbTell({ table, event: "update", ids: [key] });
    return;
  }
  const { error } = await getSupabase()!.from(table).update(patch as Record<string, unknown>).eq(k, key);
  if (error) {
    dbError("save", error);
    throw new Error(error.message);
  }
  apply();
  nudge();
}
async function remove(table: TableName, key: string) {
  const k = KEY(table);
  const apply = () => set({ [table]: (state[table] as Record<string, unknown>[]).filter((r) => r[k] !== key) } as unknown as Partial<State>);
  if (state.demo) {
    apply();
    return demoSave(tablesOf(state));
  }
  if (isFirebaseConfigured) {
    await fbRemove(table, key).catch((e: Error) => (dbError("delete", e), Promise.reject(e)));
    return apply();
  }
  const { error } = await getSupabase()!.from(table).delete().eq(k, key);
  if (error) {
    dbError("delete", error);
    throw new Error(error.message);
  }
  apply();
}
const now = () => new Date().toISOString();
const meId = () => {
  if (!state.me) throw new Error("Log in first");
  return state.me.id;
};

/** Answer someone who added me. Accepting also puts them in my People. */
export async function answerContact(id: string, accept: boolean) {
  if (isFirebaseConfigured) {
    const c = state.contact_requests.find((x) => x.id === id);
    await fbUpdate("contacts", id, { status: accept ? "accepted" : "declined" });
    if (accept && c && !state.contacts.some((x) => x.owner_id === meId() && x.name === c.name))
      await insert("contacts", [{ id: uid(), owner_id: meId(), name: c.name, email: null, phone: null, created_at: now() }]);
    set({ contact_requests: state.contact_requests.filter((x) => x.id !== id) });
    return void reload();
  }
  const { error } = await getSupabase()!.rpc("answer_contact", { p_id: id, p_accept: accept });
  if (error) {
    dbError("answer the request", error);
    throw new Error(error.message);
  }
  set({ contact_requests: state.contact_requests.filter((c) => c.id !== id) });
  nudge();
  void reload();
}

export type Invitee = { contact_id: string | null; name: string; email: string | null };

/** Find or create a contact from whatever was typed: a name, an email or a phone number. */
export async function ensureContact(text: string): Promise<Contact> {
  const t = text.trim();
  // "@tolu": someone who is already on Zora. Works without knowing their email.
  if (/^@[a-z0-9-]{3,30}$/i.test(t)) {
    const username = t.slice(1).toLowerCase();
    const have = state.contacts.find((c) => c.email === tagOf(username));
    if (have) return have;
    if (state.demo) throw new Error("Usernames work once you’re signed in.");
    const p = isFirebaseConfigured ? await fbProfileByUsername(username) : ((await getSupabase()!.rpc("public_profile", { name: username })).data as { id: string; full_name: string | null }[] | null)?.[0];
    if (!p) throw new Error(`No one on Zora has the username @${username}`);
    if (p.id === state.me?.self) throw new Error("That’s your own username.");
    const row: Contact = { id: uid(), owner_id: meId(), name: p.full_name || username, email: tagOf(username), phone: null, created_at: now() };
    await insert("contacts", [row]);
    set({ contacts: state.contacts.map((c) => (c.id === row.id ? { ...c, status: "pending" } : c)) });
    toast.success(`Request sent to ${row.name.split(" ")[0]}`, { description: "You’ll be told when they accept." });
    return { ...row, status: "pending" };
  }
  const isEmail = /^\S+@\S+\.\S+$/.test(t);
  const isPhone = /^\+?[\d\s()-]{7,}$/.test(t);
  const found = state.contacts.find((c) => (isEmail && c.email?.toLowerCase() === t.toLowerCase()) || (isPhone && c.phone === t) || c.name.toLowerCase() === t.toLowerCase());
  if (found) return found;
  const name = isEmail ? t.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : t;
  const row: Contact = { id: uid(), owner_id: meId(), name, email: isEmail ? t.toLowerCase() : null, phone: isPhone ? t : null, created_at: now() };
  await insert("contacts", [row]);
  // If that email belongs to someone on Zora, the database turned this into a request: show it as waiting.
  if (isEmail && !state.demo && !isFirebaseConfigured) {
    const { data } = await getSupabase()!.from("contacts").select("status").eq("id", row.id).maybeSingle();
    const status = (data as { status?: Contact["status"] } | null)?.status ?? null;
    if (status) {
      set({ contacts: state.contacts.map((c) => (c.id === row.id ? { ...c, status } : c)) });
      if (status === "pending") toast.success(`Request sent to ${row.name.split(" ")[0]}`, { description: "They’re on Zora. You’ll be told when they accept." });
      return { ...row, status };
    }
  }
  return row;
}

export async function createMeeting(input: { title: string; when: Date | null; duration: number; purpose?: string | null; agenda?: AgendaTopic[]; repeats?: Repeats; shareByLink?: boolean; groupId?: string | null; invitees: Invitee[] }) {
  const owner = meId();
  const m = normMeeting({ room: newRoom(), host_id: owner, title: input.title.trim() || "Meeting", scheduled_for: input.when ? input.when.toISOString() : null, duration_min: input.duration, purpose: input.purpose?.trim() || null, agenda: input.agenda ?? [], repeats: input.repeats ?? "never", share_by_link: input.shareByLink ?? true, group_id: input.groupId ?? null });
  await insert("meetings", [m]);
  await insert("meeting_invites", input.invitees.map((p) => ({ id: uid(), owner_id: owner, room: m.room, contact_id: p.contact_id, name: p.name, email: p.email, status: "pending" as const, suggested_for: null, responded_at: null, created_at: now() })));
  return m;
}
export async function updateMeeting(room: string, patch: Partial<Meeting>) {
  const m = state.meetings.find((x) => x.room === room);
  const keys = Object.keys(patch);
  // Invited people can fix the recap (decisions and which topics were covered) but nothing else.
  if (!state.demo && !isFirebaseConfigured && m && m.host_id !== state.me?.id && keys.length > 0 && keys.every((k) => k === "decisions" || k === "agenda")) {
    const { error } = await getSupabase()!.rpc("save_recap", { p_room: room, p_decisions: patch.decisions ?? null, p_agenda: patch.agenda ?? null });
    if (error) {
      dbError("save the recap", error);
      throw new Error(error.message);
    }
    set({ meetings: state.meetings.map((x) => (x.room === room ? { ...x, ...patch } : x)) });
    nudge();
    return;
  }
  return update("meetings", room, patch);
}
/** Moving a meeting keeps everyone's answer and clears any "how about…" suggestions. */
export async function moveMeeting(room: string, when: Date) {
  await update("meetings", room, { scheduled_for: when.toISOString() });
  await Promise.all(state.meeting_invites.filter((i) => i.room === room && i.suggested_for).map((i) => update("meeting_invites", i.id, { suggested_for: null })));
}
export const cancelMeeting = (room: string, note: string) => update("meetings", room, { cancelled_at: now(), cancel_note: note.trim() || null });
export const answerInvite = (id: string, status: "accepted" | "declined", onlyFor?: Date | null) => update("meeting_invites", id, { status, suggested_for: null, responded_at: now(), only_for: onlyFor ? onlyFor.toISOString() : null });
/** Flow 5: after a reschedule everyone is asked again. */
export async function askAgain(room: string) {
  await Promise.all(state.meeting_invites.filter((i) => i.room === room && i.status !== "pending").map((i) => update("meeting_invites", i.id, { status: "pending", responded_at: null })));
}
/** Move just one date of a series; every other date stays where it was. */
export async function moveOneDate(m: Meeting, occurrence: number, when: Date) {
  await update("meetings", m.room, { overrides: { ...m.overrides, [dateKey(occurrence)]: when.toISOString() } });
}
/** Skip one date of a series but stay in it. */
export const skipDate = (id: string, date: Date) => update("meeting_invites", id, { status: "declined", only_for: date.toISOString(), responded_at: now() });
export const sendNote = (id: string, note: string | null) => update("meeting_invites", id, { note });
export const suggestTime = (id: string, when: Date) => update("meeting_invites", id, { suggested_for: when.toISOString(), responded_at: now() });
export const dismissSuggestion = (id: string) => update("meeting_invites", id, { suggested_for: null });
export async function addInvitees(room: string, people: Invitee[]) {
  const owner = meId();
  const have = new Set(state.meeting_invites.filter((i) => i.room === room).map((i) => i.contact_id ?? i.name));
  await insert("meeting_invites", people.filter((p) => !have.has(p.contact_id ?? p.name)).map((p) => ({ id: uid(), owner_id: owner, room, contact_id: p.contact_id, name: p.name, email: p.email, status: "pending" as const, suggested_for: null, responded_at: null, created_at: now() })));
}
export const removeInvite = (id: string) => remove("meeting_invites", id);

export async function createRequest(input: { to: Contact; about: string; duration: number; options: Date[] }) {
  const row: MeetRequest = { id: uid(), from_id: meId(), from_name: state.me!.name, to_contact_id: input.to.id, to_name: input.to.name, to_email: input.to.email, about: input.about.trim() || null, duration_min: input.duration, options: input.options.map((d) => d.toISOString()), status: "pending", picked_for: null, room: null, created_at: now() };
  await insert("meet_requests", [row]);
  return row;
}
/** Accepting a request books the meeting on the asker's side when they next open the app (see settleRequests). */
export const answerRequest = (id: string, picked: Date | null) => update("meet_requests", id, picked ? { status: "accepted", picked_for: picked.toISOString() } : { status: "declined" });

/** Requests I sent that were accepted but have no meeting yet: create it. */
export async function settleRequests() {
  if (!state.me) return;
  for (const r of state.meet_requests.filter((x) => x.from_id === state.me!.id && x.status === "accepted" && !x.room && x.picked_for)) {
    try {
      const m = await createMeeting({ title: `${r.to_name.split(" ")[0]} · one-to-one`, when: new Date(r.picked_for!), duration: r.duration_min, purpose: r.about, invitees: [{ contact_id: r.to_contact_id, name: r.to_name, email: r.to_email }] });
      const inv = state.meeting_invites.find((i) => i.room === m.room);
      if (inv) await update("meeting_invites", inv.id, { status: "accepted", responded_at: now() });
      await update("meet_requests", r.id, { room: m.room });
    } catch {}
  }
}

export async function addItem(input: { title: string; room?: string | null; meetingTitle?: string | null; assignee?: string | null; due?: string | null }) {
  const person = input.assignee ? state.contacts.find((c) => c.name.toLowerCase() === input.assignee!.toLowerCase()) ?? state.meeting_invites.find((i) => i.name.toLowerCase() === input.assignee!.toLowerCase()) : null;
  const row: Item = { id: uid(), owner_id: meId(), room: input.room ?? null, meeting_title: input.meetingTitle ?? null, title: input.title.trim(), assignee_name: input.assignee ?? null, assignee_email: person?.email?.toLowerCase() ?? null, due_on: input.due ?? null, done_at: null, created_at: now() };
  await insert("items", [row]);
  return row;
}
export const toggleItem = (item: Item) => update("items", item.id, { done_at: item.done_at ? null : now() });
export const deleteItem = (id: string) => remove("items", id);
export const updateItem = (id: string, patch: Partial<Item>) => {
  if ("assignee_name" in patch) {
    const n = patch.assignee_name?.toLowerCase();
    patch = { ...patch, assignee_email: (n && state.contacts.find((c) => c.name.toLowerCase() === n)?.email?.toLowerCase()) || null };
  }
  return update("items", id, patch);
};

export async function createGroup(name: string, contactIds: string[]) {
  const owner = meId();
  const g: Group = { id: uid(), owner_id: owner, name: name.trim(), created_at: now() };
  await insert("groups", [g]);
  await insert("group_members", contactIds.map((c) => ({ id: uid(), owner_id: owner, group_id: g.id, contact_id: c })));
  return g;
}
export const updateContact = (id: string, patch: Partial<Pick<Contact, "name" | "phone">>) => update("contacts", id, patch);
export const removeContact = (id: string) => remove("contacts", id);
export const removeFromGroup = (memberId: string) => remove("group_members", memberId);
export async function addToGroup(groupId: string, contactIds: string[]) {
  const owner = meId();
  const have = new Set(state.group_members.filter((m) => m.group_id === groupId).map((m) => m.contact_id));
  await insert("group_members", contactIds.filter((c) => !have.has(c)).map((c) => ({ id: uid(), owner_id: owner, group_id: groupId, contact_id: c })));
}
export const renameGroup = (id: string, name: string) => update("groups", id, { name: name.trim() });
export const deleteGroup = (id: string) => remove("groups", id);

/* ---------- helpers shared by the screens ---------- */

const STEP: Record<Repeats, number> = { never: 0, daily: 1, weekly: 7, biweekly: 14, monthly: 30 };
export const dateKey = (t: number | Date) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
/** The series date (before any one-off move) that is next up. */
export function nextOccurrence(m: Meeting, from = Date.now()): number | null {
  if (!m.scheduled_for) return null;
  const len = m.duration_min * 60000;
  const d = new Date(m.scheduled_for);
  const actual = () => Date.parse(m.overrides?.[dateKey(d)] ?? d.toISOString());
  if (m.repeats === "never") return d.getTime();
  for (let i = 0; i < 400 && actual() + len <= from; i++) {
    if (m.repeats === "monthly") d.setMonth(d.getMonth() + 1);
    else d.setDate(d.getDate() + STEP[m.repeats]);
  }
  return d.getTime();
}
/** When a meeting next happens: repeating meetings roll forward, and a one-off move wins for its date. */
export function nextStart(m: Meeting, from = Date.now()): number | null {
  const occ = nextOccurrence(m, from);
  if (occ === null) return null;
  const moved = m.overrides?.[dateKey(occ)];
  return moved ? Date.parse(moved) : occ;
}
export const isPast = (m: Meeting, from = Date.now()) => !!m.ended_at || (m.repeats === "never" && !!m.scheduled_for && Date.parse(m.scheduled_for) + m.duration_min * 60000 < from);
export const repeatLabel = (m: Meeting) => {
  if (m.repeats === "never" || !m.scheduled_for) return "";
  if (m.repeats === "daily") return "every day";
  if (m.repeats === "monthly") return "every month";
  const day = new Date(m.scheduled_for).toLocaleDateString(undefined, { weekday: "long" });
  return m.repeats === "biweekly" ? `every other ${day}` : `every ${day}`;
};
/**
 * Is this person in for the date that's next?
 * "Just this week" accepts only count for their date; "Skip this one" only takes them out of that date.
 */
export const isIn = (i: Invite, start: number | null) => {
  const sameDate = !!i.only_for && start !== null && Math.abs(Date.parse(i.only_for) - start) < 12 * 3600000;
  if (i.status === "accepted") return !i.only_for || sameDate;
  if (i.status === "declined") return !!i.only_for && !sameDate; // skipped another date, still in the series
  return false;
};
const part = (t: number | string | Date, o: Intl.DateTimeFormatOptions) => new Date(t).toLocaleDateString(undefined, o);
/** "Tue 25" */
export const fmtDay = (t: number | string | Date) => `${part(t, { weekday: "short" })} ${new Date(t).getDate()}`;
/** "10:00" */
export const fmtTime = (t: number | string | Date) => new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });
/** "Tue 25 Nov" */
export const fmtDate = (t: number | string | Date) => `${fmtDay(t)} ${part(t, { month: "short" })}`;
/** "Tue 25 Nov, 10:00" */
export const fmtDayTime = (t: number | string | Date) => `${fmtDate(t)}, ${fmtTime(t)}`;
export const first = (name: string) => name.split(" ")[0];

/** A short plain-text picture of your workspace, so the assistant can answer "what's next?" or "what do I owe?". */
export function describeForAI(z: { me: Me | null; meetings: Meeting[]; meeting_invites: Invite[]; meet_requests: MeetRequest[]; items: Item[]; contacts: Contact[]; groups: Group[]; group_members: GroupMember[] }) {
  if (!z.me) return "The user is not signed in.";
  const now = Date.now();
  const live = z.meetings.filter((m) => !m.cancelled_at);
  const upcoming = live.filter((m) => !isPast(m, now)).map((m) => ({ m, start: nextStart(m, now) })).sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity)).slice(0, 8);
  const past = live.filter((m) => isPast(m, now)).sort((a, b) => Date.parse(b.scheduled_for ?? b.created_at) - Date.parse(a.scheduled_for ?? a.created_at)).slice(0, 4);
  const who = (room: string) => z.meeting_invites.filter((i) => i.room === room);
  const lines = [
    `Name: ${z.me.name}. Now: ${fmtDayTime(now)}.`,
    `Upcoming meetings (${upcoming.length}): ` + (upcoming.map(({ m, start }) => `${m.title}, ${start ? fmtDayTime(start) : "open link"}${m.repeats !== "never" ? `, ${repeatLabel(m)}` : ""}, ${who(m.room).filter((i) => isIn(i, start)).length} of ${who(m.room).length} coming${m.agenda.length ? `, agenda: ${m.agenda.map((a) => a.title).join(" / ")}` : ""}`).join("; ") || "none") + ".",
    `Recent meetings: ` + (past.map((m) => `${m.title} on ${fmtDay(m.scheduled_for ?? m.created_at)}${m.decisions.length ? `, decided: ${m.decisions.join(" / ")}` : ""}`).join("; ") || "none") + ".",
    `Waiting on the user: ` + ([...z.meet_requests.filter((r) => r.status === "pending" && r.from_id !== z.me!.id).map((r) => `${r.from_name} wants to meet${r.about ? ` about ${r.about}` : ""}`), ...z.meeting_invites.filter((i) => i.suggested_for && i.owner_id === z.me!.id).map((i) => `${i.name} wants to move ${z.meetings.find((m) => m.room === i.room)?.title ?? "a meeting"} to ${fmtDayTime(i.suggested_for!)}`)].join("; ") || "nothing") + ".",
    `The user's open items: ` + (z.items.filter((i) => !i.assignee_name && !i.done_at).map((i) => `${i.title}${i.due_on ? ` (due ${i.due_on})` : ""}${i.meeting_title ? ` from ${i.meeting_title}` : ""}`).join("; ") || "none") + ".",
    `Waiting on others: ` + (z.items.filter((i) => i.assignee_name && !i.done_at).map((i) => `${i.assignee_name}: ${i.title}${i.due_on ? ` (due ${i.due_on})` : ""}`).join("; ") || "none") + ".",
    `People (${z.contacts.length}): ${z.contacts.slice(0, 25).map((c) => c.name).join(", ") || "none"}.`,
    `Groups: ${z.groups.map((g) => `${g.name} (${z.group_members.filter((m) => m.group_id === g.id).length})`).join(", ") || "none"}.`,
  ];
  return lines.join("\n").slice(0, 3900);
}
