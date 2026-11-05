import "server-only";
import webpush from "web-push";
import { getAdmin } from "@/lib/server/admin";

let ready: boolean | null = null;
function setup() {
  if (ready !== null) return ready;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  ready = Boolean(pub && priv);
  if (ready) webpush.setVapidDetails(process.env.VAPID_SUBJECT?.trim() || "mailto:hello@howfar.app", pub!, priv!);
  return ready;
}

/** Sends a phone/browser alert to every device the user turned alerts on for. */
export async function pushToUser(userId: string, payload: { title: string; body?: string | null; href?: string | null; tag?: string }) {
  const admin = getAdmin();
  if (!setup() || !admin) return { sent: 0, skipped: true };
  const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  let sent = 0;
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600 });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("id", s.id); // phone unsubscribed
      }
    })
  );
  return { sent, skipped: false };
}
