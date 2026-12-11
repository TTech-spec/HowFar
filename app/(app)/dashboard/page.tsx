"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, List, ListFilter, Plus, Repeat, Square, Sun, Ticket, Video } from "lucide-react";
import { useApp } from "@/components/providers";
import { verticals } from "@/lib/verticals";
import { useBookings, useEventTypes } from "@/lib/data";
import { typeColour } from "@/lib/booking-colour";
import { NewActionSheet } from "@/components/app/new-action-sheet";
import { HeaderAvatar } from "@/components/app/header-avatar";
import { GlassCard, PersonAvatar, SectionLabel, Segmented } from "@/components/app/zora";
import { Chip } from "@/components/app/flow";
import { Button } from "@/components/ui/button";
import { PushCard } from "@/components/app/notifications";
import { cn } from "@/lib/utils";
import { type Meeting, dateKey, first, fmtDate, fmtDay, fmtTime, isPast, nextStart, settleRequests, useZora } from "@/lib/zora";

/* Soft glass · Screens · Home (docs/figma-v2/home-search-people). */

const DAY = 86400000;
const startOfDay = (t: number | Date) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
/** 30m · 45m · 1h · 1h 30m */
const dur = (mins: number) => (mins < 60 ? `${mins}m` : mins % 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins / 60}h`);
/** in 20 min · in 3h */
const away = (start: number, now: number, short = false) => {
  const mins = Math.max(1, Math.round((start - now) / 60000));
  if (mins < 60) return short ? `in ${mins}m` : `in ${mins} min`;
  return `in ${Math.round(mins / 60)}h`;
};

type Row = { key: string; start: number | null; mins: number; title: string; sub: string; href: string; room?: string; repeats: boolean; live: boolean; color?: string };
type Waiting = { key: string; name: string; href: string };

export default function MeetingsHome() {
  const router = useRouter();
  const { vertical } = useApp();
  const t = verticals[vertical];
  const z = useZora();
  const { rows: bookings } = useBookings();
  const { rows: eventTypes } = useEventTypes();
  const [mode, setMode] = React.useState<"list" | "calendar">("list");
  const [view, setView] = React.useState<"upcoming" | "past">("upcoming");
  const [filter, setFilter] = React.useState<"all" | "items" | "recurring">("all");
  // Dates and countdowns depend on the viewer's clock: render them in the browser only.
  const [now, setNow] = React.useState<number | null>(null);
  React.useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const [day, setDay] = React.useState<number | null>(null); // calendar view: the chosen day
  // Scrolled: a compact frosted header with the title and the Upcoming / Past switch (Figma Home · scrolled).
  const [scrolled, setScrolled] = React.useState(false);
  const [showAllOpen, setShowAllOpen] = React.useState(false);
  React.useEffect(() => {
    const on = () => setScrolled(window.scrollY > 90);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  // A request I sent that was accepted becomes a meeting the next time I open the app.
  React.useEffect(() => {
    if (!z.loading) void settleRequests();
  }, [z.loading, z.meet_requests]);
  if (now === null) return <div className="min-h-[60vh]" aria-busy="true" />;

  const me = z.me;
  const today = startOfDay(now);
  const picked = day ?? today;
  const invitesOf = (room: string) => z.meeting_invites.filter((i) => i.room === room);
  const groupOf = (m: Meeting) => (m.group_id ? z.groups.find((g) => g.id === m.group_id)?.name : undefined);
  /** Who it's with: the group's name, else the people ("Femi, Daniel +3 others"). */
  const withWhom = (m: Meeting) => {
    const g = groupOf(m);
    if (g) return g;
    const names = invitesOf(m.room).map((i) => first(i.name));
    if (!names.length) return m.share_by_link ? "Anyone with the link" : "Just you";
    return names.length <= 2 ? names.join(", ") : `${names.slice(0, 2).join(", ")} +${names.length - 2} ${names.length - 2 === 1 ? "other" : "others"}`;
  };

  const live = z.meetings.filter((m) => !m.cancelled_at && !m.booking_id);
  const upcoming: Row[] = [
    ...live
      .filter((m) => !isPast(m, now))
      .map((m) => {
        const start = nextStart(m, now - m.duration_min * 60000);
        return { key: m.room, start, mins: m.duration_min, title: m.title, sub: withWhom(m), href: `/meetings/${m.room}`, room: m.room, repeats: m.repeats !== "never", live: !!start && start <= now && now < start + m.duration_min * 60000 };
      }),
    ...bookings
      .filter((b) => ["confirmed", "pending_payment"].includes(b.status) && Date.parse(b.start) > now - 1800000)
      .map((b) => ({ key: `b-${b.id}`, start: Date.parse(b.start), mins: 30, title: b.event, sub: b.name, href: `/bookings/${b.id}`, room: b.id, repeats: false, live: Date.parse(b.start) <= now, color: typeColour(eventTypes, b.event) })),
  ].sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity));

  // Links with no time (Meet now, link-only). Figma has no list for these, so keep it short:
  // only ones made in the last day, at most three, the rest behind "See all".
  const createdAt = new Map(live.map((m) => [m.room, Date.parse(m.created_at)]));
  const allOpen = upcoming.filter((r) => r.start === null);
  const recentOpen = allOpen.filter((r) => now - (createdAt.get(r.room ?? "") ?? 0) < 86400000);
  const openLinks = showAllOpen ? allOpen : recentOpen.slice(0, 3);

  // Focus: the one meeting to act on now (live, or starting within 30 minutes). Never more than one.
  const focus = upcoming.find((r) => r.start !== null && (r.live || r.start - now <= 30 * 60000));
  const rest = upcoming.filter((r) => r !== focus);

  // Attention: people waiting on you.
  const waiting: Waiting[] = [
    ...z.meet_requests.filter((r) => r.status === "pending" && r.from_id !== me?.id).map((r) => ({ key: r.id, name: r.from_name, href: `/requests/${r.id}` })),
    ...z.contact_requests.map((r) => ({ key: r.id, name: r.owner_name ?? "Someone", href: "/people" })),
    ...z.meeting_invites.filter((i) => i.status === "pending" && i.owner_id !== me?.id).map((i) => ({ key: i.id, name: z.meetings.find((m) => m.room === i.room)?.title ?? "A meeting", href: `/meetings/${i.room}` })),
    ...z.meeting_invites.filter((i) => i.suggested_for && i.owner_id === me?.id).map((i) => ({ key: `s-${i.id}`, name: i.name, href: `/meetings/${i.room}` })),
    ...bookings.filter((b) => b.status === "pending_approval" && Date.parse(b.start) > now).map((b) => ({ key: b.id, name: b.name, href: `/bookings/${b.id}` })),
  ];

  const attention = waiting.length > 0 && (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <Link href={waiting.length > 1 ? "/requests" : waiting[0].href} className="bg-attention flex min-h-[60px] items-center gap-2.5 rounded-[22px] py-2.5 pr-2.5 pl-3 text-white shadow-[var(--shadow-attention)] transition-transform active:scale-[0.985]">
        <span className="flex shrink-0">
          {waiting.slice(0, 2).map((w, i) => (
            <PersonAvatar key={w.key} name={w.name} size={34} className={cn("ring-2 ring-white/70", i && "-ml-3")} />
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] leading-5 font-semibold">{waiting.length === 1 ? `${first(waiting[0].name)} wants to meet` : `${waiting.length} people want to meet`}</span>
          <span className="block text-[13px] text-white/85">Waiting on your reply</span>
        </span>
        <span className="grid h-9 shrink-0 place-items-center rounded-full bg-white px-3.5 text-sm font-semibold text-attention-text">Reply</span>
      </Link>
    </motion.div>
  );

  const focusCard = focus && focus.start !== null && (
    <motion.div initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="relative rounded-[26px] bg-focus p-5 text-white shadow-[var(--shadow-focus)] backdrop-blur-xl">
      <Link href={focus.href} className="block pr-[112px]">
        <p className={cn("flex items-center gap-2 text-sm font-semibold", focus.live ? "text-[#ff8a8f]" : "text-attention-on-dark")}>
          <span className={cn("size-2 rounded-full", focus.live ? "animate-pulse bg-danger ring-4 ring-danger/25" : "bg-attention-on-dark")} />
          {focus.live ? `Live now · ${Math.max(1, Math.round((now - focus.start) / 60000))} min in` : `Next · ${away(focus.start, now)}`}
        </p>
        <p className="mt-1.5 truncate font-display text-[26px] leading-[30px] font-bold tracking-[-0.6px]">{focus.title}</p>
        <p className="mt-1 truncate text-[15px] text-focus-ink-muted">
          {fmtTime(focus.start)} – {fmtTime(focus.start + focus.mins * 60000)} · {focus.sub}
        </p>
      </Link>
      <Link href={`/room/${focus.room}`} className={cn("absolute top-1/2 right-5 grid h-11 -translate-y-1/2 place-items-center rounded-full px-4 text-[15px] font-semibold transition-transform active:scale-95", focus.live ? "bg-brand text-white shadow-[var(--shadow-fab)]" : "bg-white text-ink")}>
        {focus.live ? "Join" : "Join early"}
      </Link>
    </motion.div>
  );

  /** One meeting inside a glass group: time, title and who, how long. */
  const row = (r: Row, opts: { soon?: boolean } = {}) => (
    <Link key={r.key} href={r.href} className="flex min-h-[72px] items-center gap-3 border-b border-line/70 px-4 py-3 transition-colors last:border-b-0 active:bg-white/50">
      <span className="relative w-[52px] shrink-0">
        {/* Flow 8 step 7: a booked meeting has a bar in its type's colour beside the time. */}
        {r.color && <span aria-hidden className="absolute top-0.5 bottom-0.5 -left-2.5 w-[3px] rounded-full" style={{ background: r.color }} />}
        <span className="block text-base font-semibold tabular-nums">{r.start !== null ? fmtTime(r.start) : "Any"}</span>
        {opts.soon && r.start !== null && r.start - now < 3600000 && r.start > now && <span className="block text-xs font-semibold text-attention-text">{away(r.start, now, true)}</span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[17px] leading-[22px] font-medium">{r.title}</span>
          {r.color && <Ticket className="size-4 shrink-0" style={{ color: r.color }} aria-label="Booked" />}
          {r.repeats && <Repeat className="size-3.5 shrink-0 text-ink-faint" strokeWidth={2} aria-label="Repeats" />}
          {!opts.soon && r.start !== null && r.start > now && r.start - now < 6 * 3600000 && startOfDay(r.start) === today && (
            <span className="shrink-0 rounded-full bg-attention-soft px-1.5 py-0.5 text-[11px] leading-none font-semibold text-attention-text">{away(r.start, now, true)}</span>
          )}
        </span>
        <span className="mt-0.5 block truncate text-sm text-ink-muted">{r.sub}</span>
      </span>
      <span className="shrink-0 text-sm text-ink-muted tabular-nums">{dur(r.mins)}</span>
    </Link>
  );

  const dayLabel = (t0: number) => {
    if (t0 === today) return focus ? "Later today" : "Today";
    if (t0 === today + DAY) return `Tomorrow · ${fmtDay(t0)}`;
    return fmtDate(t0);
  };

  /* ---------- upcoming (list) ---------- */
  const byDay = new Map<number, Row[]>();
  for (const r of rest) {
    const k = r.start === null ? -1 : startOfDay(r.start);
    byDay.set(k, [...(byDay.get(k) ?? []), r]);
  }
  const dayKeys = [...byDay.keys()].filter((k) => k !== -1).sort((a, b) => a - b);
  const nextUp = rest.find((r) => r.start !== null);
  const sentWaiting = z.meet_requests.filter((r) => r.status === "pending" && r.from_id === me?.id);
  const pastAllCount = live.filter((m) => isPast(m, now)).length;
  const nothingAtAll = !z.loading && upcoming.length === 0 && waiting.length === 0 && sentWaiting.length === 0;

  const upcomingList = nothingAtAll ? (
    pastAllCount === 0 ? (
      <section className="pt-2">
        <SectionLabel className="mb-2 px-0.5 text-sm font-medium">Start here</SectionLabel>
        <GlassCard className="overflow-hidden">
          <NewActionSheet>
            <button className="flex min-h-[64px] w-full items-center gap-3 border-b border-[#eceaf2] px-4 text-left">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#eeeefe] text-[#4546d6]"><Video className="size-[18px]" /></span>
              <span className="min-w-0 flex-1"><span className="block text-base font-semibold">Start a meeting now</span><span className="block truncate text-sm text-ink-muted">Share the link and talk straight away</span></span>
              <ChevronRight className="size-5 shrink-0 text-[#a29eb0]" />
            </button>
          </NewActionSheet>
          {[
            { href: "/meet/new", icon: CalendarDays, t: "Schedule a meeting", s: "Pick a time and invite people" },
            { href: "/meet/ask", icon: Clock, t: "Find a time", s: "Offer times and let people choose" },
            { href: "/booking", icon: Ticket, t: "Let people book you", s: "One link, your hours, paid or free" },
          ].map((r) => (
            <Link key={r.href} href={r.href} className="flex min-h-[64px] items-center gap-3 border-b border-[#eceaf2] px-4 last:border-0">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#eeeefe] text-[#4546d6]"><r.icon className="size-[18px]" /></span>
              <span className="min-w-0 flex-1"><span className="block text-base font-semibold">{r.t}</span><span className="block truncate text-sm text-ink-muted">{r.s}</span></span>
              <ChevronRight className="size-5 shrink-0 text-[#a29eb0]" />
            </Link>
          ))}
        </GlassCard>
      </section>
    ) : (
    <div className="flex flex-col items-center pt-[8vh] text-center">
      <motion.span initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 160, damping: 16 }} className="bg-attention block size-[120px] rounded-full shadow-[0_24px_60px_rgba(242,112,158,0.45)]" style={{ backgroundImage: "radial-gradient(circle at 32% 28%, #ffb38f, #f2709e 62%, #e06aa8)" }} />
      <h2 className="mt-9 text-[22px] leading-[27px] font-bold">Your calendar is clear</h2>
      <p className="mt-2.5 max-w-[250px] text-base leading-[22px] text-ink-muted">When you set up a meeting or someone books you, it shows up here.</p>
      <Button size="lg" className="mt-6 w-full" onClick={() => router.push("/meet/new")}>
        <Plus className="size-5" /> New meeting
      </Button>
      <Link href="/event-types" className="glass mt-3 grid h-[52px] w-full place-items-center rounded-full text-base font-semibold">
        Share your booking link
      </Link>
    </div>
    )
  ) : (
    <div className="space-y-5">
      {!focus && !byDay.has(today) && (
        <section>
          <SectionLabel className="mb-2 px-0.5 text-sm font-medium">Today</SectionLabel>
          <GlassCard className="flex min-h-[68px] items-center gap-3.5 px-4 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-tint text-accent-text">
              <Sun className="size-[18px]" strokeWidth={1.75} />
            </span>
            <span className="min-w-0">
              <span className="block text-base font-semibold">Nothing on today</span>
              <span className="block truncate text-sm text-ink-muted">{nextUp ? `Next up is ${nextUp.title}, ${startOfDay(nextUp.start!) === today + DAY ? "tomorrow" : fmtDay(nextUp.start!)} ${fmtTime(nextUp.start!)}` : "You’re free all day."}</span>
            </span>
          </GlassCard>
        </section>
      )}
      {dayKeys.map((k) => (
        <section key={k}>
          <SectionLabel className="mb-2 px-0.5 text-sm font-medium">{dayLabel(k)}</SectionLabel>
          <GlassCard className="overflow-hidden">{byDay.get(k)!.map((r) => row(r))}</GlassCard>
        </section>
      ))}
      {sentWaiting.length > 0 && (
        <section>
          <SectionLabel className="mb-2 px-0.5 text-sm font-medium">Waiting on a reply</SectionLabel>
          <GlassCard className="overflow-hidden">
            {sentWaiting.map((r) => (
              <Link key={r.id} href={`/requests/${r.id}`} className="flex min-h-[68px] items-center gap-3 border-b border-line/70 px-4 py-3 last:border-b-0 active:bg-white/50">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-tint text-accent-text"><Clock className="size-[18px]" strokeWidth={1.75} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] leading-[22px] font-medium">{r.about?.split(/[.!?]/)[0]?.slice(0, 40) || `Meeting ${first(r.to_name)}`}</span>
                  <span className="mt-0.5 block truncate text-sm text-ink-muted">{r.to_name} · {r.options.length} {r.options.length === 1 ? "option" : "options"}</span>
                </span>
                <span className="shrink-0 text-sm text-ink-muted">{dur(r.duration_min)}</span>
              </Link>
            ))}
          </GlassCard>
        </section>
      )}
      {allOpen.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between px-0.5">
            <SectionLabel className="text-sm font-medium">Open links</SectionLabel>
            {allOpen.length > openLinks.length && (
              <button onClick={() => setShowAllOpen((v) => !v)} className="text-[14px] font-semibold text-accent-text">
                {showAllOpen ? "Show less" : `See all ${allOpen.length}`}
              </button>
            )}
          </div>
          {openLinks.length > 0 && <GlassCard className="overflow-hidden">{openLinks.map((r) => row(r))}</GlassCard>}
        </section>
      )}
    </div>
  );

  /* ---------- calendar (week strip) ---------- */
  const weekStart = (() => {
    const d = new Date(picked);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime();
  })();
  const week = Array.from({ length: 7 }, (_, i) => startOfDay(new Date(weekStart + i * DAY + 3600000 * 12)));
  const on = (d: number) => upcoming.filter((r) => r.start !== null && startOfDay(r.start) === d);
  const dayRows = on(picked);
  const calendar = (
    <div>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-lg leading-6 font-bold">{new Date(picked).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
        <button aria-label="Previous week" onClick={() => setDay(picked - 7 * DAY)} className="grid size-9 place-items-center rounded-full bg-white/80 shadow-[var(--shadow-card)] transition-transform active:scale-90">
          <ChevronLeft className="size-[18px]" strokeWidth={2} />
        </button>
        <button aria-label="Next week" onClick={() => setDay(picked + 7 * DAY)} className="grid size-9 place-items-center rounded-full bg-white/80 shadow-[var(--shadow-card)] transition-transform active:scale-90">
          <ChevronRight className="size-[18px]" strokeWidth={2} />
        </button>
      </div>
      <GlassCard className="mt-3 grid grid-cols-7 p-1.5">
        {week.map((d) => {
          const sel = d === picked;
          const n = on(d).length;
          return (
            <button key={d} onClick={() => setDay(d)} aria-pressed={sel} aria-label={`${fmtDate(d)}, ${n} ${n === 1 ? "meeting" : "meetings"}`} className={cn("relative flex h-[68px] flex-col items-center rounded-[16px] pt-2 transition-colors", sel ? "text-white" : "text-ink")}>
              {sel && <motion.span layoutId="cal-day" className="absolute inset-0 rounded-[16px] bg-brand shadow-[var(--shadow-fab)]" transition={{ type: "spring", stiffness: 480, damping: 36 }} />}
              <span className={cn("relative text-[13px]", sel ? "text-white/90" : "text-ink-muted")}>{new Date(d).toLocaleDateString(undefined, { weekday: "short" })}</span>
              <span className={cn("relative mt-0.5 text-lg leading-6 font-semibold tabular-nums", !sel && d < today && "text-ink-faint")}>{new Date(d).getDate()}</span>
              <span className="relative mt-0.5 flex h-1.5 gap-[3px]">
                {Array.from({ length: Math.min(3, n) }, (_, i) => (
                  <span key={i} className={cn("size-1 rounded-full", sel ? "bg-white" : "bg-brand")} />
                ))}
              </span>
            </button>
          );
        })}
      </GlassCard>
      <SectionLabel className="mt-5 mb-2 px-0.5 text-sm font-medium">
        {fmtDay(picked)}
        {dayRows.length > 0 && ` · ${dayRows.length} ${dayRows.length === 1 ? "meeting" : "meetings"}`}
      </SectionLabel>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={picked} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          {dayRows.length ? (
            <GlassCard className="overflow-hidden">{dayRows.map((r) => row(r, { soon: true }))}</GlassCard>
          ) : (
            <GlassCard className="flex flex-col items-center px-5 py-7 text-center">
              <p className="text-base font-semibold">Nothing on {new Date(picked).toLocaleDateString(undefined, { weekday: "long" })}</p>
              <p className="mt-1.5 text-sm text-ink-muted">You’re free all day.</p>
              {picked >= today && (
                <Link href={`/meet/new?day=${dateKey(picked)}`} className="mt-4 grid h-10 place-items-center rounded-full bg-accent-soft px-4 text-[15px] font-semibold text-accent-text transition-transform active:scale-95">
                  Plan something for {new Date(picked).toLocaleDateString(undefined, { weekday: "short" })}
                </Link>
              )}
            </GlassCard>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );

  /* ---------- past ---------- */
  const myOpen = (room: string) => z.items.filter((i) => i.room === room && !i.assignee_name && !i.done_at).length;
  const pastAll = live.filter((m) => isPast(m, now)).sort((a, b) => Date.parse(b.scheduled_for ?? b.created_at) - Date.parse(a.scheduled_for ?? a.created_at));
  const withItems = pastAll.filter((m) => myOpen(m.room) > 0);
  const past = filter === "items" ? withItems : filter === "recurring" ? pastAll.filter((m) => m.repeats !== "never") : pastAll;
  const when = (m: Meeting) => Date.parse(m.scheduled_for ?? m.created_at);
  const thisWeek = today - ((new Date(today).getDay() + 6) % 7) * DAY;
  const bucket = (m: Meeting) => {
    const d = startOfDay(when(m));
    if (d === today) return "Today";
    if (d >= thisWeek) return "This week";
    if (d >= thisWeek - 7 * DAY) return "Last week";
    return new Date(d).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  };
  const buckets = Array.from(new Set(past.map(bucket)));
  const pastList = (
    <div>
      <div className="-mx-6 flex items-center gap-2 overflow-x-auto px-6 pb-1 scrollbar-none">
        <Chip selected={filter === "all"} onClick={() => setFilter("all")}>All</Chip>
        <Chip selected={filter === "items"} onClick={() => setFilter("items")} className="flex items-center gap-2">
          My items
          {withItems.length > 0 && <span className={cn("rounded-full px-1.5 py-0.5 text-xs leading-none", filter === "items" ? "bg-white/25" : "bg-accent-soft text-accent-text")}>{withItems.length}</span>}
        </Chip>
        <Chip selected={filter === "recurring"} onClick={() => setFilter("recurring")}>Recurring</Chip>
        <button aria-label="Show everything" onClick={() => setFilter("all")} className="glass ml-auto grid size-10 shrink-0 place-items-center rounded-full">
          <ListFilter className="size-[18px]" strokeWidth={1.75} />
        </button>
      </div>
      <div className="mt-4 space-y-5">
        {buckets.map((b) => (
          <section key={b}>
            <SectionLabel className="mb-2 px-0.5 text-sm font-medium">{b}</SectionLabel>
            <GlassCard className="overflow-hidden">
              {past.filter((m) => bucket(m) === b).map((m) => {
                const open = myOpen(m.room);
                return (
                  <Link key={m.room} href={`/meetings/${m.room}`} className="flex min-h-[66px] items-center gap-3 border-b border-line/70 px-4 py-2.5 last:border-b-0 active:bg-white/50">
                    <span className="w-[44px] shrink-0">
                      <span className="block text-xs text-ink-muted">{new Date(when(m)).toLocaleDateString(undefined, { weekday: "short" })}</span>
                      <span className="block text-[17px] leading-5 font-bold tabular-nums">{new Date(when(m)).getDate()}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        {m.repeats !== "never" && <Repeat className="size-3.5 shrink-0 text-ink-muted" strokeWidth={2} aria-label="Repeats" />}
                        <span className="truncate text-base font-semibold">{m.title}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-ink-muted">{withWhom(m)}</span>
                    </span>
                    {open > 0 && (
                      <span className="flex h-7 shrink-0 items-center gap-1 rounded-full bg-accent-soft px-2.5 text-[13px] font-semibold text-accent-text" aria-label={`${open} open ${open === 1 ? "item" : "items"} yours`}>
                        <Square className="size-3" strokeWidth={2.5} /> {open}
                      </span>
                    )}
                  </Link>
                );
              })}
            </GlassCard>
          </section>
        ))}
        {!z.loading && past.length === 0 && <p className="px-0.5 py-6 text-[15px] text-ink-muted">{filter === "all" ? "Meetings you’ve had show up here, with what was decided." : "Nothing matches that filter."}</p>}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[560px] lg:mx-0">
      <AnimatePresence>
        {scrolled && mode === "list" && (
          <motion.div initial={{ y: -64, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -64, opacity: 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-x-0 top-0 z-30 border-b border-white/60 bg-white/55 backdrop-blur-xl lg:left-[240px]">
            <div className="mx-auto flex h-[60px] max-w-[560px] items-center gap-3 px-6 pt-[env(safe-area-inset-top)] lg:mx-0 lg:px-12">
              <p className="flex-1 text-lg font-bold">{t.meetings}</p>
              <div role="tablist" className="flex rounded-full bg-accent-tint p-0.5">
                {(["upcoming", "past"] as const).map((v) => (
                  <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={cn("h-8 rounded-full px-3 text-[13px] capitalize transition-colors", view === v ? "bg-white font-semibold text-ink shadow-[0_1px_4px_rgba(60,50,120,0.12)]" : "font-medium text-ink-muted")}>
                    {v}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!z.demo && <PushCard userId={me?.self ?? null} />}
      <div className="flex items-center gap-2.5">
        <h1 className="min-w-0 flex-1 truncate text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{t.meetings}</h1>
        {/* list / calendar */}
        <div role="tablist" aria-label="View" className="flex rounded-full bg-accent-tint p-1">
          {([["list", List, "List"], ["calendar", CalendarDays, "Calendar"]] as const).map(([v, Icon, label]) => (
            <button key={v} role="tab" aria-selected={mode === v} aria-label={label} onClick={() => setMode(v)} className={cn("relative grid size-9 place-items-center rounded-full transition-colors", mode === v ? "text-accent-text" : "text-ink-muted")}>
              {mode === v && <motion.span layoutId="home-mode" className="absolute inset-0 rounded-full bg-white shadow-[0_2px_8px_rgba(60,50,120,0.14)]" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
              <Icon className="relative size-[18px]" strokeWidth={1.75} />
            </button>
          ))}
        </div>
        <NewActionSheet>
          <Button className="hidden lg:inline-flex">
            <Plus className="size-[18px]" /> New meeting
          </Button>
        </NewActionSheet>
        <HeaderAvatar className="lg:hidden" />
      </div>

      {mode === "list" && <Segmented className="mt-4" value={view} onChange={setView} options={[{ value: "upcoming", label: "Upcoming" }, { value: "past", label: "Past" }]} />}

      <div className="mt-3.5 space-y-3">
        {(mode === "calendar" || view === "upcoming") && attention}
        {mode === "list" && view === "upcoming" && focusCard}
      </div>

      <div className="mt-5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={mode === "calendar" ? "cal" : view} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
            {mode === "calendar" ? calendar : view === "upcoming" ? upcomingList : pastList}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
