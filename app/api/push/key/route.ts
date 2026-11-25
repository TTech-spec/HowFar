import { NextResponse } from "next/server";
import { vapidKeys } from "@/lib/server/push";

export const dynamic = "force-dynamic";

/** The public half of the key phones use to subscribe to alerts. */
export async function GET() {
  const k = await vapidKeys();
  return NextResponse.json({ key: k?.publicKey ?? null }, { headers: { "Cache-Control": "no-store" } });
}
