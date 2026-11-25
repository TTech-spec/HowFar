import { NextResponse } from "next/server";
import { aiProvider } from "@/lib/server/ai";

export const dynamic = "force-dynamic";

/** Says whether this deployment can see an AI key. Never returns the key itself. */
export async function GET() {
  return NextResponse.json(
    { ai: aiProvider() ?? "no key found", deployment: process.env.VERCEL_ENV ?? "local", commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null },
    { headers: { "Cache-Control": "no-store" } }
  );
}
