"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowUpDown, Bell, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, FileText, Link2, Mail, MoreHorizontal, Pause, Play, Plus, Repeat,
  Search, Send, Share, Sparkles, Square, UserPlus, Video, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AvatarStack, GlassCard, PersonAvatar, Segmented } from "@/components/app/zora";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { type RingMode, useRingMode } from "@/components/app/ring";
import type { AttendanceRow } from "@/lib/meetings";
import { meetingUrl } from "@/lib/meetings";
import { type Invite, type Item, type Meeting, addItem, dateKey, first, fmtDate, fmtTime, isPast, nextOccurrence, nextStart, toggleItem, updateMeeting, useZora } from "@/lib/zora";

/* Soft glass · Screens · Past meeting and Flow 3 (docs/figma-v2). */

const DAY = 86400000;
const dur = (mins: number) => (mins < 60 ? `${mins}m` : mins % 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins / 60}h`);
const clock = (secs: number) => {
  const s = Math.max(0, Math.round(secs));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(s % 60).padStart(2, "0")}`;
};
const REPEAT_TAG: Record<string, string> = { daily: "Daily", weekly: "Weekly", biweekly: "Every 2 weeks", monthly: "Monthly" };
const REPEAT_LINE = (m: Meeting) => {
  if (!m.scheduled_for) return "";
  const day = new Date(m.scheduled_for).toLocaleDateString(undefined, { weekday: "long" });
  return m.repeats === "weekly" ? `Weekly on ${day}s` : m.repeats === "biweekly" ? `Every other ${day}` : m.repeats === "monthly" ? "Monthly" : m.repeats === "daily" ? "Every day" : "";
};
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function Hit({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  return (
    <>
      {text.split(new RegExp(`(${esc(q)})`, "ig")).map((p, i) => (p.toLowerCase() === q.toLowerCase() ? <mark key={i} className="rounded-[4px] bg-attention-soft px-0.5 text-inherit">{p}</mark> : <React.Fragment key={i}>{p}</React.Fragment>))}
    </>
  );
}

/* ---------- shared pieces ---------- */

const circle = "glass grid size-11 place-items-center rounded-full text-ink transition-transform active:scale-90";

/** Back on the left; search, share and more in one glass pill on the right. */
export function MeetingTopBar({ onBack, onSearch, onShare, menu }: { onBack: () => void; onSearch?: () => void; onShare?: () => void; menu?: { label: string; on: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="relative flex items-center justify-between">
      <button aria-label="Back" onClick={onBack} className={circle}>
        <ChevronLeft className="size-5" strokeWidth={2} />
      </button>
      {(onSearch || onShare || menu?.length) && (
        <div className={cn("glass flex h-11 items-center rounded-full", onSearch || onShare ? "px-1.5" : "")}>
          {onSearch && (
            <button aria-label="Search this meeting" onClick={onSearch} className="grid size-10 place-items-center rounded-full active:bg-white/60">
              <Search className="size-[18px]" strokeWidth={2} />
            </button>
          )}
          {onShare && (
            <button aria-label="Share or export" onClick={onShare} className="grid size-10 place-items-center rounded-full active:bg-white/60">
              <Share className="size-[18px]" strokeWidth={2} />
            </button>
          )}
          {menu && menu.length > 0 && (
            <button aria-label="More" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="grid size-10 place-items-center rounded-full active:bg-white/60">
              <MoreHorizontal className="size-5" strokeWidth={2} />
            </button>
          )}
        </div>
      )}
      <AnimatePresence>
        {open && menu && (
          <>
            <button aria-label="Close menu" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
            <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }} className="absolute top-12 right-0 z-40 w-56 overflow-hidden rounded-[18px] bg-white p-1.5 shadow-[var(--shadow-pop)]">
              {menu.map((m) => (
                <button key={m.label} onClick={() => (setOpen(false), m.on())} className={cn("flex h-11 w-full items-center rounded-[12px] px-3 text-left text-[15px] hover:bg-accent-tint", m.danger && "text-danger")}>
                  {m.label}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function Tag({ children, tone = "accent" }: { children: React.ReactNode; tone?: "accent" | "success" | "live" }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 rounded-full px-2 text-[13px] font-semibold", tone === "accent" && "bg-accent-soft text-accent-text", tone === "success" && "bg-success-soft text-success", tone === "live" && "bg-white/80 text-ink")}>
      {children}
    </span>
  );
}
const H2 = ({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) => (
  <div className="mb-2.5 flex items-baseline justify-between gap-3 px-0.5">
    <h2 className="text-lg leading-6 font-bold">{children}</h2>
    {right && <span className="text-sm text-ink-muted">{right}</span>}
  </div>
);
const Label = ({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) => (
  <div className="mb-2 flex items-baseline justify-between gap-3 px-0.5 text-sm text-ink-muted">
    <span>{children}</span>
    {right && <span>{right}</span>}
  </div>
);
/** A bottom sheet in the soft-glass style. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent showClose={false} className="mx-0 mb-0 w-full gap-0 rounded-t-[34px] rounded-b-none border-0 bg-white px-6 pt-3 pb-[max(env(safe-area-inset-bottom),1.5rem)] sm:mx-0 sm:max-w-[430px] sm:rounded-[34px]">
        <DialogTitle className={cn("text-lg font-bold", !title && "sr-only")}>{title ?? "Options"}</DialogTitle>
        <DialogDescription className="sr-only">{title ?? "Options"}</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}
function SheetRow({ icon, label, sub, onClick }: { icon: React.ReactNode; label: string; sub?: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex min-h-[64px] w-full items-center gap-3.5 border-b border-line/70 py-3 text-left last:border-b-0">
      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-accent-tint text-accent-text [&_svg]:size-[18px]">{icon}</span>
      <span className="min-w-0">
        <span className="block text-base font-medium">{label}</span>
        {sub && <span className="block text-sm text-ink-muted">{sub}</span>}
      </span>
    </button>
  );
}
function download(name: string, text: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** The recording card: a dim grid of the call, a round play button and the length. */
function RecordingCard({ secs, onPlay, playing }: { secs?: number | null; onPlay: () => void; playing?: boolean }) {
  return (
    <button onClick={onPlay} aria-label={playing ? "Pause the recording" : "Play the recording"} className="relative block aspect-[342/176] w-full overflow-hidden rounded-[22px] bg-[linear-gradient(160deg,#4a4170,#2e2848)] shadow-[var(--shadow-focus)]">
      <span className="absolute inset-1.5 grid grid-cols-2 grid-rows-2 gap-1.5 opacity-60">
        {[0, 1, 2, 3].map((i) => <span key={i} className="rounded-[16px] bg-white/[0.06]" />)}
      </span>
      <span className="absolute top-1/2 left-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-lg transition-transform active:scale-90">
        {playing ? <Pause className="size-5" fill="currentColor" /> : <Play className="ml-0.5 size-5" fill="currentColor" />}
      </span>
      {!!secs && <span className="absolute right-3 bottom-3 rounded-full bg-black/55 px-2 py-0.5 text-[13px] font-semibold text-white tabular-nums">{clock(secs)}</span>}
    </button>
  );
}

/* ---------- Past meeting ---------- */

type Line = { id: string; t: number; who: string; me?: boolean; text: string };
type Person = { key: string; name: string; status: "came" | "late" | "left" | "missed"; joined?: number; left?: number; mins: number; invite?: Invite; contactId?: string | null };

export function PastMeetingView(p: {
  m: Meeting;
  host: boolean;
  invites: Invite[];
  items: Item[];
  attendance: AttendanceRow[];
  openRecording: () => void;
  writeBox: React.ReactNode;
  onBack: () => void;
  menu: { label: string; on: () => void; danger?: boolean }[];
}) {
  const { m, host, invites, items, attendance } = p;
  const z = useZora();
  const router = useRouter();
  const [tab, setTab] = React.useState<"recap" | "transcript" | "attendance">("recap");
  const [lines, setLines] = React.useState<Line[]>([]);
  const [q, setQ] = React.useState("");
  const [searching, setSearching] = React.useState(false);
  const [hit, setHit] = React.useState(0);
  const [share, setShare] = React.useState(false);
  const [open, setOpen] = React.useState<number | null>(null);
  const [person, setPerson] = React.useState<Person | null>(null);
  const [sort, setSort] = React.useState<"name" | "time" | "joined">("name");
  const [sortOpen, setSortOpen] = React.useState(false);
  const [newItem, setNewItem] = React.useState("");
  const [decision, setDecision] = React.useState("");
  const [topicOpen, setTopicOpen] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`hf-copilot-${m.room}`) || "null") as { lines?: Line[] } | null;
      setLines(saved?.lines ?? []);
    } catch {}
  }, [m.room]);

  const start = Date.parse(m.started_at ?? m.scheduled_for ?? m.created_at);
  const end = m.ended_at ? Date.parse(m.ended_at) : start + m.duration_min * 60000;
  const mins = Math.max(1, Math.round((end - start) / 60000));
  const t0 = lines[0]?.t ?? start;
  const at = (t: number) => clock((t - t0) / 1000);

  // Who came: the call's own register when there is one, else who accepted.
  const people: Person[] = (() => {
    const out: Person[] = [];
    const seen = new Set<string>();
    for (const a of attendance) {
      const joined = Date.parse(a.joined_at);
      const left = joined + a.seconds_present * 1000;
      const inv = invites.find((i) => i.name.toLowerCase() === a.display_name.toLowerCase());
      const status: Person["status"] = a.status === "absent" ? "missed" : a.status === "late" || joined - start > 5 * 60000 ? "late" : end - left > 5 * 60000 ? "left" : "came";
      out.push({ key: a.id, name: inv?.name ?? a.display_name, status, joined, left, mins: Math.round(a.seconds_present / 60), invite: inv, contactId: inv?.contact_id });
      seen.add(a.display_name.toLowerCase());
    }
    for (const i of invites) {
      if (seen.has(i.name.toLowerCase())) continue;
      const came = !attendance.length && i.status === "accepted";
      out.push({ key: i.id, name: i.name, status: came ? "came" : "missed", joined: came ? start : undefined, left: came ? end : undefined, mins: came ? mins : 0, invite: i, contactId: i.contact_id });
    }
    return out;
  })();
  const total = Math.max(people.length, invites.length);
  const came = people.filter((x) => x.status !== "missed");
  const counts = { missed: people.filter((x) => x.status === "missed").length, late: people.filter((x) => x.status === "late").length, left: people.filter((x) => x.status === "left").length };
  const sorted = [...people].sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : sort === "time" ? a.mins - b.mins : (b.joined ?? 0) - (a.joined ?? 0)));

  const mine = items.filter((i) => !i.assignee_name);
  const byPerson = Array.from(new Set(items.filter((i) => i.assignee_name).map((i) => i.assignee_name!)));
  const notCovered = m.agenda.filter((a) => a.state === "moved");
  const missed = people.filter((x) => x.status === "missed");
  const earlier = z.meetings
    .filter((x) => x.room !== m.room && !x.cancelled_at && isPast(x) && ((m.group_id && x.group_id === m.group_id) || x.title === m.title))
    .sort((a, b) => Date.parse(b.scheduled_for ?? b.created_at) - Date.parse(a.scheduled_for ?? a.created_at));
  const recent = Date.now() - end < 15 * 60000;
  const recorded = !!m.recording_path || lines.length > 0;
  const nothingYet = !m.decisions.length && !items.length && !lines.length;

  const recapText = [`${m.title} · ${fmtDate(start)}`, ...(m.decisions.length ? ["", "Decided:", ...m.decisions.map((d) => `• ${d}`)] : []), ...(items.length ? ["", "Next:", ...items.map((i) => `• ${i.assignee_name ? `${first(i.assignee_name)}: ` : ""}${i.title}`)] : [])].join("\n");
  const sendRecap = async () => {
    try {
      if (navigator.share) await navigator.share({ title: `${m.title} recap`, text: recapText });
      else {
        await navigator.clipboard.writeText(recapText);
        toast.success("Recap copied", { description: "Paste it into a message or email." });
      }
    } catch {}
  };
  const transcriptText = () => lines.map((l) => `[${at(l.t)}] ${l.me ? "You" : l.who}: ${l.text}`).join("\n");
  const attendanceCsv = () => ["Name,Status,Joined,Left,Minutes", ...people.map((x) => [x.name, x.status, x.joined ? fmtTime(x.joined) : "", x.left ? fmtTime(x.left) : "", x.mins].join(","))].join("\n");

  // Search: matches in the transcript (and the recap's words).
  const matches = q ? lines.filter((l) => l.text.toLowerCase().includes(q.toLowerCase())) : [];
  const recapMatches = q ? [...m.decisions, ...items.map((i) => i.title)].filter((s) => s.toLowerCase().includes(q.toLowerCase())).length : 0;
  React.useEffect(() => {
    if (!matches.length) return;
    document.getElementById(`line-${matches[Math.min(hit, matches.length - 1)].id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [hit, q, matches.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const tabs = [{ value: "recap" as const, label: "Recap" }, ...(lines.length ? [{ value: "transcript" as const, label: "Transcript" }] : []), { value: "attendance" as const, label: "Attendance" }];
  const header = (
    <>
      {searching ? (
        <div className="flex items-center gap-3">
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full bg-white px-4 shadow-[0_0_0_2px_var(--brand),var(--shadow-card)]">
            <Search className="size-5 text-ink-muted" strokeWidth={1.75} />
            <input autoFocus value={q} onChange={(e) => (setQ(e.target.value), setHit(0), lines.length && setTab("transcript"))} placeholder="Search this meeting" className="min-w-0 flex-1 bg-transparent text-base outline-none" />
            {q && <button aria-label="Clear" onClick={() => setQ("")}><X className="size-[18px] text-ink-muted" /></button>}
          </label>
          <button onClick={() => (setSearching(false), setQ(""))} className="text-base font-semibold text-accent-text">Done</button>
        </div>
      ) : (
        <MeetingTopBar onBack={p.onBack} onSearch={() => setSearching(true)} onShare={() => setShare(true)} menu={p.menu} />
      )}
      {!searching && (
        <>
          {m.repeats !== "never" && <div className="mt-4"><Tag><Repeat className="size-3.5" strokeWidth={2.5} /> {REPEAT_TAG[m.repeats]}</Tag></div>}
          <h1 className={cn("text-[26px] leading-[32px] font-bold tracking-[-0.6px]", m.repeats !== "never" ? "mt-1.5" : "mt-5")}>{m.title}</h1>
          <p className="mt-1.5 text-[15px] text-ink-muted">
            {fmtDate(start)} · {dur(mins)}
            {total > 0 && (
              <>
                {" · "}
                <button onClick={() => setTab("attendance")} className="font-semibold text-accent-text">
                  {invites.length ? `${came.length} of ${total} came` : `${came.length} came`} <ChevronRight className="inline size-3.5" strokeWidth={2.5} />
                </button>
              </>
            )}
          </p>
        </>
      )}
      {m.recording_path && <div className={searching ? "mt-3" : "mt-4"}><RecordingCard secs={m.recording_secs} onPlay={p.openRecording} /></div>}
      {searching && q && (
        <GlassCard className="mt-3 flex items-center gap-3 px-4 py-2.5">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">{matches.length ? `${Math.min(hit, matches.length - 1) + 1} of ${matches.length} in Transcript` : "Nothing in the transcript"}</span>
            {recapMatches > 0 && <button onClick={() => setTab("recap")} className="text-sm font-semibold text-accent-text">{recapMatches} more in Recap <ChevronRight className="inline size-3.5" /></button>}
          </span>
          <button aria-label="Previous" disabled={!matches.length} onClick={() => setHit((h) => (h - 1 + matches.length) % matches.length)} className="grid size-9 place-items-center rounded-full bg-accent-tint text-accent-text"><ChevronUp className="size-4" /></button>
          <button aria-label="Next" disabled={!matches.length} onClick={() => setHit((h) => (h + 1) % matches.length)} className="grid size-9 place-items-center rounded-full bg-accent-tint text-accent-text"><ChevronDown className="size-4" /></button>
        </GlassCard>
      )}
      <Segmented className="mt-4" value={tab} onChange={setTab} options={tabs} />
    </>
  );

  return (
    <div className="mx-auto max-w-[560px] lg:mx-0">
      {header}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="mt-5 space-y-6">
          {tab === "recap" && (
            <>
              {nothingYet && (recent && host ? (
                <GlassCard className="p-5">
                  <p className="text-lg font-bold">Getting your recap ready</p>
                  <p className="mt-1.5 text-[15px] leading-[21px] text-ink-muted">The recording, transcript and notes usually take a few minutes. We’ll let you know when they’re here.</p>
                  <span className="mt-4 block h-1.5 overflow-hidden rounded-full bg-accent-tint"><motion.span className="block h-full w-2/5 rounded-full bg-brand" animate={{ x: ["-100%", "250%"] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }} /></span>
                </GlassCard>
              ) : !recorded ? (
                <div className="rounded-[22px] bg-accent-tint p-5">
                  <p className="text-base font-semibold">This meeting wasn’t recorded</p>
                  <p className="mt-1 text-[15px] leading-[21px] text-ink-muted">So there’s no video, transcript or automatic notes. You can still add your own.</p>
                </div>
              ) : null)}

              {(notCovered.length > 0 || (host && missed.length > 0 && !nothingYet)) && (
                <section>
                  <H2 right="From what was said">Next steps</H2>
                  <GlassCard className="overflow-hidden">
                    {notCovered.slice(0, 1).map((a) => (
                      <div key={a.title} className="flex items-center gap-3 border-b border-line/70 px-4 py-3 last:border-b-0">
                        <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-accent-tint text-accent-text"><CalendarDays className="size-[18px]" strokeWidth={1.75} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-medium">Pick up {a.title}</span>
                          <span className="block truncate text-sm text-ink-muted">Not covered this time</span>
                        </span>
                        <Button size="sm" className="h-9 px-3.5 text-sm" onClick={() => router.push(`/meet/new?title=${encodeURIComponent(a.title)}`)}>Schedule</Button>
                      </div>
                    ))}
                    {host && missed.slice(0, 2).map((x) => (
                      <div key={x.key} className="flex items-center gap-3 border-b border-line/70 px-4 py-3 last:border-b-0">
                        <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-accent-tint text-accent-text"><Send className="size-[18px]" strokeWidth={1.75} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-medium">{first(x.name)} missed this</span>
                          <span className="block text-sm text-ink-muted">Send the recap</span>
                        </span>
                        <Button size="sm" variant="secondary" className="h-9 px-3.5 text-sm" onClick={sendRecap}>Send</Button>
                      </div>
                    ))}
                  </GlassCard>
                </section>
              )}

              <section>
                <H2 right={items.length ? `${items.length} from this meeting` : "None yet"}>Action items</H2>
                <GlassCard className="overflow-hidden">
                  {mine.length > 0 && (
                    <div className="bg-accent-tint/60 px-4 pt-3 pb-1">
                      <p className="flex items-center gap-2 text-sm"><span className="grid size-6 place-items-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent-text">{(z.me?.name ?? "You").slice(0, 2).toUpperCase()}</span><b className="font-semibold text-accent-text">You</b><span className="text-ink-muted">{mine.filter((i) => !i.done_at).length} open</span></p>
                      {mine.map((i) => (
                        <div key={i.id} className="flex gap-3 py-2.5">
                          <button aria-label={i.done_at ? "Mark not done" : "Mark done"} onClick={() => toggleItem(i)} className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-[7px] border-2 transition-colors", i.done_at ? "border-brand bg-brand text-white" : "border-brand bg-white")}>
                            {i.done_at && <Check className="size-3.5" strokeWidth={3} />}
                          </button>
                          <span className="min-w-0">
                            <span className={cn("block text-base", i.done_at && "text-ink-muted line-through")}>{i.title}</span>
                            {i.due_on && <span className="block text-sm text-ink-muted">Before {new Date(i.due_on + "T12:00").toLocaleDateString(undefined, { weekday: "short" })}</span>}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {byPerson.map((name) => {
                    const theirs = items.filter((i) => i.assignee_name === name);
                    return (
                      <div key={name} className="border-t border-line/70 px-4 pt-3 pb-1 first:border-t-0">
                        <p className="flex items-center gap-2 text-sm"><PersonAvatar name={name} size={24} /><span className="font-medium">{first(name)}</span><span className="text-ink-muted">{theirs.length}</span></p>
                        {theirs.map((i) => (
                          <button key={i.id} onClick={() => toggleItem(i)} className="flex w-full items-center gap-3 py-2.5 text-left">
                            <span className={cn("size-1.5 shrink-0 rounded-full", i.done_at ? "bg-success" : "bg-line-strong")} />
                            <span className={cn("flex-1 text-base", i.done_at && "text-ink-muted line-through")}>{i.title}</span>
                          </button>
                        ))}
                      </div>
                    );
                  })}
                  <form className={cn("flex h-[52px] items-center gap-2.5 px-4", items.length > 0 && "border-t border-line/70")} onSubmit={(e) => { e.preventDefault(); if (newItem.trim()) addItem({ title: newItem, room: m.room, meetingTitle: m.title }).then(() => setNewItem("")).catch((er) => toast.error((er as Error).message)); }}>
                    <Plus className="size-[18px] text-accent-text" strokeWidth={2} />
                    <input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Add an item" className="min-w-0 flex-1 bg-transparent text-base text-accent-text outline-none placeholder:text-accent-text" />
                  </form>
                </GlassCard>
              </section>

              <section>
                <H2 right={m.agenda.length ? `${m.agenda.length} ${m.agenda.length === 1 ? "topic" : "topics"}` : m.decisions.length ? undefined : "Only you see these"}>Notes</H2>
                <GlassCard className="overflow-hidden">
                  {m.agenda.map((a, i) => (
                    <div key={i} className="border-b border-line/70 last:border-b-0">
                      <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="flex min-h-[64px] w-full items-center gap-3 px-4 py-2.5 text-left">
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-medium">{a.title}</span>
                          <span className="block text-sm text-ink-muted">{a.state === "moved" ? "Not covered" : "Covered"} · {a.mins}m</span>
                        </span>
                        <ChevronDown className={cn("size-[18px] text-ink-muted transition-transform", open === i && "rotate-180")} />
                      </button>
                      <AnimatePresence initial={false}>
                        {open === i && (
                          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                            <div className="px-4 pb-3">
                              {host && (
                                <button onClick={() => updateMeeting(m.room, { agenda: m.agenda.map((x, k) => (k === i ? { ...x, state: x.state === "moved" ? "covered" : "moved" } : x)) })} className="text-sm font-semibold text-accent-text">
                                  Mark as {a.state === "moved" ? "covered" : "not covered"}
                                </button>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ))}
                  <div className={cn("px-4 py-2.5", m.agenda.length > 0 && "border-t border-line/70")}>
                    <button onClick={() => setTopicOpen((o) => !o)} aria-expanded={topicOpen} className="flex min-h-[44px] w-full items-center gap-3 text-left">
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-medium">Decided</span>
                        <span className="block text-sm text-ink-muted">{m.decisions.length} {m.decisions.length === 1 ? "point" : "points"}</span>
                      </span>
                      <ChevronDown className={cn("size-[18px] text-ink-muted transition-transform", topicOpen && "rotate-180")} />
                    </button>
                    {(topicOpen || m.decisions.length === 0) && (
                      <div className="pb-1">
                        <ul className="space-y-1.5 pl-1">
                          {m.decisions.map((d, i) => (
                            <li key={i} className="flex gap-2.5 text-[15px] leading-[21px]">
                              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                              <span className="flex-1"><Hit text={d} q={q} /></span>
                              <button aria-label="Remove" onClick={() => updateMeeting(m.room, { decisions: m.decisions.filter((_, k) => k !== i) })} className="text-ink-faint"><X className="size-4" /></button>
                            </li>
                          ))}
                        </ul>
                        <form className="mt-1 flex h-11 items-center gap-2.5" onSubmit={(e) => { e.preventDefault(); if (decision.trim()) updateMeeting(m.room, { decisions: [...m.decisions, decision.trim()] }).then(() => setDecision("")); }}>
                          <Plus className="size-[18px] text-accent-text" strokeWidth={2} />
                          <input value={decision} onChange={(e) => setDecision(e.target.value)} placeholder="Write a note" className="min-w-0 flex-1 bg-transparent text-base text-accent-text outline-none placeholder:text-accent-text" />
                        </form>
                      </div>
                    )}
                  </div>
                </GlassCard>
                {nothingYet && <div className="mt-3">{p.writeBox}</div>}
              </section>

              {earlier.length > 0 && (
                <section>
                  <H2 right={<Link href={`/search?q=${encodeURIComponent(m.title)}`} className="font-semibold text-accent-text">See all {earlier.length}</Link>}>Earlier sessions</H2>
                  <GlassCard className="overflow-hidden">
                    {earlier.slice(0, 2).map((x) => {
                      const t = Date.parse(x.scheduled_for ?? x.created_at);
                      const inv = z.meeting_invites.filter((i) => i.room === x.room);
                      return (
                        <Link key={x.room} href={`/meetings/${x.room}`} className="flex min-h-[66px] items-center gap-4 border-b border-line/70 px-4 py-2.5 last:border-b-0">
                          <span className="w-9 shrink-0"><span className="block text-xs text-ink-muted">{new Date(t).toLocaleDateString(undefined, { weekday: "short" })}</span><span className="block text-[17px] font-bold">{new Date(t).getDate()}</span></span>
                          <span className="min-w-0"><span className="block text-[17px] font-semibold">{dur(x.duration_min)}</span><span className="block text-sm text-ink-muted">{inv.length ? `${inv.filter((i) => i.status === "accepted").length} of ${inv.length} came` : x.title}</span></span>
                        </Link>
                      );
                    })}
                  </GlassCard>
                </section>
              )}
            </>
          )}

          {tab === "transcript" && (
            <>
              <div className="flex items-center justify-between">
                <label className="glass relative flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold">
                  Jump to a topic <ChevronDown className="size-4" />
                  <select aria-label="Jump to a topic" className="absolute inset-0 opacity-0" onChange={(e) => document.getElementById(`line-${e.target.value}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
                    {lines.filter((_, i) => i % Math.max(1, Math.floor(lines.length / 6)) === 0).map((l) => <option key={l.id} value={l.id}>{at(l.t)} · {l.text.slice(0, 40)}</option>)}
                  </select>
                </label>
                <button onClick={() => download(`${m.title} transcript.txt`, transcriptText())} className="glass flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold"><Download className="size-4" /> Export</button>
              </div>
              <div className="space-y-1">
                {lines.map((l) => {
                  const isHit = q && l.text.toLowerCase().includes(q.toLowerCase());
                  const current = isHit && matches[Math.min(hit, matches.length - 1)]?.id === l.id;
                  return (
                    <div key={l.id} id={`line-${l.id}`} className={cn("flex gap-3 rounded-[18px] px-3 py-3", (l.me || current) && "bg-accent-tint")}>
                      <PersonAvatar name={l.me ? z.me?.name ?? "You" : l.who} size={30} />
                      <div className="min-w-0">
                        <p className="text-sm"><b className="font-semibold">{l.me ? "You" : first(l.who)}</b> <span className={cn(l.me || current ? "font-semibold text-accent-text" : "text-ink-muted")}>{current ? "▶ " : ""}{at(l.t)}</span></p>
                        <p className="mt-0.5 text-base leading-[23px]"><Hit text={l.text} q={q} /></p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === "attendance" && (
            <>
              {!invites.length && !attendance.length ? (
                <GlassCard className="p-5">
                  <p className="font-display text-[44px] leading-none font-bold">{came.length}</p>
                  <p className="mt-2 text-[15px] text-ink-muted">people attended this session</p>
                </GlassCard>
              ) : (
                <GlassCard className="p-5">
                  <div className="flex items-baseline justify-between">
                    <p className="text-lg font-bold">{came.length} of {total} came</p>
                    <span className="text-sm text-ink-muted">{total ? Math.round((came.length / total) * 100) : 0}%</span>
                  </div>
                  <div className="mt-3 flex h-1.5 gap-1"><span className="rounded-full bg-brand" style={{ flex: came.length || 0.001 }} /><span className="rounded-full bg-line-strong" style={{ flex: total - came.length || 0.001 }} /></div>
                </GlassCard>
              )}
              {(counts.missed + counts.late + counts.left > 0) && (
                <div className="flex flex-wrap gap-2">
                  {([["Missed", counts.missed], ["Late", counts.late], ["Left early", counts.left]] as const).filter(([, n]) => n > 0).map(([l, n]) => (
                    <span key={l} className="glass flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium">{l} <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-xs font-semibold text-accent-text">{n}</span></span>
                  ))}
                </div>
              )}
              {people.length > 0 && (
                <section>
                  <Label right={<button onClick={() => setSortOpen(true)} className="flex items-center gap-1 font-semibold text-ink"><ArrowUpDown className="size-3.5" /> {sort === "name" ? "Name" : sort === "time" ? "Time" : "Joined"}</button>}>{host ? `${people.length} people` : `Who came · ${came.length}`}</Label>
                  <GlassCard className="overflow-hidden">
                    {sorted.filter((x) => host || x.status !== "missed").map((x) => (
                      <button key={x.key} onClick={() => host && setPerson(x)} className="flex min-h-[61px] w-full items-center gap-3 border-b border-line/70 px-4 py-2.5 text-left last:border-b-0">
                        <PersonAvatar name={x.name} size={36} />
                        <span className="min-w-0 flex-1">
                          <span className={cn("block truncate text-base font-medium", x.status === "missed" && "text-ink-muted")}>{x.name}</span>
                          {host && <span className="block text-sm text-ink-muted">{x.status === "missed" ? "Didn’t join" : x.joined && x.left ? `${fmtTime(x.joined)} – ${fmtTime(x.left)} · ${x.mins}m` : "Joined"}</span>}
                        </span>
                        {host ? (
                          <span className="relative h-1.5 w-16 overflow-hidden rounded-full bg-line-strong/70">
                            {x.joined && <span className="absolute inset-y-0 rounded-full bg-brand" style={{ left: `${Math.max(0, ((x.joined - start) / (end - start)) * 100)}%`, width: `${Math.max(6, Math.min(100, (x.mins / mins) * 100))}%` }} />}
                          </span>
                        ) : x.invite?.owner_id === z.me?.id && false ? null : null}
                      </button>
                    ))}
                  </GlassCard>
                </section>
              )}
              {host && people.length > 0 ? (
                <button onClick={() => download(`${m.title} attendance.csv`, attendanceCsv(), "text/csv")} className="glass flex h-12 w-full items-center justify-center gap-2 rounded-full text-base font-semibold"><Download className="size-[18px]" /> Export attendance</button>
              ) : (
                <p className="px-0.5 text-sm leading-[19px] text-ink-muted">{invites.length ? "Only the host sees who was invited, and when people joined or left." : "This was open to anyone with the link, so the list of attendees is private to the host."}</p>
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <Sheet open={share} onClose={() => setShare(false)} title="Share or export">
        <div className="mt-2">
          <SheetRow icon={<Send />} label="Send the recap" sub={invites.length ? `To the ${invites.length} people invited` : "Share it in any app"} onClick={() => (setShare(false), sendRecap())} />
          <SheetRow icon={<Link2 />} label="Copy a link to this meeting" sub="Only people who were invited can open it" onClick={() => navigator.clipboard.writeText(meetingUrl(m.room).replace("/room/", "/meetings/")).then(() => (setShare(false), toast.success("Link copied")))} />
          {lines.length > 0 && <SheetRow icon={<FileText />} label="Export the transcript" sub="Plain text" onClick={() => (setShare(false), download(`${m.title} transcript.txt`, transcriptText()))} />}
          {host && <SheetRow icon={<UserPlus />} label="Export attendance" sub="A spreadsheet of who came · host only" onClick={() => (setShare(false), download(`${m.title} attendance.csv`, attendanceCsv(), "text/csv"))} />}
          {m.recording_path && host && <SheetRow icon={<Video />} label="Download the recording" sub="Video · host only" onClick={() => (setShare(false), p.openRecording())} />}
        </div>
      </Sheet>

      <Sheet open={sortOpen} onClose={() => setSortOpen(false)} title="Sort by">
        <div className="mt-2">
          {([["name", "Name", "A to Z"], ["time", "Time in the meeting", "Shortest first"], ["joined", "When they joined", "Latest first"]] as const).map(([v, l, s]) => (
            <button key={v} onClick={() => (setSort(v), setSortOpen(false))} className="flex min-h-[64px] w-full items-center gap-3 border-b border-line/70 text-left last:border-b-0">
              <span className="flex-1"><span className="block text-base font-medium">{l}</span><span className="block text-sm text-ink-muted">{s}</span></span>
              <span className={cn("grid size-6 place-items-center rounded-full border-2", sort === v ? "border-brand" : "border-line-strong")}>{sort === v && <span className="size-3 rounded-full bg-brand" />}</span>
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={!!person} onClose={() => setPerson(null)}>
        {person && (
          <div>
            <div className="flex items-center gap-3.5">
              <PersonAvatar name={person.name} size={52} />
              <span><span className="block text-[22px] leading-[27px] font-bold">{person.name}</span><span className="block text-sm text-ink-muted">{m.title} · {fmtDate(start)}</span></span>
            </div>
            {person.status === "missed" ? (
              <p className="mt-5 rounded-[14px] bg-surface-sunk px-4 py-3.5 text-base font-medium">Didn’t join this meeting</p>
            ) : (
              <div className="mt-5">
                <div className="relative h-2.5 rounded-full bg-line"><span className="absolute inset-y-0 rounded-full bg-brand" style={{ left: `${Math.max(0, ((person.joined! - start) / (end - start)) * 100)}%`, width: `${Math.max(6, Math.min(100, (person.mins / mins) * 100))}%` }} /></div>
                <div className="mt-2 flex justify-between text-sm font-semibold text-accent-text"><span>Joined {fmtTime(person.joined!)}</span><span>Left {fmtTime(person.left!)}</span></div>
                <div className="mt-1 flex justify-between text-sm text-ink-muted"><span>Started {fmtTime(start)}</span><span>Ended {fmtTime(end)}</span></div>
              </div>
            )}
            <div className="mt-3">
              {person.status !== "missed" && <div className="flex justify-between border-t border-line py-3.5 text-[15px]"><span className="text-ink-muted">In the meeting</span><span className="font-medium">{person.mins} of {mins} min</span></div>}
              {person.invite && <div className="flex justify-between border-t border-line py-3.5 text-[15px]"><span className="text-ink-muted">Invite</span><span className="font-medium">{person.invite.status === "accepted" ? `Accepted${person.invite.responded_at ? ` on ${fmtDate(person.invite.responded_at)}` : ""}` : person.invite.status === "declined" ? "Declined" : "No reply"}</span></div>}
            </div>
            <div className="mt-3 flex gap-2">
              <Button size="lg" className="flex-1" onClick={() => (setPerson(null), sendRecap())}>Send the recap</Button>
              <Button size="lg" variant="secondary" className="flex-1" disabled={!person.contactId} onClick={() => router.push(`/people/${person.contactId}`)}>View contact</Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

/* ---------- Upcoming: invited, accepted, hosting, live ---------- */

export function UpcomingMeetingView(p: {
  m: Meeting;
  host: boolean;
  hostName: string;
  invites: Invite[];
  myInvite?: Invite;
  onBack: () => void;
  menu: { label: string; on: () => void; danger?: boolean }[];
  onAccept: () => void;
  onDecline: () => void;
  onSkip: (date: Date) => void;
  onUnskip: () => void;
  onSuggest: () => void;
}) {
  const { m, host, invites, myInvite } = p;
  const now = Date.now();
  const start = nextStart(m, now - m.duration_min * 60000);
  const end = start !== null ? start + m.duration_min * 60000 : null;
  const live = start !== null && start <= now && now < end!;
  const pending = !!myInvite && myInvite.status === "pending";
  const accepted = !!myInvite && myInvite.status === "accepted";
  const series = m.repeats !== "never";
  const [ring, setRing] = useRingMode();
  const [cant, setCant] = React.useState(false);
  const [choice, setChoice] = React.useState<"skip" | "decline">("skip");
  const [agendaOpen, setAgendaOpen] = React.useState(pending);
  const [ringMenu, setRingMenu] = React.useState(false);
  const [ringReady, setRingReady] = React.useState(true);
  React.useEffect(() => {
    const n = typeof Notification !== "undefined" ? Notification.permission : "denied";
    setRingReady(n === "granted");
  }, []);
  // Flow 3 step 4: only this button raises the system prompts (notifications, then the microphone).
  async function turnOnRing() {
    try {
      if (typeof Notification !== "undefined") await Notification.requestPermission();
      await navigator.mediaDevices?.getUserMedia({ audio: true }).then((st) => st.getTracks().forEach((t) => t.stop()));
    } catch {}
    setRingReady(typeof Notification !== "undefined" && Notification.permission === "granted");
  }
  const names = invites.map((i) => first(i.name));
  const who = [first(p.hostName), ...names.filter((n) => n !== first(p.hostName))];
  const whoLine = who.length <= 3 ? who.join(", ") : `${who.slice(0, 3).join(", ")} +${who.length - 3} others`;
  const agendaMins = m.agenda.reduce((s, a) => s + a.mins, 0);

  // The next few dates of a series, with this person's skips.
  const skipped = myInvite?.status === "declined" && myInvite.only_for ? Date.parse(myInvite.only_for) : null;
  const dates: number[] = [];
  if (series && m.scheduled_for) {
    let t = nextOccurrence(m, now - m.duration_min * 60000);
    for (let i = 0; i < 3 && t !== null; i++) {
      const moved = m.overrides?.[dateKey(t)];
      dates.push(moved ? Date.parse(moved) : t);
      const d = new Date(t);
      if (m.repeats === "monthly") d.setMonth(d.getMonth() + 1);
      else d.setDate(d.getDate() + (m.repeats === "daily" ? 1 : m.repeats === "weekly" ? 7 : 14));
      t = d.getTime();
    }
  }
  const upcomingDates = live ? dates.slice(1) : dates;

  const people = (
    <div className="mt-4 flex items-center">
      <AvatarStack names={[p.hostName, ...invites.map((i) => i.name)]} size={30} max={4} ring />
      {invites.some((i) => !i.contact_id && i.email) && <span className="-ml-2 grid size-[30px] place-items-center rounded-full bg-surface-sunk text-ink-muted ring-2 ring-surface"><Mail className="size-3.5" /></span>}
    </div>
  );
  const whenCard = start !== null && (
    <GlassCard className="p-4">
      <p className="text-lg leading-6 font-bold">{fmtDate(start)} · {fmtTime(start)} – {fmtTime(end!)}</p>
      {series && <p className="text-[15px] text-ink-muted">{REPEAT_LINE(m)}</p>}
      <div className="mt-3 border-t border-line/70 pt-1">
        {people}
        <p className="mt-2 text-[15px]">{whoLine}</p>
      </div>
    </GlassCard>
  );
  const agenda = m.agenda.length > 0 && (
    <section>
      <Label right={`${agendaMins || m.duration_min}m`}>Agenda</Label>
      <GlassCard className="overflow-hidden">
        {m.agenda.map((a, i) => (
          <div key={i} className="flex h-12 items-center gap-4 border-b border-line/70 px-4 last:border-b-0">
            <span className="w-3 text-base text-accent-text">{i + 1}</span>
            <span className="flex-1 truncate text-[17px]">{a.title}</span>
            <span className="text-sm text-ink-muted">{a.mins}m</span>
          </div>
        ))}
      </GlassCard>
    </section>
  );
  const topicsRow = m.agenda.length > 0 && (
    <GlassCard className="overflow-hidden">
      <button onClick={() => setAgendaOpen((o) => !o)} aria-expanded={agendaOpen} className="flex h-14 w-full items-center justify-between px-4 text-left">
        <span className="text-[17px]">{m.agenda.length} {m.agenda.length === 1 ? "topic" : "topics"} · {agendaMins || m.duration_min}m</span>
        <ChevronRight className={cn("size-[18px] text-ink-muted transition-transform", agendaOpen && "rotate-90")} />
      </button>
      <AnimatePresence initial={false}>
        {agendaOpen && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden border-t border-line/70">
            {m.agenda.map((a, i) => (
              <div key={i} className="flex h-11 items-center gap-4 px-4">
                <span className="w-3 text-accent-text">{i + 1}</span>
                <span className="flex-1 truncate">{a.title}</span>
                <span className="text-sm text-ink-muted">{a.mins}m</span>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </GlassCard>
  );
  const ringBlock = (accepted || host) && (
    <section>
      <GlassCard className="px-4">
        <button type="button" onClick={() => (ringReady ? setRingMenu(true) : void turnOnRing())} className="flex min-h-[56px] w-full items-center gap-3 text-left">
          <span className="grid size-10 place-items-center rounded-[14px] bg-accent-soft text-accent-text"><Bell className="size-[18px]" /></span>
          <span className="flex-1 text-[15px] font-medium">When it starts</span>
          {ringReady ? (
            <span className="text-[13px] text-accent-text">{ring === "ring" ? "Ring" : ring === "vibrate" ? "Vibrate" : "Notification only"}</span>
          ) : (
            <span className="rounded-full bg-brand px-3.5 py-1.5 text-[13px] font-semibold text-white">Turn on</span>
          )}
        </button>
      </GlassCard>
      <Sheet open={ringMenu} onClose={() => setRingMenu(false)} title="When it starts">
        <div className="mt-2">
          {(([["ring", "Ring"], ["vibrate", "Vibrate"], ["notify", "Notification only"]]) as [RingMode, string][]).map(([v, l]) => (
            <button key={v} type="button" onClick={() => (setRing(v), setRingMenu(false))} className="flex min-h-[56px] w-full items-center gap-3 border-b border-line/70 text-left text-[15px] last:border-b-0">
              <span className="flex-1">{l}</span>
              {ring === v && <Check className="size-[18px] text-brand" />}
            </button>
          ))}
        </div>
      </Sheet>
    </section>
  );
  const comingUp = upcomingDates.length > 0 && (
    <section>
      <Label>Coming up{start !== null && ` · ${new Date(start).toLocaleDateString(undefined, { weekday: "long" })}s, ${fmtTime(start)} – ${fmtTime(end!)}`}</Label>
      <GlassCard className="overflow-hidden">
        {upcomingDates.map((t) => {
          const isSkipped = skipped !== null && Math.abs(skipped - t) < 12 * 3600000;
          return (
            <div key={t} className="flex min-h-[64px] items-center gap-3 border-b border-line/70 px-4 py-2.5 last:border-b-0">
              <span className="min-w-0 flex-1">
                <span className={cn("block text-[17px]", isSkipped && "text-ink-muted")}>{fmtDate(t)}</span>
                <span className="block text-sm text-ink-muted">{isSkipped ? "Skipped" : `${fmtTime(t)} · ${dur(m.duration_min)}`}</span>
              </span>
              {myInvite && (isSkipped ? (
                <Button size="sm" variant="secondary" className="h-9 px-3.5 text-sm" onClick={p.onUnskip}>Undo</Button>
              ) : (
                <Button size="sm" variant="secondary" className="h-9 px-3.5 text-sm" onClick={() => p.onSkip(new Date(t))}>Skip</Button>
              ))}
            </div>
          );
        })}
      </GlassCard>
    </section>
  );

  return (
    <div className="mx-auto max-w-[560px] lg:mx-0">
      <MeetingTopBar onBack={p.onBack} menu={p.menu} />

      {pending ? (
        <div className="mt-5 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent-text">{p.hostName.slice(0, 2).toUpperCase()}</span>
          <span><span className="block text-base">{p.hostName}</span><span className="flex items-center gap-1.5 text-[15px] font-medium"><span className="size-2 rounded-full bg-attention-to" /> Invited you</span></span>
        </div>
      ) : (
        <div className="mt-4 flex gap-2">
          {live && <Tag tone="live"><span className="size-2 rounded-full bg-danger" /> Live</Tag>}
          {!live && accepted && <Tag tone="success"><Check className="size-3.5" strokeWidth={3} /> Accepted</Tag>}
          {!live && !accepted && series && <Tag><Repeat className="size-3.5" strokeWidth={2.5} /> {REPEAT_TAG[m.repeats]}</Tag>}
        </div>
      )}
      <h1 className={cn("text-[26px] leading-[32px] font-bold tracking-[-0.6px]", pending ? "mt-4" : "mt-1.5")}>{m.title}</h1>
      {live ? (
        <p className="mt-1 text-[15px] text-ink-muted">Now · until {fmtTime(end!)}</p>
      ) : !pending && (
        <p className="mt-1.5 flex items-center gap-2 text-[15px] text-ink-muted">
          <span className="grid size-6 place-items-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent-text">{p.hostName.slice(0, 1).toUpperCase()}</span>
          <span><b className="font-semibold text-ink">{host ? "You" : p.hostName}</b> · host · {invites.length + 1} people</span>
        </p>
      )}
      {m.cancelled_at && <p className="mt-4 rounded-[18px] bg-attention-soft px-4 py-3 text-[15px] font-medium text-attention-text">Cancelled{m.cancel_note ? ` · ${m.cancel_note}` : ""}</p>}

      <div className="mt-5 space-y-5">
        {live && !m.cancelled_at && (
          <>
            <Button asChild size="lg" className="w-full"><Link href={`/room/${m.room}`}>Join</Link></Button>
            <GlassCard className="p-4">
              {people}
              <p className="mt-2 text-[15px]">{whoLine} {invites.length ? "are invited" : ""}</p>
            </GlassCard>
          </>
        )}
        {pending && whenCard}
        {pending && agenda}
        {!pending && !live && (host || !accepted) && whenCard}
        {!pending && ringBlock}
        {!pending && comingUp}
        {!pending && !live && start !== null && !series && accepted && (
          <GlassCard className="overflow-hidden">
            {[["When", `${fmtDate(start)} · ${fmtTime(start)} – ${fmtTime(end!)}`], ["At " + fmtTime(start), ring === "notify" ? "We send you a Join button" : "Zora rings you"]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-line/70 px-4 py-3.5 text-[15px] last:border-b-0"><span className="text-ink-muted">{k}</span><span className="text-right font-medium">{v}</span></div>
            ))}
          </GlassCard>
        )}
        {!pending && topicsRow}
      </div>

      {/* Actions: they sit above the tab bar */}
      {!m.cancelled_at && (pending ? (
        <div className="sticky bottom-[calc(max(env(safe-area-inset-bottom),1.5rem)+74px)] z-20 mt-8 flex gap-2.5">
          <Button size="lg" variant="secondary" className="flex-1" onClick={() => (series ? setCant(true) : p.onDecline())}>Can’t make it</Button>
          <Button size="lg" className="flex-1" onClick={p.onAccept}>Accept</Button>
        </div>
      ) : !live && start !== null && (
        <div className="sticky bottom-[calc(max(env(safe-area-inset-bottom),1.5rem)+74px)] z-20 mt-8">
          <Button asChild size="lg" className="w-full"><Link href={`/room/${m.room}`}>{start - now > 5 * 60000 ? "Join early" : "Join"}</Link></Button>
        </div>
      ))}

      <Sheet open={cant} onClose={() => setCant(false)} title="Can’t make it">
        <div className="mt-2">
          {series && start !== null ? (
            <>
              <SheetRow icon={<CalendarDays />} label={`Skip ${fmtDate(start)}`} onClick={() => (setCant(false), p.onSkip(new Date(start)))} />
              <SheetRow icon={<X />} label="Decline the series" onClick={() => (setCant(false), p.onDecline())} />
            </>
          ) : (
            <>
              <SheetRow icon={<CalendarDays />} label="Suggest another time" sub="The host decides" onClick={() => (setCant(false), p.onSuggest())} />
              <SheetRow icon={<X />} label="Decline" sub={`Let ${first(p.hostName)} know`} onClick={() => (setCant(false), p.onDecline())} />
            </>
          )}
        </div>
      </Sheet>
    </div>
  );
}

export { Tag, Label, H2, RecordingCard, Bell, Sparkles, Square };
