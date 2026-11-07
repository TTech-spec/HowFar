import "server-only";
import { createHash, createHmac } from "crypto";

/** Secret Telegram sends back on every webhook call, so nobody else can fake bot messages. */
export const webhookSecret = () => createHash("sha256").update(`howfar-tg:${process.env.TELEGRAM_BOT_TOKEN ?? ""}`).digest("hex").slice(0, 40);

/** Free Telegram reminders through a HowFar bot. Needs TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_NAME (the bot's @username, without @). */
export const telegramConfigured = () => !!process.env.TELEGRAM_BOT_TOKEN?.trim() && !!process.env.TELEGRAM_BOT_NAME?.trim();

const sig = (id: string) => createHmac("sha256", process.env.TELEGRAM_BOT_TOKEN!.trim()).update(id).digest("base64url").slice(0, 10).replace(/[^A-Za-z0-9]/g, "x");

/** t.me link that connects a booking ("b") or a host account ("h") when the person taps Start. */
export function telegramLink(kind: "b" | "h", id: string) {
  if (!telegramConfigured()) return null;
  return `https://t.me/${process.env.TELEGRAM_BOT_NAME!.trim().replace(/^@/, "")}?start=${kind}_${id}_${sig(id)}`;
}

/** Reads "/start b_<id>_<sig>" back; null if it was tampered with. */
export function parseStart(payload: string): { kind: "b" | "h"; id: string } | null {
  const m = payload.match(/^(b|h)_([0-9a-f-]{36})_([A-Za-z0-9]{10})$/);
  if (!m || !telegramConfigured() || sig(m[2]) !== m[3]) return null;
  return { kind: m[1] as "b" | "h", id: m[2] };
}

export async function sendTelegram(chatId: number | string, text: string, button?: { text: string; url: string }) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return { channel: "telegram" as const, ok: false, skipped: true };
  try {
    const res = await fetch(`${process.env.TELEGRAM_API_URL?.trim() || "https://api.telegram.org"}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
        ...(button && /^https:\/\//.test(button.url) ? { reply_markup: { inline_keyboard: [[button]] } } : {}),
      }),
    });
    return { channel: "telegram" as const, ok: res.ok, error: res.ok ? undefined : `Telegram ${res.status}: ${await res.text()}` };
  } catch (e) {
    return { channel: "telegram" as const, ok: false, error: (e as Error).message };
  }
}
