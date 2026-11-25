"use client";
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { AvatarStack, PersonAvatar, SectionLabel } from "@/components/app/zora";
import { useBookings } from "@/lib/data";
import { type Meeting, dateKey, fmtDate, fmtTime, useZora } from "@/lib/zora";
import { cn } from "@/lib/utils";

type Event = { key: string; start: number; mins: number; title: string; sub: string; href: string; kind: "meeting" | "booking"; names: string[]; done: boolean };

const DAY = 86400000;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Every date a meeting falls on between two times (a series repeats; a one-off move wins for its date). */
function occurrences(m: Meeting, from: number, to: number): number[] {
  if (!m.scheduled_for || m.cancelled_at) return [];
  const out: number[] = [];
  const d = new Date(m.scheduled_for);
  for (let i = 0; i < 800 && d.getTime() <= to + 31 * DAY; i++) {
    const moved = m.overrides?.[dateKey(d)];
    const at = moved ? Date.parse(moved) : d.getTime();
    if (at >= from && at <= to) out.push(at);
    if (m.repeats === "never") break;
    if (m.repeats === "monthly") d.setMonth(d.getMonth() + 1);
    else d.setDate(d.getDate() + (m.repeats === "daily" ? 1 : m.repeats === "weekly" ? 7 : 14));
  }
  return out;
}

/** Zora's own calendar: every meeting and booking, month by month. Tap a day to see what's on. */
export default function CalendarPage() {
  const z = useZora();
  const { rows: bookings } = useBookings();
  const today = React.useMemo(() => startOfDay(new Date()), []);
  const [month, setMonth] = React.useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = React.useState(today);
  const [dir, setDir] = React.useState(0);

  // The six weeks on screen, starting on a Monday.
  const days = React.useMemo(() => {
    const first = new Date(month);
    const lead = (first.getDay() + 6) % 7;
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - lead);
    const weeks = Math.ceil((lead + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7);
    return Array.from({ length: weeks * 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [month]);

  const byDay = React.useMemo(() => {
    const from = days[0].getTime();
    const to = days[days.length - 1].getTime() + DAY - 1;
    const map = new Map<string, Event[]>();
    const add = (e: Event) => map.set(dateKey(e.start), [...(map.get(dateKey(e.start)) ?? []), e]);
    const bookingRooms = new Set(bookings.map((b) => b.id));
    for (const m of z.meetings) {
      if (m.booking_id || bookingRooms.has(m.room)) continue; // shown as the booking below
      const inv = z.meeting_invites.filter((i) => i.room === m.room);
      for (const at of occurrences(m, from, to))
        add({ key: `${m.room}-${at}`, start: at, mins: m.duration_min, title: m.title, sub: inv.length ? `${inv.length} ${inv.length === 1 ? "person" : "people"}` : "Just you", href: `/meetings/${m.room}`, kind: "meeting", names: inv.map((i) => i.name), done: !!m.ended_at && m.repeats === "never" });
    }
    for (const b of bookings) {
      const at = Date.parse(b.start);
      if (b.status === "cancelled" || at < from || at > to) continue;
      add({ key: `b-${b.id}`, start: at, mins: 30, title: b.event, sub: `${b.name} booked you`, href: `/bookings/${b.id}`, kind: "booking", names: [b.name], done: b.status === "completed" || b.status === "no_show" });
    }
    for (const list of map.values()) list.sort((a, b) => a.start - b.start);
    return map;
  }, [days, z.meetings, z.meeting_invites, bookings]);

  const go = (step: number) => {
    setDir(step);
    const next = new Date(month.getFullYear(), month.getMonth() + step, 1);
    setMonth(next);
    // Keep a sensible day selected: today when it's in view, else the 1st.
    setPicked(next.getFullYear() === today.getFullYear() && next.getMonth() === today.getMonth() ? today : next);
  };
  const toToday = () => {
    setDir(today > month ? 1 : -1);
    setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setPicked(today);
  };
  const pick = (d: Date) => {
    setPicked(d);
    if (d.getMonth() !== month.getMonth()) (setDir(d > month ? 1 : -1), setMonth(new Date(d.getFullYear(), d.getMonth(), 1)));
  };

  const monthName = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const list = byDay.get(dateKey(picked)) ?? [];
  const inMonth = [...byDay.entries()].filter(([k]) => k.startsWith(dateKey(month).slice(0, 7))).reduce((n, [, l]) => n + l.length, 0);
  const isToday = (d: Date) => d.getTime() === today.getTime();
  const isPicked = (d: Date) => d.getTime() === picked.getTime();
  const showsToday = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth() && isPicked(today);

  return (
    <div>
      <PageHeader
        title="Calendar"
        description="Every meeting and booking, in one place"
        actions={<Link href="/meet/new" className="hidden h-[52px] items-center rounded-full bg-brand px-[22px] text-[15px] font-semibold text-white lg:inline-flex">New meeting</Link>}
      />

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
        <section aria-label={monthName}>
          <div className="flex items-center gap-1">
            <h2 className="flex-1 font-display text-[22px] font-bold tracking-[-0.4px]">{monthName}</h2>
            {!showsToday && (
              <button onClick={toToday} className="mr-1 h-9 rounded-full bg-accent-soft px-3.5 text-[13px] font-semibold text-accent-text">
                Today
              </button>
            )}
            <button onClick={() => go(-1)} aria-label="Previous month" className="grid size-10 place-items-center rounded-full hover:bg-surface">
              <ChevronLeft className="size-5" strokeWidth={1.75} />
            </button>
            <button onClick={() => go(1)} aria-label="Next month" className="grid size-10 place-items-center rounded-full hover:bg-surface">
              <ChevronRight className="size-5" strokeWidth={1.75} />
            </button>
          </div>
          <p className="text-[13px] text-ink-muted">{inMonth === 0 ? "Nothing planned this month" : `${inMonth} ${inMonth === 1 ? "thing" : "things"} this month`}</p>

          <div className="mt-4 grid grid-cols-7 text-center text-[12px] font-semibold text-ink-muted lg:text-left lg:text-[13px]">
            {WEEKDAYS.map((w) => (
              <span key={w} className="pb-2 lg:px-2.5">{w}</span>
            ))}
          </div>

          <div className="overflow-hidden lg:rounded-lg lg:bg-surface">
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.div
                key={dateKey(month)}
                custom={dir}
                initial={{ opacity: 0, x: dir * 36 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: dir * -36 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-7 gap-y-1 lg:gap-0"
              >
                {days.map((d) => {
                  const events = byDay.get(dateKey(d)) ?? [];
                  const out = d.getMonth() !== month.getMonth();
                  return (
                    <button
                      key={d.getTime()}
                      onClick={() => pick(d)}
                      aria-label={`${fmtDate(d)}${events.length ? `, ${events.length} planned` : ""}`}
                      aria-pressed={isPicked(d)}
                      className={cn(
                        "group flex h-14 flex-col items-center gap-1 rounded-sm pt-1 outline-none lg:h-auto lg:min-h-[108px] lg:items-stretch lg:rounded-none lg:border-t lg:border-l lg:border-line lg:p-2 lg:text-left lg:[&:nth-child(-n+7)]:border-t-0 lg:[&:nth-child(7n+1)]:border-l-0",
                        isPicked(d) && "lg:bg-accent-soft/50"
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-9 place-items-center rounded-full text-[15px] tabular-nums transition-colors lg:size-7 lg:text-[13px]",
                          isPicked(d) ? "bg-brand font-semibold text-white" : isToday(d) ? "bg-accent-soft font-semibold text-accent-text" : out ? "text-ink-faint" : "text-ink group-hover:bg-surface-sunk"
                        )}
                      >
                        {d.getDate()}
                      </span>
                      {/* phone: dots */}
                      <span className="flex h-1.5 gap-[3px] lg:hidden" aria-hidden>
                        {events.slice(0, 3).map((e) => (
                          <span key={e.key} className={cn("size-1.5 rounded-full", e.kind === "booking" ? "bg-success" : "bg-brand", (out || e.done) && "opacity-40")} />
                        ))}
                      </span>
                      {/* desktop: the first few by name */}
                      <span className="mt-1 hidden min-w-0 flex-col gap-1 lg:flex">
                        {events.slice(0, 3).map((e) => (
                          <span key={e.key} className={cn("flex min-w-0 items-center gap-1.5 rounded-[8px] px-1.5 py-1 text-[12px] leading-none", e.kind === "booking" ? "bg-success-soft text-success" : "bg-accent-soft text-accent-text", (out || e.done) && "opacity-50")}>
                            <span className="shrink-0 tabular-nums">{fmtTime(e.start)}</span>
                            <span className="truncate font-medium">{e.title}</span>
                          </span>
                        ))}
                        {events.length > 3 && <span className="px-1.5 text-[12px] text-ink-muted">+{events.length - 3} more</span>}
                      </span>
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-4 flex gap-4 text-[13px] text-ink-muted">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-brand" /> Meetings</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-success" /> Bookings</span>
          </div>
        </section>

        <aside className="mt-7 lg:mt-0 lg:rounded-lg lg:bg-surface lg:p-6">
          <SectionLabel>{isToday(picked) ? "Today" : picked.toLocaleDateString(undefined, { weekday: "long" })}</SectionLabel>
          <p className="mt-1 font-display text-[22px] font-bold tracking-[-0.4px]">{fmtDate(picked)}</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={dateKey(picked)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="mt-2">
              {z.loading ? (
                <div className="h-24" aria-busy />
              ) : list.length === 0 ? (
                <div className="py-6">
                  <p className="text-[15px] text-ink-muted">Nothing on this day.</p>
                  <Link href="/meet/new" className="mt-4 inline-flex h-11 items-center rounded-full bg-accent-soft px-5 text-sm font-semibold text-accent-text">
                    Plan a meeting
                  </Link>
                </div>
              ) : (
                list.map((e) => (
                  <Link key={e.key} href={e.href} className={cn("flex items-center gap-3.5 border-b border-line py-3.5 last:border-b-0", e.done && "opacity-60")}>
                    <span className="w-[52px] shrink-0">
                      <span className="block text-[15px] font-semibold tabular-nums">{fmtTime(e.start)}</span>
                      <span className="block text-[13px] text-ink-muted">{e.mins} min</span>
                    </span>
                    <span className={cn("h-9 w-[3px] shrink-0 rounded-full", e.kind === "booking" ? "bg-success" : "bg-brand")} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-medium">{e.title}</span>
                      <span className="mt-[3px] block truncate text-[13px] text-ink-muted">{e.sub}</span>
                    </span>
                    {e.names.length === 1 ? <PersonAvatar name={e.names[0]} size={28} /> : e.names.length > 1 ? <AvatarStack names={e.names} size={26} max={3} /> : null}
                  </Link>
                ))
              )}
            </motion.div>
          </AnimatePresence>
        </aside>
      </div>
    </div>
  );
}
