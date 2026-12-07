"use client";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { AlertCircle, Bell, Check, ChevronDown, ChevronLeft, ChevronRight, Link2, Loader2, Mail, Mic, Pencil, Plus, QrCode, Repeat, Search, Sparkles, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlassCard, PersonAvatar } from "@/components/app/zora";
import { Sheet } from "@/components/app/meeting-views";
import { QRCode } from "@/components/app/qr";
import { Button } from "@/components/ui/button";
import { type AgendaTopic, type Contact, type Meeting, type Repeats, createMeeting, ensureContact, first, fmtDate, fmtTime, useZora } from "@/lib/zora";
import { meetingUrl } from "@/lib/meetings";
import { useBack, useFinish } from "@/lib/nav";

/* Soft glass · Flow 1 — Host creates a meeting (docs/figma-v2/flow1-host-creates-a-meeting). */

const LENGTHS = [15, 30, 45, 60, 120];
const lenLabel = (m: number) => (m < 60 ? `${m}m` : `${m / 60}h`);
const REPEATS: { value: Repeats; label: string }[] = [
  { value: "never", label: "Never" },
  { value: "daily", label: "Every day" },
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "monthly", label: "Monthly" },
];
const repeatLine = (r: Repeats, d: Date) => {
  const day = d.toLocaleDateString(undefined, { weekday: "long" });
  return r === "weekly" ? `Weekly on ${day}s` : r === "biweekly" ? `Every other ${day}` : r === "monthly" ? "Monthly" : r === "daily" ? "Every day" : "Just once";
};
const isEmail = (t: string) => /^\S+@\S+\.\S+$/.test(t.trim());
const looksLikeEmail = (t: string) => t.includes("@") && !t.startsWith("@");

function splitAgenda(text: string, total: number): AgendaTopic[] {
  const parts = text.split(/[,;.\n]|\band\b|\bthen\b/i).map((p) => p.trim().replace(/^(to|we need to|we should|let's|lets)\s+/i, "")).filter((p) => p.length > 2).slice(0, 6);
  const mins = Math.max(5, Math.round(total / Math.max(parts.length, 1) / 5) * 5);
  return parts.map((p) => ({ title: p[0].toUpperCase() + p.slice(1), mins }));
}
/** The assistant drafts the agenda; without it, the sentence is split into topics. */
async function makeAgenda(text: string, total: number, title: string): Promise<AgendaTopic[]> {
  const res = await fetch("/api/ai/meeting", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task: "agenda", text, title: title || undefined, minutes: total }) }).catch(() => null);
  if (res?.ok) {
    const j = (await res.json().catch(() => ({}))) as { topics?: AgendaTopic[] };
    if (j.topics?.length) return j.topics.map((t) => ({ title: t.title, mins: Math.max(5, Math.round(t.mins / 5) * 5) }));
  }
  const fallback = splitAgenda(text, total);
  if (!fallback.length) throw new Error("no agenda");
  return fallback;
}

type Speech = { start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null; continuous: boolean; interimResults: boolean };

function Progress({ step }: { step: number }) {
  return (
    <div className="flex gap-2" aria-label={`Step ${step} of 4`}>
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className="relative h-[3px] w-7 overflow-hidden rounded-full bg-line-strong/70">
          <motion.span className="absolute inset-0 origin-left rounded-full bg-brand" initial={false} animate={{ scaleX: i <= step ? 1 : 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} />
        </span>
      ))}
    </div>
  );
}
const circle = "glass grid size-11 place-items-center rounded-full text-ink transition-transform active:scale-90";

export function SoftNewMeeting() {
  const z = useZora();
  const params = useSearchParams();
  const leave = useBack("/dashboard");
  const finish = useFinish();
  const [step, setStep] = React.useState(1);
  const [dir, setDir] = React.useState(1);
  const go = (n: number) => (setDir(n > step ? 1 : -1), setStep(n));

  /* step 1: people */
  const [picked, setPicked] = React.useState<Contact[]>([]);
  const [groupIds, setGroupIds] = React.useState<string[]>([]);
  const [q, setQ] = React.useState("");
  const [focus, setFocus] = React.useState(false);
  const [qError, setQError] = React.useState(false);
  const [showAll, setShowAll] = React.useState(false);
  /* step 2: name and time */
  const [title, setTitle] = React.useState(params.get("title") ?? "");
  const [editingTitle, setEditingTitle] = React.useState(false);
  const today = React.useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const [day, setDay] = React.useState(() => {
    const m = params.get("day")?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(today);
    return d < today ? new Date(today) : d;
  });
  const [mins, setMins] = React.useState<number | null>(null); // minutes after midnight
  const [length, setLength] = React.useState(30);
  const [repeats, setRepeats] = React.useState<Repeats>("never");
  const [repeatOpen, setRepeatOpen] = React.useState(false);
  /* step 3: what it's for */
  const [purpose, setPurpose] = React.useState("");
  const [agenda, setAgenda] = React.useState<AgendaTopic[] | null>(null);
  const [making, setMaking] = React.useState(false);
  const [agendaFailed, setAgendaFailed] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const [micOff, setMicOff] = React.useState(false);
  const [secs, setSecs] = React.useState(0);
  const [topic, setTopic] = React.useState("");
  const rec = React.useRef<Speech | null>(null);
  /* send */
  const [sending, setSending] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [made, setMade] = React.useState<Meeting | null>(null);
  const [qr, setQr] = React.useState(false);

  // From a person or a group page: they're already picked.
  const preset = React.useRef(false);
  React.useEffect(() => {
    if (preset.current || z.loading) return;
    preset.current = true;
    const g = params.get("group");
    const w = params.get("with");
    if (g) {
      const ids = z.group_members.filter((m) => m.group_id === g).map((m) => m.contact_id);
      setPicked(z.contacts.filter((c) => ids.includes(c.id)));
      setGroupIds([g]);
      const name = z.groups.find((x) => x.id === g)?.name;
      if (name && !title) setTitle(name);
      if (params.get("weekly")) setRepeats("weekly");
    } else if (w) setPicked(z.contacts.filter((c) => c.id === w));
  }, [z.loading, z.groups, z.group_members, z.contacts, params, title]);

  React.useEffect(() => {
    if (!listening) return;
    setSecs(0);
    const id = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [listening]);

  const has = (c: Contact) => picked.some((x) => x.id === c.id);
  const toggle = (c: Contact) => setPicked((p) => (has(c) ? p.filter((x) => x.id !== c.id) : [...p, c]));
  const term = q.trim().toLowerCase();
  const matches = term ? z.contacts.filter((c) => [c.name, c.email, c.phone].some((v) => v?.toLowerCase().includes(term.replace(/^@/, "")))) : [];
  const canInvite = term.length > 2 && matches.length === 0;
  const newPeople = picked.filter((c) => Date.now() - Date.parse(c.created_at) < 10 * 60000);
  async function addTyped() {
    const t = q.trim();
    if (!t) return;
    if (looksLikeEmail(t) && !isEmail(t)) return setQError(true);
    try {
      const c = await ensureContact(t);
      setPicked((p) => (p.some((x) => x.id === c.id) ? p : [...p, c]));
      setQ("");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  const addGroup = (gid: string) => {
    const ids = z.group_members.filter((m) => m.group_id === gid).map((m) => m.contact_id);
    if (groupIds.includes(gid)) {
      setGroupIds((g) => g.filter((x) => x !== gid));
      setPicked((p) => p.filter((c) => !ids.includes(c.id)));
    } else {
      setGroupIds((g) => [...g, gid]);
      setPicked((p) => [...p, ...z.contacts.filter((c) => ids.includes(c.id) && !p.some((x) => x.id === c.id))]);
      const name = z.groups.find((x) => x.id === gid)?.name;
      if (name && !title) setTitle(name);
    }
  };

  // Times: every half hour from 08:00, skipping ones that have passed today.
  const slots = React.useMemo(() => {
    const out: number[] = [];
    for (let m = 8 * 60; m <= 20 * 60; m += 30) out.push(m);
    const now = new Date();
    return day.toDateString() === now.toDateString() ? out.filter((m) => m > now.getHours() * 60 + now.getMinutes()) : out;
  }, [day]);
  const when = mins === null ? null : new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(mins / 60), mins % 60);
  const busy = (m: number) => {
    const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(m / 60), m % 60).getTime();
    return z.meetings.some((x) => x.scheduled_for && !x.cancelled_at && Math.abs(Date.parse(x.scheduled_for) - t) < Math.max(x.duration_min, length) * 60000);
  };
  // Figma: the strip starts on today, then moves a whole week at a time. Days already gone never show.
  const t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const weekOffset = Math.max(0, Math.floor((new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime() - t0.getTime()) / (7 * 86400000)));
  const week = Array.from({ length: 7 }, (_, i) => new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + weekOffset * 7 + i));

  function talk() {
    if (listening) return void rec.current?.stop();
    const W = window as unknown as { SpeechRecognition?: new () => Speech; webkitSpeechRecognition?: new () => Speech };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) return setMicOff(true);
    const r = new Ctor();
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => setPurpose(Array.from(e.results).map((x) => x[0].transcript).join(" "));
    r.onend = () => setListening(false);
    r.onerror = (e) => (e.error === "not-allowed" || e.error === "service-not-allowed") && setMicOff(true);
    rec.current = r;
    setMicOff(false);
    setListening(true);
    r.start();
  }
  async function agendaFromNote() {
    setMaking(true);
    setAgendaFailed(false);
    try {
      setAgenda(await makeAgenda(purpose, length, title));
    } catch {
      setAgendaFailed(true);
    }
    setMaking(false);
  }

  async function send() {
    if (!when) return go(2);
    setSending(true);
    setFailed(false);
    try {
      const m = await createMeeting({ title: title.trim() || "Meeting", when, duration: length, purpose, agenda: agenda ?? [], repeats, shareByLink: true, groupId: groupIds[0] ?? null, invitees: picked.map((c) => ({ contact_id: c.id, name: c.name, email: c.email })) });
      setMade(m);
      setStep(5);
    } catch {
      setFailed(true);
    }
    setSending(false);
  }

  const totalAgenda = (agenda ?? []).reduce((s, a) => s + a.mins, 0);
  const link = made ? meetingUrl(made.room) : "";

  /* ---------- the screens ---------- */
  const screen = (() => {
    if (step === 1)
      return (
        <>
          <h1 className="text-[26px] leading-[32px] font-bold tracking-[-0.6px]">Who’s coming?</h1>
          <label className={cn("mt-5 flex h-12 items-center gap-2.5 rounded-full bg-white px-4 transition-shadow", qError ? "shadow-[0_0_0_2px_var(--danger)]" : focus ? "shadow-[0_0_0_2px_var(--brand)]" : "shadow-[var(--shadow-card)]")}>
            <Search className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} />
            <input value={q} onChange={(e) => (setQ(e.target.value), setQError(false))} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onKeyDown={(e) => e.key === "Enter" && (matches[0] ? (toggle(matches[0]), setQ("")) : addTyped())} placeholder="Email, name, @tag or phone" inputMode="email" autoComplete="off" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-muted" />
          </label>
          {qError && <p className="mt-2 flex items-center gap-1.5 px-1 text-sm text-ink"><AlertCircle className="size-4 fill-danger text-white" /> Not an email address</p>}
          {canInvite && !qError && (
            <button onClick={addTyped} className="glass mt-3 flex min-h-[62px] w-full items-center gap-3.5 rounded-[18px] px-4 text-left">
              <span className="grid size-9 place-items-center rounded-full bg-surface-sunk text-ink-muted"><Mail className="size-[18px]" strokeWidth={1.75} /></span>
              <span className="min-w-0"><span className="block truncate text-base font-medium">Invite {q.trim()}</span><span className="block text-sm text-ink-muted">{isEmail(q) ? "Gets an email invite" : q.trim().startsWith("@") ? "Someone on Zora" : "Added to your contacts"}</span></span>
            </button>
          )}
          {picked.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {(showAll ? picked : picked.slice(0, 5)).map((c) => (
                <span key={c.id} className="glass flex h-9 items-center gap-1.5 rounded-full pr-2 pl-1">
                  {newPeople.includes(c) && c.email ? <span className="grid size-7 place-items-center"><Mail className="size-4 text-ink-muted" /></span> : <PersonAvatar name={c.name} size={26} />}
                  <span className="max-w-[170px] truncate text-[15px] font-medium">{newPeople.includes(c) && c.email ? c.email : first(c.name)}</span>
                  <button aria-label={`Remove ${c.name}`} onClick={() => toggle(c)} className="grid size-6 place-items-center text-ink-muted"><X className="size-3.5" strokeWidth={2.5} /></button>
                </span>
              ))}
              {!showAll && picked.length > 5 && <button onClick={() => setShowAll(true)} className="h-9 rounded-full bg-accent-soft px-3.5 text-[15px] font-semibold text-accent-text">+{picked.length - 5} more</button>}
            </div>
          )}
          {!term && z.groups.length > 0 && (
            <section className="mt-6">
              <p className="mb-2 px-0.5 text-sm text-ink-muted">Your groups</p>
              <GlassCard className="overflow-hidden">
                {z.groups.map((g) => {
                  const n = z.group_members.filter((m) => m.group_id === g.id).length;
                  const on = groupIds.includes(g.id);
                  return (
                    <div key={g.id} className="flex min-h-[64px] items-center gap-3 border-b border-line/70 px-4 py-2.5 last:border-b-0">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-tint text-accent-text"><Users className="size-[18px]" strokeWidth={1.75} /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-[17px] font-medium">{g.name}</span><span className="block text-sm text-ink-muted">{n} {n === 1 ? "person" : "people"}</span></span>
                      <button onClick={() => addGroup(g.id)} className="flex h-9 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 text-[15px] font-semibold text-accent-text">{on ? <><Check className="size-4" strokeWidth={2.5} /> Added</> : "Add all"}</button>
                    </div>
                  );
                })}
              </GlassCard>
            </section>
          )}
          {(term ? matches.length > 0 : z.contacts.length > 0) && (
            <section className="mt-6">
              <p className="mb-2 px-0.5 text-sm text-ink-muted">Contacts</p>
              <GlassCard className="overflow-hidden">
                {(term ? matches : z.contacts).map((c) => (
                  <button key={c.id} onClick={() => (toggle(c), term && setQ(""))} className="flex min-h-[64px] w-full items-center gap-3 border-b border-line/70 px-4 py-2.5 text-left last:border-b-0">
                    <PersonAvatar name={c.name} size={40} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-[17px] font-medium">{c.name}</span><span className="block truncate text-sm text-ink-muted">{c.email ?? c.phone ?? "No email yet"}</span></span>
                    <span className={cn("grid size-6 place-items-center rounded-full transition-colors", has(c) ? "bg-brand text-white" : "border-2 border-line-strong")}>{has(c) && <Check className="size-3.5" strokeWidth={3} />}</span>
                  </button>
                ))}
              </GlassCard>
            </section>
          )}
        </>
      );

    if (step === 2)
      return (
        <>
          <div className="flex items-center gap-2">
            {editingTitle ? (
              <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => setEditingTitle(false)} onKeyDown={(e) => e.key === "Enter" && setEditingTitle(false)} placeholder="Name this meeting" aria-label="Meeting name" className="min-w-0 flex-1 bg-transparent text-[26px] leading-[32px] font-bold tracking-[-0.6px] outline-none placeholder:text-ink-faint" />
            ) : (
              <button onClick={() => setEditingTitle(true)} className="flex min-w-0 items-center gap-2 text-left">
                <span className={cn("truncate text-[26px] leading-[32px] font-bold tracking-[-0.6px]", !title && "text-ink-faint")}>{title || "Name this meeting"}</span>
                <Pencil className="size-[18px] shrink-0 text-ink-faint" strokeWidth={1.75} />
              </button>
            )}
          </div>
          <label className="relative mt-5 flex w-fit items-center gap-1.5 text-[17px] font-semibold">
            {day.toLocaleDateString(undefined, { month: "long" })} <ChevronDown className="size-4" strokeWidth={2.5} />
            <input type="date" aria-label="Pick a date" min={today.toISOString().slice(0, 10)} value={`${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`} onChange={(e) => { const [y, mo, d] = e.target.value.split("-").map(Number); if (y) (setDay(new Date(y, mo - 1, d)), setMins(null)); }} className="absolute inset-0 opacity-0" />
          </label>
          <GlassCard className="mt-3 p-4">
            <div className="flex items-center">
              <button aria-label="Previous week" onClick={() => setDay((d) => { const n = new Date(d); n.setDate(n.getDate() - 7); return n < today ? new Date(today) : n; })} className="-ml-1 grid size-6 place-items-center text-ink-faint"><ChevronLeft className="size-4" /></button>
              <div className="grid flex-1 grid-cols-7">
                {week.map((d) => {
                  const sel = d.toDateString() === day.toDateString();
                  const past = d < today;
                  const isToday = d.toDateString() === today.toDateString();
                  return (
                    <button key={d.getTime()} disabled={past} onClick={() => (setDay(d), setMins(null))} className="flex flex-col items-center gap-1.5 disabled:opacity-35">
                      <span className="text-[13px] text-ink-muted">{d.toLocaleDateString(undefined, { weekday: "narrow" })}</span>
                      <span className={cn("relative grid size-10 place-items-center rounded-full text-[17px] font-medium tabular-nums transition-colors", sel ? "bg-brand text-white shadow-[var(--shadow-fab)]" : isToday ? "text-accent-text" : "text-ink")}>{d.getDate()}</span>
                      <span className={cn("size-1 rounded-full", isToday && !sel ? "bg-brand" : "bg-transparent")} />
                    </button>
                  );
                })}
              </div>
              <button aria-label="Next week" onClick={() => setDay((d) => { const n = new Date(d); n.setDate(n.getDate() + 7); return n; })} className="-mr-1 grid size-6 place-items-center text-ink-faint"><ChevronRight className="size-4" /></button>
            </div>
            <div className="mt-3 border-t border-line/70 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[17px]">Time</span>
                <label className="relative text-[15px] font-semibold text-accent-text">
                  Exact time
                  <input type="time" aria-label="Exact time" onChange={(e) => { const [h, mm] = e.target.value.split(":").map(Number); if (!isNaN(h)) setMins(h * 60 + mm); }} className="absolute inset-0 opacity-0" />
                </label>
              </div>
              <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
                {mins !== null && !slots.includes(mins) && (
                  <button className="h-12 shrink-0 rounded-full bg-brand px-5 text-[17px] font-medium text-white tabular-nums">{String(Math.floor(mins / 60)).padStart(2, "0")}:{String(mins % 60).padStart(2, "0")}</button>
                )}
                {slots.map((s) => {
                  const sel = mins === s;
                  const clash = busy(s);
                  return (
                    <button key={s} onClick={() => setMins(s)} aria-pressed={sel} title={clash ? "You have something then" : undefined} className={cn("h-12 shrink-0 rounded-full px-5 text-[17px] font-medium tabular-nums transition-colors", sel ? "bg-brand text-white shadow-[var(--shadow-fab)]" : clash ? "bg-surface-sunk text-ink-faint line-through" : "bg-surface-sunk text-ink")}>
                      {String(Math.floor(s / 60)).padStart(2, "0")}:{String(s % 60).padStart(2, "0")}
                    </button>
                  );
                })}
                {!slots.length && <span className="py-3 text-sm text-ink-muted">No times left today. Pick another day.</span>}
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/70 pt-3">
              <span className="text-[17px]">Length</span>
              <div className="flex gap-1">
                {LENGTHS.map((l) => (
                  <button key={l} onClick={() => setLength(l)} aria-pressed={length === l} className={cn("grid size-10 place-items-center rounded-full text-sm font-medium transition-colors", length === l ? "bg-brand text-white shadow-[var(--shadow-fab)]" : "bg-surface-sunk text-ink")}>{lenLabel(l)}</button>
                ))}
              </div>
            </div>
          </GlassCard>
          <button onClick={() => setRepeatOpen(true)} className="glass mt-3 flex h-16 w-full items-center gap-3 rounded-[22px] px-4 text-left">
            <span className="grid size-9 place-items-center rounded-full bg-accent-tint text-accent-text"><Repeat className="size-[18px]" strokeWidth={1.75} /></span>
            <span className="flex-1 text-[17px]">Repeat</span>
            <span className="text-[15px] text-ink-muted">{REPEATS.find((r) => r.value === repeats)?.label}</span>
            <ChevronRight className="size-[18px] text-ink-muted" />
          </button>
          {when && busy(mins!) && <p className="mt-3 flex items-center gap-2 rounded-[18px] bg-white px-4 py-3 text-[15px] shadow-[var(--shadow-card)]"><AlertCircle className="size-4 fill-danger text-white" /> Clashes with something on your calendar</p>}
        </>
      );

    if (step === 3)
      return (
        <>
          <h1 className="text-[26px] leading-[32px] font-bold tracking-[-0.6px]">What’s it for?</h1>
          <div className={cn("mt-5 rounded-[22px] bg-white p-4 transition-shadow", listening || !agenda ? "shadow-[0_0_0_2px_var(--brand),var(--shadow-card)]" : "shadow-[var(--shadow-card)]")}>
            {listening ? (
              <p className="min-h-[52px] text-[17px] text-ink-muted">{purpose || "Listening…"}</p>
            ) : (
              <textarea value={purpose} onChange={(e) => (setPurpose(e.target.value), setAgendaFailed(false))} rows={2} placeholder="Type it or say it" className="block w-full resize-none bg-transparent text-[17px] leading-[24px] outline-none placeholder:text-ink-muted" />
            )}
            <div className="mt-3 flex items-center gap-3">
              {listening ? (
                <>
                  <span className="size-2 animate-pulse rounded-full bg-danger" />
                  <span className="text-[15px] font-semibold tabular-nums">{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}</span>
                  <span className="flex h-5 flex-1 items-center gap-[3px]" aria-hidden>
                    {Array.from({ length: 16 }, (_, i) => <motion.span key={i} className="w-[3px] rounded-full bg-brand" animate={{ height: [4, 8 + ((i * 7) % 12), 4] }} transition={{ duration: 0.6 + (i % 4) * 0.12, repeat: Infinity }} />)}
                  </span>
                  <button onClick={talk} className="h-9 rounded-full bg-accent-soft px-3.5 text-[15px] font-semibold text-accent-text">Stop</button>
                </>
              ) : (
                <>
                  <button aria-label="Say it" onClick={talk} className={cn("grid size-11 place-items-center rounded-full transition-transform active:scale-90", micOff ? "bg-surface-sunk text-ink-faint" : "bg-brand text-white shadow-[var(--shadow-fab)]")}><Mic className="size-5" strokeWidth={2} /></button>
                  <span className="flex-1" />
                  {purpose.trim().length > 2 && (
                    <button disabled={making} onClick={agendaFromNote} className={cn("flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-semibold", agenda || agendaFailed ? "bg-accent-soft text-accent-text" : "bg-surface-sunk text-ink-muted")}>
                      {making ? "Making agenda…" : agendaFailed ? "Try again" : agenda ? "Remake" : "Make agenda"}
                    </button>
                  )}
                </>
              )}
            </div>
            {micOff && <p className="mt-3 text-sm">Microphone is off for Zora · <span className="font-semibold text-accent-text">turn it on in your browser’s settings</span></p>}
          </div>
          {agendaFailed && <p className="mt-3 flex items-center gap-2 rounded-[18px] bg-white px-4 py-3 text-[15px] shadow-[var(--shadow-card)]"><AlertCircle className="size-4 fill-danger text-white" /> Couldn’t make an agenda</p>}
          {(making || agenda) && (
            <section className="mt-6">
              <div className="mb-2 flex items-center justify-between px-0.5 text-sm"><span className="flex items-center gap-1.5 text-ink-muted"><Sparkles className="size-3.5 text-brand" /> Agenda</span><span className="text-ink-muted">{making ? `${length}m` : `${totalAgenda} of ${length}m`}</span></div>
              <GlassCard className="overflow-hidden">
                {making
                  ? [0, 1, 2].map((i) => <div key={i} className="flex h-12 items-center gap-4 border-b border-line/70 px-4 last:border-b-0"><span className="h-2.5 w-1/2 animate-pulse rounded-full bg-line" /><span className="ml-auto h-7 w-12 animate-pulse rounded-full bg-line" /></div>)
                  : agenda!.map((a, i) => (
                      <div key={i} className="flex h-12 items-center gap-3 border-b border-line/70 px-4">
                        <span className="w-3 text-accent-text">{i + 1}</span>
                        <input value={a.title} onChange={(e) => setAgenda((g) => g!.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} aria-label={`Topic ${i + 1}`} className="min-w-0 flex-1 bg-transparent text-[17px] outline-none" />
                        <button onClick={() => setAgenda((g) => g!.map((x, k) => (k === i ? { ...x, mins: x.mins >= 30 ? 5 : x.mins + 5 } : x)))} className="h-7 rounded-full bg-surface-sunk px-2.5 text-sm text-ink-muted tabular-nums">{a.mins}m</button>
                        <button aria-label="Remove topic" onClick={() => setAgenda((g) => g!.filter((_, k) => k !== i))} className="text-ink-faint"><X className="size-4" /></button>
                      </div>
                    ))}
                {!making && (
                  <form className="flex h-12 items-center gap-3 px-4" onSubmit={(e) => { e.preventDefault(); if (topic.trim()) (setAgenda((g) => [...(g ?? []), { title: topic.trim(), mins: 10 }]), setTopic("")); }}>
                    <Plus className="size-[18px] text-accent-text" strokeWidth={2} />
                    <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Add a topic" className="min-w-0 flex-1 bg-transparent text-[17px] text-accent-text outline-none placeholder:text-accent-text" />
                  </form>
                )}
              </GlassCard>
            </section>
          )}
        </>
      );

    if (step === 4)
      return (
        <>
          <button onClick={() => go(2)} className="flex items-center gap-2 text-left">
            <span className="text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{title.trim() || "Meeting"}</span>
            <Pencil className="size-[18px] text-ink-faint" strokeWidth={1.75} />
          </button>
          <GlassCard className="mt-5 overflow-hidden">
            <button onClick={() => go(2)} className="flex w-full items-center gap-3 border-b border-line/70 px-4 py-3.5 text-left">
              <span className="flex-1"><span className="block text-lg leading-6 font-bold">{when ? `${fmtDate(when)} · ${fmtTime(when)} – ${fmtTime(when.getTime() + length * 60000)}` : "Pick a time"}</span><span className="block text-[15px] text-ink-muted">{when ? repeatLine(repeats, when) : ""}</span></span>
              <ChevronRight className="size-[18px] text-ink-muted" />
            </button>
            <button onClick={() => go(1)} className="flex w-full items-center gap-3 border-b border-line/70 px-4 py-3.5 text-left">
              <span className="min-w-0 flex-1">
                {picked.length > 0 ? (
                  <>
                    <span className="flex">{picked.slice(0, 5).map((c, i) => <PersonAvatar key={c.id} name={c.name} size={30} className={cn("ring-2 ring-white", i && "-ml-2")} />)}</span>
                    <span className="mt-2 block text-[15px] leading-[21px]">{picked.length} invited{newPeople.length > 0 && <> · <b className="font-semibold">{newPeople[0].email ?? newPeople[0].name}</b> {newPeople.length > 1 ? `and ${newPeople.length - 1} more are` : "is"} new to your contacts</>}</span>
                  </>
                ) : (
                  <span className="flex items-center gap-3 text-[17px]"><span className="grid size-9 place-items-center rounded-full bg-surface-sunk"><Link2 className="size-4" /></span>Share the link to invite people</span>
                )}
              </span>
              <ChevronRight className="size-[18px] text-ink-muted" />
            </button>
            <button onClick={() => go(3)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
              <span className="flex-1 text-[17px]">{agenda?.length ? `${agenda.length} ${agenda.length === 1 ? "topic" : "topics"} · ${totalAgenda || length}m` : purpose.trim() ? <>Notes only · <span className="text-accent-text">Make agenda</span></> : <span className="text-accent-text">Add what it’s for</span>}</span>
              <ChevronRight className="size-[18px] text-ink-muted" />
            </button>
            {picked.length > 0 && when && (
              <div className="flex items-center gap-3 bg-attention-soft px-4 py-3.5">
                <Bell className="size-5 shrink-0 fill-danger text-danger" />
                <span className="text-[15px] leading-[21px]">Rings whoever accepts{repeats !== "never" ? `, ${when.toLocaleDateString(undefined, { weekday: "long" })}s` : `, ${fmtDate(when)}`} at {fmtTime(when)}</span>
              </div>
            )}
          </GlassCard>
          {failed && <p className="mt-3 flex items-center gap-2 rounded-[18px] bg-white px-4 py-3 text-[15px] shadow-[var(--shadow-card)]"><AlertCircle className="size-4 fill-danger text-white" /> Not sent. Nothing was lost.</p>}
        </>
      );

    // step 5: set
    return (
      <>
        <h1 className="text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{made?.title} is set</h1>
        <GlassCard className="mt-5 overflow-hidden">
          <div className="border-b border-line/70 px-4 py-3.5"><p className="text-lg leading-6 font-bold">{when && `${fmtDate(when)} · ${fmtTime(when)} – ${fmtTime(when.getTime() + length * 60000)}`}</p><p className="text-[15px] text-ink-muted">{when && repeatLine(repeats, when)}</p></div>
          {picked.length > 0 && (
            <div className="border-b border-line/70 px-4 py-3.5">
              <span className="flex">{picked.slice(0, 5).map((c, i) => <PersonAvatar key={c.id} name={c.name} size={30} className={cn("ring-2 ring-white", i && "-ml-2")} />)}</span>
              <p className="mt-2 text-[15px]">{picked.length} {picked.length === 1 ? "invite" : "invites"} on their way</p>
            </div>
          )}
          {agenda?.length ? <p className="border-b border-line/70 px-4 py-3.5 text-[17px]">{agenda.length} {agenda.length === 1 ? "topic" : "topics"} · {totalAgenda || length}m</p> : null}
          {picked.length > 0 && when && (
            <div className="flex items-center gap-3 bg-attention-soft px-4 py-3.5">
              <Bell className="size-5 shrink-0 fill-danger text-danger" />
              <span className="text-[15px] leading-[21px]">Rings whoever accepts{repeats !== "never" ? `, ${when.toLocaleDateString(undefined, { weekday: "long" })}s` : `, ${fmtDate(when)}`} at {fmtTime(when)}</span>
            </div>
          )}
        </GlassCard>
        <GlassCard className="mt-3 overflow-hidden">
          <div className="px-4 pt-3.5 pb-3">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-full bg-accent-tint text-accent-text"><Link2 className="size-[18px]" strokeWidth={1.75} /></span>
              <span className="min-w-0 flex-1 truncate text-[17px]">{link.replace(/^https?:\/\//, "")}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Link copied"))} className="h-9 rounded-full bg-accent-soft text-[15px] font-semibold text-accent-text">Copy</button>
              <button onClick={() => (navigator.share ? navigator.share({ title: made?.title, url: link }).catch(() => {}) : navigator.clipboard.writeText(link).then(() => toast.success("Link copied")))} className="h-9 rounded-full bg-accent-soft text-[15px] font-semibold text-accent-text">Share</button>
            </div>
          </div>
          <div className="flex items-center gap-3 border-t border-line/70 px-4 py-3">
            <span className="grid size-9 place-items-center rounded-full bg-accent-tint text-accent-text"><QrCode className="size-[18px]" strokeWidth={1.75} /></span>
            <span className="flex-1 text-[17px]">QR code</span>
            <button onClick={() => setQr((o) => !o)} className="h-9 rounded-full bg-accent-soft px-3.5 text-[15px] font-semibold text-accent-text">{qr ? "Hide" : "Show"}</button>
          </div>
          <AnimatePresence>{qr && <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden"><div className="grid place-items-center p-4"><QRCode value={link} className="size-48" /></div></motion.div>}</AnimatePresence>
        </GlassCard>
      </>
    );
  })();

  const footer = (() => {
    if (step === 1) return <Button size="lg" className="w-full" onClick={() => go(2)}>{picked.length ? `Next · ${picked.length} ${picked.length === 1 ? "person" : "people"}` : "Next · link only"}</Button>;
    if (step === 2) return <Button size="lg" className="w-full" disabled={!when} onClick={() => go(3)}>Next</Button>;
    if (step === 3) return agenda?.length || purpose.trim() ? <Button size="lg" className="w-full" disabled={making} onClick={() => go(4)}>Review</Button> : <Button size="lg" variant="secondary" className="w-full" onClick={() => go(4)}>Skip</Button>;
    if (step === 4)
      return failed ? (
        <Button size="lg" className="w-full" onClick={send}>Try again</Button>
      ) : (
        <Button size="lg" className="w-full" disabled={sending || !when} onClick={send}>{sending ? <><Loader2 className="size-5 animate-spin" /> Sending…</> : picked.length ? "Send invites" : "Create meeting"}</Button>
      );
    return <Button size="lg" className="w-full" onClick={() => finish(made ? `/meetings/${made.room}` : "/dashboard")}>Done</Button>;
  })();

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-[430px] flex-col lg:min-h-[calc(100dvh-8rem)]">
      {step < 5 && (
        <div className="flex items-center gap-5">
          {step === 1 ? (
            <button aria-label="Close" onClick={leave} className={circle}><X className="size-5" strokeWidth={2} /></button>
          ) : (
            <button aria-label="Back" onClick={() => go(step - 1)} className={circle}><ChevronLeft className="size-5" strokeWidth={2} /></button>
          )}
          <Progress step={step} />
        </div>
      )}
      <AnimatePresence mode="wait" initial={false} custom={dir}>
        <motion.div key={step} custom={dir} initial={{ opacity: 0, x: dir * 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -24 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }} className={cn("flex-1 pb-6", step < 5 ? "pt-8" : "pt-14")}>
          {screen}
        </motion.div>
      </AnimatePresence>
      <div className="sticky bottom-0 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">{footer}</div>

      <Sheet open={repeatOpen} onClose={() => setRepeatOpen(false)} title="Repeat">
        <div className="mt-2">
          {REPEATS.map((r) => (
            <button key={r.value} onClick={() => (setRepeats(r.value), setRepeatOpen(false))} className="flex min-h-[56px] w-full items-center justify-between border-b border-line/70 text-left last:border-b-0">
              <span className="text-base font-medium">{r.label}{r.value !== "never" && r.value !== "daily" && ` · ${day.toLocaleDateString(undefined, { weekday: "short" })}`}</span>
              <span className={cn("grid size-6 place-items-center rounded-full border-2", repeats === r.value ? "border-brand" : "border-line-strong")}>{repeats === r.value && <span className="size-3 rounded-full bg-brand" />}</span>
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
