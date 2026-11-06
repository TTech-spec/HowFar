"use client";
/**
 * The part of the dashboard that changes with the workspace: three numbers and the
 * cards each kind of user needs most. All figures come from the host's own data.
 */
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, animate, motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, ClipboardCheck, Music2, Radio, Send, Star } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Vertical } from "@/lib/verticals";
import { useBookings, type BookingRow } from "@/lib/data";
import { startInstantMeeting, useMeetings } from "@/lib/meetings";
import {
  churchInsights,
  coachInsights,
  corporateInsights,
  educationInsights,
  hrInsights,
  musicianInsights,
  saveScorecard,
  scoreAvg,
  upcoming,
  useHostAttendance,
  useScorecards,
  type Scorecard,
} from "@/lib/insights";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const ease = [0.22, 1, 0.36, 1] as const;
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12: true });

/* ---------- small animated pieces ---------- */

function CountUp({ value, suffix = "", decimals = 0 }: { value: number; suffix?: string; decimals?: number }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce || !inView) {
      el.textContent = value.toFixed(decimals) + suffix;
      return;
    }
    const c = animate(0, value, { duration: 0.9, ease, onUpdate: (v) => (el.textContent = v.toFixed(decimals) + suffix) });
    return () => c.stop();
  }, [value, suffix, decimals, inView, reduce]);
  return <span ref={ref}>{value.toFixed(decimals) + suffix}</span>;
}

type StatDef = { label: string; value: number | null; suffix?: string; decimals?: number; hint?: string };

function Stats({ items }: { items: StatDef[] }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {items.map((s, i) => (
        <motion.div
          key={s.label}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease, delay: 0.05 * i }}
          className="rounded-2xl border bg-card p-3 sm:p-4"
        >
          <div className="text-[22px] font-extrabold tracking-tight tabular-nums sm:text-[28px]">{s.value === null ? "–" : <CountUp value={s.value} suffix={s.suffix} decimals={s.decimals} />}</div>
          <div className="mt-0.5 text-[12px] leading-tight text-muted-foreground sm:text-[13px]">{s.label}</div>
          {s.hint && <div className="mt-1 hidden text-[11px] text-muted-foreground/80 sm:block">{s.hint}</div>}
        </motion.div>
      ))}
    </div>
  );
}

function Panel({ title, badge, children, delay = 0, className }: { title: string; badge?: React.ReactNode; children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease, delay }} className={cn("flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:p-5", className)}>
      <div className="flex items-center gap-2">
        <h3 className="text-[15px] font-extrabold">{title}</h3>
        {badge && <span className="ml-auto">{badge}</span>}
      </div>
      {children}
    </motion.section>
  );
}

function List<T>({ items, empty, render }: { items: T[]; empty: string; render: (x: T) => React.ReactNode }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <motion.ul initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.06, delayChildren: 0.15 } } }} className="divide-y">
      {items.map((x, i) => (
        <motion.li key={i} variants={{ h: { opacity: 0, x: -8 }, s: { opacity: 1, x: 0, transition: { duration: 0.35, ease } } }} className="flex items-center gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
          {render(x)}
        </motion.li>
      ))}
    </motion.ul>
  );
}

function Bar({ label, value, max, suffix = "" }: { label: string; value: number; max: number; suffix?: string }) {
  const pct = max ? Math.max(4, Math.round((value / max) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between gap-2 text-sm">
        <span className="truncate">{label}</span>
        <span className="font-bold tabular-nums">
          {value}
          {suffix}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <motion.div className="h-full rounded-full bg-[#f7d21e]" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease, delay: 0.2 }} />
      </div>
    </div>
  );
}

const MessageLink = ({ label = "Message" }: { label?: string }) => (
  <Link href="/messages" className="ml-auto shrink-0 text-xs font-extrabold underline underline-offset-2">
    {label}
  </Link>
);

/* ---------- the board ---------- */

export function WorkspaceBoard({ vertical }: { vertical: Vertical }) {
  const { rows: bookings, setStatus } = useBookings();
  const meetings = useMeetings();
  const rooms = React.useMemo(() => meetings.rows.map((m) => m.room), [meetings.rows]);
  const attendance = useHostAttendance(vertical === "education" || vertical === "church" ? rooms : []);
  const scorecards = useScorecards(vertical === "hr");

  return (
    <AnimatePresence mode="wait">
      <motion.div key={vertical} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease }} className="space-y-3 sm:space-y-4">
        {vertical === "coach" && <CoachBoard bookings={bookings} />}
        {vertical === "corporate" && <CorporateBoard bookings={bookings} meetings={meetings} />}
        {vertical === "hr" && <HrBoard bookings={bookings} scorecards={scorecards.rows} onScored={scorecards.reload} hostId={meetings.userId} approve={(b) => setStatus(b.id, "confirmed").then(() => toast.success(`${b.name} approved`)).catch((e) => toast.error("Couldn’t approve", { description: (e as Error).message }))} />}
        {vertical === "musician" && <MusicianBoard bookings={bookings} hostId={meetings.userId} />}
        {vertical === "education" && <EducationBoard bookings={bookings} meetings={meetings.rows} attendance={attendance} />}
        {vertical === "church" && <ChurchBoard meetings={meetings.rows} attendance={attendance} />}
        {vertical === "general" && <GeneralBoard bookings={bookings} meetings={meetings.rows} />}
      </motion.div>
    </AnimatePresence>
  );
}

function UpNext({ bookings, delay }: { bookings: BookingRow[]; delay?: number }) {
  const next = upcoming(bookings).slice(0, 4);
  return (
    <Panel title="Up next" delay={delay} badge={<Link href="/bookings" className="text-xs font-bold text-muted-foreground hover:text-foreground">All</Link>}>
      <List items={next} empty="Nothing booked yet. Share your link to get your first booking." render={(b) => (
        <>
          <span className="size-2 shrink-0 rounded-full bg-foreground" />
          <span className="min-w-0 flex-1 truncate">{b.event} · {b.name}</span>
          <span className="shrink-0 text-xs text-muted-foreground">{fmtDay(b.start)}</span>
        </>
      )} />
    </Panel>
  );
}

function GeneralBoard({ bookings, meetings }: { bookings: BookingRow[]; meetings: ReturnType<typeof useMeetings>["rows"] }) {
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  return (
    <>
      <Stats items={[
        { label: "Coming up (30 days)", value: upcoming(bookings).length },
        { label: "Booked this month", value: bookings.filter((b) => b.status !== "cancelled" && Date.parse(b.start) >= monthStart).length },
        { label: "Meeting links open", value: meetings.filter((m) => !m.booking_id && !m.ended_at).length },
      ]} />
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <UpNext bookings={bookings} delay={0.1} />
        <QuickActions delay={0.16} />
      </div>
    </>
  );
}

function QuickActions({ delay }: { delay?: number }) {
  const items = [
    { href: "/meetings", icon: Radio, label: "Start or create a meeting link" },
    { href: "/event-types/new", icon: ClipboardCheck, label: "Add something people can book" },
    { href: "/messages", icon: Send, label: "Message everyone who booked" },
  ];
  return (
    <Panel title="Quick actions" delay={delay}>
      <div className="grid gap-2">
        {items.map((a) => (
          <motion.div key={a.href} whileHover={{ x: 4 }} transition={{ type: "spring", stiffness: 400, damping: 25 }}>
            <Link href={a.href} className="flex items-center gap-3 rounded-xl bg-muted/60 px-3 py-2.5 text-sm font-semibold hover:bg-muted">
              <a.icon className="size-4" /> {a.label} <ArrowRight className="ml-auto size-4 text-muted-foreground" />
            </Link>
          </motion.div>
        ))}
      </div>
    </Panel>
  );
}

function CoachBoard({ bookings }: { bookings: BookingRow[] }) {
  const c = coachInsights(bookings);
  const max = c.topEvents[0]?.[1] ?? 0;
  return (
    <>
      <Stats items={[
        { label: "Clients this month", value: c.clientsThisMonth },
        { label: "Came back for another session", value: bookings.length ? c.returnRate : null, suffix: "%" },
        { label: "Sessions this month", value: c.sessionsThisMonth },
      ]} />
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <Panel title="Haven’t booked in a while" delay={0.1}>
          <List items={c.lapsed} empty="Everyone has been in touch in the last 4 weeks." render={(x) => (
            <>
              <span className="size-2 shrink-0 rounded-full bg-[#f7d21e] ring-1 ring-foreground" />
              <span className="min-w-0 flex-1 truncate">{x.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{x.weeks} weeks</span>
              <MessageLink />
            </>
          )} />
        </Panel>
        <Panel title="Most booked" delay={0.16}>
          {c.topEvents.length ? c.topEvents.map(([name, n]) => <Bar key={name} label={name} value={n} max={max} />) : <p className="text-sm text-muted-foreground">Your popular sessions show here.</p>}
        </Panel>
      </div>
    </>
  );
}

function CorporateBoard({ bookings, meetings }: { bookings: BookingRow[]; meetings: ReturnType<typeof useMeetings> }) {
  const c = corporateInsights(bookings, meetings.rows);
  return (
    <>
      <Stats items={[
        { label: "Meetings this week", value: c.meetingsThisWeek },
        { label: "Hours in calls this week", value: c.hours, decimals: c.hours < 10 ? 1 : 0, suffix: "h" },
        { label: "Showed up", value: c.showRate, suffix: "%" },
      ]} />
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <Panel title="Today" delay={0.1}>
          <List items={c.today} empty="No meetings today." render={(x) => (
            <>
              <span className="w-16 shrink-0 text-xs font-bold tabular-nums">{fmtTime(x.at)}</span>
              <span className="min-w-0 flex-1 truncate">{x.title}</span>
              <Link href={`/room/${x.id}`} className="shrink-0 text-xs font-extrabold underline underline-offset-2">Join</Link>
            </>
          )} />
        </Panel>
        <QuickActions delay={0.16} />
      </div>
    </>
  );
}

function HrBoard({ bookings, scorecards, onScored, hostId, approve }: { bookings: BookingRow[]; scorecards: Scorecard[]; onScored: () => void; hostId: string | null; approve: (b: BookingRow) => void }) {
  const h = hrInsights(bookings, scorecards);
  const [scoring, setScoring] = React.useState<BookingRow | null>(null);
  const max = Math.max(h.pipeline.booked, 1);
  return (
    <>
      <Stats items={[
        { label: "Interviews this week", value: h.interviewsThisWeek },
        { label: "Waiting for your approval", value: h.needsApproval.length },
        { label: "No-show rate", value: h.noShowRate, suffix: "%" },
      ]} />
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <Panel title="Needs approval" delay={0.1}>
          <List items={h.needsApproval.slice(0, 4)} empty="Nothing waiting. New requests show up here." render={(b) => (
            <>
              <span className="size-2 shrink-0 rounded-full bg-foreground" />
              <span className="min-w-0 flex-1 truncate">{b.name} · {fmtDay(b.start)}</span>
              <motion.button whileTap={{ scale: 0.94 }} onClick={() => approve(b)} className="flex shrink-0 items-center gap-1 rounded-full bg-foreground px-3 py-1 text-xs font-bold text-background">
                <Check className="size-3.5" /> Approve
              </motion.button>
            </>
          )} />
        </Panel>
        <Panel title="Pipeline this month" delay={0.16}>
          <Bar label="Booked" value={h.pipeline.booked} max={max} />
          <Bar label="Interviewed" value={h.pipeline.interviewed} max={max} />
          <Bar label="No-show" value={h.pipeline.noShow} max={max} />
        </Panel>
      </div>
      <Panel title="Scorecards" delay={0.22} badge={h.toScore.length ? <span className="rounded-full bg-[#f7d21e] px-2.5 py-0.5 text-xs font-extrabold text-[#1c1b17]">{h.toScore.length} to fill in</span> : undefined}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <List items={h.toScore.slice(0, 4)} empty="All interviews are scored." render={(b) => (
            <>
              <span className="min-w-0 flex-1 truncate">{b.name} · {fmtDay(b.start)}</span>
              <motion.button whileTap={{ scale: 0.94 }} onClick={() => setScoring(b)} className="shrink-0 rounded-full border-[1.5px] border-foreground px-3 py-1 text-xs font-extrabold">
                Score now
              </motion.button>
            </>
          )} />
          <List items={h.latest} empty="Scores you give show here." render={(s) => (
            <>
              <span className="w-28 min-w-0 shrink-0 truncate">{s.candidate_name}</span>
              <span className="flex gap-0.5" aria-label={`${scoreAvg(s).toFixed(1)} out of 5`}>
                {[1, 2, 3, 4, 5].map((i) => (
                  <motion.i key={i} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.2 + i * 0.05 }} className={cn("h-2 w-4 origin-left rounded", i <= Math.round(scoreAvg(s)) ? "bg-foreground" : "bg-muted")} />
                ))}
              </span>
              <b className="tabular-nums">{scoreAvg(s).toFixed(1)}</b>
              <span className={cn("ml-auto text-xs font-extrabold capitalize", s.decision === "hire" ? "text-success" : s.decision === "no" ? "text-destructive" : "text-muted-foreground")}>{s.decision}</span>
            </>
          )} />
        </div>
      </Panel>
      <ScoreDialog booking={scoring} hostId={hostId} onClose={() => setScoring(null)} onSaved={onScored} />
    </>
  );
}

const areas = [
  { key: "skills", label: "Skills" },
  { key: "communication", label: "Communication" },
  { key: "culture", label: "Culture fit" },
  { key: "experience", label: "Experience" },
] as const;

function ScoreDialog({ booking, hostId, onClose, onSaved }: { booking: BookingRow | null; hostId: string | null; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({ skills: 0, communication: 0, culture: 0, experience: 0 });
  const [decision, setDecision] = React.useState<"hire" | "maybe" | "no" | "">("");
  const [note, setNote] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => {
    setV({ skills: 0, communication: 0, culture: 0, experience: 0 });
    setDecision("");
    setNote("");
  }, [booking]);
  const ready = Object.values(v).every((x) => x > 0) && decision;
  async function save() {
    if (!booking || !hostId || !ready) return;
    setSaving(true);
    try {
      await saveScorecard(hostId, { booking_id: booking.id, candidate_name: booking.name, ...v, decision: decision as "hire", note: note.trim() || null });
      toast.success(`Scorecard saved for ${booking.name}`);
      onSaved();
      onClose();
    } catch (e) {
      toast.error("Couldn’t save the scorecard", { description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog open={!!booking} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Score {booking?.name}</DialogTitle>
          <DialogDescription>{booking && `${booking.event} · ${fmtDay(booking.start)}`}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          {areas.map((a) => (
            <div key={a.key} className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">{a.label}</span>
              <div className="flex gap-1" role="radiogroup" aria-label={a.label}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <motion.button
                    key={n}
                    whileTap={{ scale: 0.85 }}
                    role="radio"
                    aria-checked={v[a.key] === n}
                    aria-label={`${a.label} ${n} of 5`}
                    onClick={() => setV((x) => ({ ...x, [a.key]: n }))}
                    className={cn("grid size-8 place-items-center rounded-lg transition-colors", n <= v[a.key] ? "bg-[#f7d21e] text-[#1c1b17]" : "bg-muted text-muted-foreground")}
                  >
                    <Star className="size-4" fill={n <= v[a.key] ? "currentColor" : "none"} />
                  </motion.button>
                ))}
              </div>
            </div>
          ))}
          <div className="grid grid-cols-3 gap-2 pt-1">
            {(["hire", "maybe", "no"] as const).map((d) => (
              <button key={d} onClick={() => setDecision(d)} aria-pressed={decision === d} className={cn("rounded-full border-[1.5px] py-2 text-sm font-bold capitalize", decision === d ? "border-foreground bg-foreground text-background" : "border-border")}>
                {d}
              </button>
            ))}
          </div>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" aria-label="Note" rows={2} className="rounded-xl border bg-background px-3 py-2 text-base md:text-sm" />
          <button onClick={save} disabled={!ready || saving} className="h-11 rounded-full bg-foreground font-bold text-background disabled:opacity-40">
            {saving ? "Saving…" : "Save scorecard"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MusicianBoard({ bookings, hostId }: { bookings: BookingRow[]; hostId: string | null }) {
  const m = musicianInsights(bookings);
  const router = useRouter();
  const [going, setGoing] = React.useState(false);
  return (
    <>
      <Stats items={[
        { label: "Lessons this week", value: m.lessonsThisWeek },
        { label: "Students", value: m.students },
        { label: "Regulars (3+ lessons)", value: m.regulars },
      ]} />
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <Panel title="Listening room" delay={0.1} className="bg-[#1c1b17] text-[#fdf6e7]">
          <p className="text-sm text-[#fdf6e7]/70">Open a room and play music for everyone: fans, students, your band or choir.</p>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            disabled={going || !hostId}
            onClick={async () => {
              if (!hostId) return;
              setGoing(true);
              try {
                router.push(`/room/${await startInstantMeeting(hostId, "Listening room")}`);
              } catch (e) {
                toast.error("Couldn’t open the room", { description: (e as Error).message });
                setGoing(false);
              }
            }}
            className="flex w-fit items-center gap-2 rounded-full bg-[#f7d21e] px-4 py-2 text-sm font-extrabold text-[#1c1b17]"
          >
            <Music2 className={cn("size-4", going && "animate-spin")} /> {going ? "Opening…" : "Go live with music"}
          </motion.button>
        </Panel>
        <UpNext bookings={bookings} delay={0.16} />
      </div>
    </>
  );
}

function EducationBoard({ bookings, meetings, attendance }: { bookings: BookingRow[]; meetings: ReturnType<typeof useMeetings>["rows"]; attendance: ReturnType<typeof useHostAttendance> }) {
  const e = educationInsights(bookings, meetings, attendance);
  const max = Math.max(...e.classes.map((c) => c.avg), 1);
  return (
    <>
      <Stats items={[
        { label: "Classes this week", value: e.classesThisWeek },
        { label: "Students per class (average)", value: e.avgAttendance },
        { label: "Missed the last class", value: e.hasData ? e.missedCount : null },
      ]} />
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <Panel title="Missed the last class" delay={0.1}>
          <List items={e.missed} empty={e.hasData ? "Everyone who usually comes was there." : "Run a class on HowFar and absences show here."} render={(x) => (
            <>
              <span className="size-2 shrink-0 rounded-full bg-destructive" />
              <span className="min-w-0 flex-1 truncate">{x.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{x.className}</span>
              <MessageLink />
            </>
          )} />
        </Panel>
        <Panel title="Attendance by class" delay={0.16}>
          {e.classes.length ? e.classes.map((c) => <Bar key={c.title} label={c.title} value={c.avg} max={max} suffix=" avg" />) : <p className="text-sm text-muted-foreground">Each class’s attendance shows here after it runs.</p>}
        </Panel>
      </div>
    </>
  );
}

function ChurchBoard({ meetings, attendance }: { meetings: ReturnType<typeof useMeetings>["rows"]; attendance: ReturnType<typeof useHostAttendance> }) {
  const c = churchInsights(meetings, attendance);
  const max = Math.max(...c.trend.map((x) => x.count), 1);
  return (
    <>
      <Stats items={[
        { label: "Joined the last service", value: c.lastService?.count ?? null },
        { label: "First-time visitors", value: c.lastService ? c.firstTimers : null },
        { label: "Not seen in 3 weeks", value: c.lastService ? c.awayCount : null },
      ]} />
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <Panel title="Check in on" delay={0.1}>
          <List items={c.away} empty={c.lastService ? "Everyone has been around recently." : "Hold a service on HowFar and we’ll tell you who to check on."} render={(x) => (
            <>
              <span className="size-2 shrink-0 rounded-full bg-[#f7d21e] ring-1 ring-foreground" />
              <span className="min-w-0 flex-1 truncate">{x.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{x.weeks} weeks</span>
              <MessageLink />
            </>
          )} />
        </Panel>
        <Panel title="Attendance, last services" delay={0.16}>
          {c.trend.length ? c.trend.map((x) => <Bar key={x.label} label={x.label} value={x.count} max={max} />) : <p className="text-sm text-muted-foreground">Attendance for each service shows here.</p>}
        </Panel>
      </div>
    </>
  );
}
