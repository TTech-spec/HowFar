import "server-only";
import webpush from "web-push";
import { getAdmin } from "@/lib/server/admin";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { fbPushToUser, fbVapidKeys } from "@/lib/server/fb-notify";

type Keys = { publicKey: string; privateKey: string };
let keys: Keys | null = null;

/**
 * The key pair that signs phone alerts. Taken from the environment when set; otherwise made once
 * and kept in the database (app_config), so alerts work without anyone creating keys by hand.
 */
export async function vapidKeys(): Promise<Keys | null> {
  if (isFirebaseConfigured) return fbVapidKeys().catch(() => null);
  if (keys) return keys;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (pub && priv) keys = { publicKey: pub, privateKey: priv };
  else {
    const admin = getAdmin();
    if (!admin) return null;
    const read = async () => {
      const { data } = await admin.from("app_config").select("value").eq("key", "vapid").maybeSingle();
      try {
        const k = data ? (JSON.parse(data.value) as Keys) : null;
        return k?.publicKey && k.privateKey ? k : null;
      } catch {
        return null;
      }
    };
    let k = await read();
    if (!k) {
      // First use: make the pair. If two requests race, the first insert wins and both read it back.
      const { error } = await admin.from("app_config").insert({ key: "vapid", value: JSON.stringify(webpush.generateVAPIDKeys()) });
      if (error && error.code !== "23505") return null; // table missing: run migration 0021
      k = await read();
    }
    if (!k) return null;
    keys = k;
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT?.trim() || "mailto:hello@zora.app", keys.publicKey, keys.privateKey);
  return keys;
}

/** Sends a phone/browser alert to every device the user turned alerts on for. */
export async function pushToUser(userId: string, payload: { title: string; body?: string | null; href?: string | null; tag?: string; kind?: string | null }) {
  if (isFirebaseConfigured) return { sent: await fbPushToUser(userId, { ...payload, kind: payload.kind ?? "" }), skipped: false };
  // A ringing call is only worth showing while it is fresh.
  const ttl = payload.kind === "calling" ? 90 : 3600;
  const admin = getAdmin();
  if (!admin || !(await vapidKeys())) return { sent: 0, skipped: true };
  const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  let sent = 0;
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: ttl, urgency: "high" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("id", s.id); // phone unsubscribed
      }
    })
  );
  return { sent, skipped: false };
}

type Row = { id: string; user_id: string; title: string; body: string | null; href: string | null; kind?: string | null };

/** Marks one notification as sent to the phone. False when another request already took it. */
async function claim(id: string) {
  const admin = getAdmin();
  if (!admin) return false;
  const { data, error } = await admin.from("notifications").update({ pushed_at: new Date().toISOString() }).eq("id", id).is("pushed_at", null).select("id");
  if (error) return true; // column not there yet (migration 0021 not run): send anyway
  return (data ?? []).length > 0;
}

/** Push one notification row, once. */
export async function pushNotification(r: Row) {
  if (!(await claim(r.id))) return { sent: 0, skipped: true };
  return pushToUser(r.user_id, { title: r.title, body: r.body, href: r.href, tag: r.kind === "calling" && r.href ? `call-${r.href}` : r.id, kind: r.kind ?? null });
}

/** Send every recent notification that hasn't reached a phone yet. Safe to call often. */
export async function flushPushes(): Promise<{ sent: number; waiting: number; skipped: boolean; reason?: string }> {
  // Firebase sends each alert the moment it is made (/api/notify), so nothing waits here.
  if (isFirebaseConfigured) return { sent: 0, waiting: 0, skipped: false };
  const admin = getAdmin();
  if (!admin) return { sent: 0, waiting: 0, skipped: true, reason: "SUPABASE_SERVICE_ROLE_KEY is not set for this deployment" };
  if (!(await vapidKeys())) return { sent: 0, waiting: 0, skipped: true, reason: "no alert keys (run migration 0021)" };
  const { data, error } = await admin
    .from("notifications")
    .select("id, user_id, title, body, href, kind")
    .is("pushed_at", null)
    .gte("created_at", new Date(Date.now() - 15 * 60000).toISOString())
    .order("created_at")
    .limit(60);
  if (error) return { sent: 0, waiting: 0, skipped: true, reason: error.message };
  let sent = 0;
  for (const r of (data as Row[]) ?? []) sent += (await pushNotification(r)).sent;
  return { sent, waiting: (data ?? []).length, skipped: false };
}

let savedSite = "";
/** Remember the live site's address in the database, so the database can ask it to send alerts by itself. */
export async function rememberSite(requestUrl: string) {
  if (isFirebaseConfigured) return;
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return;
  const origin = new URL(requestUrl).origin;
  if (origin === savedSite || /localhost|127\.0\.0\.1/.test(origin)) return;
  const admin = getAdmin();
  if (!admin) return;
  const { error } = await admin.from("app_config").upsert({ key: "site_url", value: origin }, { onConflict: "key" });
  if (!error) savedSite = origin;
}
