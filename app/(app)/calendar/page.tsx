"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { AvatarStack, PersonAvatar, SectionLabel, useIsDesktop } from "@/components/app/zora";
import { useBookings } from "@/lib/data";
import { type Meeting, dateKey, fmtDate, fmtDayTime, fmtTime, moveMeeting, moveOneDate, updateMeeting, useZora } from "@/lib/zora";
import { cn } from "@/lib/utils";

type Event = { key: string; start: number; mins: number; title: string; sub: string; href: string; kind: "meeting" | "booking"; names: string[]; done: boolean; room?: string; /** the series date this falls on, before any one-off move */ base?: number; mine?: boolean };
type Show = "all" | "meeting" | "booking";

const DAY = 86400000;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Every date a meeting falls on between two times (a series repeats; a one-off move wins for its date). */
function occurrences(m: Meeting, from: number, to: number): { at: number; base: number }[] {
  if (!m.scheduled_for || m.cancelled_at) return [];
  const out: { at: number; base: number }[] = [];
  const d = new Date(m.scheduled_for);
  for (let i = 0; i < 800 && d.getTime() <= to + 31 * DAY; i++) {
    const moved = m.overrides?.[dateKey(d)];
    const at = moved ? Date.parse(moved) : d.getTime();
    if (at >= from && at <= to) out.push({ at, base: d.getTime() });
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
  const [show, setShow] = React.useState<Show>("all");
  const [over, setOver] = React.useState<string | null>(null); // the day a meeting is being dragged onto
  const [now, setNow] = React.useState(() => Date.now());
  const router = useRouter();
  const desktop = useIsDesktop();
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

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
      for (const { at, base } of occurrences(m, from, to))
        add({ room: m.room, base, mine: m.host_id === z.me?.id, key: `${m.room}-${at}`, start: at, mins: m.duration_min, title: m.title, sub: inv.length ? `${inv.length} ${inv.length === 1 ? "person" : "people"}` : "Just you", href: `/meetings/${m.room}`, kind: "meeting", names: inv.map((i) => i.name), done: !!m.ended_at && m.repeats === "never" });
    }
    for (const b of bookings) {
      const at = Date.parse(b.start);
      if (b.status === "cancelled" || at < from || at > to) continue;
      add({ key: `b-${b.id}`, start: at, mins: 30, title: b.event, sub: `${b.name} booked you`, href: `/bookings/${b.id}`, kind: "booking", names: [b.name], done: b.status === "completed" || b.status === "no_show" });
    }
    for (const list of map.values()) list.sort((a, b) => a.start - b.start);
    return map;
  }, [days, z.meetings, z.meeting_invites, z.me?.id, bookings]);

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

  // Arrow keys walk the days; PageUp / PageDown change month; T jumps to today; N plans a meeting on the day.
  // Changing month swaps the grid, so put the keyboard back on the chosen day afterwards.
  const grid = React.useRef<HTMLElement>(null);
  const viaKeys = React.useRef(false);
  React.useEffect(() => {
    if (!viaKeys.current) return;
    // Wait for the outgoing month to finish sliding away, then take the day in the month now showing.
    const t = setTimeout(() => {
      const hits = grid.current?.querySelectorAll<HTMLElement>('[role="button"][aria-pressed="true"]');
      hits?.[hits.length - 1]?.focus();
    }, 340);
    return () => clearTimeout(t);
  }, [picked, month]);
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("a, input, textarea")) return;
    viaKeys.current = true;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (step) {
      e.preventDefault();
      pick(new Date(picked.getFullYear(), picked.getMonth(), picked.getDate() + step));
    } else if (e.key === "PageDown") (e.preventDefault(), go(1));
    else if (e.key === "PageUp") (e.preventDefault(), go(-1));
    else if (e.key.toLowerCase() === "t") toToday();
    else if (e.key.toLowerCase() === "n" && picked >= today) router.push(`/meet/new?day=${dateKey(picked)}`);
  };

  /** Drop a meeting on another day: same time, new date. A series only moves that one date. */
  async function moveTo(e: Event, day: Date) {
    const m = z.meetings.find((x) => x.room === e.room);
    if (!m || !e.mine) return void toast("Only the host can move this");
    const old = new Date(e.start);
    const when = new Date(day.getFullYear(), day.getMonth(), day.getDate(), old.getHours(), old.getMinutes());
    if (when.getTime() === e.start) return;
    if (when.getTime() < Date.now()) return void toast.error("That time has already passed");
    const series = m.repeats !== "never";
    const before = { scheduled_for: m.scheduled_for, overrides: m.overrides };
    try {
      if (series) await moveOneDate(m, e.base ?? e.start, when);
      else await moveMeeting(m.room, when);
      setPicked(startOfDay(when));
      toast.success(`${m.title} moved`, {
        description: `${fmtDayTime(when)}${series ? " · just this date" : ""}. Everyone invited is told.`,
        action: { label: "Undo", onClick: () => void updateMeeting(m.room, before).catch(() => {}) },
      });
    } catch (err) {
      toast.error("Couldn’t move it", { description: (err as Error).message });
    }
  }
  const dragged = React.useRef<Event | null>(null);

  const monthName = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const visible = (l: Event[]) => (show === "all" ? l : l.filter((e) => e.kind === show));
  const list = visible(byDay.get(dateKey(picked)) ?? []);
  const inMonth = [...byDay.entries()].filter(([k]) => k.startsWith(dateKey(month).slice(0, 7))).reduce((n, [, l]) => n + visible(l).length, 0);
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
        <section ref={grid} aria-label={monthName} onKeyDown={onKey} onPointerDown={() => (viaKeys.current = false)}>
          <div className="flex items-center gap-1">
            <h2 className="flex-1 font-display text-[22px] font-bold tracking-[-0.4px]">{monthName}</h2>
            {!showsToday && (
              <button onClick={toToday} className="mr-1 h-9 rounded-full bg-accent-soft px-3.5 text-[13px] font-semibold text-accent-text transition-transform active:scale-95">
                Today
              </button>
            )}
            <button onClick={() => go(-1)} aria-label="Previous month" className="grid size-10 place-items-center rounded-full transition-[background-color,transform] hover:bg-surface active:scale-90">
              <ChevronLeft className="size-5" strokeWidth={1.75} />
            </button>
            <button onClick={() => go(1)} aria-label="Next month" className="grid size-10 place-items-center rounded-full transition-[background-color,transform] hover:bg-surface active:scale-90">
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
                drag={desktop ? false : "x"}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.25}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60 || info.velocity.x < -500) go(1);
                  else if (info.offset.x > 60 || info.velocity.x > 500) go(-1);
                }}
                className="grid touch-pan-y grid-cols-7 gap-y-1 lg:gap-0"
              >
                {days.map((d) => {
                  const events = visible(byDay.get(dateKey(d)) ?? []);
                  const k = dateKey(d);
                  const canPlan = d >= today;
                  const out = d.getMonth() !== month.getMonth();
                  return (
                    <div
                      key={d.getTime()}
                      role="button"
                      tabIndex={isPicked(d) ? 0 : -1}
                      onClick={() => pick(d)}
                      onDoubleClick={() => canPlan && router.push(`/meet/new?day=${k}`)}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick(d))}
                      onDragOver={(e) => dragged.current && (e.preventDefault(), setOver(k))}
                      onDragLeave={() => setOver((o) => (o === k ? null : o))}
                      onDrop={(e) => {
                        e.preventDefault();
                        setOver(null);
                        if (dragged.current) void moveTo(dragged.current, d);
                        dragged.current = null;
                      }}
                      aria-label={`${fmtDate(d)}${events.length ? `, ${events.length} planned` : ""}`}
                      aria-pressed={isPicked(d)}
                      className={cn(
                        "group relative flex h-14 cursor-pointer flex-col items-center gap-1 rounded-sm pt-1 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/50 lg:h-auto lg:min-h-[108px] lg:items-stretch lg:rounded-none lg:border-t lg:border-l lg:border-line lg:p-2 lg:text-left lg:hover:bg-surface-sunk/50 lg:[&:nth-child(-n+7)]:border-t-0 lg:[&:nth-child(7n+1)]:border-l-0",
                        isPicked(d) && "lg:bg-accent-soft/50 lg:hover:bg-accent-soft/50",
                        over === k && "bg-accent-soft ring-2 ring-brand ring-inset lg:bg-accent-soft"
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-9 place-items-center rounded-full text-[15px] tabular-nums transition-[background-color,color,transform] duration-150 group-active:scale-90 lg:size-7 lg:text-[13px]",
                          isPicked(d) ? "bg-brand font-semibold text-white" : isToday(d) ? "bg-accent-soft font-semibold text-accent-text" : out ? "text-ink-faint" : "text-ink group-hover:bg-surface-sunk"
                        )}
                      >
                        {d.getDate()}
                      </span>
                      {/* desktop: plan something on this day */}
                      {canPlan && (
                        <Link
                          href={`/meet/new?day=${k}`}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`New meeting on ${fmtDate(d)}`}
                          className="absolute top-2 right-2 hidden size-7 place-items-center rounded-full bg-brand text-white opacity-0 transition-[opacity,transform] group-hover:opacity-100 hover:scale-110 focus-visible:opacity-100 active:scale-95 lg:grid"
                        >
                          <Plus className="size-4" />
                        </Link>
                      )}
                      {/* phone: dots */}
                      <span className="flex h-1.5 gap-[3px] lg:hidden" aria-hidden>
                        {events.slice(0, 3).map((e) => (
                          <span key={e.key} className={cn("size-1.5 rounded-full", e.kind === "booking" ? "bg-success" : "bg-brand", (out || e.done) && "opacity-40")} />
                        ))}
                      </span>
                      {/* desktop: the first few by name. Your own meetings can be dragged to another day. */}
                      <span className="mt-1 hidden min-w-0 flex-col gap-1 lg:flex">
                        {events.slice(0, 3).map((e) => {
                          const movable = e.kind === "meeting" && !!e.mine && !e.done && e.start > now;
                          return (
                            <Link
                              key={e.key}
                              href={e.href}
                              draggable={movable}
                              onClick={(ev) => ev.stopPropagation()}
                              onDragStart={(ev) => {
                                dragged.current = e;
                                ev.dataTransfer.effectAllowed = "move";
                                ev.dataTransfer.setData("text/plain", e.title);
                              }}
                              onDragEnd={() => ((dragged.current = null), setOver(null))}
                              title={movable ? `${e.title} · drag to another day to move it` : e.title}
                              className={cn(
                                "flex min-w-0 items-center gap-1.5 rounded-[8px] px-1.5 py-1 text-[12px] leading-none transition-transform hover:scale-[1.03] active:scale-95",
                                e.kind === "booking" ? "bg-success-soft text-success" : "bg-accent-soft text-accent-text",
                                movable && "cursor-grab active:cursor-grabbing",
                                (out || e.done) && "opacity-50"
                              )}
                            >
                              <span className="shrink-0 tabular-nums">{fmtTime(e.start)}</span>
                              <span className="truncate font-medium">{e.title}</span>
                            </Link>
                          );
                        })}
                        {events.length > 3 && <span className="px-1.5 text-[12px] text-ink-muted">+{events.length - 3} more</span>}
                      </span>
                    </div>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Show">
            {([["all", "Everything", ""], ["meeting", "Meetings", "bg-brand"], ["booking", "Bookings", "bg-success"]] as const).map(([v, label, dot]) => (
              <button
                key={v}
                onClick={() => setShow(v)}
                aria-pressed={show === v}
                className={cn("flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-[background-color,color,transform] active:scale-95", show === v ? "bg-ink text-background" : "bg-surface text-ink-muted hover:text-ink")}
              >
                {dot && <span className={cn("size-2 rounded-full", dot)} />}
                {label}
              </button>
            ))}
            <span className="ml-auto hidden text-[12px] text-ink-faint lg:block">Drag a meeting to move it · double-click a day to plan one</span>
          </div>
        </section>

        <aside className="mt-7 lg:mt-0 lg:rounded-lg lg:bg-surface lg:p-6">
          <SectionLabel>{isToday(picked) ? "Today" : picked.toLocaleDateString(undefined, { weekday: "long" })}</SectionLabel>
          <div className="mt-1 flex items-center gap-3">
            <p className="flex-1 font-display text-[22px] font-bold tracking-[-0.4px]">{fmtDate(picked)}</p>
            {picked >= today && (
              <Link href={`/meet/new?day=${dateKey(picked)}`} aria-label={`New meeting on ${fmtDate(picked)}`} className="grid size-10 place-items-center rounded-full bg-brand text-white shadow-[var(--shadow-fab)] transition-transform hover:scale-105 active:scale-90">
                <Plus className="size-5" />
              </Link>
            )}
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={dateKey(picked)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="mt-2">
              {z.loading ? (
                <div className="h-24" aria-busy />
              ) : list.length === 0 ? (
                <div className="py-6">
                  <p className="text-[15px] text-ink-muted">Nothing on this day.</p>
                  {picked >= today && (
                    <Link href={`/meet/new?day=${dateKey(picked)}`} className="mt-4 inline-flex h-11 items-center rounded-full bg-accent-soft px-5 text-sm font-semibold text-accent-text transition-transform active:scale-95">
                      Plan a meeting
                    </Link>
                  )}
                </div>
              ) : (
                list.map((e, i) => {
                  const live = !e.done && now >= e.start - 10 * 60000 && now <= e.start + e.mins * 60000;
                  return (
                    <motion.div key={e.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className={cn("flex items-center gap-3 border-b border-line last:border-b-0", e.done && "opacity-60")}>
                      <Link href={e.href} className="flex min-w-0 flex-1 items-center gap-3.5 py-3.5 transition-transform active:scale-[0.98]">
                        <span className="w-[52px] shrink-0">
                          <span className="block text-[15px] font-semibold tabular-nums">{fmtTime(e.start)}</span>
                          <span className="block text-[13px] text-ink-muted">{e.mins} min</span>
                        </span>
                        <span className={cn("h-9 w-[3px] shrink-0 rounded-full", e.kind === "booking" ? "bg-success" : "bg-brand")} aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-base font-medium">{e.title}</span>
                          <span className="mt-[3px] block truncate text-[13px] text-ink-muted">{live ? (now < e.start ? "Starting soon" : "Happening now") : e.sub}</span>
                        </span>
                        {!live && (e.names.length === 1 ? <PersonAvatar name={e.names[0]} size={28} /> : e.names.length > 1 ? <AvatarStack names={e.names} size={26} max={3} /> : null)}
                      </Link>
                      {live && (
                        <Link href={`/room/${e.room ?? e.href.split("/").pop()}`} className="grid h-10 shrink-0 place-items-center rounded-full bg-brand px-4 text-sm font-semibold text-white transition-transform hover:scale-105 active:scale-95">
                          Join
                        </Link>
                      )}
                    </motion.div>
                  );
                })
              )}
            </motion.div>
          </AnimatePresence>
        </aside>
      </div>
    </div>
  );
}
