"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { GripVertical, Mic, QrCode, Repeat, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { AvatarStack, PersonAvatar, Segmented, ZIcon, useIsDesktop } from "@/components/app/zora";
import { SLOTS, slotDate, Chip, DayStrip, Done, FlowScreen, FlowTitle, PeoplePicker, Primary, Rings, TimeGrid } from "@/components/app/flow";
import { QRCode } from "@/components/app/qr";
import { Button } from "@/components/ui/button";
import { type AgendaTopic, type Contact, type Meeting, type Repeats, createMeeting, ensureContact, first, fmtDayTime, fmtTime, useZora } from "@/lib/zora";
import { meetingUrl } from "@/lib/meetings";
import { useBack, useFinish } from "@/lib/nav";
import { SoftNewMeeting } from "@/components/app/new-meeting-flow";

const REPEATS: { value: Repeats; label: string; hint?: string }[] = [
  { value: "never", label: "Just once" },
  { value: "weekly", label: "Every week", hint: "Most groups" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "monthly", label: "Every month" },
];
const REPEAT_SHORT: Record<Repeats, string> = { never: "Never", daily: "Every day", weekly: "Every week", biweekly: "Every 2 weeks", monthly: "Every month" };
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

/** Turn a spoken or typed sentence into agenda topics. */
function toAgenda(text: string, total: number): AgendaTopic[] {
  const parts = text
    .split(/[,;.\n]|\band\b|\bthen\b/i)
    .map((p) => p.trim().replace(/^(to|we need to|we should|let's|lets)\s+/i, ""))
    .filter((p) => p.length > 2)
    .slice(0, 6);
  const mins = Math.max(5, Math.round(total / Math.max(parts.length, 1) / 5) * 5);
  return parts.map((p) => ({ title: p[0].toUpperCase() + p.slice(1), mins }));
}

/** Ask the assistant for an agenda; if it isn't available, fall back to splitting the sentence. */
async function draftAgenda(text: string, total: number, title: string): Promise<AgendaTopic[]> {
  if (text.trim().length < 3) return [];
  try {
    const res = await fetch("/api/ai/meeting", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task: "agenda", text, title: title || undefined, minutes: total }) });
    if (res.ok) {
      const j = (await res.json()) as { topics?: AgendaTopic[] };
      if (j.topics?.length) return j.topics.map((t) => ({ title: t.title, mins: Math.max(5, Math.round(t.mins / 5) * 5) }));
    }
  } catch {}
  return toAgenda(text, total);
}

type Speech = { start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; continuous: boolean; interimResults: boolean };

function NewMeeting() {
  const router = useRouter();
  const leave = useBack("/dashboard");
  const finish = useFinish();
  const params = useSearchParams();
  const z = useZora();
  const [step, setStep] = React.useState(1);
  const [picked, setPicked] = React.useState<Contact[]>([]);
  const [groupId, setGroupId] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState("");
  const [purpose, setPurpose] = React.useState("");
  const [typing, setTyping] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const [agenda, setAgenda] = React.useState<AgendaTopic[]>([]);
  const [day, setDay] = React.useState(() => dayFromUrl(params.get("day")));
  const [when, setWhen] = React.useState<Date | null>(null);
  const [duration, setDuration] = React.useState(30);
  const [repeats, setRepeats] = React.useState<Repeats>("never");
  const [byLink, setByLink] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [made, setMade] = React.useState<Meeting | null>(null);
  const [qr, setQr] = React.useState(false);
  const [often, setOften] = React.useState(false);
  const groupName = z.groups.find((g) => g.id === groupId)?.name;
  const rec = React.useRef<Speech | null>(null);

  // Arriving from a person or a group: they are already picked.
  const preset = React.useRef(false);
  React.useEffect(() => {
    if (preset.current || z.loading) return;
    preset.current = true;
    const g = params.get("group");
    const w = params.get("with");
    if (g) {
      const group = z.groups.find((x) => x.id === g);
      const ids = z.group_members.filter((m) => m.group_id === g).map((m) => m.contact_id);
      setPicked(z.contacts.filter((c) => ids.includes(c.id)));
      setGroupId(g);
      if (group) setTitle(group.name);
      if (params.get("weekly")) setRepeats("weekly");
    } else if (w) {
      setPicked(z.contacts.filter((c) => c.id === w));
    }
  }, [z.loading, z.groups, z.group_members, z.contacts, params]);

  const toggle = (c: Contact) => setPicked((p) => (p.some((x) => x.id === c.id) ? p.filter((x) => x.id !== c.id) : [...p, c]));
  const busy = (d: Date) => z.meetings.some((m) => m.scheduled_for && !m.cancelled_at && Math.abs(Date.parse(m.scheduled_for) - d.getTime()) < Math.max(m.duration_min, duration) * 60000);

  function hold() {
    const W = window as unknown as { SpeechRecognition?: new () => Speech; webkitSpeechRecognition?: new () => Speech };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) {
      setTyping(true);
      return void toast("Voice isn’t available in this browser", { description: "Type it instead." });
    }
    const r = new Ctor();
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => setPurpose(Array.from(e.results).map((x) => x[0].transcript).join(" "));
    r.onend = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  }
  function release() {
    rec.current?.stop();
    setListening(false);
  }
  const [drafting, setDrafting] = React.useState(false);
  async function toAgendaStep(text: string) {
    setDrafting(true);
    setAgenda(await draftAgenda(text, duration, title));
    setDrafting(false);
    setStep(4);
  }

  async function send() {
    if (!when) return;
    setSaving(true);
    try {
      setMade(await createMeeting({ title: title || "Meeting", when, duration, purpose, agenda, repeats, shareByLink: byLink, groupId, invitees: picked.map((c) => ({ contact_id: c.id, name: c.name, email: c.email })) }));
      setStep(7);
    } catch (e) {
      toast.error("Couldn’t send the invites", { description: (e as Error).message });
    }
    setSaving(false);
  }

  const back = () => (step === 1 ? leave() : setStep(step === 4 && agenda.length === 0 ? 3 : step - 1));

  if (step === 7 && made)
    return (
      <FlowScreen close onBack={() => finish("/dashboard")} footer={
        <>
          <div className="flex gap-2">
            <button onClick={() => navigator.clipboard.writeText(meetingUrl(made.room)).then(() => toast.success("Link copied"))} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full border border-line-strong bg-surface text-[15px]">
              <ZIcon name="link" className="size-[18px]" /> Copy link
            </button>
            <button onClick={() => setQr((v) => !v)} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full border border-line-strong bg-surface text-[15px]">
              <QrCode className="size-[18px]" strokeWidth={1.75} /> {qr ? "Hide QR" : "Show QR"}
            </button>
          </div>
          <Primary variant="dark" onClick={() => finish(`/meetings/${made.room}`)}>
            Done
          </Primary>
        </>
      }>
        <Done
          mark={<Rings><ZIcon name="check" className="size-10" /></Rings>}
          title={picked.length ? "Invites sent" : "Meeting made"}
          sub={picked.length ? `Everyone who accepts gets a reminder for ${fmtTime(when!)} on ${when!.toLocaleDateString(undefined, { weekday: "long" })}.` : "Share the link so people can join."}
        >
          {qr && <QRCode value={meetingUrl(made.room)} label="QR code for the meeting link" className="mt-6 size-40 rounded-md bg-white p-2" />}
        </Done>
      </FlowScreen>
    );

  /* Flow 9.1: how often */
  if (often && when) {
    const dow = (when.getDay() + 6) % 7;
    const setDow = (i: number) => {
      const d = new Date(when);
      d.setDate(d.getDate() + ((i - dow + 7) % 7));
      setWhen(d);
      setDay(d);
    };
    return (
      <FlowScreen onBack={() => setOften(false)} footer={<Primary onClick={() => (setOften(false), setStep(6))}>Next</Primary>}>
        <p className="text-sm text-ink-muted">{[title, groupName].filter(Boolean).join(" · ")}</p>
        <h1 className="mt-1 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">How often?</h1>
        <div className="mt-4 flex flex-col gap-2" role="radiogroup">
          {REPEATS.map((r) => (
            <button key={r.value} role="radio" aria-checked={repeats === r.value} onClick={() => setRepeats(r.value)} className="flex min-h-14 items-center gap-3 rounded-lg bg-surface px-4 py-3 text-left">
              <span className="flex-1">
                <span className="block text-base font-medium">{r.label}</span>
                {r.hint && <span className="block text-[13px] text-ink-muted">{r.hint}</span>}
              </span>
              <span className={cn("grid size-[26px] place-items-center rounded-full border-2", repeats === r.value ? "border-brand" : "border-line-strong")}>{repeats === r.value && <span className="size-3 rounded-full bg-brand" />}</span>
            </button>
          ))}
        </div>
        {repeats !== "never" && repeats !== "monthly" && (
          <>
            <p className="mt-6 text-[13px] font-semibold text-ink-muted">On</p>
            <div className="mt-2 flex justify-between gap-1.5">
              {WEEKDAYS.map((d, i) => (
                <button key={d} aria-pressed={i === dow} onClick={() => setDow(i)} className={cn("h-11 flex-1 rounded-sm text-sm font-medium", i === dow ? "bg-ink text-background" : "bg-surface")}>{d}</button>
              ))}
            </div>
          </>
        )}
        <div className="mt-3 flex h-14 items-center gap-3 rounded-lg bg-surface px-4">
          <ZIcon name="clock" className="size-5 text-ink-muted" />
          <span className="flex-1 text-base">{fmtTime(when)} · {duration === 60 ? "1 hour" : `${duration} min`}</span>
          <button className="text-[15px] text-accent-text" onClick={() => (setOften(false), setStep(5))}>Change</button>
        </div>
      </FlowScreen>
    );
  }

  return (
    <FlowScreen
      close={step === 1}
      onBack={back}
      step={step}
      steps={6}
      right={step === 3 ? <button onClick={() => toAgendaStep("")}>Skip</button> : step === 4 ? <button className="font-medium text-accent-text" onClick={() => setStep(3)}>Redo</button> : null}
      footer={
        step === 1 ? (
          <Primary onClick={() => setStep(2)}>{picked.length ? `Next · ${picked.length} ${picked.length === 1 ? "person" : "people"}` : "Next · just a link"}</Primary>
        ) : step === 2 ? (
          <Primary disabled={!title.trim()} onClick={() => setStep(3)}>Next</Primary>
        ) : step === 3 ? (
          typing ? <Primary disabled={drafting} onClick={() => toAgendaStep(purpose)}>{drafting ? "Writing your agenda…" : "Next"}</Primary> : <p className="pb-4 text-center text-[13px] text-ink-muted">{drafting ? "Writing your agenda…" : listening ? "Let go to finish" : ""}</p>
        ) : step === 4 ? (
          <Primary onClick={() => setStep(5)}>Looks good</Primary>
        ) : step === 5 ? (
          <Primary disabled={!when} onClick={() => (groupId || repeats !== "never" ? setOften(true) : setStep(6))}>Next</Primary>
        ) : (
          <Primary disabled={saving} onClick={send}>{saving ? "Sending…" : picked.length ? (repeats !== "never" ? `Send to ${picked.length} ${picked.length === 1 ? "person" : "people"}` : "Send invites") : "Create meeting"}</Primary>
        )
      }
    >
      {step === 1 && (
        <>
          <FlowTitle>Who’s coming?</FlowTitle>
          <div className="mt-5">
            <PeoplePicker
              contacts={z.contacts}
              groups={z.groups}
              members={z.group_members}
              selected={picked.map((p) => p.id)}
              onToggle={toggle}
              onAddNew={async (t) => {
                try {
                  const c = await ensureContact(t);
                  setPicked((p) => (p.some((x) => x.id === c.id) ? p : [...p, c]));
                } catch (e) {
                  toast.error((e as Error).message);
                }
              }}
              onGroup={(g) => {
                const ids = z.group_members.filter((m) => m.group_id === g.id).map((m) => m.contact_id);
                setPicked((p) => [...p, ...z.contacts.filter((c) => ids.includes(c.id) && !p.some((x) => x.id === c.id))]);
                setGroupId(g.id);
              }}
            />
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <FlowTitle>Name it</FlowTitle>
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && title.trim() && setStep(3)} placeholder="Brand review" className="mt-8 w-full border-b-2 border-ink bg-transparent pb-2.5 font-display text-[28px] font-bold tracking-[-0.6px] outline-none placeholder:text-ink-faint/60" />
          <div className="mt-6 flex flex-wrap gap-2">
            {["Catch-up", "Weekly sync", "Planning"].map((s) => (
              <Chip key={s} onClick={() => setTitle(s)}>{s}</Chip>
            ))}
          </div>
        </>
      )}

      {step === 3 &&
        (typing ? (
          <>
            <FlowTitle sub="Optional. We turn it into an agenda.">What’s it for?</FlowTitle>
            <textarea autoFocus value={purpose} onChange={(e) => setPurpose(e.target.value)} rows={4} placeholder="Land the logo, sort out the pricing tiers and agree a launch date" className="mt-6 w-full resize-none rounded-lg bg-surface p-4 text-base outline-none placeholder:text-ink-faint" />
            <button className="mt-3 text-sm font-medium text-accent-text" onClick={() => setTyping(false)}>or say it</button>
          </>
        ) : listening ? (
          <>
            <FlowTitle>Listening…</FlowTitle>
            <div className="mt-[18vh] flex flex-col items-center text-center">
              <div className="flex h-16 items-center gap-1" aria-hidden>
                {Array.from({ length: 19 }, (_, i) => (
                  <span key={i} className="w-1 animate-pulse rounded-full bg-brand" style={{ height: 14 + ((i * 37) % 46), animationDelay: `${i * 60}ms` }} />
                ))}
              </div>
              <p className="mt-8 max-w-[240px] text-[15px] text-ink-muted">{purpose ? `“…${purpose.slice(-90)}”` : "Say what the meeting is for."}</p>
              <button onPointerUp={() => { release(); toAgendaStep(purpose); }} className="mt-8 grid size-[92px] place-items-center rounded-full bg-brand text-white">
                <Mic className="size-8" strokeWidth={1.75} />
              </button>
            </div>
          </>
        ) : (
          <>
            <FlowTitle sub="Optional. We turn it into an agenda.">What’s it for?</FlowTitle>
            <div className="mt-[16vh] flex flex-col items-center">
              <button onPointerDown={hold} aria-label="Hold to talk" className="grid size-[136px] place-items-center rounded-full bg-brand/12">
                <span className="grid size-[112px] place-items-center rounded-full bg-brand/20">
                  <span className="grid size-[92px] place-items-center rounded-full bg-brand text-white"><Mic className="size-8" strokeWidth={1.75} /></span>
                </span>
              </button>
              <p className="mt-4 text-[15px] font-semibold">Hold to talk</p>
              <button onClick={() => setTyping(true)} className="mt-3 text-sm font-medium text-accent-text">or type it</button>
            </div>
          </>
        ))}

      {step === 4 && (
        <>
          <FlowTitle>Your agenda</FlowTitle>
          <div className="mt-5 flex flex-col gap-2">
            {agenda.map((t, i) => (
              <div key={i} className="flex h-[58px] items-center gap-3 rounded-lg bg-surface pr-3 pl-4">
                <span className="w-4 font-display text-lg font-bold text-accent-text">{i + 1}</span>
                <input value={t.title} onChange={(e) => setAgenda((a) => a.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} className="min-w-0 flex-1 bg-transparent text-base font-medium outline-none" />
                <button onClick={() => setAgenda((a) => a.map((x, k) => (k === i ? { ...x, mins: x.mins >= 30 ? 5 : x.mins + 5 } : x)))} className="rounded-full bg-surface-sunk px-2.5 py-1 text-xs font-semibold text-ink-muted tabular-nums">{t.mins}m</button>
                <button aria-label="Remove topic" onClick={() => setAgenda((a) => a.filter((_, k) => k !== i))} className="text-ink-faint"><X className="size-4" /></button>
                <GripVertical className="size-4 text-ink-faint" />
              </div>
            ))}
            <button onClick={() => setAgenda((a) => [...a, { title: "", mins: 10 }])} className="flex h-[58px] items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong text-[15px] text-ink-muted">
              <ZIcon name="plus-sm" className="size-[18px]" /> Add a topic
            </button>
          </div>
        </>
      )}

      {step === 5 && (
        <>
          <FlowTitle>When?</FlowTitle>
          <Segmented className="mt-4" value="one" onChange={(v) => { if (v === "options") { if (picked.length === 1) router.push(`/meet/ask?with=${picked[0].id}`); else toast("Options work with one person", { description: "Pick one time for a group." }); } }} options={[{ value: "one", label: "One time" }, { value: "options", label: "Give options" }]} />
          <div className="mt-4"><DayStrip value={day} onChange={setDay} marked={(d) => !!when && d.toDateString() === when.toDateString()} /></div>
          <div className="mt-3"><TimeGrid day={day} selected={(d) => when?.getTime() === d.getTime()} onPick={setWhen} busy={busy} /></div>
          <p className="mt-3 text-[13px] text-ink-muted">Crossed out = you already have something then.</p>
          <div className="mt-4 flex gap-2">
            {[15, 30, 45, 60].map((d) => (
              <Chip key={d} selected={duration === d} onClick={() => setDuration(d)} className="flex-1">{d === 60 ? "1h" : `${d}m`}</Chip>
            ))}
          </div>
        </>
      )}

      {step === 6 && when && (
        <>
          <p className="text-sm text-ink-muted">Ready to send</p>
          <h1 className="mt-1 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">{title}</h1>
          <div className="mt-3 flex items-center gap-2.5">
            {picked.length > 0 && <AvatarStack names={picked.map((p) => p.name)} size={36} ring />}
            <p className="min-w-0 flex-1 truncate text-sm text-ink-muted">{["You", ...picked.map((p) => first(p.name))].join(", ")}</p>
          </div>
          {repeats === "never" ? (
            <div className="mt-5 border-t border-line">
              <ReviewRow icon={<ZIcon name="calendar-sm" className="size-5" />} label={fmtDayTime(when)} value={`${duration} min`} onClick={() => setStep(5)} />
              <ReviewRow icon={<GripVertical className="size-5" strokeWidth={1.6} />} label="Agenda" value={`${agenda.filter((a) => a.title.trim()).length} topics`} onClick={() => setStep(4)} />
              <ReviewRow icon={<Repeat className="size-5" strokeWidth={1.6} />} label="Repeats" value="Never" onClick={() => setOften(true)} />
              <ReviewRow icon={<ZIcon name="link" className="size-5" />} label="Share by link" value={byLink ? "On" : "Off"} onClick={() => setByLink((v) => !v)} />
            </div>
          ) : (
            <>
              <div className="mt-5 rounded-lg bg-surface px-4">
                <ReviewRow chevron icon={<ZIcon name="tab-groups" className="size-5" />} label={groupName ?? "People"} value={String(picked.length)} onClick={() => setStep(1)} />
                <ReviewRow chevron icon={<Repeat className="size-5" strokeWidth={1.6} />} label={repeats === "monthly" ? "Every month" : `${repeats === "biweekly" ? "Every other" : "Every"} ${when.toLocaleDateString(undefined, { weekday: "long" })}`} value={`${fmtTime(when)} · ${duration === 60 ? "1 hr" : `${duration} min`}`} onClick={() => setOften(true)} />
                <ReviewRow chevron icon={<ZIcon name="calendar-sm" className="size-5" />} label="Starts" value={fmtDayTime(when).split(",")[0]} onClick={() => setStep(5)} />
                <ReviewRow chevron last icon={<ZIcon name="tab-items" className="size-5" />} label="Agenda" value={agenda.filter((a) => a.title.trim()).length ? `${agenda.length} topics` : "Set each week"} onClick={() => setStep(4)} />
              </div>
              <div className="mt-3 flex gap-3 rounded-lg bg-surface p-4 text-[15px] leading-snug">
                <ZIcon name="bell" className="mt-0.5 size-5 shrink-0 text-brand" />
                They accept once. It shows up on their Meetings screen {REPEAT_SHORT[repeats].toLowerCase()} at {fmtTime(when)}. Anyone can skip a week.
              </div>
            </>
          )}
        </>
      )}
    </FlowScreen>
  );
}

function ReviewRow({ icon, label, value, onClick, chevron, last }: { icon: React.ReactNode; label: string; value: string; onClick: () => void; chevron?: boolean; last?: boolean }) {
  return (
    <button onClick={onClick} className={cn("flex h-[58px] w-full items-center gap-3.5 text-left", !last && "border-b border-line")}>
      <span className="grid size-5 place-items-center text-ink-muted">{icon}</span>
      <span className="flex-1 truncate text-base">{label}</span>
      <span className="text-sm text-ink-muted">{value}</span>
      {chevron && <ZIcon name="chevron" className="size-4 text-ink-muted" />}
    </button>
  );
}

/** Desktop: the whole flow on one card — who, what for, when — as in the Figma desktop frame. */
function DesktopNewMeeting() {
  const router = useRouter();
  const leave = useBack("/dashboard");
  const finish = useFinish();
  const params = useSearchParams();
  const z = useZora();
  const [title, setTitle] = React.useState("");
  const [picked, setPicked] = React.useState<Contact[]>([]);
  const [groupId, setGroupId] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");
  const [purpose, setPurpose] = React.useState("");
  const [agenda, setAgenda] = React.useState<AgendaTopic[]>([]);
  const [listening, setListening] = React.useState(false);
  const [byLink, setByLink] = React.useState(true);
  const [repeats, setRepeats] = React.useState<Repeats>("never");
  const [saving, setSaving] = React.useState(false);
  const rec = React.useRef<Speech | null>(null);
  const days = React.useMemo(() => Array.from({ length: 6 }, (_, i) => { const d = dayFromUrl(params.get("day")); d.setDate(d.getDate() + i); return d; }), [params]);
  const [day, setDay] = React.useState(days[0]);
  const [when, setWhen] = React.useState<Date | null>(null);

  const preset = React.useRef(false);
  React.useEffect(() => {
    if (preset.current || z.loading) return;
    preset.current = true;
    const g = params.get("group");
    const w = params.get("with");
    if (g) {
      const ids = z.group_members.filter((m) => m.group_id === g).map((m) => m.contact_id);
      setPicked(z.contacts.filter((c) => ids.includes(c.id)));
      setGroupId(g);
      setTitle(z.groups.find((x) => x.id === g)?.name ?? "");
      if (params.get("weekly")) setRepeats("weekly");
    } else if (w) setPicked(z.contacts.filter((c) => c.id === w));
  }, [z.loading, z.groups, z.group_members, z.contacts, params]);

  const matches = q.trim() ? z.contacts.filter((c) => !picked.some((p) => p.id === c.id) && [c.name, c.email, c.phone].some((v) => v?.toLowerCase().includes(q.toLowerCase()))).slice(0, 5) : [];
  const add = (c: Contact) => (setPicked((p) => (p.some((x) => x.id === c.id) ? p : [...p, c])), setQ(""));
  const addTyped = () => q.trim().length > 1 && ensureContact(q).then(add).catch((e) => toast.error((e as Error).message));
  const busy = (d: Date) => d.getTime() < Date.now() || z.meetings.some((m) => m.scheduled_for && !m.cancelled_at && Math.abs(Date.parse(m.scheduled_for) - d.getTime()) < 30 * 60000);
  const slots = SLOTS.map((sl) => slotDate(day, sl)).filter((d) => !busy(d)).slice(0, 6);

  function talk() {
    if (listening) return void rec.current?.stop();
    const W = window as unknown as { SpeechRecognition?: new () => Speech; webkitSpeechRecognition?: new () => Speech };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) return void toast("Voice isn’t available in this browser", { description: "Type it instead." });
    const r = new Ctor();
    r.continuous = true;
    r.interimResults = true;
    let heard = "";
    r.onresult = (e) => { heard = Array.from(e.results).map((x) => x[0].transcript).join(" "); setPurpose(heard); };
    r.onend = () => { setListening(false); if (heard) void draft(heard); };
    rec.current = r;
    setListening(true);
    r.start();
  }
  const [drafting, setDrafting] = React.useState(false);
  async function draft(text: string) {
    if (!text.trim() || drafting) return;
    setDrafting(true);
    setAgenda(await draftAgenda(text, 30, title));
    setDrafting(false);
  }
  async function send() {
    if (!when) return;
    setSaving(true);
    try {
      const made = await createMeeting({ title: title || "Meeting", when, duration: 30, purpose, agenda: agenda.filter((a) => a.title.trim()), repeats, shareByLink: byLink, groupId, invitees: picked.map((c) => ({ contact_id: c.id, name: c.name, email: c.email })) });
      toast.success(picked.length ? "Invites sent" : "Meeting made");
      finish(`/meetings/${made.room}`);
    } catch (e) {
      toast.error("Couldn’t send the invites", { description: (e as Error).message });
      setSaving(false);
    }
  }
  const Num = ({ n }: { n: number }) => <span className="grid size-7 shrink-0 place-items-center rounded-full bg-background text-[13px] font-semibold">{n}</span>;

  return (
    <div className="mx-auto w-full max-w-[760px] rounded-[34px] bg-surface p-9 shadow-[var(--shadow-pop)]">
      <div className="flex items-center gap-4">
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name your meeting" aria-label="Meeting name" className="min-w-0 flex-1 bg-transparent font-display text-[28px] font-bold tracking-[-0.6px] outline-none placeholder:text-ink-faint/70" />
        <button onClick={leave} aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-background"><X className="size-6" strokeWidth={1.75} /></button>
      </div>

      <div className="mt-6 flex gap-5 border-b border-line pb-6">
        <Num n={1} />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-ink-muted">Who’s coming</p>
          <div className="relative mt-2.5 flex flex-wrap items-center gap-2">
            {picked.map((c) => (
              <button key={c.id} onClick={() => setPicked((p) => p.filter((x) => x.id !== c.id))} aria-label={`Remove ${c.name}`} className="flex h-10 items-center gap-2 rounded-full bg-background pr-4 pl-1 text-[15px]">
                <PersonAvatar name={c.name} size={32} /> {first(c.name)}
              </button>
            ))}
            <label className="flex h-10 items-center gap-2 rounded-full border border-dashed border-line-strong px-4 text-[15px] text-ink-muted">
              <ZIcon name="plus-sm" className="size-[18px]" />
              <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (matches[0] ? add(matches[0]) : addTyped())} placeholder="Email, @tag or phone" aria-label="Add a person" className="w-44 bg-transparent text-ink outline-none placeholder:text-ink-muted" />
            </label>
            <button onClick={() => setByLink((v) => !v)} aria-pressed={byLink} className={cn("flex h-10 items-center gap-2 px-3 text-[15px]", byLink ? "text-ink" : "text-ink-muted line-through")}>
              <ZIcon name="link" className="size-[18px]" /> Link
            </button>
            {q.trim() && (
              <div className="absolute top-full left-0 z-10 mt-1 w-72 rounded-lg bg-surface p-1.5 shadow-[var(--shadow-pop)]">
                {matches.map((c) => (
                  <button key={c.id} onClick={() => add(c)} className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[15px] hover:bg-background"><PersonAvatar name={c.name} size={28} /> {c.name}</button>
                ))}
                {!matches.length && <button onClick={addTyped} className="w-full rounded-sm px-2.5 py-2 text-left text-[15px] hover:bg-background">Add “{q.trim()}”</button>}
              </div>
            )}
          </div>
          {z.groups.length > 0 && picked.length === 0 && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {z.groups.map((g) => (
                <button key={g.id} onClick={() => { const ids = z.group_members.filter((m) => m.group_id === g.id).map((m) => m.contact_id); setPicked(z.contacts.filter((c) => ids.includes(c.id))); setGroupId(g.id); }} className="flex h-9 items-center gap-2 rounded-full bg-background px-3.5 text-sm">
                  <ZIcon name="tab-groups" className="size-4" /> {g.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex gap-5 border-b border-line py-6">
        <Num n={2} />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-ink-muted">What’s it for · optional</p>
          <div className="mt-2.5 flex items-start gap-4">
            <button onClick={talk} aria-label={listening ? "Stop" : "Say what it’s for"} aria-pressed={listening} className={cn("grid size-16 shrink-0 place-items-center rounded-full bg-brand text-white ring-[6px] ring-accent-soft", listening && "animate-pulse")}>
              <Mic className="size-6" strokeWidth={1.75} />
            </button>
            <div className="min-w-0 flex-1">
              {agenda.length === 0 ? (
                <input value={purpose} onChange={(e) => setPurpose(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void draft(purpose)} onBlur={() => void draft(purpose)} placeholder={drafting ? "Writing your agenda…" : listening ? "Listening…" : "Say it, or type it: logo shortlist, pricing tiers, launch date"} aria-label="What it’s for" className="h-11 w-full rounded-sm bg-background px-4 text-[15px] outline-none placeholder:text-ink-muted" />
              ) : (
                <div className="flex flex-col gap-1.5">
                  {agenda.map((t, i) => (
                    <label key={i} className="flex h-11 items-center gap-3 rounded-sm bg-background px-4">
                      <span className="text-sm text-ink-muted">{i + 1}</span>
                      <input value={t.title} onChange={(e) => setAgenda((a) => a.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} className="min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
                      <button aria-label="Remove topic" onClick={() => setAgenda((a) => a.filter((_, k) => k !== i))} className="text-ink-faint"><X className="size-4" /></button>
                    </label>
                  ))}
                  <div className="flex items-center gap-4 pt-1 text-[13px] text-ink-muted">
                    <span>Drafted from what you {listening ? "are saying" : "said"}</span>
                    <button className="text-accent-text" onClick={() => setAgenda((a) => [...a, { title: "", mins: 10 }])}>Add a topic</button>
                    <button className="text-accent-text" onClick={() => (setAgenda([]), setPurpose(""))}>Redo</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-5 border-b border-line py-6">
        <Num n={3} />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-ink-muted">When</p>
          <div className="mt-2.5 flex gap-2">
            {days.map((d) => {
              const sel = d.getTime() === day.getTime();
              return (
                <button key={d.getTime()} onClick={() => (setDay(d), setWhen(null))} aria-pressed={sel} className={cn("flex h-16 w-[52px] flex-col items-center justify-center rounded-sm", sel ? "bg-ink text-background" : "bg-background")}>
                  <span className={cn("text-xs", sel ? "text-background/75" : "text-ink-muted")}>{d.toLocaleDateString(undefined, { weekday: "short" })}</span>
                  <span className="text-[17px] font-semibold tabular-nums">{d.getDate()}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {slots.map((d) => (
              <button key={d.getTime()} onClick={() => setWhen(d)} aria-pressed={when?.getTime() === d.getTime()} className={cn("h-11 rounded-full border px-[18px] text-[15px] font-medium tabular-nums", when?.getTime() === d.getTime() ? "border-ink bg-ink text-background" : "border-line-strong")}>{fmtTime(d)}</button>
            ))}
            {slots.length === 0 && <span className="text-sm text-ink-muted">No free times left that day.</span>}
            <button onClick={() => (picked.length === 1 ? router.push(`/meet/ask?with=${picked[0].id}`) : toast("Options work with one person"))} className="ml-auto text-sm font-semibold text-accent-text">Give options instead</button>
          </div>
          <div className="mt-3 flex items-center gap-2 text-sm text-ink-muted">
            Repeats
            {REPEATS.map((r) => (
              <button key={r.value} onClick={() => setRepeats(r.value)} aria-pressed={repeats === r.value} className={cn("h-8 rounded-full px-3 text-[13px]", repeats === r.value ? "bg-ink font-semibold text-background" : "bg-background text-ink")}>{r.label}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4 pt-7">
        <p className="flex-1 text-[15px] text-ink-muted">{when ? (picked.length ? `They get the invite for ${fmtTime(when)} as soon as you send it.` : "No one invited yet, so you’ll get a link to share.") : "Pick a time to send it."}</p>
        <Button size="lg" className="px-5 text-[17px] font-medium" disabled={!when || saving} onClick={send}>{saving ? "Sending…" : picked.length ? (picked.length === 1 ? "Send invite" : "Send invites") : "Create meeting"}</Button>
      </div>
    </div>
  );
}

function Switcher() {
  const desktop = useIsDesktop();
  // Soft glass Flow 1 on every screen size.
  void desktop;
  return <SoftNewMeeting />;
}

/** ?day=2026-11-28 from the calendar: start on that day (never one that has passed). */
function dayFromUrl(v: string | null) {
  const m = v?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (!m) return today;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d.getTime()) || d < today ? today : d;
}

export default function Page() {
  return (
    <React.Suspense>
      <Switcher />
    </React.Suspense>
  );
}
