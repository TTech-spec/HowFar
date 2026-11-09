import { NextResponse } from "next/server";
import { appUrl } from "@/lib/server/notify";
import { webhookSecret } from "@/lib/server/telegram";
import { safeEqual } from "@/lib/server/security";

/** One-time: tells Telegram where to send bot messages. Open /api/telegram/setup?secret=<CRON_SECRET> after adding the bot token. */
export async function GET(request: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const secret = new URL(request.url).searchParams.get("secret");
  if (!safeEqual(secret, process.env.CRON_SECRET)) return NextResponse.json({ error: { code: "unauthorized", message: "Add ?secret=<your CRON_SECRET>" } }, { status: 401 });
  if (!token) return NextResponse.json({ error: { code: "not_configured", message: "Add TELEGRAM_BOT_TOKEN in Vercel first" } }, { status: 503 });
  const url = `${appUrl()}/api/telegram/webhook`;
  const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, secret_token: webhookSecret(), allowed_updates: ["message"] }),
  });
  const body = await res.json().catch(() => ({}));
  return NextResponse.json({ ok: res.ok && body.ok, webhook: url, telegram: body.description ?? body });
}
