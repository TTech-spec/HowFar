import { NextResponse } from "next/server";
import { aiProvider, askAI } from "@/lib/server/ai";
import { clientIp, rateLimit } from "@/lib/server/security";

export const dynamic = "force-dynamic";

/**
 * Says whether this deployment can see an AI key, and (with ?test=1) whether the key really works.
 * Never returns the key itself.
 */
export async function GET(request: Request) {
  const out: Record<string, unknown> = { ai: aiProvider() ?? "no key found", deployment: process.env.VERCEL_ENV ?? "local", commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null };
  if (new URL(request.url).searchParams.has("test") && aiProvider()) {
    if (!rateLimit(`ai-status:${clientIp(request)}`, 5, 60_000).ok) out.test = "Too many tries. Wait a minute.";
    else
      try {
        const reply = await askAI("Reply with the single word OK.", "Say OK.", 20);
        out.test = `works (the AI replied: ${reply.slice(0, 40)})`;
      } catch (e) {
        out.test = `failed: ${(e as Error).message}`;
      }
  }
  return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
}
