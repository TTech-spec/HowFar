import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { clientIp, rateLimit } from "@/lib/server/security";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** The Groq key: any environment variable whose name contains "groq" (GROQ_API_KEY, or just "groq"). */
function groqKey() {
  for (const [name, value] of Object.entries(process.env)) {
    if (/groq/i.test(name) && !/model|url/i.test(name) && value?.trim()) return value.trim().replace(/^["']|["']$/g, "");
  }
  return "";
}
const MODEL = () => process.env.GROQ_STT_MODEL?.trim() || "whisper-large-v3-turbo";

/** Is speech-to-text switched on for this site? Phones only record for notes when it is. */
export async function GET() {
  return NextResponse.json({ on: !!groqKey() }, { headers: { "Cache-Control": "no-store" } });
}

/**
 * Turns a short piece of someone's own speech from a call into text (Groq Whisper).
 * This is what lets Zora take notes on phones. The audio is passed straight through and not kept.
 */
export async function POST(request: Request) {
  const key = groqKey();
  if (!key) return NextResponse.json({ error: { code: "not_configured", message: "Speech-to-text isn’t switched on yet." } }, { status: 503 });
  const { user } = await currentUser();
  // Guests in a call have no account; they are limited by address instead.
  const who = user?.id ?? (isSupabaseConfigured ? `guest:${clientIp(request)}` : clientIp(request));
  const rl = rateLimit(`stt:${who}`, 8, 60_000); // a 20-second piece every few seconds at most
  if (!rl.ok) return NextResponse.json({ error: { code: "rate_limited", message: "Too fast" } }, { status: 429 });

  const form = await request.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof Blob) || audio.size < 1500) return NextResponse.json({ text: "" });
  if (audio.size > 2_500_000) return NextResponse.json({ error: { code: "too_large", message: "That piece of audio is too long" } }, { status: 413 });
  const lang = String(form?.get("lang") ?? "").slice(0, 2).toLowerCase();
  const type = audio.type || "audio/webm";
  const ext = /mp4|m4a|aac/.test(type) ? "m4a" : /ogg/.test(type) ? "ogg" : /wav/.test(type) ? "wav" : "webm";

  const out = new FormData();
  out.append("file", audio, `speech.${ext}`);
  out.append("model", MODEL());
  out.append("response_format", "json");
  out.append("temperature", "0");
  if (/^[a-z]{2}$/.test(lang)) out.append("language", lang);
  try {
    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: out });
    const j = (await res.json().catch(() => null)) as { text?: string; error?: { message?: string } } | null;
    if (!res.ok) {
      const status = res.status === 401 ? 503 : res.status === 429 ? 429 : 502;
      return NextResponse.json({ error: { code: "stt_failed", message: res.status === 401 ? "The Groq key was rejected. Check it in Vercel." : j?.error?.message ?? `Groq error ${res.status}` } }, { status });
    }
    return NextResponse.json({ text: (j?.text ?? "").trim() });
  } catch (e) {
    return NextResponse.json({ error: { code: "stt_failed", message: (e as Error).message } }, { status: 502 });
  }
}
