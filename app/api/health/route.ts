import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/server/security";

export const dynamic = "force-dynamic";

/**
 * Says whether the server pieces work on this deployment (Firebase key, database, phone alerts),
 * and the exact error when one doesn't. Open /api/health?secret=<CRON_SECRET>. Shows no secrets.
 */
export async function GET(request: Request) {
  if (!safeEqual(new URL(request.url).searchParams.get("secret"), process.env.CRON_SECRET)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const out: Record<string, unknown> = { node: process.version };
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try {
      out[name] = (await fn()) ?? "ok";
    } catch (e) {
      out[name] = `ERROR: ${String((e as Error)?.stack ?? e).slice(0, 700)}`;
    }
  };
  const key = process.env.FIREBASE_PRIVATE_KEY ?? "";
  out.env = {
    FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL ? "set" : "MISSING",
    FIREBASE_PRIVATE_KEY: key ? `set (${key.length} chars, ${key.includes("BEGIN PRIVATE KEY") ? "looks like a key" : "does NOT look like a key"})` : "MISSING",
    email: process.env.SMTP_USER ? "SMTP" : process.env.RESEND_API_KEY ? "Resend" : "none",
    AUTH_SHOW_CODE: process.env.AUTH_SHOW_CODE ?? "not set",
  };
  await step("web_push", async () => void (await import("web-push")));
  await step("firebase_admin_load", async () => void (await import("@/lib/firebase/admin")));
  await step("firebase_auth", async () => {
    const { adminAuth } = await import("@/lib/firebase/admin");
    await adminAuth().listUsers(1);
  });
  await step("firestore", async () => {
    const { adminDb } = await import("@/lib/firebase/admin");
    await adminDb().collection("app_config").doc("health").set({ at: new Date().toISOString() });
  });
  return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
}
