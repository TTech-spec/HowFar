import "server-only";

/** Email through Resend, SMS and WhatsApp through Termii. Each channel is skipped when its key is missing. */

export type SendResult = { channel: "email" | "sms" | "whatsapp"; ok: boolean; skipped?: boolean; error?: string };

const FROM = process.env.EMAIL_FROM ?? "HowFar <onboarding@resend.dev>";

export async function sendEmail(to: string, subject: string, text: string): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { channel: "email", ok: false, skipped: true };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [to], subject, text }),
    });
    return res.ok ? { channel: "email", ok: true } : { channel: "email", ok: false, error: `Resend ${res.status}: ${await res.text()}` };
  } catch (e) {
    return { channel: "email", ok: false, error: (e as Error).message };
  }
}

/** Termii wants international numbers without "+", e.g. 2348031234567. */
function termiiNumber(phone: string) {
  return phone.replace(/[^\d]/g, "");
}

export async function sendSms(to: string, text: string, channel: "sms" | "whatsapp" = "sms"): Promise<SendResult> {
  const key = process.env.TERMII_API_KEY;
  if (!key) return { channel, ok: false, skipped: true };
  try {
    const res = await fetch("https://v3.api.termii.com/api/sms/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        to: termiiNumber(to),
        from: process.env.TERMII_SENDER_ID ?? "HowFar",
        sms: text,
        type: "plain",
        // "generic" = SMS route; WhatsApp needs a Termii WhatsApp-enabled sender.
        channel: channel === "whatsapp" ? "whatsapp" : "generic",
      }),
    });
    return res.ok ? { channel, ok: true } : { channel, ok: false, error: `Termii ${res.status}: ${await res.text()}` };
  } catch (e) {
    return { channel, ok: false, error: (e as Error).message };
  }
}

export function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")).replace(/\/$/, "");
}

export function formatWhen(iso: string, tz = "Africa/Lagos") {
  try {
    return new Date(iso).toLocaleString("en-NG", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true, timeZone: tz, timeZoneName: "short" });
  } catch {
    return new Date(iso).toUTCString();
  }
}
