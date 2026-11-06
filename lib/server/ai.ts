import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/**
 * AI for "Write with AI" and "Ask HowFar".
 * Uses Claude when ANTHROPIC_API_KEY is set, otherwise OpenRouter (any env var whose
 * name contains "openrouter", e.g. OPENROUTER_API_KEY or "openrouter").
 */

let client: Anthropic | null = null;

function openRouterKey() {
  for (const [name, value] of Object.entries(process.env)) {
    if (/openrouter/i.test(name) && !/model|url/i.test(name) && value?.trim()) return value.trim().replace(/^["']|["']$/g, "");
  }
  return "";
}

export function aiProvider(): "anthropic" | "openrouter" | null {
  if (process.env.ANTHROPIC_API_KEY?.trim()) return "anthropic";
  if (openRouterKey()) return "openrouter";
  return null;
}

export function aiConfigured() {
  return aiProvider() !== null;
}

// OpenRouter's free models change often, so we ask OpenRouter which ones are free right now
// (cached for an hour). Set OPENROUTER_MODEL in Vercel to force one model.
const BASE = () => process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1";
const PREFERRED = [/llama-3\.3-70b/, /deepseek.*(chat|v3)/, /gemini.*flash/, /qwen.*(72b|235b)/, /mistral-small/, /llama/];
let freeCache: { at: number; ids: string[] } | null = null;
// Models OpenRouter lists as free but refuses (e.g. "unavailable for free"). Skipped from then on.
const bad = new Set<string>(["meta-llama/llama-3.3-70b-instruct:free"]);

async function freeModels(): Promise<string[]> {
  if (!freeCache || Date.now() - freeCache.at > 3_600_000) {
    try {
      const r = await fetch(`${BASE()}/models`, { headers: { Authorization: `Bearer ${openRouterKey()}` } });
      const j = (await r.json()) as { data?: { id: string; pricing?: { prompt?: string; completion?: string } }[] };
      const free = (j.data ?? [])
        .filter((m) => m.id.endsWith(":free") || (Number(m.pricing?.prompt) === 0 && Number(m.pricing?.completion) === 0))
        .map((m) => m.id)
        .filter((id) => id !== "openrouter/auto");
      const rank = (id: string) => {
        const i = PREFERRED.findIndex((re) => re.test(id));
        return i === -1 ? 99 : i;
      };
      if (free.length) freeCache = { at: Date.now(), ids: free.sort((x, y) => rank(x) - rank(y)) };
    } catch {}
  }
  return (freeCache?.ids ?? []).filter((id) => !bad.has(id));
}

type Out = { choices?: { message?: { content?: string } }[]; error?: { message?: string; code?: number } } | null;

async function callModel(model: string, system: string, user: string, maxTokens: number) {
  const res = await fetch(`${BASE()}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openRouterKey()}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://howfar.app",
      "X-Title": "HowFar",
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  const out = (await res.json().catch(() => null)) as Out;
  return { res, out, msg: out?.error?.message ?? (res.ok ? "" : `OpenRouter error ${res.status}`) };
}

async function askOpenRouter(system: string, user: string, maxTokens: number): Promise<string> {
  const chosen = process.env.OPENROUTER_MODEL?.trim();
  const candidates = [...new Set([...(chosen && !bad.has(chosen) ? [chosen] : []), ...(await freeModels())])].slice(0, 6);
  if (!candidates.length) throw new Error("No free AI models are available on OpenRouter right now. Try again later.");
  let last = "";
  let busy = false;
  for (const model of candidates) {
    const { res, out, msg } = await callModel(model, system, user, maxTokens);
    if (res.ok && !out?.error) {
      const text = out?.choices?.[0]?.message?.content?.trim();
      if (text) return text;
      last = "The AI didn’t return an answer. Try again.";
      continue;
    }
    if (res.status === 401) throw new Error("The OpenRouter key was rejected. Check it in Vercel.");
    if (res.status === 429) busy = true;
    else bad.add(model); // retired, made paid, or broken: never try it again
    last = msg;
  }
  if (busy) throw new Error("The free AI is busy right now. Try again in a minute.");
  throw new Error(/unavailable for free|credit|402/i.test(last) ? "The free AI models are unavailable right now. Try again later." : last);
}

/** One short AI call: Claude if configured, else OpenRouter. */
export async function askAI(system: string, user: string, maxTokens = 1024): Promise<string> {
  const provider = aiProvider();
  if (provider === "openrouter") return askOpenRouter(system, user, maxTokens);
  client ??= new Anthropic();
  const response = await client.beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: maxTokens,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system,
    messages: [{ role: "user", content: user }],
  });
  if (response.stop_reason === "refusal") throw new Error("Claude declined this request.");
  return response.content
    .flatMap((b) => (b.type === "text" ? [b.text] : []))
    .join("")
    .trim();
}

/** Kept for existing callers. */
export const askClaude = askAI;
