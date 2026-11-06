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

async function freeModels(): Promise<string[]> {
  if (freeCache && Date.now() - freeCache.at < 3_600_000) return freeCache.ids;
  try {
    const r = await fetch(`${BASE()}/models`, { headers: { Authorization: `Bearer ${openRouterKey()}` } });
    const j = (await r.json()) as { data?: { id: string; pricing?: { prompt?: string; completion?: string } }[] };
    const free = (j.data ?? [])
      .filter((m) => m.id.endsWith(":free") || (Number(m.pricing?.prompt) === 0 && Number(m.pricing?.completion) === 0))
      .map((m) => m.id);
    const rank = (id: string) => {
      const i = PREFERRED.findIndex((re) => re.test(id));
      return i === -1 ? 99 : i;
    };
    const ids = free.sort((a, b) => rank(a) - rank(b)).slice(0, 3);
    if (ids.length) freeCache = { at: Date.now(), ids };
    return ids;
  } catch {
    return [];
  }
}

async function askOpenRouter(system: string, user: string, maxTokens: number, retry = true): Promise<string> {
  const chosen = retry ? process.env.OPENROUTER_MODEL?.trim() : undefined;
  const FREE_MODELS = await freeModels();
  if (!chosen && !FREE_MODELS.length) throw new Error("No free AI models are available on OpenRouter right now. Try again later.");
  const res = await fetch(`${BASE()}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openRouterKey()}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://howfar.app",
      "X-Title": "HowFar",
    },
    body: JSON.stringify({
      ...(chosen ? { model: chosen } : { model: FREE_MODELS[0], models: FREE_MODELS }),
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  const out = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[]; error?: { message?: string; code?: number } } | null;
  if (!res.ok || out?.error) {
    const msg = out?.error?.message ?? `OpenRouter error ${res.status}`;
    // The chosen/free model was retired or made paid: refresh the free list and try once more.
    if (retry && (res.status === 404 || res.status === 400 || /unavailable for free|no endpoints|not a valid model/i.test(msg))) {
      freeCache = null;
      return askOpenRouter(system, user, maxTokens, false);
    }
    if (res.status === 401) throw new Error("The OpenRouter key was rejected. Check it in Vercel.");
    if (res.status === 402) throw new Error("Your OpenRouter account needs credit for this model. Use a free model or add credit.");
    if (res.status === 429) throw new Error("The free AI is busy right now. Try again in a minute.");
    throw new Error(msg);
  }
  const text = out?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("The AI didn’t return an answer. Try again.");
  return text;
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
