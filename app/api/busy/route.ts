import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/server/admin";
import { calendarBusy } from "@/lib/server/calendar";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { adminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

/** Busy times for a host's booking page: Zora bookings + their own calendar. Times only, never details. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const host = q.get("host") ?? "";
  const from = new Date(q.get("from") ?? "");
  const to = new Date(q.get("to") ?? "");
  if (!/^[0-9a-zA-Z-]{20,40}$/.test(host) || isNaN(+from) || isNaN(+to) || +to - +from > 121 * 864e5) return NextResponse.json({ busy: [] }, { status: 400 });
  if (isFirebaseConfigured) {
    if (!isFirebaseAdminConfigured) return NextResponse.json({ busy: [] });
    const [taken, prof] = await Promise.all([adminDb().collection("bookings").where("host_id", "==", host).get(), adminDb().collection("profiles").doc(host).get()]);
    const busy = taken.docs
      .map((d) => d.data())
      .filter((b) => b.status !== "cancelled" && Date.parse(b.end_at) > +from && Date.parse(b.start_at) < +to)
      .map((b) => ({ start: Date.parse(b.start_at), end: Date.parse(b.end_at) }));
    let calendar = "none";
    const ics = prof.data()?.calendar_ics_url as string | undefined;
    if (ics) {
      try {
        busy.push(...(await calendarBusy(ics, from, to)));
        calendar = "ok";
      } catch {
        calendar = "error";
      }
    }
    return NextResponse.json({ busy, calendar }, { headers: { "Cache-Control": "no-store" } });
  }
  const admin = getAdmin();
  if (!admin) return NextResponse.json({ busy: [], calendar: "not_configured" });
  const [{ data: b }, { data: p }] = await Promise.all([
    admin.rpc("busy_slots", { host, from_ts: from.toISOString(), to_ts: to.toISOString() }),
    admin.from("profiles").select("calendar_ics_url").eq("id", host).maybeSingle(),
  ]);
  const busy = ((b as { start_at: string; end_at: string }[]) ?? []).map((x) => ({ start: Date.parse(x.start_at), end: Date.parse(x.end_at) }));
  let calendar = "none";
  const url = (p as { calendar_ics_url?: string | null } | null)?.calendar_ics_url;
  if (url) {
    try {
      busy.push(...(await calendarBusy(url, from, to)));
      calendar = "ok";
    } catch {
      calendar = "error"; // calendar unreachable: still show Zora bookings rather than failing the page
    }
  }
  return NextResponse.json({ busy, calendar }, { headers: { "Cache-Control": "no-store" } });
}
