"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useBack } from "@/lib/nav";
import { useAvailability, type WeeklyHours } from "@/lib/data";
import { Sheet } from "@/components/app/meeting-views";
import { cardCls } from "@/components/app/contact-card";
import { Wheel } from "@/components/app/schedule-meeting";
import { Switch } from "@/components/ui/switch";
import { ZIcon } from "@/components/app/zora";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
type Span = { from: string; to: string };
const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const toT = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const nice = (t: string) => { const m = toMin(t); const h = Math.floor(m / 60) % 12 || 12; const mm = m % 60; return `${h}${mm ? ":" + String(mm).padStart(2, "0") : ""}${m < 720 ? "am" : "pm"}`; };
const spansText = (s: Span[]) => (s.length ? s.map((x) => `${nice(x.from)}–${nice(x.to)}`).join(", ") : "Unavailable");
const row = "flex min-h-[56px] w-full items-center gap-3 border-b border-[#eceaf2] px-4 text-left last:border-0";

function useLocal<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = React.useState<T>(init);
  React.useEffect(() => { try { const s = localStorage.getItem(key); if (s) setV(JSON.parse(s)); } catch {} }, [key]);
  return [v, (n: T) => { setV(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch {} }];
}

/** Steps 31–32: a day's hours in one panel. Tapping a time opens the wheel under it. Stretches cannot overlap. */
function SpansPanel({ spans, onChange }: { spans: Span[]; onChange: (s: Span[]) => void }) {
  const [open, setOpen] = React.useState<string | null>(null);
  const set = (i: number, k: "from" | "to", m: number) => {
    const n = spans.map((s, j) => (j === i ? { ...s, [k]: toT(m) } : s));
    if (toMin(n[i].to) <= toMin(n[i].from)) n[i].to = toT(Math.min(toMin(n[i].from) + 15, 24 * 60 - 15));
    onChange(n);
  };
  const add = () => {
    const last = spans[spans.length - 1];
    const start = last ? Math.min(toMin(last.to) + 60, 23 * 60) : 9 * 60;
    onChange([...spans, { from: toT(start), to: toT(Math.min(start + 120, 24 * 60 - 15)) }]);
  };
  const overlap = spans.some((s, i) => spans.some((t, j) => i !== j && toMin(s.from) < toMin(t.to) && toMin(t.from) < toMin(s.to)));
  return (
    <div className="overflow-hidden rounded-[18px] border border-[#eceaf2] bg-white">
      {spans.map((s, i) => (
        <div key={i} className="border-b border-[#eceaf2]">
          <div className="flex min-h-[52px] items-center gap-2 px-3">
            <button onClick={() => setOpen(open === `${i}f` ? null : `${i}f`)} className={`h-9 rounded-full px-3 text-[15px] ${open === `${i}f` ? "bg-[#eeeefe] text-[#4546d6]" : "bg-[#f5f3fa]"}`}>{nice(s.from)}</button>
            <span className="text-[#a29eb0]">–</span>
            <button onClick={() => setOpen(open === `${i}t` ? null : `${i}t`)} className={`h-9 rounded-full px-3 text-[15px] ${open === `${i}t` ? "bg-[#eeeefe] text-[#4546d6]" : "bg-[#f5f3fa]"}`}>{nice(s.to)}</button>
            <span className="flex-1" />
            <button aria-label="Remove these hours" onClick={() => onChange(spans.filter((_, j) => j !== i))} className="grid size-8 place-items-center text-[#a29eb0]"><X className="size-4" /></button>
          </div>
          {open === `${i}f` && <div className="px-3 pb-3"><Wheel value={toMin(s.from)} min={0} onChange={(m) => set(i, "from", m)} /></div>}
          {open === `${i}t` && <div className="px-3 pb-3"><Wheel value={toMin(s.to)} min={toMin(s.from) + 15} onChange={(m) => set(i, "to", m)} /></div>}
        </div>
      ))}
      <button onClick={add} className="flex min-h-[52px] w-full items-center gap-2 px-3 text-[15px] text-[#5b5cf0]"><Plus className="size-4" /> Add hours</button>
      {overlap && <p className="px-3 pb-3 text-[13px] text-[#e5484d]">These hours overlap. Change one so they don’t.</p>}
    </div>
  );
}

/** Step 37: a month where you tap one day or several. */
function MultiMonth({ picked, onChange }: { picked: string[]; onChange: (d: string[]) => void }) {
  const [base, setBase] = React.useState(() => { const d = new Date(); d.setDate(1); return d; });
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const lead = (base.getDay() + 6) % 7;
  const n = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const iso = (d: number) => `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return (
    <div>
      <div className="mb-2 flex items-center">
        <span className="flex-1 text-[15px] font-semibold">{base.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span>
        <button aria-label="Previous month" onClick={() => setBase(new Date(base.getFullYear(), base.getMonth() - 1, 1))} className="grid size-9 place-items-center"><ChevronLeft className="size-5" /></button>
        <button aria-label="Next month" onClick={() => setBase(new Date(base.getFullYear(), base.getMonth() + 1, 1))} className="grid size-9 place-items-center"><ChevronRight className="size-5" /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[13px]">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="text-[#a29eb0]">{d}</span>)}
        {Array.from({ length: lead }).map((_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: n }).map((_, i) => {
          const d = iso(i + 1);
          const past = new Date(base.getFullYear(), base.getMonth(), i + 1) < today;
          const on = picked.includes(d);
          return (
            <button key={d} disabled={past} onClick={() => onChange(on ? picked.filter((x) => x !== d) : [...picked, d].sort())} className={`mx-auto grid size-10 place-items-center rounded-full text-[15px] disabled:text-[#d4d1dd] ${on ? "bg-[#5b5cf0] text-white" : ""}`}>{i + 1}</button>
          );
        })}
      </div>
    </div>
  );
}

const fmtDate = (d: string) => new Date(d + "T12:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
/** Group consecutive dates into runs. */
function runs(dates: string[]) {
  const out: string[][] = [];
  for (const d of [...dates].sort()) {
    const last = out[out.length - 1];
    if (last && (+new Date(d) - +new Date(last[last.length - 1])) / 864e5 === 1) last.push(d); else out.push([d]);
  }
  return out;
}

/** Flow 8 steps 30–39: Hours and Days off, for the whole account. Saves as you go. */
export default function HoursPage() {
  const back = useBack("/booking");
  const av = useAvailability();
  const [kept, setKept] = useLocal<WeeklyHours>("zora:hours-kept", {});
  const [special, setSpecial] = useLocal<Record<string, Span[]>>("zora:days-special", {});
  const [day, setDay] = React.useState<string | null>(null);
  const [copying, setCopying] = React.useState<string[] | null>(null);
  const [adding, setAdding] = React.useState<string[] | null>(null);
  const [allDay, setAllDay] = React.useState(true);
  const [addSpans, setAddSpans] = React.useState<Span[]>([{ from: "10:00", to: "14:00" }]);
  const [openRun, setOpenRun] = React.useState<string[] | null>(null);

  // Save after each change.
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => av.save().catch((e: Error) => toast.error("Couldn’t save", { description: e.message })), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [av.weekly, av.daysOff]);

  const spans = (d: string) => av.weekly[d] ?? [];
  const setSpans = (d: string, s: Span[]) => av.setWeekly({ ...av.weekly, [d]: s });
  const available = (d: string) => spans(d).length > 0;
  const toggleDay = (d: string, on: boolean) => {
    // Step 34: turning off keeps the hours, so turning on restores them.
    if (!on) { setKept({ ...kept, [d]: spans(d) }); setSpans(d, []); }
    else setSpans(d, kept[d]?.length ? kept[d] : [{ from: "09:00", to: "17:00" }]);
  };
  const upcoming = av.daysOff.filter((d) => d >= new Date().toISOString().slice(0, 10));
  const specialDays = Object.keys(special).filter((d) => d >= new Date().toISOString().slice(0, 10));

  return (
    <div className="mx-auto w-full max-w-[430px] pb-10 lg:mx-0 lg:max-w-2xl">
      <button onClick={back} aria-label="Back" className="glass grid size-11 place-items-center rounded-full"><ZIcon name="back" /></button>
      <h1 className="mt-5 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">Hours</h1>
      <p className="mt-1 text-[13px] text-[#6f6b80]">The times people can book you, ask to meet you, and that Zora suggests. Changing hours never moves a meeting already booked.</p>

      <div className={`${cardCls} mt-4 overflow-hidden`}>
        {DAYS.map((d) => (
          <button key={d} onClick={() => setDay(d)} className={row}>
            <span className="w-24 text-[15px]">{d}</span>
            <span className={`flex-1 truncate text-right text-[13px] ${available(d) ? "text-[#1f1d2b]" : "text-[#a29eb0]"}`}>{spansText(spans(d))}</span>
            <ChevronRight className="size-4 text-[#a29eb0]" />
          </button>
        ))}
      </div>

      <h2 id="days-off" className="mt-6 mb-2 text-[13px] font-semibold text-[#6f6b80]">Days off</h2>
      <div className={`${cardCls} overflow-hidden`}>
        {runs(upcoming).map((r) => (
          <button key={r[0]} onClick={() => setOpenRun(r)} className={row}>
            <span className="flex-1 text-[15px]">{r.length === 1 ? fmtDate(r[0]) : `${fmtDate(r[0])} – ${fmtDate(r[r.length - 1])}`}</span>
            <span className="text-[13px] text-[#6f6b80]">{r.length === 1 ? "Day off" : `${r.length} days`}</span>
          </button>
        ))}
        {specialDays.map((d) => (
          <button key={d} onClick={() => setOpenRun([d])} className={row}>
            <span className="flex-1 text-[15px]">{fmtDate(d)}</span>
            <span className="text-[13px] text-[#6f6b80]">{spansText(special[d])}</span>
          </button>
        ))}
        <button onClick={() => { setAdding([]); setAllDay(true); }} className={`${row} text-[#5b5cf0]`}><Plus className="size-4" /> Add days off</button>
      </div>

      {/* Step 31: a day. Step 33: copying it. */}
      <Sheet open={!!day} onClose={() => { setDay(null); setCopying(null); }} title={copying ? `Copy ${day}’s hours to` : day ?? ""}>
        {day && !copying && (
          <div className="flex flex-col gap-3">
            <label className="flex min-h-[48px] items-center gap-3"><span className="flex-1 text-[15px]">Available</span><Switch checked={available(day)} onCheckedChange={(v) => toggleDay(day, v)} /></label>
            {available(day) && (
              <>
                <SpansPanel spans={spans(day)} onChange={(s) => (s.length ? setSpans(day, s) : toggleDay(day, false))} />
                <button onClick={() => setCopying([])} className="h-11 text-[15px] text-[#5b5cf0]">Copy to other days</button>
              </>
            )}
          </div>
        )}
        {day && copying && (
          <div>
            {DAYS.filter((d) => d !== day).map((d) => (
              <label key={d} className="flex min-h-[48px] items-center gap-3 border-b border-[#eceaf2]">
                <input type="checkbox" className="size-5 accent-[#5b5cf0]" checked={copying.includes(d)} onChange={(e) => setCopying(e.target.checked ? [...copying, d] : copying.filter((x) => x !== d))} />
                <span className="text-[15px]">{d}</span>
              </label>
            ))}
            <button disabled={!copying.length} onClick={() => { const n = { ...av.weekly }; copying.forEach((d) => (n[d] = spans(day))); av.setWeekly(n); setCopying(null); toast(`Copied to ${copying.length} day${copying.length > 1 ? "s" : ""}`); }} className="mt-4 h-12 w-full rounded-full bg-[#5b5cf0] text-[15px] font-semibold text-white disabled:opacity-40">Copy</button>
          </div>
        )}
      </Sheet>

      {/* Steps 37–38: adding days off, or a day with different hours. */}
      <Sheet open={!!adding} onClose={() => setAdding(null)} title="Add days off">
        {adding && (
          <div className="flex flex-col gap-3">
            <MultiMonth picked={adding} onChange={setAdding} />
            <label className="flex min-h-[48px] items-center gap-3"><span className="flex-1 text-[15px]">Unavailable all day</span><Switch checked={allDay} onCheckedChange={setAllDay} /></label>
            {!allDay && <SpansPanel spans={addSpans} onChange={setAddSpans} />}
            <button disabled={!adding.length} onClick={() => {
              if (allDay) av.setDaysOff(Array.from(new Set([...av.daysOff, ...adding])).sort());
              else { const n = { ...special }; adding.forEach((d) => (n[d] = addSpans)); setSpecial(n); }
              setAdding(null);
            }} className="h-12 rounded-full bg-[#5b5cf0] text-[15px] font-semibold text-white disabled:opacity-40">{adding.length > 1 ? `Add ${adding.length} days` : "Add"}</button>
          </div>
        )}
      </Sheet>

      <Sheet open={!!openRun} onClose={() => setOpenRun(null)} title={openRun ? (openRun.length > 1 ? `${fmtDate(openRun[0])} – ${fmtDate(openRun[openRun.length - 1])}` : fmtDate(openRun[0])) : ""}>
        {openRun && (
          <div className="flex flex-col gap-3">
            {special[openRun[0]] && <SpansPanel spans={special[openRun[0]]} onChange={(s) => setSpecial({ ...special, [openRun[0]]: s })} />}
            <button onClick={() => {
              av.setDaysOff(av.daysOff.filter((d) => !openRun.includes(d)));
              const n = { ...special }; openRun.forEach((d) => delete n[d]); setSpecial(n);
              setOpenRun(null);
            }} className="h-12 rounded-full text-[15px] text-[#e5484d]">Remove</button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
