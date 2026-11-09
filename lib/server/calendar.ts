import "server-only";
import ical from "node-ical";

type Busy = { start: number; end: number };
const cache = new Map<string, { at: number; busy: Busy[] }>();

/**
 * Busy times from a host's own calendar (Google, Outlook or iPhone "secret iCal address").
 * Only start/end times leave this function: no titles, people or places.
 * Cached for 5 minutes so booking pages stay fast.
 */
export async function calendarBusy(url: string, from: Date, to: Date): Promise<Busy[]> {
  const hit = cache.get(url);
  let busy: Busy[];
  if (hit && Date.now() - hit.at < 5 * 60e3) busy = hit.busy;
  else {
    const res = await fetch(url.replace(/^webcal:/i, "https:"), { headers: { Accept: "text/calendar" }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Calendar link answered ${res.status}`);
    const text = await res.text();
    if (!text.includes("BEGIN:VCALENDAR")) throw new Error("That link isn’t a calendar (.ics) address");
    busy = expand(text, new Date(Date.now() - 864e5), new Date(Date.now() + 120 * 864e5));
    cache.set(url, { at: Date.now(), busy });
  }
  const a = from.getTime();
  const b = to.getTime();
  return busy.filter((x) => x.end > a && x.start < b);
}

function expand(text: string, from: Date, to: Date): Busy[] {
  const data = ical.sync.parseICS(text);
  const out: Busy[] = [];
  for (const k in data) {
    const ev = data[k] as ical.VEvent & { transparency?: string; status?: string; recurrences?: Record<string, ical.VEvent>; exdate?: Record<string, Date> };
    if (ev.type !== "VEVENT" || !ev.start) continue;
    if (ev.transparency === "TRANSPARENT" || ev.status === "CANCELLED") continue; // "Free" or cancelled
    const len = (ev.end ? +new Date(ev.end) : +new Date(ev.start) + 3600e3) - +new Date(ev.start);
    const allDay = (ev.start as Date & { dateOnly?: boolean }).dateOnly === true || ev.datetype === "date";
    if (allDay) continue; // all-day items (birthdays, holidays) usually don't block bookings
    if (ev.rrule) {
      const key = (d: Date) => d.toISOString().slice(0, 10);
      const ex = new Set(Object.values(ev.exdate ?? {}).map((d) => key(new Date(d as unknown as string))));
      for (const d of ev.rrule.between(from, to, true)) {
        const k2 = key(d);
        if (ex.has(k2)) continue;
        const over = ev.recurrences?.[k2];
        if (over) {
          if ((over as { status?: string }).status === "CANCELLED") continue;
          out.push({ start: +new Date(over.start), end: +new Date(over.end ?? +new Date(over.start) + len) });
        } else out.push({ start: +d, end: +d + len });
      }
    } else {
      const s = +new Date(ev.start);
      if (s + len >= +from && s <= +to) out.push({ start: s, end: s + len });
    }
  }
  return out;
}
