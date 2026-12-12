"use client";
import * as React from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { fbAuth, fbDb } from "@/lib/firebase/client";
import { collection, doc, getDoc, onSnapshot, query, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { first, fmtDay, fmtTime, nextStart, reload as reloadZora, useZora } from "@/lib/zora";

export type Notif = { id: string; kind: "booked" | "cancelled" | "joined" | "message" | "starting" | "request" | "invite" | "reply" | "moved" | "calling" | "item"; title: string; body: string | null; href: string | null; read_at: string | null; created_at: string; live?: boolean };
export type NotifPrefs = { bookings: boolean; meetings: boolean; starting: boolean; joins: boolean };
const DEFAULT_PREFS: NotifPrefs = { bookings: true, meetings: true, starting: true, joins: false };

/**
 * The signed-in person's notifications: stored ones (bookings, cancellations, joins,
 * messages) plus live "starts soon" items worked out from their next 15 minutes.
 * Updates instantly via Supabase Realtime, and every minute as a fallback.
 */
const LIVE = isSupabaseConfigured || isFirebaseConfigured;

export function useNotifications() {
  const { user } = useSession();
  const [rows, setRows] = React.useState<Notif[]>([]);
  const [soon, setSoon] = React.useState<Notif[]>([]);
  const [prefs, setPrefsState] = React.useState<NotifPrefs>(DEFAULT_PREFS);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    if (isFirebaseConfigured) {
      // Stored notifications arrive through the listener below; here only prefs and "starts soon".
      if (!user) return setLoading(false);
      const p = await getDoc(doc(fbDb()!, "profiles", user.id)).catch(() => null);
      const np = p?.data()?.notify_prefs as Partial<NotifPrefs> | undefined;
      if (np) setPrefsState({ ...DEFAULT_PREFS, ...np });
      return setLoading(false);
    }
    const supabase = getSupabase();
    if (!supabase || !user) return setLoading(false);
    const now = Date.now();
    const from = new Date(now - 10 * 60e3).toISOString();
    const to = new Date(now + 15 * 60e3).toISOString();
    const [n, b, m, p] = await Promise.all([
      supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
      supabase.from("bookings").select("id, invitee_name, start_at, event_types(title)").eq("host_id", user.id).eq("status", "confirmed").gte("start_at", from).lte("start_at", to),
      supabase.from("meetings").select("*").eq("host_id", user.id).gte("scheduled_for", from).lte("scheduled_for", to),
      supabase.from("profiles").select("notify_prefs").eq("id", user.id).maybeSingle(),
    ]);
    if (!n.error) setRows((n.data as Notif[]) ?? []);
    const mins = (iso: string) => Math.round((Date.parse(iso) - now) / 60e3);
    const label = (iso: string) => (mins(iso) <= 0 ? "is starting now" : `starts in ${mins(iso)} min`);
    const items: Notif[] = [
      ...((b.data ?? []) as { id: string; invitee_name: string; start_at: string; event_types: { title: string } | { title: string }[] | null }[]).map((x) => {
        const et = Array.isArray(x.event_types) ? x.event_types[0] : x.event_types;
        return { id: `soon-${x.id}`, kind: "starting" as const, title: `${et?.title ?? "Meeting"} with ${x.invitee_name} ${label(x.start_at)}`, body: null, href: `/room/${x.id}`, read_at: null, created_at: x.start_at, live: true };
      }),
      ...((m.data ?? []) as { room: string; title: string; scheduled_for: string; ended_at: string | null }[])
        .filter((x) => !x.ended_at)
        .map((x) => ({ id: `soon-${x.room}`, kind: "starting" as const, title: `${x.title} ${label(x.scheduled_for)}`, body: null, href: `/room/${x.room}`, read_at: null, created_at: x.scheduled_for, live: true })),
    ];
    setSoon(items);
    const np = (p.data as { notify_prefs?: Partial<NotifPrefs> } | null)?.notify_prefs;
    if (np) setPrefsState({ ...DEFAULT_PREFS, ...np });
    setLoading(false);
  }, [user]);

  React.useEffect(() => {
    load();
    const t = setInterval(load, 60e3);
    const supabase = getSupabase();
    let channel: ReturnType<NonNullable<typeof supabase>["channel"]> | null = null;
    let unsub: (() => void) | null = null;
    if (isFirebaseConfigured && user) {
      let firstSnap = true;
      unsub = onSnapshot(
        query(collection(fbDb()!, "notifications"), where("user_id", "==", user.id)),
        (snap) => {
          const all = snap.docs.map((d) => ({ ...(d.data() as Omit<Notif, "id">), id: d.id })).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
          setRows(all.slice(0, 50));
          if (!firstSnap) {
            const added = snap.docChanges().filter((c) => c.type === "added").map((c) => ({ ...(c.doc.data() as Omit<Notif, "id">), id: c.doc.id }));
            for (const n of added) if (n.kind === "calling") window.dispatchEvent(new CustomEvent("zora:calling", { detail: n }));
            if (added.length) void reloadZora();
          }
          firstSnap = false;
        },
        () => {}
      );
    } else if (supabase && user) {
      try {
        channel = supabase
          .channel(`notifications-${user.id}`)
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, (payload) => {
            setRows((r) => [payload.new as Notif, ...r.filter((x) => x.id !== (payload.new as Notif).id)]);
            // A call just started: ring inside the app too.
            if ((payload.new as Notif).kind === "calling") window.dispatchEvent(new CustomEvent("zora:calling", { detail: payload.new }));
            // Something changed for me (an invite, a reply, a move): refresh what the screens show.
            void reloadZora();
          })
          .subscribe();
      } catch {}
    }
    return () => {
      clearInterval(t);
      if (channel) supabase?.removeChannel(channel);
      unsub?.();
    };
  }, [load, user]);

  // Preview mode (no database): work the notifications out from what is on your screens,
  // so this page still shows real things to act on. "Read" is remembered in this browser.
  const z = useZora();
  const [demoRead, setDemoRead] = React.useState<string[]>([]);
  React.useEffect(() => {
    try {
      setDemoRead(JSON.parse(localStorage.getItem("hf-demo-read") || "[]"));
    } catch {}
  }, []);
  const demo = React.useMemo<Notif[]>(() => {
    if (LIVE || !z.me) return [];
    const now = Date.now();
    const at = (iso: string) => iso;
    const list: Notif[] = [
      ...z.meetings
        .filter((m) => !m.cancelled_at && !m.ended_at && m.scheduled_for)
        .map((m) => ({ m, start: nextStart(m, now) }))
        .filter((x) => x.start !== null && x.start - now < 15 * 60e3 && x.start - now > -10 * 60e3)
        .map((x) => ({ id: `soon-${x.m.room}`, kind: "starting" as const, title: `${x.m.title} ${x.start! <= now ? "is starting now" : `starts in ${Math.round((x.start! - now) / 60e3)} min`}`, body: null, href: `/room/${x.m.room}`, read_at: null, created_at: new Date(x.start!).toISOString(), live: true })),
      ...z.meet_requests.filter((r) => r.status === "pending" && r.from_id !== z.me!.id).map((r) => ({ id: `d-req-${r.id}`, kind: "request" as const, title: `${first(r.from_name)} wants to meet`, body: r.about, href: `/requests/${r.id}`, read_at: null, created_at: at(r.created_at) })),
      ...z.meet_requests.filter((r) => r.status !== "pending" && r.from_id === z.me!.id).map((r) => ({ id: `d-ans-${r.id}`, kind: "reply" as const, title: `${first(r.to_name)} ${r.status === "accepted" ? "picked a time" : "can’t meet"}`, body: r.picked_for ? `${fmtDay(r.picked_for)} · ${fmtTime(r.picked_for)}` : null, href: `/requests/${r.id}`, read_at: null, created_at: at(r.created_at) })),
      ...z.meeting_invites.filter((i) => i.suggested_for && i.owner_id === z.me!.id).map((i) => ({ id: `d-sug-${i.id}`, kind: "reply" as const, title: `${first(i.name)} wants to move ${z.meetings.find((m) => m.room === i.room)?.title ?? "a meeting"}`, body: `Suggests ${fmtDay(i.suggested_for!)} · ${fmtTime(i.suggested_for!)}`, href: `/meetings/${i.room}`, read_at: null, created_at: at(i.responded_at ?? i.created_at) })),
      ...z.meeting_invites.filter((i) => i.status === "accepted" && i.owner_id === z.me!.id && i.responded_at).slice(0, 6).map((i) => ({ id: `d-acc-${i.id}`, kind: "reply" as const, title: `${first(i.name)} is coming to ${z.meetings.find((m) => m.room === i.room)?.title ?? "a meeting"}`, body: null, href: `/meetings/${i.room}`, read_at: null, created_at: at(i.responded_at!) })),
    ];
    return list.map((n) => (n.live || !demoRead.includes(n.id) ? n : { ...n, read_at: n.created_at })).sort((a, b) => Number(!!b.live) - Number(!!a.live) || Date.parse(b.created_at) - Date.parse(a.created_at));
  }, [z.me, z.meetings, z.meet_requests, z.meeting_invites, demoRead]);
  const saveDemoRead = (ids: string[]) => {
    setDemoRead(ids);
    try {
      localStorage.setItem("hf-demo-read", JSON.stringify(ids));
    } catch {}
  };

  // Firebase: work "starts soon" out from the meetings already loaded.
  const fbSoon = React.useMemo<Notif[]>(() => {
    if (!isFirebaseConfigured || !z.me) return [];
    const now = Date.now();
    return z.meetings
      .filter((m) => !m.cancelled_at && !m.ended_at && m.scheduled_for)
      .map((m) => ({ m, start: nextStart(m, now) }))
      .filter((x) => x.start !== null && x.start - now < 15 * 60e3 && x.start - now > -10 * 60e3)
      .map((x) => ({ id: `soon-${x.m.room}`, kind: "starting" as const, title: `${x.m.title} ${x.start! <= now ? "is starting now" : `starts in ${Math.round((x.start! - now) / 60e3)} min`}`, body: null, href: `/room/${x.m.room}`, read_at: null, created_at: new Date(x.start!).toISOString(), live: true }));
  }, [z.me, z.meetings]);
  const items = React.useMemo(() => (isFirebaseConfigured ? [...fbSoon, ...rows] : isSupabaseConfigured ? [...soon, ...rows] : demo), [fbSoon, soon, rows, demo]);
  const unread = items.filter((x) => !x.read_at).length;

  async function markRead(id: string) {
    if (id.startsWith("soon-")) return;
    if (id.startsWith("d-")) return saveDemoRead([...new Set([...demoRead, id])]);
    setRows((r) => r.map((x) => (x.id === id && !x.read_at ? { ...x, read_at: new Date().toISOString() } : x)));
    if (isFirebaseConfigured) return void updateDoc(doc(fbDb()!, "notifications", id), { read_at: new Date().toISOString() }).catch(() => {});
    await getSupabase()?.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).is("read_at", null);
  }
  async function markAllRead() {
    if (!LIVE) return saveDemoRead(demo.map((n) => n.id));
    if (!user) return;
    const at = new Date().toISOString();
    const unreadIds = rows.filter((x) => !x.read_at).map((x) => x.id);
    setRows((r) => r.map((x) => (x.read_at ? x : { ...x, read_at: at })));
    if (isFirebaseConfigured) {
      const b = writeBatch(fbDb()!);
      unreadIds.forEach((id) => b.update(doc(fbDb()!, "notifications", id), { read_at: at }));
      return void b.commit().catch(() => {});
    }
    await getSupabase()?.from("notifications").update({ read_at: at }).eq("user_id", user.id).is("read_at", null);
  }
  async function setPrefs(next: NotifPrefs) {
    setPrefsState(next);
    if (user && isFirebaseConfigured) return void setDoc(doc(fbDb()!, "profiles", user.id), { notify_prefs: next }, { merge: true }).catch(() => {});
    if (user) await getSupabase()?.from("profiles").update({ notify_prefs: next }).eq("id", user.id);
  }
  return { items, unread, loading: LIVE ? loading : z.loading, prefs, setPrefs, markRead, markAllRead, signedIn: !!user, userId: user?.id ?? null, reload: load };
}

/* ---------- Phone alerts (web push) ---------- */

let pushKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
let keyAsked: Promise<string> | null = null;
/** The server's public alert key (from the environment, or made by the server on first use). */
export function loadPushKey(): Promise<string> {
  if (pushKey) return Promise.resolve(pushKey);
  keyAsked ??= fetch("/api/push/key")
    .then((r) => r.json())
    .then((j: { key?: string | null }) => (pushKey = j.key ?? ""))
    .catch(() => ((keyAsked = null), ""));
  return keyAsked;
}

/** Can this browser show alerts at all? (On iPhone only after Zora is added to the home screen.) */
export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** Ask the server to send any waiting alerts to people's phones now. */
let flushTimer: ReturnType<typeof setTimeout> | undefined;
export function flushPushes(delay = 900) {
  if (typeof window === "undefined" || !isSupabaseConfigured) return; // Firebase alerts go out as they are made
  clearTimeout(flushTimer);
  flushTimer = setTimeout(() => void fetch("/api/push/flush", { method: "POST", keepalive: true }).catch(() => {}), delay);
}

function urlB64(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export async function pushState(): Promise<"on" | "off" | "blocked" | "unsupported"> {
  if (!pushSupported() || !(await loadPushKey())) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

/** Asks permission, subscribes this device and saves it for the signed-in user. */
export async function turnOnPush(userId: string) {
  if (!pushSupported()) throw new Error("This browser can’t show alerts. On iPhone, add Zora to your home screen first (Share, then Add to Home Screen).");
  if (!(await loadPushKey())) throw new Error("Alerts aren’t switched on for this site yet.");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Alerts are blocked. Allow notifications for Zora in your browser settings.");
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(pushKey) }));
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  if (isFirebaseConfigured) {
    const token = await fbAuth()?.currentUser?.getIdToken();
    const r = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth }) });
    if (!r.ok) throw new Error("Couldn’t save alerts for this device. Sign in again and retry.");
    return;
  }
  const { error } = await getSupabase()!.from("push_subscriptions").upsert({ user_id: userId, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth }, { onConflict: "endpoint" });
  if (error) throw new Error(error.message);
}

export async function turnOffPush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  if (isFirebaseConfigured) {
    const token = await fbAuth()?.currentUser?.getIdToken().catch(() => "");
    await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
  } else await getSupabase()?.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}

export function timeAgo(iso: string) {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 0) return "soon";
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 172800) return "Yesterday";
  return new Date(iso).toLocaleDateString(undefined, { weekday: "short" });
}
