"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { GripVertical, Mic, QrCode, Repeat, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { AvatarStack, Segmented, ZIcon } from "@/components/app/zora";
import { Chip, DayStrip, Done, FlowScreen, FlowTitle, PeoplePicker, Primary, Rings, TimeGrid } from "@/components/app/flow";
import { QRCode } from "@/components/app/qr";
import { type AgendaTopic, type Contact, type Meeting, type Repeats, createMeeting, ensureContact, first, fmtDayTime, fmtTime, useZora } from "@/lib/zora";
import { meetingUrl } from "@/lib/meetings";

const REPEATS: { value: Repeats; label: string }[] = [
  { value: "never", label: "Never" },
  { value: "daily", label: "Every day" },
  { value: "weekly", label: "Every week" },
  { value: "monthly", label: "Every month" },
];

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

type Speech = { start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; continuous: boolean; interimResults: boolean };

function NewMeeting() {
  const router = useRouter();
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
  const [day, setDay] = React.useState(() => new Date());
  const [when, setWhen] = React.useState<Date | null>(null);
  const [duration, setDuration] = React.useState(30);
  const [repeats, setRepeats] = React.useState<Repeats>("never");
  const [byLink, setByLink] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [made, setMade] = React.useState<Meeting | null>(null);
  const [qr, setQr] = React.useState(false);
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
  function toAgendaStep(text: string) {
    setAgenda(toAgenda(text, duration));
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

  const back = () => (step === 1 ? router.back() : setStep(step === 4 && agenda.length === 0 ? 3 : step - 1));

  if (step === 7 && made)
    return (
      <FlowScreen close onBack={() => router.push("/dashboard")} footer={
        <>
          <div className="flex gap-2">
            <button onClick={() => navigator.clipboard.writeText(meetingUrl(made.room)).then(() => toast.success("Link copied"))} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full border border-line-strong bg-surface text-[15px]">
              <ZIcon name="link" className="size-[18px]" /> Copy link
            </button>
            <button onClick={() => setQr((v) => !v)} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full border border-line-strong bg-surface text-[15px]">
              <QrCode className="size-[18px]" strokeWidth={1.75} /> {qr ? "Hide QR" : "Show QR"}
            </button>
          </div>
          <Primary variant="dark" onClick={() => router.push(`/meetings/${made.room}`)}>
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
          typing ? <Primary onClick={() => toAgendaStep(purpose)}>Next</Primary> : <p className="pb-4 text-center text-[13px] text-ink-muted">{listening ? "Let go to finish" : ""}</p>
        ) : step === 4 ? (
          <Primary onClick={() => setStep(5)}>Looks good</Primary>
        ) : step === 5 ? (
          <Primary disabled={!when} onClick={() => setStep(6)}>Next</Primary>
        ) : (
          <Primary disabled={saving} onClick={send}>{saving ? "Sending…" : picked.length ? "Send invites" : "Create meeting"}</Primary>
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
          <div className="mt-5 border-t border-line">
            <ReviewRow icon={<ZIcon name="calendar-sm" className="size-5" />} label={fmtDayTime(when)} value={`${duration} min`} onClick={() => setStep(5)} />
            <ReviewRow icon={<GripVertical className="size-5" strokeWidth={1.6} />} label="Agenda" value={`${agenda.filter((a) => a.title.trim()).length} topics`} onClick={() => setStep(4)} />
            <ReviewRow icon={<Repeat className="size-5" strokeWidth={1.6} />} label="Repeats" value={REPEATS.find((r) => r.value === repeats)!.label} onClick={() => setRepeats(REPEATS[(REPEATS.findIndex((r) => r.value === repeats) + 1) % REPEATS.length].value)} />
            <ReviewRow icon={<ZIcon name="link" className="size-5" />} label="Share by link" value={byLink ? "On" : "Off"} onClick={() => setByLink((v) => !v)} />
          </div>
        </>
      )}
    </FlowScreen>
  );
}

function ReviewRow({ icon, label, value, onClick }: { icon: React.ReactNode; label: string; value: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cn("flex h-[58px] w-full items-center gap-3.5 border-b border-line text-left")}>
      <span className="grid size-5 place-items-center text-ink-muted">{icon}</span>
      <span className="flex-1 text-base">{label}</span>
      <span className="text-sm text-ink-muted">{value}</span>
    </button>
  );
}

export default function Page() {
  return (
    <React.Suspense>
      <NewMeeting />
    </React.Suspense>
  );
}
