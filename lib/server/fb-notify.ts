import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import webpush from "web-push";
import { adminAuth, adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { SESSION_COOKIE } from "@/lib/firebase/config";

/**
 * Notifications and phone alerts on Firebase. A notification is a doc in `notifications`
 * (user_id, kind, title, body, href, read_at, created_at); it shows in the bell straight away
 * (the app listens to it) and is pushed to every device in `push_subscriptions` for that person.
 */

export type Note = { kind: string; title: string; body?: string | null; href?: string | null };
type Keys = { publicKey: string; privateKey: string };
let keys: Keys | null = null;

/** Who is calling: the Firebase ID token (Authorization: Bearer) or the session cookie. */
export async function fbCaller(request: Request): Promise<{ uid: string; email: string | null; name: string | null } | null> {
  if (!isFirebaseAdminConfigured) return null;
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  try {
    const t = bearer ? await adminAuth().verifyIdToken(bearer) : await adminAuth().verifySessionCookie((await cookies()).get(SESSION_COOKIE)?.value ?? "");
    const prof = (await adminDb().collection("profiles").doc(t.uid).get()).data() as { full_name?: string } | undefined;
    return { uid: t.uid, email: t.email?.toLowerCase() ?? null, name: prof?.full_name || (t.name as string | undefined) || t.email?.split("@")[0] || null };
  } catch {
    return null;
  }
}

export async function fbVapidKeys(): Promise<Keys | null> {
  if (keys) return keys;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (pub && priv) keys = { publicKey: pub, privateKey: priv };
  else {
    if (!isFirebaseAdminConfigured) return null;
    const ref = adminDb().collection("app_config").doc("vapid");
    // Made once and kept, so alerts work without anyone creating keys by hand.
    keys = await adminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const k = snap.data() as Keys | undefined;
      if (k?.publicKey && k.privateKey) return k;
      const fresh = webpush.generateVAPIDKeys();
      tx.set(ref, fresh);
      return fresh;
    });
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT?.trim() || "mailto:hello@zora.app", keys!.publicKey, keys!.privateKey);
  return keys;
}

const subId = (endpoint: string) => createHash("sha256").update(endpoint).digest("hex").slice(0, 40);

export async function fbSaveSubscription(uid: string, sub: { endpoint: string; p256dh: string; auth: string }) {
  await adminDb().collection("push_subscriptions").doc(subId(sub.endpoint)).set({ user_id: uid, ...sub, created_at: new Date().toISOString() });
}
export async function fbDropSubscription(uid: string, endpoint: string) {
  const ref = adminDb().collection("push_subscriptions").doc(subId(endpoint));
  const s = await ref.get();
  if (s.exists && s.data()?.user_id === uid) await ref.delete();
}

/** Sends a phone/browser alert to every device the person turned alerts on for. */
export async function fbPushToUser(uid: string, payload: Note & { tag?: string }) {
  if (!(await fbVapidKeys())) return 0;
  const subs = await adminDb().collection("push_subscriptions").where("user_id", "==", uid).get();
  const ttl = payload.kind === "calling" ? 90 : 3600;
  let sent = 0;
  await Promise.all(
    subs.docs.map(async (d) => {
      const s = d.data() as { endpoint: string; p256dh: string; auth: string };
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: ttl, urgency: "high" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await d.ref.delete(); // that phone unsubscribed
      }
    })
  );
  return sent;
}

type Prefs = { bookings?: boolean; meetings?: boolean; starting?: boolean; joins?: boolean };
/** Does this person want this kind of alert? Defaults match the app: everything but joins. */
export async function fbWants(uid: string, key: keyof Prefs) {
  const p = ((await adminDb().collection("profiles").doc(uid).get()).data()?.notify_prefs ?? {}) as Prefs;
  return p[key] ?? key !== "joins";
}

const uidCache = new Map<string, string | null>();
/** The Zora account for an email address, if there is one. */
export async function fbUidByEmail(email: string | null | undefined) {
  const e = email?.trim().toLowerCase();
  if (!e) return null;
  if (uidCache.has(e)) return uidCache.get(e)!;
  const uid = await adminAuth()
    .getUserByEmail(e)
    .then((u) => u.uid)
    .catch(() => null);
  uidCache.set(e, uid);
  return uid;
}

/** Saves a notification (the bell) and pushes it to the person's phones. `id` makes it happen once. */
export async function fbNotify(uid: string, n: Note, id?: string) {
  const col = adminDb().collection("notifications");
  const ref = id ? col.doc(id) : col.doc();
  const row = { user_id: uid, kind: n.kind, title: n.title, body: n.body ?? null, href: n.href ?? null, read_at: null, created_at: new Date().toISOString() };
  if (id) {
    const fresh = await adminDb().runTransaction(async (tx) => {
      if ((await tx.get(ref)).exists) return false;
      tx.set(ref, row);
      return true;
    });
    if (!fresh) return false;
  } else await ref.set(row);
  await fbPushToUser(uid, { ...n, tag: n.kind === "calling" && n.href ? `call-${n.href}` : ref.id }).catch(() => 0);
  return true;
}
