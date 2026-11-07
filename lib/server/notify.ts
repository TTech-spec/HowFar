import "server-only";

/** Email through Resend, SMS and WhatsApp through Termii. Each channel is skipped when its key is missing. */

export type SendResult = { channel: "email" | "sms" | "whatsapp" | "telegram"; ok: boolean; skipped?: boolean; error?: string };
export type EmailExtra = { replyTo?: string | null; ics?: string; button?: { text: string; url: string } };

/**
 * Free email, sent by HowFar itself (hosts connect nothing):
 *  - SMTP: a HowFar Gmail (smtp.gmail.com + app password, ~500/day) or Brevo (smtp-relay.brevo.com, 300/day)
 *  - or Resend if RESEND_API_KEY is set.
 */
const smtpReady = () => !!(process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim());
const from = () => process.env.EMAIL_FROM?.trim() || (smtpReady() ? `HowFar <${process.env.SMTP_USER!.trim()}>` : "HowFar <onboarding@resend.dev>");

export function emailConfigured() {
  return smtpReady() || !!process.env.RESEND_API_KEY;
}

function html(text: string, button?: EmailExtra["button"]) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const body = esc(text).replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" style="color:#1c1b17">$1</a>').replace(/\n/g, "<br>");
  const btn = button ? `<p style="margin:24px 0"><a href="${button.url}" style="background:#1c1b17;color:#fdf6e7;padding:13px 22px;border-radius:999px;text-decoration:none;font-weight:800;display:inline-block">${esc(button.text)}</a></p>` : "";
  return `<div style="background:#fdf6e7;padding:28px 16px;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1b17"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:22px;padding:26px;border:1.5px solid #ece2c8"><p style="margin:0 0 14px;font-weight:800;font-size:18px"><span style="background:#f7d21e;border-radius:999px;padding:2px 10px">HowFar</span></p><div style="font-size:15px;line-height:1.55">${body}</div>${btn}</div><p style="text-align:center;font-size:12px;color:#8a8471;margin-top:14px">Sent by HowFar. Reply to this email to reach the host.</p></div>`;
}

export async function sendEmail(to: string, subject: string, text: string, extra: EmailExtra = {}): Promise<SendResult> {
  if (smtpReady()) {
    try {
      const nodemailer = (await import("nodemailer")).default;
      const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
      const port = Number(process.env.SMTP_PORT || (host.includes("brevo") ? 587 : 465));
      const t = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user: process.env.SMTP_USER!.trim(), pass: process.env.SMTP_PASS!.replace(/\s+/g, "") } });
      await t.sendMail({
        from: from(),
        to,
        subject,
        text,
        html: html(text, extra.button),
        replyTo: extra.replyTo || undefined,
        icalEvent: extra.ics ? { method: "REQUEST", filename: "invite.ics", content: extra.ics } : undefined,
      });
      return { channel: "email", ok: true };
    } catch (e) {
      return { channel: "email", ok: false, error: (e as Error).message };
    }
  }
  const key = process.env.RESEND_API_KEY;
  if (!key) return { channel: "email", ok: false, skipped: true };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: from(),
        to: [to],
        subject,
        text,
        html: html(text, extra.button),
        ...(extra.replyTo ? { reply_to: extra.replyTo } : {}),
        ...(extra.ics ? { attachments: [{ filename: "invite.ics", content: Buffer.from(extra.ics).toString("base64"), content_type: "text/calendar; method=REQUEST" }] } : {}),
      }),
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
