"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers";
import { verticals } from "@/lib/verticals";
import { useBookings } from "@/lib/data";
import { NewActionSheet } from "@/components/app/new-action-sheet";
import { HeaderAvatar } from "@/components/app/header-avatar";
import { AvatarStack, PersonAvatar, SectionLabel, Segmented, ZIcon } from "@/components/app/zora";
import { ItemRow } from "@/components/app/item-row";
import { useHeroIntro, useStagger } from "@/components/app/fx";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { PushCard } from "@/components/app/notifications";
import { type Meeting, first, fmtDate, fmtDay, fmtTime, isPast, nextStart, repeatLabel, settleRequests, useZora } from "@/lib/zora";

function countdown(start: number, now: number) {
  const mins = Math.round((start - now) / 60000);
  if (mins <= 0) return "Happening now";
  if (mins < 60) return `In ${mins} min · starts at ${fmtTime(start)}`;
  if (mins < 1440) return `In ${Math.round(mins / 60)} h · starts at ${fmtTime(start)}`;
  return `${fmtDate(start)} · ${fmtTime(start)}`;
}

type Waiting = { key: string; name: string; text: string; sub?: string; action: string; href: string };

export default function MeetingsHome() {
  const router = useRouter();
  const { vertical } = useApp();
  const t = verticals[vertical];
  const z = useZora();
  const { rows: bookings } = useBookings();
  const [view, setView] = React.useState<"upcoming" | "past">("upcoming");
  // Greeting, dates and countdowns depend on the viewer's clock and timezone: render them in the browser only.
  const [mounted, setMounted] = React.useState(false);
  const heroRef = useHeroIntro<HTMLDivElement>([mounted, z.loading]);
  const rowsRef = useStagger<HTMLDivElement>([mounted, z.loading]);
  React.useEffect(() => setMounted(true), []);
  // A request I sent that was accepted becomes a meeting the next time I open the app.
  React.useEffect(() => {
    if (!z.loading) void settleRequests();
  }, [z.loading, z.meet_requests]);
  if (!mounted) return <div className="min-h-[60vh]" aria-busy="true" />;

  const now = Date.now();
  const me = z.me;
  const firstName = me ? first(me.name) : "there";
  const hour = new Date().getHours();
  const partOfDay = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
  const invitesOf = (room: string) => z.meeting_invites.filter((i) => i.room === room);

  const live = z.meetings.filter((m) => !m.cancelled_at);
  const upcoming = live
    .filter((m) => !isPast(m, now))
    .map((m) => ({ m, start: nextStart(m, now) }))
    .sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity));
  const next = upcoming.find((u) => u.start !== null) ?? upcoming[0];
  const rest = upcoming.filter((u) => u !== next);
  const past = live.filter((m) => isPast(m, now)).sort((a, b) => Date.parse(b.scheduled_for ?? b.created_at) - Date.parse(a.scheduled_for ?? a.created_at));
  const booked = bookings.filter((b) => ["confirmed", "pending_payment"].includes(b.status) && Date.parse(b.start) > now - 3600000).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

  const waiting: Waiting[] = [
    ...z.contact_requests.map((r) => ({ key: r.id, name: r.owner_name ?? "Someone", text: "wants to add you", action: "Answer", href: "/people" })),
    ...z.meet_requests.filter((r) => r.status === "pending" && r.from_id !== me?.id).map((r) => ({ key: r.id, name: r.from_name, text: "wants to meet", sub: `Offered ${r.options.length} ${r.options.length === 1 ? "time" : "times"}`, action: "Pick a time", href: `/requests/${r.id}` })),
    ...z.meeting_invites.filter((i) => i.status === "pending" && i.owner_id !== me?.id).map((i) => ({ key: i.id, name: z.meetings.find((m) => m.room === i.room)?.title ?? "A meeting", text: "· you’re invited", action: "Answer", href: `/meetings/${i.room}` })),
    ...z.meeting_invites.filter((i) => i.suggested_for && i.owner_id === me?.id).map((i) => ({ key: i.id, name: i.name, text: "wants to move it", sub: `Suggests ${fmtDay(i.suggested_for!)} ${fmtTime(i.suggested_for!)}`, action: "See", href: `/meetings/${i.room}` })),
    ...bookings.filter((b) => b.status === "pending_approval" && Date.parse(b.start) > now).map((b) => ({ key: b.id, name: b.name, text: "wants to book you", sub: b.event, action: "Review", href: "/bookings" })),
  ];
  const myItems = z.items.filter((i) => !i.assignee_name).sort((a, b) => Number(!!a.done_at) - Number(!!b.done_at) || (a.due_on ?? "9").localeCompare(b.due_on ?? "9"));

  const heroInv = next ? invitesOf(next.m.room) : [];
  const accepted = heroInv.filter((i) => i.status === "accepted");
  const hero = (
    <div ref={heroRef} className="relative min-h-[154px] overflow-hidden rounded-xl bg-[#1f1d2b] p-5 lg:min-h-[189px] lg:p-8">
      <span data-rings className="pointer-events-none absolute -top-[90px] -right-[42px] block size-[260px] lg:hidden"><img src="/zora/rings.svg" alt="" className="hero-rings size-full max-w-none" /></span>
      <span data-rings className="pointer-events-none absolute -top-[110px] -right-[110px] hidden size-[420px] lg:block"><img src="/zora/rings-lg.svg" alt="" className="hero-rings size-full max-w-none" /></span>
      {next ? (
        <>
          <Link href={`/meetings/${next.m.room}`} className="relative block pr-2 lg:pr-[150px]">
            <p data-hero className="text-[13px] font-semibold text-accent-tint lg:text-sm">{next.start ? countdown(next.start, now) : "Open link · anytime"}</p>
            <p data-hero className="mt-2 truncate font-display text-[26px] leading-tight font-bold tracking-[-0.6px] text-white lg:mt-2.5 lg:text-[34px] lg:tracking-[-0.9px]">{next.m.title}</p>
            <div data-hero className="mt-3 flex min-h-10 items-center gap-2.5 pr-[112px] lg:mt-4 lg:pr-0">
              {accepted.length > 0 && <span className="hidden lg:block"><AvatarStack names={accepted.map((i) => i.name)} size={34} ring max={5} /></span>}
              <p className="text-[13px] leading-[1.45] text-call-ink-muted lg:text-sm">
                {heroInv.length ? `Call · ${accepted.length} in, ${heroInv.filter((i) => i.status === "pending").length} pending` : "Call · by link"}
                {next.m.agenda.length > 0 && <><br className="lg:hidden" /><span className="hidden lg:inline"> · </span>{next.m.agenda.length} on the agenda</>}
              </p>
            </div>
          </Link>
          <Button asChild data-hero-pop variant="surface" className="absolute right-5 bottom-5 h-10 px-4 lg:top-1/2 lg:right-8 lg:bottom-auto lg:h-14 lg:-translate-y-1/2 lg:px-6 lg:text-[15px] lg:font-normal">
            <Link href={`/room/${next.m.room}`}>{next.start && next.start - now > 5 * 60000 ? "Join early" : "Join"}</Link>
          </Button>
        </>
      ) : (
        <div className="relative">
          <p className="text-[13px] font-semibold text-accent-tint lg:text-sm">{z.loading ? "Loading…" : "Nothing coming up"}</p>
          <p className="mt-2 font-display text-[26px] leading-tight font-bold tracking-[-0.6px] text-white lg:text-[34px]">You’re free</p>
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-[13px] leading-[1.45] text-call-ink-muted lg:text-sm">Make a meeting, or ask someone to meet.</p>
            <Button variant="surface" className="h-10 px-4" onClick={() => router.push("/meet/new")}>New meeting</Button>
          </div>
        </div>
      )}
    </div>
  );

  const waitingList = waiting.map((w, i) => (
    <motion.div key={w.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.06, duration: 0.35 }} whileTap={{ scale: 0.985 }}>
    <Link href={w.href} className="flex min-h-[60px] items-center gap-3 rounded-lg bg-surface px-3.5 py-3 lg:flex-wrap lg:p-[18px]">
      <PersonAvatar name={w.name} size={36} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px]"><b className="font-semibold">{first(w.name)}</b> {w.text}</span>
        {w.sub && <span className="hidden truncate text-[13px] text-ink-muted lg:block">{w.sub}</span>}
      </span>
      <span className="text-sm font-semibold text-accent-text lg:hidden">{w.action}</span>
      <span className="hidden w-full lg:block"><span className="inline-flex h-10 items-center rounded-full bg-ink px-4 text-sm font-semibold text-background">{w.action}</span></span>
    </Link>
    </motion.div>
  ));

  const row = (m: Meeting, start: number | null) => {
    const inv = invitesOf(m.room);
    const noReply = inv.filter((i) => i.status === "pending").length;
    const open = z.items.filter((i) => i.room === m.room && !i.done_at).length;
    return (
      <Link key={m.room} href={`/meetings/${m.room}`} className="flex items-center gap-3.5 border-b border-line py-3.5 last:border-b-0 lg:gap-[18px] lg:py-[18px] lg:last:border-b">
        <span className="w-[52px] shrink-0 lg:w-[92px]">
          <span className="block text-[13px] text-ink-muted lg:text-sm">{start ? fmtDay(start) : "Anytime"}</span>
          {start && <span className="block text-[15px] font-semibold tabular-nums lg:hidden">{fmtTime(start)}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium">{m.title}</span>
          <span className="mt-[3px] block truncate text-[13px] text-ink-muted">
            <span className="hidden lg:inline">{start ? `${fmtTime(start)} · ` : ""}</span>
            Call · {m.repeats !== "never" ? repeatLabel(m) : inv.length ? `${inv.filter((i) => i.status === "accepted").length} of ${inv.length} in` : "by link"}
          </span>
        </span>
        {noReply > 0 ? (
          <span className="flex items-center gap-1.5 text-[13px] font-semibold text-accent-text"><span className="size-1.5 rounded-full bg-brand" />{noReply} no reply</span>
        ) : open > 0 ? (
          <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-muted"><ZIcon name="list-sm" className="size-3.5" />{open} open {open === 1 ? "item" : "items"}</span>
        ) : null}
        {inv.length > 0 && <span className="hidden lg:block"><AvatarStack names={inv.map((i) => i.name)} size={28} max={3} /></span>}
      </Link>
    );
  };

  const weekAgo = now - 7 * 86400000;
  const pastRow = (m: Meeting) => {
    const inv = invitesOf(m.room);
    const mine = z.items.filter((i) => i.room === m.room && !i.assignee_name && !i.done_at).length;
    return (
      <Link key={m.room} href={`/meetings/${m.room}`} className="flex items-center gap-3.5 border-b border-line py-3.5 last:border-b-0">
        <span className="w-[52px] shrink-0 text-[13px] text-ink-muted">{fmtDay(m.scheduled_for ?? m.created_at)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium">{m.title}</span>
          <span className="mt-[3px] block truncate text-[13px] text-ink-muted">
            {inv.length <= 1 ? `One-to-one · ${m.duration_min} min` : `${inv.filter((i) => i.status === "accepted").length} of ${inv.length} came`}
            {mine > 0 && ` · ${mine} ${mine === 1 ? "item" : "items"} yours`}
          </span>
        </span>
        {inv.length > 0 && <AvatarStack names={inv.map((i) => i.name)} size={28} max={4} />}
      </Link>
    );
  };
  const lastWeek = past.filter((m) => Date.parse(m.scheduled_for ?? m.created_at) >= weekAgo);
  const earlier = past.filter((m) => Date.parse(m.scheduled_for ?? m.created_at) < weekAgo);

  return (
    <div>
      {!z.demo && <PushCard userId={z.me?.self ?? null} />}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-ink-muted lg:hidden">{partOfDay}, {firstName} · {fmtDate(now)}</p>
          <p className="hidden text-sm text-ink-muted lg:block">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="mt-1 text-[32px] leading-[1.1] font-bold tracking-[-0.9px] lg:mt-1.5 lg:text-[34px] lg:tracking-[-1px]">
            <span className="lg:hidden">{t.meetings}</span>
            <span className="hidden lg:inline">{partOfDay}, {firstName}</span>
          </h1>
        </div>
        <Link href="/calendar" className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-accent-soft px-4 text-sm font-semibold text-accent-text transition-transform active:scale-95 lg:h-[52px] lg:px-5 lg:text-[15px]"><ZIcon name="calendar" className="size-[18px]" /> Calendar</Link>
        <HeaderAvatar className="lg:hidden" />
        <NewActionSheet>
          <Button className="hidden h-[52px] px-[22px] text-[15px] lg:inline-flex"><ZIcon name="plus-sm" className="size-[18px]" /> New {t.meeting.toLowerCase()}</Button>
        </NewActionSheet>
      </div>

      <Segmented className="mt-[18px] lg:hidden" value={view} onChange={setView} options={[{ value: "upcoming", label: "Upcoming" }, { value: "past", label: "Past" }]} />

      <div className="lg:mt-7 lg:flex lg:items-start lg:gap-10">
        <section className="min-w-0 lg:flex-1">
          <div className={view === "past" ? "hidden lg:block" : undefined}>
            <div className="mt-4 lg:mt-0">{hero}</div>
            {waiting.length > 0 && (
              <div className="lg:hidden">
                <SectionLabel className="mt-5">Waiting on you</SectionLabel>
                <div className="mt-2 flex flex-col gap-2">{waitingList}</div>
              </div>
            )}
            <SectionLabel className="mt-5 lg:mt-9">Coming up</SectionLabel>
            {rest.length === 0 && booked.length === 0 && !z.loading && <p className="py-4 text-sm text-ink-muted">{next ? "Nothing else coming up." : "No meetings yet. Tap + to make one."}</p>}
            <div ref={rowsRef}>
              {rest.map((u) => row(u.m, u.start))}
              {booked.map((b) => (
                <Link key={b.id} href={`/bookings/${b.id}`} className="flex items-center gap-3.5 border-b border-line py-3.5 last:border-b-0 lg:gap-[18px] lg:py-[18px]">
                  <span className="w-[52px] shrink-0 lg:w-[92px]">
                    <span className="block text-[13px] text-ink-muted lg:text-sm">{fmtDay(b.start)}</span>
                    <span className="block text-[15px] font-semibold tabular-nums lg:hidden">{fmtTime(b.start)}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-medium">{b.event}</span>
                    <span className="mt-[3px] block truncate text-[13px] text-ink-muted">Booked by {b.name}</span>
                  </span>
                  {b.status === "pending_payment" && <span className="flex items-center gap-1.5 text-[13px] font-semibold text-accent-text"><span className="size-1.5 rounded-full bg-brand" />Not paid yet</span>}
                </Link>
              ))}
            </div>
          </div>

          <div className={view === "past" ? "mt-2 lg:hidden" : "hidden"}>
            {past.length === 0 && <p className="py-6 text-sm text-ink-muted">Meetings show up here once they’re over.</p>}
            {lastWeek.length > 0 && <><SectionLabel className="mt-4">Last week</SectionLabel>{lastWeek.map(pastRow)}</>}
            {earlier.length > 0 && <><SectionLabel className="mt-5">Earlier</SectionLabel>{earlier.map(pastRow)}</>}
          </div>

          {past.length > 0 && (
            <div className="hidden lg:block">
              <SectionLabel className="mt-8">Recent recaps</SectionLabel>
              <div className="mt-2 grid grid-cols-3 gap-2.5">
                {past.slice(0, 3).map((m) => {
                  const items = z.items.filter((i) => i.room === m.room).length;
                  return (
                    <Link key={m.room} href={`/meetings/${m.room}`} className="flex flex-col gap-1.5 rounded-lg bg-surface p-4">
                      <span className="text-[13px] text-ink-muted">{fmtDay(m.scheduled_for ?? m.created_at)}</span>
                      <span className="truncate text-base font-semibold">{m.title}</span>
                      <span className="text-[13px] text-ink-muted">{[m.decisions.length ? `${m.decisions.length} ${m.decisions.length === 1 ? "decision" : "decisions"}` : "", items ? `${items} ${items === 1 ? "item" : "items"}` : ""].filter(Boolean).join(" · ") || "No recap yet"}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <aside className="hidden w-[360px] shrink-0 lg:block">
          <SectionLabel>Waiting on you</SectionLabel>
          <div className="mt-3 flex flex-col gap-2">{waitingList.length ? waitingList : <p className="rounded-lg bg-surface p-[18px] text-sm text-ink-muted">Nothing is waiting on you.</p>}</div>
          <SectionLabel className="mt-7">Your items</SectionLabel>
          <div className="mt-3 rounded-lg bg-surface px-5 py-1.5">
            {myItems.length === 0 && <p className="py-3.5 text-sm text-ink-muted">Nothing owed. Items from your meetings land here.</p>}
            {myItems.slice(0, 5).map((i) => <ItemRow key={i.id} item={i} compact />)}
          </div>
        </aside>
      </div>
    </div>
  );
}
