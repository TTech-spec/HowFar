"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Calendar, Check, ChevronRight, Clock, Plus, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { PersonAvatar } from "@/components/app/zora";
import { Sheet } from "@/components/app/meeting-views";
import { PeopleSheet, Wheel } from "@/components/app/schedule-meeting";
import { type Contact, createRequest, first, useZora } from "@/lib/zora";

/* Flow 2 (6 Dec handover): the Schedule page with When set up to take several times or stretches. */

type Slot = { from: number; until: number }; // ms timestamps
const pad = (n: number) => String(n).padStart(2, "0");
const hm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const hmOf = (t: number) => { const d = new Date(t); return hm(d.getHours() * 60 + d.getMinutes()); };
const dayLabel = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const DURATIONS = [15, 30, 45, 60, 90, 120];
const durLabel = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);
const circle = "glass grid size-10 place-items-center rounded-full text-ink transition-transform active:scale-90";
const card = "glass rounded-[22px] px-4";
const label = "mt-5 mb-2 px-1 text-[13px] leading-[18px] text-ink-muted";
const row = "flex w-full items-center gap-3 py-[14px] text-left text-[15px]";

export function FindATime() {
  const z = useZora();
  const router = useRouter();
  const params = useSearchParams();
  const [title, setTitle] = React.useState("");
  const [picked, setPicked] = React.useState<Contact[]>([]);
  const [groupIds, setGroupIds] = React.useState<string[]>([]);
  const [peopleOpen, setPeopleOpen] = React.useState(false);
  const [length, setLength] = React.useState(45);
  const [lenOpen, setLenOpen] = React.useState(false);
  const [slots, setSlots] = React.useState<Slot[]>([]);
  const [addOpen, setAddOpen] = React.useState(false);
  const [answerBy, setAnswerBy] = React.useState<Date | null>(null);
  const [byOpen, setByOpen] = React.useState(false);
  const [desc, setDesc] = React.useState("");
  const [sending, setSending] = React.useState(false);

  const preset = React.useRef(false);
  React.useEffect(() => {
    if (preset.current || z.loading) return;
    preset.current = true;
    const c = z.contacts.find((x) => x.id === params.get("with"));
    if (c) setPicked([c]);
  }, [z.loading, z.contacts, params]);

  const busy = (a: number, b: number) => z.meetings.some((m) => m.scheduled_for && !m.cancelled_at && Date.parse(m.scheduled_for) < b && Date.parse(m.scheduled_for) + m.duration_min * 60000 > a);

  // "Free in your calendar": the next three free slots inside working hours, none today, on at least two days.
  const free = React.useMemo(() => {
    const out: number[] = [];
    const days = new Set<string>();
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    for (let i = 1; out.length < 3 && i < 21; i++) {
      const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
      if (day.getDay() === 0 || day.getDay() === 6) continue;
      for (const h of [10, 14, 16]) {
        const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h).getTime();
        if (out.length >= 3) break;
        if (busy(t, t + length * 60000)) continue;
        if (days.has(day.toDateString()) && days.size < 2 && out.length === 2) continue;
        out.push(t);
        days.add(day.toDateString());
        break; // one per day keeps them spread
      }
    }
    return out;
  }, [z.meetings, length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Default "Answer by": the day before the earliest time, never earlier than tomorrow.
  const earliest = slots.length ? Math.min(...slots.map((s) => s.from)) : null;
  const defaultBy = React.useMemo(() => {
    if (earliest === null) return null;
    const t = new Date();
    t.setHours(23, 59, 0, 0);
    t.setDate(t.getDate() + 1);
    const b = new Date(earliest);
    b.setDate(b.getDate() - 1);
    b.setHours(23, 59, 0, 0);
    return b < t ? t : b;
  }, [earliest]);
  const by = answerBy ?? defaultBy;

  const isStretch = (s: Slot) => s.until - s.from > length * 60000;
  const setDuration = (m: number) => {
    setLength(m);
    // Single times stretch to the new length.
    setSlots((xs) => xs.map((s) => (s.until - s.from === length * 60000 ? { from: s.from, until: s.from + m * 60000 } : s)));
    setLenOpen(false);
  };
  const offer = (t: number) => setSlots((xs) => [...xs, { from: t, until: t + length * 60000 }].sort((a, b) => a.from - b.from));

  // A stretch is offered as each start time inside it, back to back by the meeting's length (shortest step 30 min).
  const starts = (s: Slot) => {
    const step = Math.max(30, length) * 60000;
    const out: number[] = [];
    for (let t = s.from; t + length * 60000 <= s.until; t += step) if (!busy(t, t + length * 60000)) out.push(t);
    return out;
  };

  const names = picked.map((c) => first(c.name));
  const peopleLine = names.length <= 2 ? names.join(" and ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;

  async function send() {
    if (!slots.length) return setAddOpen(true);
    if (!picked.length) return setPeopleOpen(true);
    setSending(true);
    try {
      const options = [...new Set(slots.flatMap(starts))].sort((a, b) => a - b).map((t) => new Date(t));
      if (!options.length) throw new Error("Every offered time clashes with your calendar.");
      const about = [title.trim(), desc.trim()].filter(Boolean).join(" · ");
      const made = await Promise.all(picked.map((c) => createRequest({ to: c, about, duration: length, options })));
      toast.success(picked.length === 1 ? `Times sent to ${names[0]}` : `Times sent to ${picked.length} people`);
      router.replace(`/requests/${made[0].id}`);
    } catch (e) {
      toast.error("Couldn’t send the times", { description: (e as Error).message });
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-[520px] pb-32">
      <button type="button" aria-label="Close" onClick={() => router.back()} className={circle}>
        <X className="size-[18px]" />
      </button>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Meeting name" aria-label="Meeting name" className="mt-5 w-full bg-transparent text-[26px] leading-[32px] font-bold tracking-[-0.6px] outline-none placeholder:text-ink-faint" />

      <div className={cn(card, "mt-4")}>
        <button type="button" onClick={() => setPeopleOpen(true)} className={row}>
          {picked.length ? (
            <span className="flex -space-x-2">{picked.slice(0, 3).map((c) => <PersonAvatar key={c.id} name={c.name} size={26} />)}</span>
          ) : (
            <Users className="size-[18px] text-accent-text" />
          )}
          <span className={cn("flex-1 truncate", !picked.length && "text-accent-text")}>{picked.length ? peopleLine : "Add people"}</span>
          <ChevronRight className="size-4 text-ink-faint" />
        </button>
      </div>

      <p className={label}>When</p>
      <div className={cn(card, "divide-y divide-line")}>
        <button type="button" onClick={() => setLenOpen(true)} className={row}>
          <Clock className="size-[18px] text-ink" />
          <span className="flex-1">Duration</span>
          <span className="text-[13px] text-accent-text">{durLabel(length)}</span>
        </button>
        {slots.map((s, i) => (
          <div key={i} className={row}>
            <Calendar className="size-[18px] text-ink" />
            <span className="flex-1">
              {dayLabel(new Date(s.from))}, {hmOf(s.from)} – {hmOf(s.until)}
              {isStretch(s) && <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent-text">{starts(s).length} start times</span>}
              {!isStretch(s) && busy(s.from, s.until) && <span className="ml-2 text-[13px] text-[#cc353b]">Clashes</span>}
            </span>
            <button type="button" aria-label="Remove time" onClick={() => setSlots((xs) => xs.filter((_, j) => j !== i))} className="text-ink-faint"><X className="size-4" /></button>
          </div>
        ))}
        <button type="button" onClick={() => setAddOpen(true)} className={cn(row, "text-accent-text")}>
          <Plus className="size-[18px]" /> Add a time
        </button>
      </div>

      {!slots.length && free.length > 0 && (
        <>
          <p className={label}>Free in your calendar</p>
          <div className={cn(card, "divide-y divide-line")}>
            {free.map((t) => (
              <button key={t} type="button" onClick={() => offer(t)} className={row}>
                <span className="flex-1">{dayLabel(new Date(t))}, {hmOf(t)} – {hmOf(t + length * 60000)}</span>
                <Plus className="size-[18px] text-accent-text" />
              </button>
            ))}
          </div>
        </>
      )}

      {slots.length > 0 && by && (
        <div className={cn(card, "mt-3")}>
          <button type="button" onClick={() => setByOpen(true)} className={row}>
            <span className="flex-1">Answer by</span>
            <span className="text-[13px] text-accent-text">{dayLabel(by)}</span>
          </button>
        </div>
      )}

      <p className={label}>Description</p>
      <div className={cn(card, "py-3")}>
        <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} placeholder="Type what it’s about" aria-label="Description" className="min-h-[66px] w-full resize-none bg-transparent text-[15px] leading-[21px] outline-none placeholder:text-ink-faint" />
      </div>

      <div className="fab-lift fixed inset-x-0 bottom-0 z-20 px-6 pt-3 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
        <button type="button" disabled={sending} onClick={send} className={cn("mx-auto block h-[50px] w-full max-w-[472px] rounded-full text-[15px] font-semibold", slots.length ? "bg-brand text-white shadow-[var(--shadow-fab)]" : "glass text-ink-faint")}>
          {sending ? "Sending…" : "Send times"}
        </button>
      </div>

      <PeopleSheet open={peopleOpen} onClose={() => setPeopleOpen(false)} picked={picked} setPicked={setPicked} groupIds={groupIds} setGroupIds={setGroupIds} />

      <Sheet open={lenOpen} onClose={() => setLenOpen(false)} title="Duration">
        <div className="mt-2 divide-y divide-line">
          {DURATIONS.map((m) => (
            <button key={m} type="button" onClick={() => setDuration(m)} className={row}>
              <span className="flex-1">{durLabel(m)}</span>
              {length === m && <Check className="size-[18px] text-brand" />}
            </button>
          ))}
        </div>
      </Sheet>

      <WindowSheet open={addOpen} onClose={() => setAddOpen(false)} length={length} onAdd={(s) => setSlots((xs) => [...xs, s].sort((a, b) => a.from - b.from))} />

      <Sheet open={byOpen} onClose={() => setByOpen(false)} title="Answer by">
        <div className="scrollbar-none mt-3 flex gap-2 overflow-x-auto pb-2">
          {Array.from({ length: 21 }, (_, i) => { const d = new Date(); d.setHours(23, 59, 0, 0); d.setDate(d.getDate() + i + 1); return d; })
            .filter((d) => earliest === null || d.getTime() < earliest)
            .map((d) => {
              const on = by?.toDateString() === d.toDateString();
              return (
                <button key={d.toISOString()} type="button" onClick={() => (setAnswerBy(d), setByOpen(false))} className={cn("grid w-12 shrink-0 place-items-center rounded-[14px] py-2", on ? "bg-brand text-white" : "bg-accent-soft/60")}>
                  <span className="text-[11px]">{d.toLocaleDateString(undefined, { weekday: "short" })}</span>
                  <span className="text-[17px] font-semibold">{d.getDate()}</span>
                </button>
              );
            })}
        </div>
      </Sheet>
    </div>
  );
}

/** Flow 2 step 3 and step 9: Date, From and Until. A window, not the meeting. */
export function WindowSheet({ open, onClose, length, onAdd, title = "Add a time" }: { open: boolean; onClose: () => void; length: number; onAdd: (s: Slot) => void; title?: string }) {
  const today = React.useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const [day, setDay] = React.useState(() => new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
  const [from, setFrom] = React.useState(10 * 60);
  const [until, setUntil] = React.useState(10 * 60 + length);
  const [wheel, setWheel] = React.useState<"date" | "from" | "until" | null>(null);
  React.useEffect(() => { if (open) { setWheel(null); setUntil((u) => Math.max(u, from + length)); } }, [open, length, from]);
  const at = (m: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(m / 60), m % 60).getTime();
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="flex items-center">
        <p className="flex-1 text-[17px] font-semibold">{title}</p>
        <button type="button" onClick={onClose} className="text-[15px] text-accent-text">Cancel</button>
      </div>
      <div className="mt-2 divide-y divide-line">
        <button type="button" onClick={() => setWheel(wheel === "date" ? null : "date")} className={row}>
          <span className="flex-1">Date</span>
          <span className="text-accent-text">{dayLabel(day)}</span>
        </button>
        {wheel === "date" && (
          <div className="scrollbar-none flex gap-2 overflow-x-auto py-3">
            {Array.from({ length: 42 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i)).map((d) => {
              const on = d.toDateString() === day.toDateString();
              return (
                <button key={d.toISOString()} type="button" onClick={() => setDay(d)} className={cn("grid w-12 shrink-0 place-items-center rounded-[14px] py-2", on ? "bg-brand text-white" : "bg-accent-soft/60")}>
                  <span className="text-[11px]">{d.toLocaleDateString(undefined, { weekday: "short" })}</span>
                  <span className="text-[17px] font-semibold">{d.getDate()}</span>
                </button>
              );
            })}
          </div>
        )}
        <button type="button" onClick={() => setWheel(wheel === "from" ? null : "from")} className={row}>
          <span className="flex-1">From</span>
          <span className="text-accent-text tabular-nums">{hm(from)}</span>
        </button>
        {wheel === "from" && <Wheel value={from} min={0} onChange={(m) => { setFrom(m); setUntil((u) => Math.max(u, m + length)); }} />}
        <button type="button" onClick={() => setWheel(wheel === "until" ? null : "until")} className={row}>
          <span className="flex-1">Until</span>
          <span className="text-accent-text tabular-nums">{hm(until)}</span>
        </button>
        {wheel === "until" && <Wheel value={until} min={from + length} onChange={setUntil} />}
      </div>
      <button type="button" onClick={() => (onAdd({ from: at(from), until: at(until) }), onClose())} className="mt-4 h-[50px] w-full rounded-full bg-brand text-[15px] font-semibold text-white">
        Done
      </button>
    </Sheet>
  );
}
