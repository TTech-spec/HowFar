"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Calendar, Check, ChevronLeft, ChevronRight, Mic, Plus, Search, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { PersonAvatar } from "@/components/app/zora";
import { Sheet } from "@/components/app/meeting-views";
import { type AgendaTopic, type Contact, type Repeats, createMeeting, ensureContact, first, useZora } from "@/lib/zora";

/* Flow 1 (6 Dec handover): one page — name, people, when, description, topics. */

const REPEATS: { value: Repeats; label: string }[] = [
  { value: "never", label: "Never" },
  { value: "daily", label: "Every day" },
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "monthly", label: "Monthly" },
];
const pad = (n: number) => String(n).padStart(2, "0");
const hm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const dayLabel = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const circle = "glass grid size-10 place-items-center rounded-full text-ink transition-transform active:scale-90";
const card = "glass rounded-[22px] px-4";
const label = "mt-5 mb-2 px-1 text-[13px] leading-[18px] text-ink-muted";

function topicsFrom(text: string): string[] {
  return text
    .split(/[,;.\n]|\band\b|\bthen\b/i)
    .map((p) => p.trim().replace(/^(to|we need to|we should|let's|lets|go through( the)?)\s+/i, ""))
    .filter((p) => p.length > 2)
    .slice(0, 5)
    .map((p) => p[0].toUpperCase() + p.slice(1));
}

/** A scroll wheel in 15-minute steps. */
export function Wheel({ value, min, onChange }: { value: number; min: number; onChange: (m: number) => void }) {
  const opts = React.useMemo(() => {
    const o: number[] = [];
    for (let m = 0; m < 24 * 60; m += 15) if (m >= min) o.push(m);
    return o;
  }, [min]);
  const ref = React.useRef<HTMLDivElement>(null);
  const H = 36;
  React.useEffect(() => {
    const i = Math.max(0, opts.indexOf(value));
    ref.current?.scrollTo({ top: i * H });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const t = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <div className="relative my-2 h-[180px] overflow-hidden rounded-[16px]">
      <div className="pointer-events-none absolute inset-x-0 top-[72px] h-9 rounded-[12px] bg-accent-soft" />
      <div
        ref={ref}
        role="listbox"
        aria-label="Time"
        className="scrollbar-none relative h-full snap-y snap-mandatory overflow-y-auto py-[72px]"
        onScroll={(e) => {
          const top = e.currentTarget.scrollTop;
          clearTimeout(t.current);
          t.current = setTimeout(() => {
            const v = opts[Math.min(opts.length - 1, Math.max(0, Math.round(top / H)))];
            if (v !== undefined && v !== value) onChange(v);
          }, 90);
        }}
      >
        {opts.map((m) => (
          <button key={m} type="button" role="option" aria-selected={m === value} onClick={() => (onChange(m), ref.current?.scrollTo({ top: opts.indexOf(m) * H, behavior: "smooth" }))} className={cn("block h-9 w-full snap-center text-center text-[17px] tabular-nums", m === value ? "font-semibold text-ink" : "text-ink-faint")}>
            {hm(m)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ScheduleMeeting() {
  const z = useZora();
  const router = useRouter();
  const params = useSearchParams();

  const [title, setTitle] = React.useState(params.get("title") ?? "");
  const [picked, setPicked] = React.useState<Contact[]>([]);
  const [groupIds, setGroupIds] = React.useState<string[]>([]);
  const [day, setDay] = React.useState<Date | null>(null);
  const [start, setStart] = React.useState(10 * 60);
  const [end, setEnd] = React.useState(10 * 60 + 45);
  const [repeats, setRepeats] = React.useState<Repeats>("never");
  const [desc, setDesc] = React.useState("");
  const [topics, setTopics] = React.useState<string[]>([]);
  const [newTopic, setNewTopic] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  const [listening, setListening] = React.useState(false);

  const [peopleOpen, setPeopleOpen] = React.useState(false);
  const [timeOpen, setTimeOpen] = React.useState(false);
  const [repeatOpen, setRepeatOpen] = React.useState(false);
  const [discardOpen, setDiscardOpen] = React.useState(false);

  // Sheet draft (Cancel throws it away).
  const today = React.useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const [dDay, setDDay] = React.useState<Date>(today);
  const [dStart, setDStart] = React.useState(start);
  const [dEnd, setDEnd] = React.useState(end);
  const [wheel, setWheel] = React.useState<"date" | "start" | "end" | null>(null);

  // Preset from a person or group page.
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
      if (params.get("weekly")) setRepeats("weekly");
    } else if (w) setPicked(z.contacts.filter((c) => c.id === w));
    const dm = params.get("day")?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dm) setDDay(new Date(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3])));
  }, [z.loading, z.groups, z.group_members, z.contacts, params]);

  const at = (d: Date, m: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60);
  const clash = (d: Date, s: number, e: number) => {
    const a = at(d, s).getTime();
    const b = at(d, e).getTime();
    return z.meetings.find((x) => x.scheduled_for && !x.cancelled_at && Date.parse(x.scheduled_for) < b && Date.parse(x.scheduled_for) + x.duration_min * 60000 > a);
  };
  const draftClash = clash(dDay, dStart, dEnd);

  const names = picked.map((c) => first(c.name));
  const autoTitle = names.length ? `Meeting with ${names.slice(0, 2).join(" and ")}${names.length > 2 ? ` +${names.length - 2}` : ""}` : "New meeting";
  const peopleLine = names.length <= 2 ? names.join(" and ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  const suggested = topicsFrom(desc).filter((t) => !topics.includes(t));
  const dirty = !!(title || picked.length || day || desc || topics.length);

  function openTime() {
    setDDay(day ?? dDay);
    setDStart(start);
    setDEnd(end);
    setWheel(null);
    setTimeOpen(true);
  }
  function close() {
    if (dirty) setDiscardOpen(true);
    else router.back();
  }
  function talk() {
    type Speech = { start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; continuous: boolean; interimResults: boolean };
    const W = window as unknown as { SpeechRecognition?: new () => Speech; webkitSpeechRecognition?: new () => Speech };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) return toast("Speaking isn’t available in this browser");
    const r = new Ctor();
    r.continuous = false;
    r.interimResults = true;
    const before = desc ? desc + " " : "";
    r.onresult = (e) => setDesc(before + Array.from(e.results).map((x) => x[0].transcript).join(" "));
    r.onend = () => setListening(false);
    setListening(true);
    r.start();
  }
  async function send() {
    if (!day) return openTime();
    setSending(true);
    try {
      const agenda: AgendaTopic[] = topics.map((t) => ({ title: t, mins: Math.max(5, Math.round((end - start) / Math.max(topics.length, 1) / 5) * 5) }));
      const m = await createMeeting({ title: title.trim() || autoTitle, when: at(day, start), duration: end - start, purpose: desc, agenda, repeats, shareByLink: true, groupId: groupIds[0] ?? null, invitees: picked.map((c) => ({ contact_id: c.id, name: c.name, email: c.email })) });
      if (picked.length) toast.success("Invites sent");
      router.replace(`/meetings/${m.room}`);
    } catch {
      toast.error("Couldn’t save the meeting. Try again.");
      setSending(false);
    }
  }

  const row = "flex w-full items-center gap-3 py-[14px] text-left text-[15px]";
  return (
    <div className="mx-auto max-w-[520px] pb-32">
      <button type="button" aria-label="Close" onClick={close} className={circle}>
        <X className="size-[18px]" />
      </button>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Meeting name" aria-label="Meeting name" className="mt-5 w-full bg-transparent text-[26px] leading-[32px] font-bold tracking-[-0.6px] outline-none placeholder:text-ink-faint" />

      <div className={cn(card, "mt-4")}>
        <button type="button" onClick={() => setPeopleOpen(true)} className={row}>
          {picked.length ? (
            <span className="flex -space-x-2">
              {picked.slice(0, 3).map((c) => <PersonAvatar key={c.id} name={c.name} size={26} />)}
            </span>
          ) : (
            <Users className="size-[18px] text-accent-text" />
          )}
          <span className={cn("flex-1 truncate", !picked.length && "text-accent-text")}>{picked.length ? peopleLine : "Add people"}</span>
          <ChevronRight className="size-4 text-ink-faint" />
        </button>
      </div>

      <p className={label}>When</p>
      <div className={cn(card, "divide-y divide-line")}>
        <button type="button" onClick={openTime} className={row}>
          <Calendar className={cn("size-[18px]", day ? "text-ink" : "text-accent-text")} />
          <span className={cn("flex-1", !day && "text-accent-text")}>{day ? `${dayLabel(day)}, ${hm(start)} – ${hm(end)}` : "Set a time"}</span>
          <ChevronRight className="size-4 text-ink-faint" />
        </button>
        {day && (
          <>
            <button type="button" onClick={() => setRepeatOpen(true)} className={row}>
              <span className="flex-1">Repeat</span>
              <span className="text-[13px] text-accent-text">{REPEATS.find((r) => r.value === repeats)?.label}</span>
            </button>
            <button type="button" onClick={() => router.push(`/availability${picked[0] ? `?with=${picked[0].id}` : ""}`)} className={cn(row, "text-accent-text")}>
              <Plus className="size-[18px]" /> Offer another time
            </button>
          </>
        )}
      </div>

      <p className={label}>Description</p>
      <div className={cn(card, "flex items-start gap-2 py-3")}>
        <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} placeholder="Type or say what it’s about" aria-label="Description" className="min-h-[66px] flex-1 resize-none bg-transparent text-[15px] leading-[21px] outline-none placeholder:text-ink-faint" />
        <button type="button" aria-label="Speak" onClick={talk} className={cn("grid size-8 place-items-center rounded-full", listening ? "bg-danger text-white" : "text-accent-text")}>
          <Mic className="size-[18px]" />
        </button>
      </div>

      <div className="mt-5 mb-2 flex items-center px-1">
        <p className="flex-1 text-[13px] text-ink-muted">{suggested.length ? "Suggested topics" : "Topics"}</p>
        {suggested.length > 1 && (
          <button type="button" onClick={() => setTopics((t) => [...t, ...suggested])} className="text-[13px] font-medium text-accent-text">Add all</button>
        )}
      </div>
      <div className={cn(card, "divide-y divide-line")}>
        {topics.map((t, i) => (
          <div key={t} className={row}>
            <span className="w-4 text-[13px] text-ink-muted tabular-nums">{i + 1}</span>
            <span className="flex-1">{t}</span>
            <button type="button" aria-label={`Remove ${t}`} onClick={() => setTopics((x) => x.filter((y) => y !== t))} className="text-ink-faint"><X className="size-4" /></button>
          </div>
        ))}
        {suggested.map((t) => (
          <button key={t} type="button" onClick={() => setTopics((x) => [...x, t])} className={row}>
            <Plus className="size-4 text-accent-text" />
            <span className="flex-1 text-ink-muted">{t}</span>
          </button>
        ))}
        {newTopic === null ? (
          <button type="button" onClick={() => setNewTopic("")} className={cn(row, "text-accent-text")}>
            <Plus className="size-[18px]" /> Add a topic
          </button>
        ) : (
          <form className={row} onSubmit={(e) => (e.preventDefault(), newTopic.trim() && setTopics((x) => [...x, newTopic.trim()]), setNewTopic(null))}>
            <Plus className="size-[18px] text-accent-text" />
            <input autoFocus value={newTopic} onChange={(e) => setNewTopic(e.target.value)} onBlur={(e) => (e.target.value.trim() && setTopics((x) => [...x, e.target.value.trim()]), setNewTopic(null))} placeholder="Topic" className="flex-1 bg-transparent outline-none" />
          </form>
        )}
      </div>

      <div className="fab-lift fixed inset-x-0 bottom-0 z-20 px-6 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-3">
        <button type="button" disabled={sending} onClick={send} className={cn("mx-auto block h-[50px] w-full max-w-[472px] rounded-full text-[15px] font-semibold transition-colors", day ? "bg-brand text-white shadow-[var(--shadow-fab)]" : "glass text-ink-faint")}>
          {sending ? "Saving…" : picked.length ? "Send invites" : "Create meeting"}
        </button>
      </div>

      <PeopleSheet open={peopleOpen} onClose={() => setPeopleOpen(false)} picked={picked} setPicked={setPicked} groupIds={groupIds} setGroupIds={setGroupIds} />

      <Sheet open={timeOpen} onClose={() => setTimeOpen(false)}>
        <div className="flex items-center">
          <p className="flex-1 text-[17px] font-semibold">Set a time</p>
          <button type="button" onClick={() => setTimeOpen(false)} className="text-[15px] text-accent-text">Cancel</button>
        </div>
        <div className="mt-2 divide-y divide-line">
          <button type="button" onClick={() => setWheel(wheel === "date" ? null : "date")} className={row}>
            <span className="flex-1">Date</span>
            <span className="text-accent-text">{dayLabel(dDay)}</span>
          </button>
          {wheel === "date" && (
            <div className="scrollbar-none flex gap-2 overflow-x-auto py-3">
              {Array.from({ length: 42 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i)).map((d) => {
                const on = d.toDateString() === dDay.toDateString();
                return (
                  <button key={d.toISOString()} type="button" onClick={() => setDDay(d)} className={cn("grid w-12 shrink-0 place-items-center rounded-[14px] py-2", on ? "bg-brand text-white" : "bg-accent-soft/60")}>
                    <span className="text-[11px]">{d.toLocaleDateString(undefined, { weekday: "short" })}</span>
                    <span className="text-[17px] font-semibold">{d.getDate()}</span>
                  </button>
                );
              })}
            </div>
          )}
          <button type="button" onClick={() => setWheel(wheel === "start" ? null : "start")} className={row}>
            <span className="flex-1">Starts</span>
            <span className="text-accent-text tabular-nums">{hm(dStart)}</span>
          </button>
          {wheel === "start" && (
            <Wheel value={dStart} min={0} onChange={(m) => { const len = dEnd - dStart; setDStart(m); setDEnd(Math.min(24 * 60 - 15, m + len)); }} />
          )}
          <button type="button" onClick={() => setWheel(wheel === "end" ? null : "end")} className={row}>
            <span className="flex-1">Ends</span>
            <span className="text-accent-text tabular-nums">{hm(dEnd)}</span>
          </button>
          {wheel === "end" && <Wheel value={dEnd} min={dStart + 15} onChange={setDEnd} />}
        </div>
        {draftClash && (
          <div className="mt-2 rounded-[16px] bg-[rgba(229,72,77,0.08)] px-4 py-3">
            <p className="text-[15px] font-medium text-[#cc353b]">Clashes with {draftClash.title}</p>
            <p className="text-[13px] text-ink-muted">
              {dayLabel(new Date(draftClash.scheduled_for!))}, {hm(new Date(draftClash.scheduled_for!).getHours() * 60 + new Date(draftClash.scheduled_for!).getMinutes())}
            </p>
          </div>
        )}
        <button type="button" onClick={() => (setDay(dDay), setStart(dStart), setEnd(dEnd), setTimeOpen(false))} className="mt-4 h-[50px] w-full rounded-full bg-brand text-[15px] font-semibold text-white">
          Done
        </button>
      </Sheet>

      <Sheet open={repeatOpen} onClose={() => setRepeatOpen(false)} title="Repeat">
        <div className="mt-2 divide-y divide-line">
          {REPEATS.map((r) => (
            <button key={r.value} type="button" onClick={() => (setRepeats(r.value), setRepeatOpen(false))} className={row}>
              <span className="flex-1">{r.label}</span>
              {repeats === r.value && <Check className="size-[18px] text-brand" />}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={discardOpen} onClose={() => setDiscardOpen(false)} title="Discard this meeting?">
        <div className="mt-4 grid gap-2">
          <button type="button" onClick={() => router.back()} className="h-[50px] rounded-full bg-danger text-[15px] font-semibold text-white">Discard</button>
          <button type="button" onClick={() => setDiscardOpen(false)} className="h-[50px] rounded-full text-[15px] font-semibold text-accent-text">Keep editing</button>
        </div>
      </Sheet>
    </div>
  );
}

export function PeopleSheet({ open, onClose, picked, setPicked, groupIds, setGroupIds }: { open: boolean; onClose: () => void; picked: Contact[]; setPicked: React.Dispatch<React.SetStateAction<Contact[]>>; groupIds: string[]; setGroupIds: React.Dispatch<React.SetStateAction<string[]>> }) {
  const z = useZora();
  const [q, setQ] = React.useState("");
  const term = q.trim().toLowerCase().replace(/^@/, "");
  const has = (c: Contact) => picked.some((x) => x.id === c.id);
  const toggle = (c: Contact) => setPicked((p) => (has(c) ? p.filter((x) => x.id !== c.id) : [...p, c]));
  const people = (term ? z.contacts.filter((c) => [c.name, c.email, c.phone].some((v) => v?.toLowerCase().includes(term))) : z.contacts).slice().sort((a, b) => a.name.localeCompare(b.name));
  const groups = term ? z.groups.filter((g) => g.name.toLowerCase().includes(term)) : z.groups;
  const past = term ? [] : z.meetings.filter((m) => m.scheduled_for && Date.parse(m.scheduled_for) < Date.now() && !m.cancelled_at).sort((a, b) => Date.parse(b.scheduled_for!) - Date.parse(a.scheduled_for!)).slice(0, 2);
  const membersOf = (gid: string) => z.group_members.filter((m) => m.group_id === gid).map((m) => m.contact_id);
  const toggleGroup = (gid: string) => {
    const ids = membersOf(gid);
    if (groupIds.includes(gid)) {
      setGroupIds((g) => g.filter((x) => x !== gid));
      setPicked((p) => p.filter((c) => !ids.includes(c.id)));
    } else {
      setGroupIds((g) => [...g, gid]);
      setPicked((p) => [...p, ...z.contacts.filter((c) => ids.includes(c.id) && !p.some((x) => x.id === c.id))]);
    }
  };
  const fromMeeting = (room: string) => {
    const ids = z.meeting_invites.filter((i) => i.room === room).map((i) => i.contact_id);
    setPicked((p) => [...p, ...z.contacts.filter((c) => ids.includes(c.id) && !p.some((x) => x.id === c.id))]);
  };
  async function addTyped() {
    if (!/^\S+@\S+\.\S+$/.test(q.trim()) && !q.trim().startsWith("@")) return;
    try {
      const c = await ensureContact(q.trim());
      setPicked((p) => (p.some((x) => x.id === c.id) ? p : [...p, c]));
      setQ("");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  const tick = (on: boolean) => (
    <span className={cn("grid size-[22px] place-items-center rounded-full border", on ? "border-brand bg-brand text-white" : "border-line-strong")}>{on && <Check className="size-3.5" />}</span>
  );
  const row = "flex w-full items-center gap-3 py-3 text-left";
  const tile = "grid size-10 place-items-center rounded-[14px] bg-accent-soft text-accent-text";
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Back" onClick={onClose} className="grid size-9 place-items-center rounded-full bg-accent-soft/60"><ChevronLeft className="size-[18px]" /></button>
        <p className="text-[17px] font-semibold">Add people</p>
      </div>
      <div className="mt-3 flex items-center gap-2 rounded-full bg-[#f3f2f8] px-4">
        <Search className="size-4 text-ink-faint" />
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTyped()} placeholder="Name, email or @tag" className="h-11 flex-1 bg-transparent text-[15px] outline-none" />
      </div>
      <div className="mt-2 max-h-[55vh] overflow-y-auto">
        {term && !people.length && (/^\S+@\S+\.\S+$/.test(q.trim()) || q.trim().startsWith("@")) && (
          <button type="button" onClick={addTyped} className={row}><span className={tile}><Plus className="size-4" /></span><span className="text-[15px]">Invite {q.trim()}</span></button>
        )}
        {groups.length > 0 && <p className="mt-3 text-[13px] text-ink-muted">Groups</p>}
        {groups.map((g) => (
          <button key={g.id} type="button" onClick={() => toggleGroup(g.id)} className={row}>
            <span className={tile}><Users className="size-4" /></span>
            <span className="flex-1"><span className="block text-[15px] font-medium">{g.name}</span><span className="text-[13px] text-ink-muted">{membersOf(g.id).length} people</span></span>
            {tick(groupIds.includes(g.id))}
          </button>
        ))}
        {past.length > 0 && <p className="mt-3 text-[13px] text-ink-muted">From a meeting</p>}
        {past.map((m) => (
          <button key={m.room} type="button" onClick={() => fromMeeting(m.room)} className={row}>
            <span className={tile}><Calendar className="size-4" /></span>
            <span className="flex-1"><span className="block text-[15px] font-medium">{m.title}</span><span className="text-[13px] text-ink-muted">{new Date(m.scheduled_for!).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</span></span>
            <ChevronRight className="size-4 text-ink-faint" />
          </button>
        ))}
        {people.length > 0 && <p className="mt-3 text-[13px] text-ink-muted">People</p>}
        {people.map((c) => (
          <button key={c.id} type="button" onClick={() => toggle(c)} className={row}>
            <PersonAvatar name={c.name} size={40} />
            <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{c.name}</span><span className="block truncate text-[13px] text-ink-muted">{c.email}</span></span>
            {tick(has(c))}
          </button>
        ))}
      </div>
      <button type="button" onClick={onClose} className="mt-3 h-[50px] w-full rounded-full bg-brand text-[15px] font-semibold text-white">
        Done{picked.length ? ` · ${picked.length} ${picked.length === 1 ? "person" : "people"}` : ""}
      </button>
    </Sheet>
  );
}
