"use client";
import * as React from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Check, Clock, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlassCard, PersonAvatar } from "@/components/app/zora";
import { MeetingTopBar, Sheet } from "@/components/app/meeting-views";
import { Button } from "@/components/ui/button";
import { useFinish } from "@/lib/nav";
import { WindowSheet } from "@/components/app/find-a-time";
import { answerRequest, first, fmtDate, fmtTime, useZora } from "@/lib/zora";

/* Soft glass · Flow 2 — the request, from both sides. */

const tz = () => {
  try {
    const name = Intl.DateTimeFormat().resolvedOptions().timeZone.split("/").pop()?.replace(/_/g, " ");
    const off = -new Date().getTimezoneOffset() / 60;
    return `${name} (GMT${off >= 0 ? "+" : ""}${off})`;
  } catch {
    return "your time";
  }
};
const range = (t: number, mins: number) => `${fmtTime(t)} – ${fmtTime(t + mins * 60000)}`;
const dayCol = (t: number) => (
  <span className="w-10 shrink-0">
    <span className="block text-xs text-ink-muted">{new Date(t).toLocaleDateString(undefined, { weekday: "short" })}</span>
    <span className="block text-[17px] font-bold">{new Date(t).getDate()}</span>
  </span>
);
function ics(title: string, start: number, mins: number) {
  const f = (d: number) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Zora//EN", "BEGIN:VEVENT", `UID:${start}@zora`, `DTSTAMP:${f(Date.now())}`, `DTSTART:${f(start)}`, `DTEND:${f(start + mins * 60000)}`, `SUMMARY:${title}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${title}.ics`;
  a.click();
}

export default function RequestPage() {
  const { id } = useParams<{ id: string }>();
  const finish = useFinish();
  const z = useZora();
  const r = z.meet_requests.find((x) => x.id === id);
  const [pick, setPick] = React.useState<string | null>(null);
  const [cant, setCant] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [myTime, setMyTime] = React.useState<{ from: number; until: number } | null>(null);
  const [suggestOpen, setSuggestOpen] = React.useState(false);
  const [confirmCancel, setConfirmCancel] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const mine = !!r && r.from_id === z.me?.id;
  React.useEffect(() => {
    if (r && !mine && r.status === "pending") setPick((p) => p ?? r.options[0] ?? null);
  }, [r, mine]);

  if (z.loading) return <div className="min-h-[60vh]" aria-busy />;
  const back = () => finish("/dashboard");
  if (!r)
    return (
      <div className="mx-auto max-w-[560px]">
        <MeetingTopBar onBack={back} />
        <p className="mt-8 text-[15px] text-ink-muted">This request is no longer here.</p>
      </div>
    );
  const title = r.about?.split(/[.!?]/)[0]?.slice(0, 60) || (mine ? `Meeting ${first(r.to_name)}` : `${first(r.from_name)} · ${r.duration_min} min`);
  const run = async (fn: () => Promise<unknown>, ok?: () => void) => {
    setBusy(true);
    try {
      await fn();
      ok?.();
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(false);
  };

  /* ----- accepted: "You're meeting …" ----- */
  if (r.status === "accepted" && r.picked_for) {
    const t = Date.parse(r.picked_for);
    const other = mine ? r.to_name : r.from_name;
    return (
      <div className="mx-auto max-w-[430px]">
        <MeetingTopBar onBack={back} />
        <div className="mt-6 flex flex-col items-center text-center">
          <div className="flex">
            <PersonAvatar name={mine ? r.to_name : z.me?.name ?? "You"} size={64} className="ring-4 ring-white/70" />
            <PersonAvatar name={mine ? z.me?.name ?? "You" : r.from_name} size={64} className="-ml-4 ring-4 ring-white/70" />
          </div>
          <h1 className="mt-5 text-[26px] leading-[30px] font-bold">You’re meeting {first(other)}</h1>
          <p className="mt-1 text-lg font-bold">{fmtDate(t)} · {range(t, r.duration_min)}</p>
          <p className="text-sm text-ink-muted">Your time · {tz()}</p>
        </div>
        <GlassCard className="mt-6 overflow-hidden">
          {[["What", `${r.duration_min} min call on Zora`], ["Who", `You and ${other}`], [`At ${fmtTime(t)}`, "Zora rings you both"]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-line/70 px-4 py-3.5 text-[15px] last:border-b-0"><span className="text-ink-muted">{k}</span><span className="text-right font-medium">{v}</span></div>
          ))}
        </GlassCard>
        {r.room && <Button size="lg" variant="secondary" className="mt-3 w-full" onClick={() => finish(`/meetings/${r.room}`)}>Open the meeting</Button>}
        <Button size="lg" className="mt-3 w-full" onClick={() => ics(title, t, r.duration_min)}>Add to calendar</Button>
      </div>
    );
  }

  /* ----- I asked: waiting ----- */
  if (mine)
    return (
      <div className="mx-auto max-w-[560px] lg:mx-0">
        <MeetingTopBar onBack={back} menu={r.status === "pending" ? [{ label: "Cancel request", on: () => setConfirmCancel(true), danger: true }] : undefined} />
        <h1 className="mt-6 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{title}</h1>
        <p className="mt-1.5 flex items-center gap-2 text-[15px] text-ink-muted"><PersonAvatar name={r.to_name} size={22} /> with <b className="font-semibold text-ink">{r.to_name}</b> · {r.duration_min}m</p>
        <GlassCard className="mt-5 p-4">
          <div className="flex items-start justify-between gap-3">
            <span>
              <span className="block text-sm text-ink-muted">Sent {fmtDate(r.created_at)} · {fmtTime(r.created_at)}</span>
              <span className="block text-lg font-bold">{r.status === "declined" ? `${first(r.to_name)} can’t make these times` : `Waiting on ${first(r.to_name)}`}</span>
            </span>
            <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent-text">{r.options.length} {r.options.length === 1 ? "option" : "options"}</span>
          </div>
          {r.about && <p className="mt-3 border-t border-line/70 pt-3 text-base leading-[22px]">{r.about}</p>}
        </GlassCard>
        <div className="mt-5 mb-2 flex justify-between px-0.5 text-sm text-ink-muted"><span>Times offered</span><span>{tz()}</span></div>
        <GlassCard className="overflow-hidden">
          {r.options.map((o) => (
            <div key={o} className="flex min-h-[52px] items-center gap-4 border-b border-line/70 px-4 last:border-b-0">{dayCol(Date.parse(o))}<span className="text-[17px] tabular-nums">{range(Date.parse(o), r.duration_min)}</span></div>
          ))}
          <p className="flex items-center gap-2 border-t border-line/70 px-4 py-3 text-sm text-ink-muted"><Clock className="size-4" /> Held in your day</p>
        </GlassCard>
        {r.status === "pending" ? (
          <Button size="lg" variant="secondary" className="mt-6 w-full" onClick={() => setConfirmCancel(true)}>Cancel request</Button>
        ) : (
          <Button size="lg" className="mt-6 w-full" onClick={() => finish(`/meet/ask?with=${r.to_contact_id ?? ""}`)}>Offer new times</Button>
        )}
        <Sheet open={confirmCancel} onClose={() => setConfirmCancel(false)} title="Cancel this request?">
          <p className="mt-1 text-[15px] text-ink-muted">{first(r.to_name)}’s link will say you cancelled.</p>
          <div className="mt-5 flex gap-2">
            <Button size="lg" variant="secondary" className="flex-1" onClick={() => setConfirmCancel(false)}>Keep it</Button>
            <Button size="lg" className="flex-1" disabled={busy} onClick={() => run(() => answerRequest(r.id, null), () => (toast("Request cancelled"), back()))}>Cancel request</Button>
          </div>
        </Sheet>
      </div>
    );

  /* ----- someone asked me ----- */
  const accept = () => pick && run(() => answerRequest(r.id, new Date(pick)), () => toast.success(`You’re meeting ${first(r.from_name)}`));
  return (
    <div className="mx-auto max-w-[430px]">
      <MeetingTopBar onBack={back} />
      <div className="bg-attention mt-5 flex items-center gap-3 rounded-[22px] p-4 text-white shadow-[var(--shadow-attention)]">
        <span className="grid size-12 place-items-center rounded-full bg-white/85 text-sm font-semibold text-accent-text">{r.from_name.slice(0, 2).toUpperCase()}</span>
        <span><span className="block text-lg font-bold">{first(r.from_name)} wants to meet</span><span className="block text-sm text-white/90">{r.from_name} · {r.duration_min} min call</span></span>
      </div>
      {r.about && <GlassCard className="mt-3 p-4 text-[17px] leading-[24px]">{r.about}</GlassCard>}
      {r.status !== "pending" ? (
        <GlassCard className="mt-5 px-4 py-4 text-[15px] text-ink-muted">You said none of these work.</GlassCard>
      ) : (
        Object.entries(
          r.options.reduce<Record<string, string[]>>((g, o) => {
            const k = new Date(o).toDateString();
            (g[k] ??= []).push(o);
            return g;
          }, {})
        ).map(([k, opts]) => (
          <div key={k}>
            <p className="mt-5 mb-2 px-1 text-[13px] text-ink-muted">{new Date(k).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}</p>
            <GlassCard className="overflow-hidden px-4">
              {opts.map((o) => {
                const on = pick === o;
                return (
                  <button key={o} onClick={() => setPick(o)} aria-pressed={on} className="flex min-h-[52px] w-full items-center gap-3 border-b border-line/70 text-left last:border-b-0">
                    <span className="flex-1 text-[15px] tabular-nums">{range(Date.parse(o), r.duration_min)}</span>
                    <span className={cn("grid size-[22px] place-items-center rounded-full", on ? "bg-brand text-white" : "border-2 border-line-strong")}>{on && <Check className="size-3.5" strokeWidth={3} />}</span>
                  </button>
                );
              })}
            </GlassCard>
          </div>
        ))
      )}
      {r.status === "pending" && (
        <GlassCard className="mt-3 px-4">
          <button onClick={() => setCant(true)} className="flex min-h-[52px] w-full items-center text-left text-[15px]">None of these work</button>
        </GlassCard>
      )}
      <p className="mt-3 px-1 text-[13px] text-ink-muted">Your time · {tz()}</p>
      {r.status === "pending" && (
        <div className="callbar-stick-tabs sticky bottom-[calc(max(env(safe-area-inset-bottom),1.5rem)+74px)] z-20 mt-6">
          <Button size="lg" className="w-full" disabled={!pick || busy} onClick={accept}>{pick ? `Accept ${new Date(pick).toLocaleDateString(undefined, { weekday: "short" })} ${fmtTime(pick)}` : "Pick a time"}</Button>
        </div>
      )}
      <Sheet open={cant} onClose={() => setCant(false)} title="None of these work">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder={`Add a note for ${first(r.from_name)}`} aria-label="Note" className="mt-3 w-full resize-none rounded-[16px] bg-[#f3f2f8] px-4 py-3 text-[15px] outline-none placeholder:text-ink-faint" />
        {myTime ? (
          <div className="mt-2 flex min-h-[52px] items-center gap-3 text-[15px]">
            <span className="flex-1">{new Date(myTime.from).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}, {fmtTime(myTime.from)} – {fmtTime(myTime.until)}</span>
            <button aria-label="Remove time" onClick={() => setMyTime(null)} className="text-ink-faint"><X className="size-4" /></button>
          </div>
        ) : (
          <button onClick={() => setSuggestOpen(true)} className="mt-2 flex min-h-[52px] w-full items-center gap-3 text-left text-[15px] text-accent-text"><Plus className="size-[18px]" /> Suggest a time</button>
        )}
        <Button size="lg" className="mt-3 w-full" disabled={busy} onClick={() => run(() => answerRequest(r.id, null), () => (setCant(false), toast(`${first(r.from_name)} has been told`), back()))}>Send</Button>
        <button onClick={() => run(() => answerRequest(r.id, null), () => (setCant(false), toast("Declined"), back()))} className="mt-3 w-full py-2 text-center text-[13px] text-ink-muted">Decline the meeting</button>
      </Sheet>
      <WindowSheet open={suggestOpen} onClose={() => setSuggestOpen(false)} length={r.duration_min} title="Suggest a time" onAdd={setMyTime} />
    </div>
  );
}
