import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { calendarBusy } from "@/lib/server/calendar";

/** Checks a calendar link works, then saves it on the signed-in host's profile. {url: null} disconnects. */
export async function POST(request: Request) {
  const { user, supabase } = await currentUser();
  if (!user || !supabase) return NextResponse.json({ error: { code: "unauthorized", message: "Log in again." } }, { status: 401 });
  const { url } = (await request.json().catch(() => ({}))) as { url?: string | null };
  if (!url) {
    const { error } = await supabase.from("profiles").update({ calendar_ics_url: null }).eq("id", user.id);
    return error ? NextResponse.json({ error: { code: "save", message: error.message } }, { status: 500 }) : NextResponse.json({ connected: false });
  }
  const clean = url.trim().replace(/^webcal:\/\//i, "https://");
  if (!/^https:\/\/\S+$/i.test(clean)) return NextResponse.json({ error: { code: "invalid", message: "Paste the full address. It starts with https:// (or webcal://)." } }, { status: 400 });
  let count = 0;
  try {
    count = (await calendarBusy(clean, new Date(), new Date(Date.now() + 14 * 864e5))).length;
  } catch (e) {
    return NextResponse.json({ error: { code: "unreachable", message: `We couldn’t read that calendar: ${(e as Error).message}. Use the “secret address in iCal format”, not the public link.` } }, { status: 400 });
  }
  const { error } = await supabase.from("profiles").update({ calendar_ics_url: clean }).eq("id", user.id);
  if (error) return NextResponse.json({ error: { code: "save", message: /calendar_ics_url|column/i.test(error.message) ? "Run migration 0014 in Supabase first." : error.message } }, { status: 500 });
  return NextResponse.json({ connected: true, busyNext14Days: count });
}
