"use client";
/**
 * Workspace dashboards: numbers and lists worked out from the host's real data
 * (bookings, meetings, attendance). No invented figures.
 */
import * as React from "react";
import { getSupabase } from "@/lib/supabase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { fbApi } from "@/lib/firebase/api";
import type { BookingRow } from "@/lib/data";
import type { MeetingRow } from "@/lib/meetings";

export type AttendRow = { room: string; identity: string; display_name: string; joined_at: string; seconds_present: number; status: string };
export type Scorecard = { id: string; booking_id: string; candidate_name: string; skills: number; communication: number; culture: number; experience: number; decision: "hire" | "maybe" | "no"; note: string | null; created_at: string };

const DAY = 86400000;
const now = () => Date.now();
const live = (b: BookingRow) => b.status !== "cancelled";
const weekStart = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return d.getTime();
};
const monthStart = () => new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
const t = (iso: string) => Date.parse(iso);
const key = (s: string) => s.trim().toLowerCase();

/** Attendance for every room the host owns. */
export function useHostAttendance(rooms: string[]) {
  const [rows, setRows] = React.useState<AttendRow[]>([]);
  const sig = rooms.join(",");
  React.useEffect(() => {
    if (isFirebaseConfigured) return void (rooms.length ? fbApi<{ rows: AttendRow[] }>(`/api/host?get=attendance&rooms=${encodeURIComponent(rooms.slice(0, 200).join(","))}`).then((j) => setRows(j.rows)).catch(() => setRows([])) : setRows([]));
    const supabase = getSupabase();
    if (!supabase || !rooms.length) return setRows([]);
    supabase
      .from("attendance")
      .select("room, identity, display_name, joined_at, seconds_present, status")
      .in("room", rooms.slice(0, 200))
      .limit(5000)
      .then(({ data }) => setRows((data as AttendRow[]) ?? []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return rows;
}

/** HR scorecards. */
export function useScorecards(enabled: boolean) {
  const [rows, setRows] = React.useState<Scorecard[]>([]);
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {
    if (isFirebaseConfigured) return void (enabled && fbApi<{ rows: Scorecard[] }>("/api/host?get=scorecards").then((j) => setRows(j.rows)).catch(() => {}));
    const supabase = getSupabase();
    if (!enabled || !supabase) return;
    supabase
      .from("scorecards")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => setRows((data as Scorecard[]) ?? []));
  }, [enabled, tick]);
  return { rows, reload: () => setTick((x) => x + 1) };
}

export async function saveScorecard(hostId: string, s: Omit<Scorecard, "id" | "created_at">) {
  if (isFirebaseConfigured) return void (await fbApi("/api/host", { action: "scorecard", ...s }));
  const supabase = getSupabase();
  if (!supabase) throw new Error("Not connected");
  const { error } = await supabase.from("scorecards").upsert({ host_id: hostId, ...s }, { onConflict: "booking_id" });
  if (error) throw new Error(/scorecards/.test(error.message) ? "Run supabase/migrations/0009_scorecards.sql in Supabase first." : error.message);
}

export const scoreAvg = (s: Scorecard) => (s.skills + s.communication + s.culture + s.experience) / 4;

/* ---------- shared ---------- */

export function upcoming(bookings: BookingRow[], days = 30) {
  return bookings.filter((b) => ["confirmed", "pending_approval", "pending_payment"].includes(b.status) && t(b.start) > now() - 3600e3 && t(b.start) < now() + days * DAY).sort((a, b) => t(a.start) - t(b.start));
}
const thisWeek = (iso: string) => t(iso) >= weekStart() && t(iso) < weekStart() + 7 * DAY;
const thisMonth = (iso: string) => t(iso) >= monthStart();

/* ---------- Coaches ---------- */
export function coachInsights(bookings: BookingRow[]) {
  const byClient = new Map<string, BookingRow[]>();
  for (const b of bookings.filter(live)) byClient.set(key(b.email), [...(byClient.get(key(b.email)) ?? []), b]);
  const clientsThisMonth = new Set(bookings.filter((b) => live(b) && thisMonth(b.start)).map((b) => key(b.email))).size;
  const total = byClient.size;
  const returning = [...byClient.values()].filter((l) => l.length >= 2).length;
  const sessionsThisMonth = bookings.filter((b) => live(b) && thisMonth(b.start)).length;
  // Clients whose last session was 4+ weeks ago and who have nothing booked.
  const lapsed = [...byClient.values()]
    .map((l) => ({ last: l.reduce((a, b) => (t(b.start) > t(a.start) ? b : a)), hasUpcoming: l.some((b) => t(b.start) > now()) }))
    .filter((x) => !x.hasUpcoming && t(x.last.start) < now() - 28 * DAY)
    .sort((a, b) => t(b.last.start) - t(a.last.start))
    .slice(0, 4)
    .map((x) => ({ name: x.last.name, email: x.last.email, weeks: Math.floor((now() - t(x.last.start)) / (7 * DAY)) }));
  const byEvent = new Map<string, number>();
  for (const b of bookings.filter(live)) byEvent.set(b.event, (byEvent.get(b.event) ?? 0) + 1);
  const topEvents = [...byEvent.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  return { clientsThisMonth, returnRate: total ? Math.round((returning / total) * 100) : 0, sessionsThisMonth, lapsed, topEvents };
}

/* ---------- Corporates ---------- */
export function corporateInsights(bookings: BookingRow[], meetings: MeetingRow[]) {
  const weekBookings = bookings.filter((b) => live(b) && thisWeek(b.start));
  const weekRooms = meetings.filter((m) => !m.booking_id && thisWeek(m.scheduled_for ?? m.started_at ?? m.created_at));
  const seconds = meetings
    .filter((m) => m.started_at && m.ended_at && thisWeek(m.started_at))
    .reduce((s, m) => s + Math.max(0, (t(m.ended_at!) - t(m.started_at!)) / 1000), 0);
  const past = bookings.filter((b) => t(b.start) < now() && ["confirmed", "completed", "no_show"].includes(b.status));
  const showRate = past.length ? Math.round((past.filter((b) => b.status !== "no_show").length / past.length) * 100) : null;
  const today = [
    ...bookings.filter((b) => live(b) && new Date(b.start).toDateString() === new Date().toDateString()).map((b) => ({ id: b.id, title: `${b.event} · ${b.name}`, at: b.start })),
    ...meetings.filter((m) => m.scheduled_for && new Date(m.scheduled_for).toDateString() === new Date().toDateString()).map((m) => ({ id: m.room, title: m.title, at: m.scheduled_for! })),
  ].sort((a, b) => t(a.at) - t(b.at));
  return { meetingsThisWeek: weekBookings.length + weekRooms.length, hours: seconds / 3600, showRate, today };
}

/* ---------- HR ---------- */
export function hrInsights(bookings: BookingRow[], scorecards: Scorecard[]) {
  const interviewsThisWeek = bookings.filter((b) => live(b) && thisWeek(b.start)).length;
  const needsApproval = bookings.filter((b) => b.status === "pending_approval" && t(b.start) > now()).sort((a, b) => t(a.start) - t(b.start));
  const past = bookings.filter((b) => t(b.start) < now() && ["confirmed", "completed", "no_show"].includes(b.status));
  const noShowRate = past.length ? Math.round((past.filter((b) => b.status === "no_show").length / past.length) * 100) : null;
  const month = bookings.filter((b) => thisMonth(b.start));
  const pipeline = {
    booked: month.filter(live).length,
    interviewed: month.filter((b) => ["confirmed", "completed"].includes(b.status) && t(b.start) < now()).length,
    noShow: month.filter((b) => b.status === "no_show").length,
  };
  const scored = new Set(scorecards.map((s) => s.booking_id));
  const toScore = bookings.filter((b) => ["confirmed", "completed"].includes(b.status) && t(b.start) < now() && t(b.start) > now() - 21 * DAY && !scored.has(b.id)).sort((a, b) => t(b.start) - t(a.start));
  return { interviewsThisWeek, needsApproval, noShowRate, pipeline, toScore, latest: scorecards.slice(0, 3) };
}

/* ---------- Musicians ---------- */
export function musicianInsights(bookings: BookingRow[]) {
  const counts = new Map<string, number>();
  for (const b of bookings.filter(live)) counts.set(key(b.email), (counts.get(key(b.email)) ?? 0) + 1);
  return {
    lessonsThisWeek: bookings.filter((b) => live(b) && thisWeek(b.start)).length,
    students: counts.size,
    regulars: [...counts.values()].filter((n) => n >= 3).length,
  };
}

/* ---------- Groups (Education, Churches) from call attendance ---------- */
function sessions(meetings: MeetingRow[], attendance: AttendRow[]) {
  const byRoom = new Map<string, AttendRow[]>();
  for (const a of attendance) byRoom.set(a.room, [...(byRoom.get(a.room) ?? []), a]);
  return meetings
    .filter((m) => m.started_at && (byRoom.get(m.room)?.length ?? 0) > 0)
    .map((m) => ({ room: m.room, title: m.title, at: m.started_at!, people: byRoom.get(m.room)!.filter((a) => a.status !== "absent") }))
    .sort((a, b) => t(b.at) - t(a.at));
}

export function educationInsights(bookings: BookingRow[], meetings: MeetingRow[], attendance: AttendRow[]) {
  const s = sessions(meetings, attendance);
  const classesThisWeek = meetings.filter((m) => thisWeek(m.scheduled_for ?? m.started_at ?? m.created_at)).length + bookings.filter((b) => live(b) && thisWeek(b.start)).length;
  const avg = s.length ? Math.round(s.reduce((n, x) => n + x.people.length, 0) / s.length) : null;
  // Missed the latest class of a title they usually attend.
  const latest = s[0];
  let missed: { name: string; className: string }[] = [];
  if (latest) {
    const earlier = s.filter((x) => x.title === latest.title && x.room !== latest.room);
    const regulars = new Map<string, string>();
    earlier.forEach((x) => x.people.forEach((p) => regulars.set(key(p.display_name), p.display_name)));
    const present = new Set(latest.people.map((p) => key(p.display_name)));
    missed = [...regulars.entries()].filter(([k]) => !present.has(k)).slice(0, 4).map(([, name]) => ({ name, className: latest.title }));
  }
  const byTitle = new Map<string, number[]>();
  s.forEach((x) => byTitle.set(x.title, [...(byTitle.get(x.title) ?? []), x.people.length]));
  const classes = [...byTitle.entries()].map(([title, n]) => ({ title, avg: Math.round(n.reduce((a, b) => a + b, 0) / n.length) })).slice(0, 4);
  return { classesThisWeek, avgAttendance: avg, missed, missedCount: missed.length, classes, hasData: s.length > 0 };
}

export function churchInsights(meetings: MeetingRow[], attendance: AttendRow[]) {
  const s = sessions(meetings, attendance);
  const last = s[0];
  const before = s.slice(1);
  const seenBefore = new Set(before.flatMap((x) => x.people.map((p) => key(p.display_name))));
  const firstTimers = last ? last.people.filter((p) => !seenBefore.has(key(p.display_name))).length : 0;
  const lastSeen = new Map<string, { name: string; at: number }>();
  s.forEach((x) => x.people.forEach((p) => {
    const k = key(p.display_name);
    if (!lastSeen.has(k) || lastSeen.get(k)!.at < t(x.at)) lastSeen.set(k, { name: p.display_name, at: t(x.at) });
  }));
  const away = [...lastSeen.values()].filter((x) => x.at < now() - 21 * DAY).sort((a, b) => b.at - a.at);
  return {
    lastService: last ? { title: last.title, count: last.people.length } : null,
    firstTimers,
    awayCount: away.length,
    away: away.slice(0, 4).map((x) => ({ name: x.name, weeks: Math.floor((now() - x.at) / (7 * DAY)) })),
    trend: s.slice(0, 4).reverse().map((x) => ({ label: new Date(x.at).toLocaleDateString(undefined, { day: "numeric", month: "short" }), count: x.people.length })),
  };
}
