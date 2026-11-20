"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import { useApp } from "@/components/providers";
import { verticals } from "@/lib/verticals";
import { useBookings, useSession } from "@/lib/data";
import { useMeetings, startInstantMeeting, meetingUrl } from "@/lib/meetings";
import { WorkspaceBoard } from "@/components/app/workspace-board";
import { NewActionSheet } from "@/components/app/new-action-sheet";
import { HeaderAvatar } from "@/components/app/header-avatar";
import { InstallAppButton } from "@/components/install-app";
import { PersonAvatar, SectionLabel, Segmented, ZIcon } from "@/components/app/zora";
import { Button } from "@/components/ui/button";

type Row = { id: string; title: string; start: number | null; who?: string; sub: string; href: string; link: string; note?: { text: string; attention?: boolean } };
type PastRow = { id: string; title: string; at: number; href: string };

const dayLabel = (t: number) => new Date(t).toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
const timeLabel = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });

function countdown(start: number, now: number) {
  const mins = Math.round((start - now) / 60000);
  if (mins <= 0) return "Happening now";
  if (mins < 60) return `In ${mins} min · starts at ${timeLabel(start)}`;
  if (mins < 1440) return `In ${Math.round(mins / 60)} h · starts at ${timeLabel(start)}`;
  return `${new Date(start).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })} · ${timeLabel(start)}`;
}

export default function MeetingsHome() {
  const router = useRouter();
  const { vertical } = useApp();
  const t = verticals[vertical];
  const { profile } = useSession();
  const { rows: bookings, loading } = useBookings();
  const meetings = useMeetings();
  const [view, setView] = React.useState<"upcoming" | "past">("upcoming");
  const [starting, setStarting] = React.useState(false);
  // Greeting, dates and countdowns depend on the viewer's clock and timezone: render them in the browser only.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="min-h-[60vh]" aria-busy="true" />;

  const now = Date.now();
  const firstName = profile?.full_name?.split(" ")[0] ?? "there";
  const hour = new Date().getHours();
  const partOfDay = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";

  const waiting = bookings.filter((b) => b.status === "pending_approval" && Date.parse(b.start) > now);
  const booked: Row[] = bookings
    .filter((b) => ["confirmed", "pending_payment"].includes(b.status) && Date.parse(b.start) > now - 3600000)
    .map((b) => ({
      id: b.id,
      title: b.event,
      start: Date.parse(b.start),
      who: b.name,
      sub: `Call · with ${b.name}`,
      href: `/room/${b.id}`,
      link: meetingUrl(b.id),
      note: b.status === "pending_payment" ? { text: "Not paid yet", attention: true } : undefined,
    }));
  const links: Row[] = meetings.rows
    .filter((m) => !m.booking_id && !m.ended_at && (!m.scheduled_for || Date.parse(m.scheduled_for) > now - 3 * 3600000))
    .map((m) => ({
      id: m.room,
      title: m.title,
      start: m.scheduled_for ? Date.parse(m.scheduled_for) : null,
      sub: m.started_at ? "Call · live now" : m.scheduled_for ? "Call · by link" : "Call · open link, anytime",
      href: `/room/${m.room}`,
      link: meetingUrl(m.room),
      note: m.started_at ? { text: "Live", attention: true } : undefined,
    }));
  const upcoming = [...booked, ...links].sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity));
  const next = upcoming.find((r) => r.start !== null) ?? upcoming[0];
  const rest = upcoming.filter((r) => r !== next);
  const past: PastRow[] = meetings.rows
    .filter((m) => m.ended_at || m.started_at)
    .map((m) => ({ id: m.room, title: m.title, at: Date.parse(m.started_at ?? m.created_at), href: `/attendance?room=${m.room}` }))
    .sort((a, b) => b.at - a.at);

  async function instant() {
    if (!meetings.userId) return void toast.error("Log in to start a meeting");
    setStarting(true);
    try {
      router.push(`/room/${await startInstantMeeting(meetings.userId, `Instant ${t.meeting.toLowerCase()}`)}`);
    } catch (e) {
      toast.error("Couldn’t start the room", { description: (e as Error).message });
      setStarting(false);
    }
  }
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast.success("Link copied"));

  const hero = (
    <div className="relative min-h-[154px] overflow-hidden rounded-xl bg-[#1f1d2b] p-5 lg:min-h-[189px] lg:p-8">
      <img src="/zora/rings.svg" alt="" className="pointer-events-none absolute -top-[90px] -right-[42px] size-[260px] max-w-none lg:hidden" />
      <img src="/zora/rings-lg.svg" alt="" className="pointer-events-none absolute -top-[110px] -right-[110px] hidden size-[420px] max-w-none lg:block" />
      <div className="relative flex h-full flex-col gap-2 lg:flex-row lg:items-center lg:gap-6">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-accent-tint lg:text-sm">{next ? (next.start ? countdown(next.start, now) : "Open link · anytime") : loading ? "Loading…" : "Nothing coming up"}</p>
          <p className="mt-2 truncate font-display text-[26px] leading-tight font-bold tracking-[-0.6px] text-white lg:mt-2.5 lg:text-[34px] lg:tracking-[-0.9px]">
            {next ? next.title : "You’re free"}
          </p>
          <div className="mt-3 flex items-center gap-2.5 pr-[108px] lg:mt-4 lg:pr-0">
            {next?.who && <PersonAvatar name={next.who} size={34} ring className="hidden lg:grid" />}
            <p className="min-w-0 flex-1 text-[13px] leading-[1.35] text-call-ink-muted lg:truncate lg:text-sm">{next ? next.sub : "Share your booking link, or start a call right now."}</p>
          </div>
        </div>
        <div className="absolute right-0 bottom-0 lg:static">
          {next ? (
            <Button asChild variant="surface" className="h-10 px-4 lg:h-14 lg:px-6 lg:text-[15px] lg:font-normal">
              <Link href={next.href}>{next.start && next.start - now > 15 * 60000 ? "Join early" : "Join"}</Link>
            </Button>
          ) : (
            <Button variant="surface" onClick={instant} disabled={starting} className="h-10 px-4 lg:h-14 lg:px-6 lg:text-[15px] lg:font-normal">
              {starting ? "Starting…" : "Start now"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  const waitingList = waiting.map((b) => (
    <Link key={b.id} href="/bookings" className="flex items-center gap-3 rounded-lg bg-surface px-3.5 py-3 lg:flex-wrap lg:p-[18px]">
      <PersonAvatar name={b.name} size={36} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px]">
          <b className="font-semibold">{b.name.split(" ")[0]}</b> wants to meet
        </span>
        <span className="hidden truncate text-[13px] text-ink-muted lg:block">
          {b.event} · {dayLabel(Date.parse(b.start))} {timeLabel(Date.parse(b.start))}
        </span>
      </span>
      <span className="text-sm font-semibold text-accent-text lg:hidden">Review</span>
      <span className="hidden w-full lg:block">
        <span className="inline-flex h-10 items-center rounded-full bg-ink px-4 text-sm font-semibold text-background">Review</span>
      </span>
    </Link>
  ));

  const comingUp = (
    <div>
      {rest.length === 0 && !loading && <p className="py-4 text-sm text-ink-muted">{next ? "Nothing else coming up." : "No meetings yet. Tap + to create one."}</p>}
      {rest.map((r) => (
        <div key={r.id} className="flex items-center gap-3.5 border-b border-line py-3.5 last:border-b-0 lg:gap-[18px] lg:py-[18px] lg:last:border-b">
          <Link href={r.href} className="flex min-w-0 flex-1 items-center gap-3.5 lg:gap-[18px]">
            <span className="w-[52px] shrink-0 lg:w-[92px]">
              <span className="block text-[13px] text-ink-muted lg:text-sm">{r.start ? dayLabel(r.start) : "Anytime"}</span>
              {r.start && <span className="block text-[15px] font-semibold tabular-nums lg:hidden">{timeLabel(r.start)}</span>}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-medium">{r.title}</span>
              <span className="mt-[3px] block truncate text-[13px] text-ink-muted">
                <span className="hidden lg:inline">{r.start ? `${timeLabel(r.start)} · ` : ""}</span>
                {r.sub}
              </span>
            </span>
          </Link>
          {r.note && (
            <span className={`flex items-center gap-1.5 text-[13px] font-semibold ${r.note.attention ? "text-accent-text" : "text-ink-muted"}`}>
              {r.note.attention && <span className="size-1.5 rounded-full bg-brand" />}
              {r.note.text}
            </span>
          )}
          <button aria-label="Copy link" onClick={() => copy(r.link)} className="grid size-9 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-surface">
            <Copy className="size-4" />
          </button>
          {r.who && <PersonAvatar name={r.who} size={28} className="hidden lg:grid" />}
        </div>
      ))}
    </div>
  );

  const pastList = (
    <div>
      {past.length === 0 && <p className="py-4 text-sm text-ink-muted">Meetings you host show up here once someone joins.</p>}
      {past.map((m) => (
        <Link key={m.id} href={m.href} className="flex items-center gap-3.5 border-b border-line py-3.5 last:border-b-0">
          <span className="w-[52px] shrink-0 text-[13px] text-ink-muted">{dayLabel(m.at)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-medium">{m.title}</span>
            <span className="mt-[3px] block text-[13px] text-ink-muted">See who came</span>
          </span>
        </Link>
      ))}
    </div>
  );

  return (
    <div>
      {/* Header: mobile says "Meetings", desktop greets you and offers New meeting. */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-ink-muted lg:hidden">
            {partOfDay}, {firstName} · {new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}
          </p>
          <p className="hidden text-sm text-ink-muted lg:block">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="mt-1 text-[32px] leading-[1.1] font-bold tracking-[-0.9px] lg:mt-1.5 lg:text-[34px] lg:tracking-[-1px]">
            <span className="lg:hidden">{t.meetings}</span>
            <span className="hidden lg:inline">
              {partOfDay}, {firstName}
            </span>
          </h1>
        </div>
        <HeaderAvatar className="lg:hidden" />
        <NewActionSheet>
          <Button className="hidden h-[52px] px-[22px] text-[15px] lg:inline-flex">
            <ZIcon name="plus-sm" className="size-[18px]" /> New {t.meeting.toLowerCase()}
          </Button>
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
            {comingUp}
          </div>
          <div className={view === "past" ? "mt-4 lg:hidden" : "hidden"}>{pastList}</div>

          {past.length > 0 && (
            <div className="hidden lg:block">
              <SectionLabel className="mt-8">Recent recaps</SectionLabel>
              <div className="mt-2 grid grid-cols-3 gap-2.5">
                {past.slice(0, 3).map((m) => (
                  <Link key={m.id} href={m.href} className="flex flex-col gap-1.5 rounded-lg bg-surface p-4">
                    <span className="text-[13px] text-ink-muted">{dayLabel(m.at)}</span>
                    <span className="truncate text-base font-semibold">{m.title}</span>
                    <span className="text-[13px] text-ink-muted">See who came</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>

        <aside className="hidden w-[360px] shrink-0 lg:block">
          <SectionLabel>Waiting on you</SectionLabel>
          <div className="mt-3 flex flex-col gap-2">
            {waitingList.length ? waitingList : <p className="rounded-lg bg-surface p-[18px] text-sm text-ink-muted">Nothing is waiting on you.</p>}
          </div>
          <SectionLabel className="mt-7">Your booking link</SectionLabel>
          <div className="mt-3 rounded-lg bg-surface p-[18px]">
            <p className="truncate text-[15px]">{profile?.username ? `${typeof window !== "undefined" ? window.location.host : ""}/book/${profile.username}` : "Pick a username in Settings"}</p>
            <div className="mt-3.5 flex gap-2">
              <button disabled={!profile?.username} onClick={() => copy(`${window.location.origin}/book/${profile?.username}`)} className="h-10 rounded-full bg-ink px-4 text-sm font-semibold text-background disabled:opacity-50">
                Copy link
              </button>
              <Link href="/event-types" className="grid h-10 place-items-center rounded-full px-4 text-sm text-ink-muted">
                Booking links
              </Link>
            </div>
          </div>
        </aside>
      </div>

      <InstallAppButton className="mt-6 flex w-full items-center gap-3 rounded-lg bg-surface p-3 text-left">
        <img src="/icons/icon-192.png" alt="" className="size-11 rounded-sm" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">Install HowFar on your phone</span>
          <span className="block text-[13px] text-ink-muted">Open it from your home screen like any app.</span>
        </span>
        <span className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-background">Install</span>
      </InstallAppButton>

      <div className={view === "past" ? "hidden lg:block" : undefined}>
        <SectionLabel className="mt-8">This month</SectionLabel>
        <div className="mt-3">
          <WorkspaceBoard vertical={vertical} />
        </div>
      </div>
    </div>
  );
}
