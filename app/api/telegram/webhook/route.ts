import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/server/admin";
import { parseStart, sendTelegram, webhookSecret } from "@/lib/server/telegram";
import { formatWhen } from "@/lib/server/notify";
import { safeEqual } from "@/lib/server/security";

type Update = { message?: { chat: { id: number }; text?: string; from?: { first_name?: string } } };

/** Telegram calls this when someone writes to the HowFar bot. "/start <code>" links their chat to a booking or a host account. */
export async function POST(request: Request) {
  if (!process.env.TELEGRAM_BOT_TOKEN || !safeEqual(request.headers.get("x-telegram-bot-api-secret-token"), webhookSecret())) return NextResponse.json({ ok: false }, { status: 401 });
  const u = (await request.json().catch(() => ({}))) as Update;
  const msg = u.message;
  if (!msg?.text) return NextResponse.json({ ok: true });
  const chat = msg.chat.id;
  const admin = getAdmin();
  const [cmd, payload = ""] = msg.text.trim().split(/\s+/, 2);

  if (cmd === "/stop") {
    if (admin) {
      await admin.from("bookings").update({ telegram_chat_id: null }).eq("telegram_chat_id", chat);
      await admin.from("profiles").update({ telegram_chat_id: null }).eq("telegram_chat_id", chat);
    }
    await sendTelegram(chat, "Okay, no more HowFar reminders here. Tap the link from HowFar again any time to turn them back on.");
    return NextResponse.json({ ok: true });
  }

  if (cmd === "/start") {
    const link = parseStart(payload);
    if (!link || !admin) {
      await sendTelegram(chat, "Hi! I send HowFar meeting reminders. Open your booking in HowFar and tap “Get reminders on Telegram” to connect.");
      return NextResponse.json({ ok: true });
    }
    if (link.kind === "b") {
      const { data: b } = await admin.from("bookings").update({ telegram_chat_id: chat }).eq("id", link.id).select("start_at, event_types(title), profiles!bookings_host_id_fkey(full_name, timezone)").maybeSingle();
      const et = (Array.isArray(b?.event_types) ? b?.event_types[0] : b?.event_types) as { title: string } | null | undefined;
      const host = (Array.isArray(b?.profiles) ? b?.profiles[0] : b?.profiles) as { full_name: string | null; timezone: string | null } | null | undefined;
      await sendTelegram(chat, b ? `Done ✅ I’ll remind you here before ${et?.title ?? "your meeting"} with ${host?.full_name ?? "your host"} on ${formatWhen(b.start_at, host?.timezone ?? "Africa/Lagos")}.` : "I couldn’t find that booking. It may have been cancelled.");
    } else {
      const { data: p } = await admin.from("profiles").update({ telegram_chat_id: chat }).eq("id", link.id).select("full_name").maybeSingle();
      await sendTelegram(chat, p ? `Done ✅ Hi ${(p.full_name ?? "").split(" ")[0] || "there"}! I’ll tell you here about new bookings and remind you before each meeting.` : "I couldn’t find that HowFar account.");
    }
    return NextResponse.json({ ok: true });
  }

  await sendTelegram(chat, "I only send reminders, so I can’t reply to messages. Send /stop to turn reminders off.");
  return NextResponse.json({ ok: true });
}
