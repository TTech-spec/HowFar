"use client";
import * as React from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/data";

export type Notif = { id: string; kind: "booked" | "cancelled" | "joined" | "message" | "starting" | "request"; title: string; body: string | null; href: string | null; read_at: string | null; created_at: string; live?: boolean };
export type NotifPrefs = { bookings: boolean; starting: boolean; joins: boolean };
const DEFAULT_PREFS: NotifPrefs = { bookings: true, starting: true, joins: false };

/**
 * The signed-in person's notifications: stored ones (bookings, cancellations, joins,
 * messages) plus live "starts soon" items worked out from their next 15 minutes.
 * Updates instantly via Supabase Realtime, and every minute as a fallback.
 */
export function useNotifications() {
  const { user } = useSession();
  const [rows, setRows] = React.useState<Notif[]>([]);
  const [soon, setSoon] = React.useState<Notif[]>([]);
  const [prefs, setPrefsState] = React.useState<NotifPrefs>(DEFAULT_PREFS);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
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
    if (supabase && user) {
      try {
        channel = supabase
          .channel(`notifications-${user.id}`)
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, (payload) => {
            setRows((r) => [payload.new as Notif, ...r.filter((x) => x.id !== (payload.new as Notif).id)]);
          })
          .subscribe();
      } catch {}
    }
    return () => {
      clearInterval(t);
      if (channel) supabase?.removeChannel(channel);
    };
  }, [load, user]);

  const items = React.useMemo(() => [...soon, ...rows], [soon, rows]);
  const unread = items.filter((x) => !x.read_at && !x.live).length + soon.length;

  async function markRead(id: string) {
    if (id.startsWith("soon-")) return;
    setRows((r) => r.map((x) => (x.id === id && !x.read_at ? { ...x, read_at: new Date().toISOString() } : x)));
    await getSupabase()?.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).is("read_at", null);
  }
  async function markAllRead() {
    if (!user) return;
    const at = new Date().toISOString();
    setRows((r) => r.map((x) => (x.read_at ? x : { ...x, read_at: at })));
    await getSupabase()?.from("notifications").update({ read_at: at }).eq("user_id", user.id).is("read_at", null);
  }
  async function setPrefs(next: NotifPrefs) {
    setPrefsState(next);
    if (user) await getSupabase()?.from("profiles").update({ notify_prefs: next }).eq("id", user.id);
  }
  return { items, unread, loading, prefs, setPrefs, markRead, markAllRead, signedIn: !!user, userId: user?.id ?? null, reload: load };
}

/* ---------- Phone alerts (web push) ---------- */

export const pushKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!pushKey;
}

function urlB64(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export async function pushState(): Promise<"on" | "off" | "blocked" | "unsupported"> {
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

/** Asks permission, subscribes this device and saves it for the signed-in user. */
export async function turnOnPush(userId: string) {
  if (!pushSupported()) throw new Error("This browser can’t show alerts. On iPhone, install HowFar to your home screen first.");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Alerts are blocked. Allow notifications for HowFar in your browser settings.");
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(pushKey) }));
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  const { error } = await getSupabase()!.from("push_subscriptions").upsert({ user_id: userId, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth }, { onConflict: "endpoint" });
  if (error) throw new Error(error.message);
}

export async function turnOffPush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await getSupabase()?.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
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
