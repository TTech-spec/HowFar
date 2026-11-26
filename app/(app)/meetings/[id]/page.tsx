"use client";
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Ban, Pencil, RefreshCw, Share } from "lucide-react";
import { cn } from "@/lib/utils";
import { AvatarStack, PersonAvatar, SectionLabel, ZIcon, useIsDesktop } from "@/components/app/zora";
import { Chip, DayStrip, Done, FlowScreen, FlowTitle, Primary, Rings, Secondary, TimeGrid } from "@/components/app/flow";
import { ItemRow } from "@/components/app/item-row";
import { type RingMode, useRingMode } from "@/components/app/ring";
import { useFinish } from "@/lib/nav";
import { getSupabase } from "@/lib/supabase/client";
import { CountUp, useCelebrate, useGrow, useStagger } from "@/components/app/fx";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { type AttendanceRow, loadAttendance, meetingUrl } from "@/lib/meetings";
import { type Meeting, type Repeats, addItem, answerInvite, createMeeting, cancelMeeting, dismissSuggestion, first, fmtDate, fmtDay, fmtDayTime, fmtTime, isIn, isPast, moveMeeting, moveOneDate, nextOccurrence, nextStart, repeatLabel, sendNote, skipDate, suggestTime, updateMeeting, useZora } from "@/lib/zora";

const REPEATS: Repeats[] = ["never", "weekly", "biweekly", "monthly"];
const REPEAT_LABEL: Record<Repeats, string> = { never: "Never", daily: "Every day", weekly: "Every week", biweekly: "Every 2 weeks", monthly: "Every month" };
type Mode = "page" | "who" | "move" | "moved" | "edit" | "suggest" | "in" | "wrap" | "yours" | "recap" | "next" | "came";

function MeetingPageInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const z = useZora();
  const finish = useFinish();
  const desktop = useIsDesktop();
  const m = z.meetings.find((x) => x.room === id);
  const search = useSearchParams();
  // Arriving straight from the call: start on "That's a wrap".
  const [mode, setMode] = React.useState<Mode>(search.get("wrap") ? "wrap" : "page");
  const [attendance, setAttendance] = React.useState<AttendanceRow[]>([]);
  React.useEffect(() => {
    loadAttendance(id).then(setAttendance).catch(() => {});
  }, [id]);
  const [nextDraft, setNextDraft] = React.useState<Date | null>(null);
  // The private assistant keeps this call's notes on this device; the recap can be written from them.
  const [notes, setNotes] = React.useState("");
  const [writing, setWriting] = React.useState(false);
  const [paste, setPaste] = React.useState("");
  const [watch, setWatch] = React.useState<string | null>(null);
  async function openRecording(path: string) {
    const r = await getSupabase()?.storage.from("recordings").createSignedUrl(path, 3600);
    if (!r || r.error || !r.data?.signedUrl) return void toast.error("Couldn’t open the recording", { description: r?.error?.message ?? "Only the host can watch it." });
    setWatch(r.data.signedUrl);
  }
  const recLen = (secs?: number | null) => (secs ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : "");
  const player = (
    <Dialog open={!!watch} onOpenChange={(o) => !o && setWatch(null)}>
      <DialogContent className="mx-2 mb-2 w-auto gap-3 rounded-[34px] bg-background sm:mx-0 sm:mb-0 sm:w-full sm:max-w-3xl">
        <DialogTitle>Recording</DialogTitle>
        <DialogDescription className="sr-only">The recording of this call.</DialogDescription>
        {watch && <video src={watch} controls autoPlay playsInline className="w-full rounded-lg bg-[#17151a]" />}
        {watch && <a href={watch} download className="h-11 text-center text-sm font-semibold text-accent-text">Download</a>}
      </DialogContent>
    </Dialog>
  );
  React.useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`hf-copilot-${id}`) || "null") as { lines?: { who: string; me?: boolean; text: string }[] } | null;
      setNotes((saved?.lines ?? []).map((l) => `${l.me ? "Me" : l.who}: ${l.text}`).join("\n").slice(-11000));
    } catch {}
  }, [id]);
  // Straight after the call: write the recap from the notes without being asked (once per meeting).
  const autoRecap = React.useRef<(() => void) | null>(null);
  const loaded = !z.loading && !!m;
  React.useEffect(() => {
    // Wait until the meeting itself has loaded: only then is there something to write the recap onto.
    if (mode !== "wrap" || !loaded || notes.trim().length < 40 || !autoRecap.current) return;
    try {
      if (localStorage.getItem(`hf-recap-${id}`)) return;
      localStorage.setItem(`hf-recap-${id}`, "1");
    } catch {}
    autoRecap.current();
  }, [mode, notes, id, loaded]);
  const [sending, setSending] = React.useState(false);
  const [day, setDay] = React.useState(() => new Date());
  const [slot, setSlot] = React.useState<Date | null>(null);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [draft, setDraft] = React.useState<Partial<Meeting>>({});
  const [topic, setTopic] = React.useState("");
  const [newItem, setNewItem] = React.useState("");
  const [decision, setDecision] = React.useState("");
  const [scope, setScope] = React.useState<"one" | "all" | null>(null);
  const [cant, setCant] = React.useState(false);
  const wrapRef = useCelebrate<HTMLDivElement>([mode]);
  const listRef = useStagger<HTMLDivElement>([mode]);
  const fillRef = useGrow<HTMLDivElement>([mode]);
  const [ring, setRing] = useRingMode();

  if (z.loading) return <div className="min-h-[60vh]" aria-busy />;
  if (!m)
    return (
      <FlowScreen backTo="/dashboard">
        <FlowTitle sub="It may have been removed, or the link is wrong.">Meeting not found</FlowTitle>
      </FlowScreen>
    );

  const host = m.host_id === z.me?.id;
  const invites = z.meeting_invites.filter((i) => i.room === m.room);
  const myInvite = invites.find((i) => i.owner_id !== z.me?.id && i.email && i.email === z.me?.email);
  const start = nextStart(m);
  const coming = invites.filter((i) => isIn(i, start));
  const suggestion = invites.find((i) => i.suggested_for);
  const series = m.repeats !== "never";
  const past = isPast(m);
  const items = z.items.filter((i) => i.room === m.room);
  const whenLine = start ? `${fmtDate(start)} · ${fmtTime(start)} · ${m.duration_min} min` : "Open link · anytime";
  const busy = (d: Date) => z.meetings.some((x) => x.room !== m.room && x.scheduled_for && !x.cancelled_at && Math.abs(Date.parse(x.scheduled_for) - d.getTime()) < 30 * 60000);
  const run = async (fn: () => Promise<unknown>, ok?: () => void) => {
    try {
      await fn();
      ok?.();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const share = () => navigator.clipboard.writeText(meetingUrl(m.room)).then(() => toast.success("Link copied"));

  /* ----- Flow 7.1: an invitee suggests another time ----- */
  if (mode === "suggest" && myInvite)
    return (
      <FlowScreen close onBack={() => setMode("page")} footer={<Primary disabled={!slot} onClick={() => run(() => suggestTime(myInvite.id, slot!), () => { toast.success("Suggestion sent"); setMode("page"); })}>{slot ? `Suggest ${fmtDay(slot)}, ${fmtTime(slot)}` : "Pick a time"}</Primary>}>
        <p className="text-sm text-ink-muted">{m.title}</p>
        <FlowTitle sub={start ? `${fmtDay(start)}, ${fmtTime(start)} doesn’t work for you. Pick a time that does.` : undefined}>Suggest a time</FlowTitle>
        <div className="mt-5"><DayStrip value={day} onChange={setDay} marked={(d) => !!slot && slot.toDateString() === d.toDateString()} /></div>
        <div className="mt-3"><TimeGrid day={day} selected={(d) => slot?.getTime() === d.getTime()} onPick={setSlot} /></div>
        <p className="mt-3 text-[13px] text-ink-muted">The host decides whether to move it.</p>
      </FlowScreen>
    );

  /* ----- Flow 3.2: accepted ----- */
  if (mode === "in")
    return (
      <FlowScreen close onBack={() => setMode("page")} footer={
        <>
          <div role="radiogroup" aria-label="When it starts" className="flex rounded-full bg-surface-sunk p-1">
            {(["ring", "vibrate", "notify"] as RingMode[]).map((r) => (
              <button key={r} role="radio" aria-checked={ring === r} onClick={() => setRing(r)} className={cn("h-10 flex-1 rounded-full text-sm", ring === r ? "bg-surface font-semibold text-ink" : "text-ink-muted")}>{r === "ring" ? "Ring" : r === "vibrate" ? "Vibrate" : "Just notify"}</button>
            ))}
          </div>
          <Primary variant="dark" onClick={() => setMode("page")}>Done</Primary>
        </>
      }>
        <Done mark={<Rings><ZIcon name="check" className="size-10" /></Rings>} title="You’re in" sub={start ? `We’ll ring you ${new Date(start).toLocaleDateString(undefined, { weekday: "long" })} at ${fmtTime(start)} if Zora is open.` : "It’s on your Meetings screen."} />
      </FlowScreen>
    );

  /* ----- Flow 7.3–7.4: the host moves it ----- */
  if (mode === "move")
    return (
      <FlowScreen onBack={() => setMode("page")} footer={<Primary disabled={!slot} onClick={() => (series ? setScope("one") : run(() => moveMeeting(m.room, slot!), () => setMode("moved")))}>{slot ? `Move to ${fmtDay(slot)}, ${fmtTime(slot)}` : "Pick a time"}</Primary>}>
        <p className="text-sm text-ink-muted">{m.title}</p>
        <FlowTitle>Move it to…</FlowTitle>
        <div className="mt-5"><DayStrip value={day} onChange={setDay} marked={(d) => !!slot && slot.toDateString() === d.toDateString()} /></div>
        <div className="mt-3"><TimeGrid day={day} selected={(d) => slot?.getTime() === d.getTime()} onPick={setSlot} busy={busy} /></div>
        <p className="mt-4 text-[13px] leading-snug text-ink-muted">Everyone’s accept carries over. Anyone who can’t make the new time can say so.</p>
        {/* Flow 9.4: change one week or all */}
        <Dialog open={!!scope} onOpenChange={(o) => !o && setScope(null)}>
          <DialogContent showClose={false} className="mx-2 mb-2 w-auto gap-2 rounded-[34px] bg-background sm:mx-0 sm:mb-0 sm:w-full">
            <DialogTitle>Move to {slot ? fmtTime(slot) : ""} for…</DialogTitle>
            <DialogDescription className="sr-only">Choose whether to move one date or the whole series.</DialogDescription>
            {slot && ([["one", `Just ${fmtDate(slot)}`, `Every other date stays at ${start ? fmtTime(start) : "its time"}`], ["all", `${REPEAT_LABEL[m.repeats]} from ${fmtDate(slot)}`, ""]] as const).map(([v, label, sub]) => (
              <button key={v} role="radio" aria-checked={scope === v} onClick={() => setScope(v)} className="flex min-h-[60px] items-center gap-3 rounded-lg bg-surface px-4 py-3 text-left">
                <span className="flex-1"><span className="block text-base font-semibold">{label}</span>{sub && <span className="block text-[13px] text-ink-muted">{sub}</span>}</span>
                <span className={cn("grid size-[26px] place-items-center rounded-full border-2", scope === v ? "border-brand" : "border-line-strong")}>{scope === v && <span className="size-3 rounded-full bg-brand" />}</span>
              </button>
            ))}
            <Primary className="mt-2" onClick={() => run(() => (scope === "one" ? moveOneDate(m, nextOccurrence(m)!, slot!) : moveMeeting(m.room, slot!)), () => { setScope(null); setMode("moved"); })}>Save and tell everyone</Primary>
          </DialogContent>
        </Dialog>
      </FlowScreen>
    );
  if (mode === "moved")
    return (
      <FlowScreen close onBack={() => setMode("page")} footer={<Primary variant="dark" onClick={() => setMode("page")}>Done</Primary>}>
        <Done mark={<Rings><RefreshCw className="size-9" strokeWidth={2} /></Rings>} title={`Moved to ${slot ? slot.toLocaleDateString(undefined, { weekday: "long" }) : "a new time"}`} accent={slot ? `${fmtDate(slot)} · ${fmtTime(slot)}` : undefined} sub={invites.length ? `All ${invites.length} see the new time on their Meetings screen.` : undefined} />
      </FlowScreen>
    );

  /* ----- Flow 7.2: who's coming ----- */
  if (mode === "who")
    return (
      <FlowScreen onBack={() => setMode("page")}>
        <p className="text-sm text-ink-muted">{m.title}{start ? ` · ${fmtDay(start)}, ${fmtTime(start)}` : ""}</p>
        <FlowTitle>Who’s coming</FlowTitle>
        <div className="mt-2 flex gap-1.5">
          {invites.map((i) => <span key={i.id} className={cn("h-1 flex-1 rounded-full", i.status === "accepted" ? "bg-brand" : i.status === "declined" ? "bg-line-strong" : "bg-accent-tint")} />)}
        </div>
        <p className="mt-2 text-[13px] text-ink-muted">{coming.length} coming{invites.filter((i) => i.suggested_for).length ? ` · ${invites.filter((i) => i.suggested_for).length} asked to move it` : ""}</p>
        {host && invites.filter((i) => i.suggested_for).map((i) => (
          <div key={i.id} className="mt-3 rounded-lg bg-surface p-3.5">
            <div className="flex items-center gap-3">
              <PersonAvatar name={i.name} size={36} />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold">{first(i.name)} can’t make {start ? new Date(start).toLocaleDateString(undefined, { weekday: "long" }) : "it"}</p>
                <p className="text-[13px] text-ink-muted">Suggests {fmtDay(i.suggested_for!)} · {fmtTime(i.suggested_for!)}</p>
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <Button className="flex-1" onClick={() => { setSlot(new Date(i.suggested_for!)); run(() => moveMeeting(m.room, new Date(i.suggested_for!)), () => setMode("moved")); }}>Move to {new Date(i.suggested_for!).toLocaleDateString(undefined, { weekday: "short" })}</Button>
              <Button variant="secondary" className="flex-1 bg-surface" onClick={() => run(() => dismissSuggestion(i.id))}>Keep {start ? new Date(start).toLocaleDateString(undefined, { weekday: "long" }) : "it"}</Button>
            </div>
          </div>
        ))}
        <SectionLabel className="mt-5">Invited</SectionLabel>
        {invites.length === 0 && <p className="mt-3 text-sm text-ink-muted">No one is invited yet. Share the link.</p>}
        {invites.map((i) => (
          <div key={i.id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
            <PersonAvatar name={i.name} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-medium">{i.name}</p>
              <p className={cn("text-[13px]", i.note ? "text-accent-text" : "text-ink-muted")}>{i.note ?? (i.status === "accepted" ? `Accepted ${i.responded_at ? fmtDay(i.responded_at) : ""}` : i.status === "declined" ? (i.only_for ? "Skipping one date" : "Can’t make it") : "No reply yet")}</p>
            </div>
            <Badge variant={i.status === "accepted" ? "success" : i.status === "declined" ? "secondary" : "accent"}>{i.status === "accepted" ? "Coming" : i.status === "declined" ? "Declined" : "Waiting"}</Badge>
          </div>
        ))}
      </FlowScreen>
    );

  /* ----- Flow 7.6–7.7: edit and cancel ----- */
  if (mode === "edit") {
    const d = { ...m, ...draft };
    return (
      <FlowScreen close onBack={() => { setDraft({}); setMode("page"); }} right={<button className="font-semibold text-accent-text" onClick={() => run(() => updateMeeting(m.room, draft), () => { setDraft({}); toast.success("Saved"); setMode("page"); })}>Save</button>} footer={<button className="h-12 text-[15px] font-semibold text-accent-text" onClick={() => setCancelOpen(true)}>Cancel meeting</button>}>
        <p className="text-sm text-ink-muted">{whenLine}</p>
        <h1 className="mt-1 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">{d.title}</h1>
        <div className="mt-5 rounded-lg bg-surface px-4">
          <label className="flex h-14 items-center gap-3.5 border-b border-line">
            <Pencil className="size-5 text-ink-muted" strokeWidth={1.6} />
            <span className="text-base">Name</span>
            <input value={d.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="min-w-0 flex-1 bg-transparent text-right text-sm text-ink-muted outline-none" />
          </label>
          <EditRow icon={<ZIcon name="calendar-sm" className="size-5" />} label="When" value={start ? `${fmtDay(start)} · ${fmtTime(start)}` : "Anytime"} onClick={() => setMode("move")} />
          <EditRow icon={<ZIcon name="tab-groups" className="size-5" />} label="People" value={String(invites.length)} onClick={() => setMode("who")} />
          <EditRow icon={<ZIcon name="tab-items" className="size-5" />} label="Agenda" value={`${d.agenda.length} ${d.agenda.length === 1 ? "topic" : "topics"}`} onClick={() => setMode("page")} />
          <EditRow icon={<RefreshCw className="size-5" strokeWidth={1.6} />} label="Repeats" value={REPEAT_LABEL[d.repeats]} onClick={() => setDraft({ ...draft, repeats: REPEATS[(REPEATS.indexOf(d.repeats) + 1) % REPEATS.length] })} />
          <EditRow last icon={<ZIcon name="link" className="size-5" />} label="Join by link" value={d.share_by_link ? "On" : "Off"} onClick={() => setDraft({ ...draft, share_by_link: !d.share_by_link })} />
        </div>
        <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
          <DialogContent showClose={false} className="mx-2 mb-2 w-auto gap-3 rounded-[34px] bg-background sm:mx-0 sm:mb-0 sm:w-full">
            <DialogTitle>Cancel {m.title}?</DialogTitle>
            <DialogDescription className="text-[15px]">{invites.length ? `All ${invites.length} see that it’s off.` : "The link stops working."}</DialogDescription>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note (optional)" className="h-12 rounded-md bg-surface px-4 text-[15px] outline-none placeholder:text-ink-muted" />
            <Button size="lg" variant="destructive" className="font-semibold" onClick={() => run(() => cancelMeeting(m.room, note), () => { toast.success("Meeting cancelled"); finish("/dashboard"); })}>Cancel meeting</Button>
            <Secondary onClick={() => setCancelOpen(false)}>Keep it</Secondary>
          </DialogContent>
        </Dialog>
      </FlowScreen>
    );
  }

  /* ----- Flow 3.1: an invite arrives ----- */
  if (myInvite && myInvite.status === "pending" && !past && !m.cancelled_at)
    return (
      <FlowScreen close backTo="/dashboard" footer={
        <>
          <Primary onClick={() => run(() => answerInvite(myInvite.id, "accepted"), () => setMode("in"))}>{series ? `Accept ${REPEAT_LABEL[m.repeats].toLowerCase()}` : "Accept"}</Primary>
          <div className="flex gap-2">
            {series ? <Secondary onClick={() => run(() => answerInvite(myInvite.id, "accepted", start ? new Date(start) : null), () => setMode("in"))}>Just this {m.repeats === "monthly" ? "month" : "week"}</Secondary> : <Secondary onClick={() => setMode("suggest")}>Suggest a time</Secondary>}
            <Secondary onClick={() => run(() => answerInvite(myInvite.id, "declined"), () => { toast("Declined"); finish("/dashboard"); })}>Decline</Secondary>
          </div>
        </>
      }>
        <p className="text-sm text-ink-muted">You’re invited</p>
        <h1 className="mt-3 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">{m.title}</h1>
        {start && <p className="mt-1.5 font-display text-xl font-bold text-accent-text">{series ? `${repeatLabel(m).replace(/^e/, "E")} · ${fmtTime(start)}` : fmtDayTime(start)}</p>}
        {invites.length > 1 && <div className="mt-3 flex items-center gap-2.5"><AvatarStack names={invites.map((i) => i.name)} size={30} max={3} /><span className="text-sm text-ink-muted">{invites.length - 1} others</span></div>}
        {series && (
          <div className="mt-4 flex gap-3 rounded-lg bg-surface p-4 text-[15px] leading-snug">
            <RefreshCw className="mt-0.5 size-5 shrink-0 text-brand" strokeWidth={1.75} />
            Accept once for every {m.repeats === "monthly" ? "month" : "week"}. Skip any one you can’t make.
          </div>
        )}
        {myInvite.suggested_for && <p className="mt-2 text-sm text-ink-muted">You suggested {fmtDayTime(myInvite.suggested_for)}.</p>}
        {m.agenda.length > 0 && (
          <>
            <SectionLabel className="mt-6">On the agenda</SectionLabel>
            <div className="mt-2 flex flex-wrap gap-2">{m.agenda.map((a, i) => <span key={i} className="rounded-full bg-surface px-3.5 py-2 text-sm">{a.title}</span>)}</div>
          </>
        )}
      </FlowScreen>
    );

  async function writeRecap(source: string) {
    if (source.trim().length < 10) return void toast("Add a few lines about what happened first");
    setWriting(true);
    try {
      const res = await fetch("/api/ai/meeting", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task: "recap", text: source, title: m!.title, agenda: m!.agenda.map((a) => a.title), people: [z.me?.name ?? "Me", ...invites.map((i) => i.name)] }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(res.status === 503 ? "The assistant isn’t switched on for this site yet." : j?.error?.message ?? "Try again.");
      const out = j as { decisions: string[]; items: { title: string; who: string; due: string }[]; not_covered: string[] };
      const decisions = [...m!.decisions, ...out.decisions.filter((d) => !m!.decisions.includes(d))];
      const agenda = m!.agenda.map((a) => (out.not_covered.some((n) => n.toLowerCase() === a.title.toLowerCase()) ? { ...a, state: "moved" as const } : { ...a, state: a.state ?? ("covered" as const) }));
      await updateMeeting(m!.room, { decisions, agenda });
      const have = new Set(items.map((i) => i.title.toLowerCase()));
      for (const it of out.items.filter((x) => !have.has(x.title.toLowerCase())))
        await addItem({ title: it.title, room: m!.room, meetingTitle: m!.title, assignee: /^(me|i)$/i.test(it.who) || it.who === z.me?.name ? null : it.who, due: /^\d{4}-\d{2}-\d{2}$/.test(it.due) ? it.due : null });
      toast.success("Recap written", { description: `${out.decisions.length} decided · ${out.items.length} items. Fix anything that’s wrong.` });
      setPaste("");
    } catch (e) {
      toast.error("Couldn’t write the recap", { description: (e as Error).message });
    }
    setWriting(false);
  }
  autoRecap.current = () => void writeRecap(notes);
  const writeBox = (
    <div className="mt-6 rounded-lg bg-surface-sunk p-4">
      <p className="text-[15px] font-semibold">Write the recap for me</p>
      <p className="mt-0.5 text-[13px] leading-snug text-ink-muted">{notes ? "Uses the notes Zora kept during this call, on this device." : "Paste or type what happened, and the decisions and items are pulled out."}</p>
      {!notes && <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={3} placeholder="We agreed on two tiers. Tolu will send the mobile logo by Friday…" className="mt-3 w-full resize-none rounded-md bg-surface p-3 text-[15px] outline-none placeholder:text-ink-muted" />}
      <Button className="mt-3" variant="dark" disabled={writing || (!notes && paste.trim().length < 10)} onClick={() => writeRecap(notes || paste)}>{writing ? "Writing…" : "Write it"}</Button>
    </div>
  );

  /* ----- Flow 5: after the meeting ----- */
  const mine = items.filter((i) => !i.assignee_name);
  const theirs = items.filter((i) => i.assignee_name);
  const notCovered = m.agenda.filter((a) => a.state === "moved");
  const guests = attendance.filter((a) => !invites.some((i) => i.name.toLowerCase() === a.display_name.toLowerCase()) && a.display_name !== z.me?.name);
  const cameCount = attendance.length ? invites.filter((i) => attendance.some((a) => a.display_name.toLowerCase() === i.name.toLowerCase())).length : coming.length;
  const minutes = m.started_at && m.ended_at ? Math.max(1, Math.round((Date.parse(m.ended_at) - Date.parse(m.started_at)) / 60000)) : m.duration_min;
  const dayName = fmtDay(m.scheduled_for ?? m.created_at).split(" ")[0];

  if (mode === "wrap")
    return (
      <FlowScreen close onBack={() => setMode("page")} footer={<Primary onClick={() => setMode("yours")}>See what’s yours</Primary>}>
        <div ref={wrapRef} className="flex flex-col items-center text-center">
          <div className="relative grid size-[296px] place-items-center">
            <span data-fx="ring" className="absolute inset-0 rounded-full border border-brand/15" />
            <span data-fx="ring" className="absolute inset-[30px] rounded-full border border-brand/25" />
            <span data-fx="ring" className="absolute inset-[60px] rounded-full border-[1.5px] border-brand/40" />
            <span className="relative">
              <CountUp value={minutes} className="block font-display text-[56px] leading-none font-bold tracking-[-2px] tabular-nums" />
              <span className="mt-2 block text-sm text-ink-muted">minutes · {Math.max(attendance.length, coming.length + 1)} people</span>
            </span>
          </div>
          <h1 data-fx="rise" className="mt-4 text-[28px] font-bold tracking-[-0.6px]">That’s a wrap.</h1>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {[[m.decisions.length, "decisions", false], [mine.filter((i) => !i.done_at).length, "yours", true], [notCovered.length, "for next", false]].map(([n, label, accent]) => (
            <div key={label as string} className="rounded-lg bg-surface py-4 text-center">
              <p className={cn("font-display text-[22px] font-bold tabular-nums", accent && "text-accent-text")}><CountUp value={n as number} duration={0.8} /></p>
              <p className="text-[13px] text-ink-muted">{label as string}</p>
            </div>
          ))}
        </div>
        <button onClick={() => setMode("came")} className="mt-2 flex h-[52px] w-full items-center gap-3 rounded-lg bg-surface px-4 text-left">
          {invites.length > 0 && <AvatarStack names={invites.map((i) => i.name)} size={26} max={4} />}
          <span className="flex-1 text-[15px]">Who came{invites.length ? ` · ${cameCount} of ${invites.length}` : ""}</span>
          <ZIcon name="chevron" className="size-4 text-ink-muted" />
        </button>
      </FlowScreen>
    );

  if (mode === "yours")
    return (
      <FlowScreen onBack={() => setMode("wrap")} footer={<Primary onClick={() => setMode(notCovered.length && host ? "next" : "recap")}>Got it</Primary>}>
        <FlowTitle>{mine.length === 0 ? "Nothing is yours" : mine.length === 1 ? "One thing is yours" : `${mine.length} things are yours`}</FlowTitle>
        <div className="mt-4 flex flex-col gap-2">
          {mine.map((i) => <div key={i.id} className="rounded-lg bg-surface px-4"><ItemRow item={i} /></div>)}
          <form className="flex h-[56px] items-center gap-2 rounded-lg bg-surface px-4" onSubmit={(e) => { e.preventDefault(); if (newItem.trim()) run(() => addItem({ title: newItem, room: m.room, meetingTitle: m.title }), () => setNewItem("")); }}>
            <ZIcon name="plus-sm" className="size-[18px] text-ink-muted" />
            <input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Add something you owe" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted" />
          </form>
        </div>
        {theirs.length > 0 && <><SectionLabel className="mt-6">Everyone else</SectionLabel><div>{theirs.map((i) => <ItemRow key={i.id} item={i} />)}</div></>}
      </FlowScreen>
    );

  if (mode === "recap")
    return (
      <FlowScreen onBack={() => setMode("page")} right={<button aria-label="Share" onClick={() => navigator.clipboard.writeText([`${m.title} recap`, ...m.decisions.map((d) => `• ${d}`), ...notCovered.map((a) => `Not covered: ${a.title}`)].join("\n")).then(() => toast.success("Recap copied"))}><Share className="size-5 text-ink" strokeWidth={1.75} /></button>}>
        <p className="text-sm text-ink-muted">{m.title} · {new Date(m.scheduled_for ?? m.created_at).toLocaleDateString(undefined, { weekday: "long" })}</p>
        <h1 className="mt-1 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">Recap</h1>
        <SectionLabel className="mt-4">Decided</SectionLabel>
        <div className="mt-2 rounded-lg bg-surface px-[18px]">
          {m.decisions.map((dx, i) => (
            <div key={i} className="flex items-center gap-3 border-b border-line py-4">
              <span className="flex-1 text-base">{dx}</span>
              <button className="text-[13px] text-ink-muted" onClick={() => run(() => updateMeeting(m.room, { decisions: m.decisions.filter((_, k) => k !== i) }))}>Remove</button>
            </div>
          ))}
          <form className="flex h-[54px] items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (decision.trim()) run(() => updateMeeting(m.room, { decisions: [...m.decisions, decision.trim()] }), () => setDecision("")); }}>
            <ZIcon name="plus-sm" className="size-[18px] text-ink-muted" />
            <input value={decision} onChange={(e) => setDecision(e.target.value)} placeholder="Add what was decided" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-muted" />
          </form>
        </div>
        {notCovered.length > 0 && (
          <>
            <SectionLabel className="mt-6">Not covered</SectionLabel>
            <div className="mt-2 rounded-lg bg-surface px-[18px]">
              {notCovered.map((a) => (
                <div key={a.title} className="flex h-[54px] items-center border-b border-line last:border-b-0">
                  <span className="flex-1 text-base">{a.title}</span>
                  <button className="text-[13px] font-semibold text-accent-text" onClick={() => host && setMode("next")}>Move to next</button>
                </div>
              ))}
            </div>
          </>
        )}
        {writeBox}
        <p className="mt-3 text-[13px] text-ink-muted">Anyone who was there can fix this recap.</p>
      </FlowScreen>
    );

  if (mode === "next") {
    const base = new Date(Date.parse(m.scheduled_for ?? m.created_at) + 7 * 86400000);
    const when = nextDraft ?? (base.getTime() > Date.now() ? base : new Date(Date.now() + 7 * 86400000));
    const title = notCovered[0]?.title ?? m.title;
    return (
      <FlowScreen close onBack={() => setMode("page")} footer={
        <>
          <Primary disabled={sending} onClick={async () => { setSending(true); await run(async () => { const made = await createMeeting({ title, when, duration: m.duration_min, agenda: notCovered.map((a) => ({ title: a.title, mins: a.mins })), groupId: m.group_id, invitees: invites.map((i) => ({ contact_id: i.contact_id, name: i.name, email: i.email })) }); toast.success("Next one sent"); router.push(`/meetings/${made.room}`); }); setSending(false); }}>
            {sending ? "Sending…" : invites.length ? `Send to ${invites.length} ${invites.length === 1 ? "person" : "people"}` : "Create it"}
          </Primary>
          <Secondary onClick={() => setMode("recap")}>Not now</Secondary>
        </>
      }>
        <FlowTitle sub="Same people. Picks up where you stopped.">Your next one is ready</FlowTitle>
        <div className="mt-5 rounded-lg bg-surface p-5">
          <p className="font-display text-[22px] font-bold tracking-[-0.4px]">{title}</p>
          {invites.length > 0 && <div className="mt-3"><AvatarStack names={invites.map((i) => i.name)} size={36} ring max={6} /></div>}
          <label className="mt-4 flex h-[52px] items-center gap-3 rounded-md bg-surface-sunk/60 px-3.5">
            <ZIcon name="calendar-sm" className="size-5 text-brand" />
            <span className="flex-1 text-base font-medium">{fmtDate(when)} · {fmtTime(when)}</span>
            <span className="relative text-[15px] text-ink-muted">
              Change
              <input type="datetime-local" aria-label="Change the time" className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => e.target.value && setNextDraft(new Date(e.target.value))} />
            </span>
          </label>
          {notCovered.length > 0 && (
            <div className="mt-2 flex min-h-[52px] items-center gap-3 rounded-md bg-surface-sunk/60 px-3.5 py-3">
              <RefreshCw className="size-5 shrink-0 text-brand" strokeWidth={1.75} />
              <span className="text-base">Carried over: {notCovered.map((a) => a.title).join(", ")}</span>
            </div>
          )}
        </div>
      </FlowScreen>
    );
  }

  if (mode === "came") {
    const rows = [
      ...invites.map((i) => {
        const a = attendance.find((x) => x.display_name.toLowerCase() === i.name.toLowerCase());
        const tag = a ? (a.status === "late" ? "Late" : "On time") : attendance.length === 0 && i.status === "accepted" ? "Accepted" : "Missed";
        return { key: i.id, name: i.name, sub: a ? `Joined ${fmtTime(a.joined_at)}${a.seconds_present > 60 ? ` · stayed ${Math.round(a.seconds_present / 60)} min` : ""}` : i.status === "declined" ? "Said they’d skip this one" : attendance.length ? "Didn’t join" : "No attendance recorded", tag };
      }),
      ...guests.map((a) => ({ key: a.id, name: a.display_name, sub: `Joined from your link ${fmtTime(a.joined_at)}`, tag: "Guest" })),
    ];
    return (
      <FlowScreen onBack={() => setMode("page")} footer={host ? <Secondary onClick={() => router.push(`/attendance?room=${m.room}`)}>Open the full register</Secondary> : null}>
        <p className="text-sm text-ink-muted">{m.title} · {new Date(m.scheduled_for ?? m.created_at).toLocaleDateString(undefined, { weekday: "long" })}</p>
        <h1 className="mt-1 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">Who came</h1>
        <p className="mt-2"><span className="font-display text-[32px] font-bold tracking-[-0.9px] tabular-nums">{cameCount} of {invites.length}</span> <span className="text-[15px] text-ink-muted">invited came{guests.length ? ` · +${guests.length} ${guests.length === 1 ? "guest" : "guests"}` : ""}</span></p>
        <div ref={fillRef} className="mt-3 flex gap-1.5">
          {rows.filter((r) => r.tag !== "Guest").map((r) => <span key={r.key} data-fill className={cn("h-1.5 flex-1 rounded-full", r.tag === "Missed" ? "bg-line" : r.tag === "Late" ? "bg-accent-tint" : "bg-brand")} />)}
        </div>
        <div ref={listRef} className="mt-3">
          {rows.length === 0 && <p className="py-4 text-sm text-ink-muted">No one was invited and no one joined.</p>}
          {rows.map((r) => (
            <div key={r.key} className="flex items-center gap-3 border-b border-line py-3">
              <PersonAvatar name={r.name} size={40} />
              <div className="min-w-0 flex-1"><p className="truncate text-base font-medium">{first(r.name)}</p><p className="truncate text-[13px] text-ink-muted">{r.sub}</p></div>
              <Badge variant={r.tag === "On time" || r.tag === "Accepted" ? "success" : r.tag === "Late" ? "accent" : "secondary"}>{r.tag}</Badge>
            </div>
          ))}
        </div>
      </FlowScreen>
    );
  }

  /* ----- Desktop, after the meeting: wrap, recap and the next one side by side ----- */
  if (past && desktop && ["page", "wrap", "yours", "recap", "next"].includes(mode)) {
    const base = new Date(Date.parse(m.scheduled_for ?? m.created_at) + 7 * 86400000);
    const when = nextDraft ?? (base.getTime() > Date.now() ? base : new Date(Date.now() + 7 * 86400000));
    const nextTitle = notCovered[0]?.title ?? m.title;
    return (
      <div className="flex min-h-[calc(100dvh-4.5rem)] items-stretch gap-8">
        <section className="flex w-[340px] shrink-0 flex-col">
          <div className="flex flex-col items-center text-center">
            <div className="relative grid size-[276px] place-items-center">
              <span className="absolute inset-0 rounded-full border border-brand/15" />
              <span className="absolute inset-[28px] rounded-full border border-brand/25" />
              <span className="absolute inset-[56px] rounded-full border-[1.5px] border-brand/40" />
              <span className="relative">
                <CountUp value={minutes} className="block font-display text-[56px] leading-none font-bold tracking-[-2px] tabular-nums" />
                <span className="mt-2 block text-sm text-ink-muted">minutes · {Math.max(attendance.length, coming.length + 1)} people</span>
              </span>
            </div>
            <h1 className="mt-5 text-[28px] font-bold tracking-[-0.6px]">That’s a wrap.</h1>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2">
            {[[m.decisions.length, "decisions", false], [mine.filter((i) => !i.done_at).length, "yours", true], [notCovered.length, "for next", false]].map(([n, label, accent]) => (
              <div key={label as string} className="rounded-lg bg-surface py-4 text-center">
                <p className={cn("font-display text-[22px] font-bold tabular-nums", accent && "text-accent-text")}><CountUp value={n as number} duration={0.8} /></p>
                <p className="text-[13px] text-ink-muted">{label as string}</p>
              </div>
            ))}
          </div>
          {player}
          {m.recording_path && (
            <button onClick={() => openRecording(m.recording_path!)} className="mt-auto flex h-[72px] items-center gap-3.5 rounded-lg bg-surface px-3.5 text-left">
              <span className="grid size-11 place-items-center rounded-sm bg-ink text-background"><ZIcon name="video" className="size-5" /></span>
              <span className="flex-1"><span className="block text-[15px] font-semibold">Recording</span><span className="block text-[13px] text-ink-muted">{recLen(m.recording_secs) ? `${recLen(m.recording_secs)} long` : "Saved"}</span></span>
              <span className="text-sm font-semibold text-accent-text">Watch</span>
            </button>
          )}
          <button onClick={() => setMode("came")} className={cn("flex h-[72px] items-center gap-3.5 rounded-lg bg-surface px-3.5 text-left", m.recording_path ? "mt-2" : "mt-auto")}>
            <span className="grid size-11 place-items-center rounded-sm bg-ink text-background"><ZIcon name="tab-groups" className="size-5" /></span>
            <span className="flex-1"><span className="block text-[15px] font-semibold">Who came</span><span className="block text-[13px] text-ink-muted">{invites.length ? `${cameCount} of ${invites.length} invited` : "Open the register"}</span></span>
            <span className="text-sm font-semibold text-accent-text">See</span>
          </button>
        </section>

        <section className="flex min-w-0 flex-1 flex-col">
          <p className="text-sm text-ink-muted">{m.title} · {new Date(m.scheduled_for ?? m.created_at).toLocaleDateString(undefined, { weekday: "long" })}</p>
          <h2 className="mt-1 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">Recap</h2>
          <SectionLabel className="mt-5">Decided</SectionLabel>
          <div className="mt-2 rounded-lg bg-surface px-[18px]">
            {m.decisions.map((dx, i) => (
              <div key={i} className="flex items-center gap-3 border-b border-line py-3.5">
                <span className="flex-1 text-base">{dx}</span>
                <button className="text-[13px] text-ink-muted" onClick={() => run(() => updateMeeting(m.room, { decisions: m.decisions.filter((_, k) => k !== i) }))}>Remove</button>
              </div>
            ))}
            <form className="flex h-[52px] items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (decision.trim()) run(() => updateMeeting(m.room, { decisions: [...m.decisions, decision.trim()] }), () => setDecision("")); }}>
              <ZIcon name="plus-sm" className="size-[18px] text-ink-muted" />
              <input value={decision} onChange={(e) => setDecision(e.target.value)} placeholder="Add what was decided" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-muted" />
            </form>
          </div>
          <SectionLabel className="mt-6">Items</SectionLabel>
          <div className="mt-2 rounded-lg bg-surface px-5">
            {items.map((i) => <ItemRow key={i.id} item={i} compact />)}
            <form className="flex h-[52px] items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (newItem.trim()) run(() => addItem({ title: newItem, room: m.room, meetingTitle: m.title }), () => setNewItem("")); }}>
              <ZIcon name="plus-sm" className="size-[18px] text-ink-muted" />
              <input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Add something you owe" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted" />
            </form>
          </div>
          {writeBox}
          <div className="mt-4 flex items-center gap-3 rounded-lg bg-surface-sunk px-4 py-3">
            <span className="flex-1 text-sm leading-snug text-ink-muted">Anyone who was there can fix this recap.</span>
            <button onClick={() => navigator.clipboard.writeText([`${m.title} recap`, ...m.decisions.map((d) => `• ${d}`)].join("\n")).then(() => toast.success("Recap copied"))} className="flex h-10 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-sm font-semibold"><Share className="size-4" strokeWidth={1.75} /> Copy recap</button>
          </div>
        </section>

        <section className="w-[340px] shrink-0">
          <SectionLabel>{host && invites.length ? "Your next one is ready" : "Next"}</SectionLabel>
          {host ? (
            <div className="mt-3 rounded-xl bg-surface p-5">
              <p className="font-display text-[22px] font-bold tracking-[-0.4px]">{nextTitle}</p>
              {invites.length > 0 && <div className="mt-3"><AvatarStack names={invites.map((i) => i.name)} size={32} ring max={6} /></div>}
              <label className="mt-4 flex h-12 items-center gap-3 rounded-md bg-background px-3.5">
                <ZIcon name="calendar-sm" className="size-5 text-brand" />
                <span className="flex-1 text-[15px] font-semibold">{fmtDay(when)} · {fmtTime(when)}</span>
                <span className="relative text-sm text-ink-muted">Change<input type="datetime-local" aria-label="Change the time" className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => e.target.value && setNextDraft(new Date(e.target.value))} /></span>
              </label>
              {notCovered.length > 0 && (
                <div className="mt-2 flex min-h-12 items-center gap-3 rounded-md bg-background px-3.5 py-2.5">
                  <RefreshCw className="size-5 shrink-0 text-brand" strokeWidth={1.75} />
                  <span className="text-[15px]">Carried over: {notCovered.map((a) => a.title).join(", ")}</span>
                </div>
              )}
              <Primary size="lg" className="mt-4 font-semibold" disabled={sending} onClick={async () => { setSending(true); await run(async () => { const made = await createMeeting({ title: nextTitle, when, duration: m.duration_min, agenda: notCovered.map((a) => ({ title: a.title, mins: a.mins })), groupId: m.group_id, invitees: invites.map((i) => ({ contact_id: i.contact_id, name: i.name, email: i.email })) }); toast.success("Next one sent"); router.push(`/meetings/${made.room}`); }); setSending(false); }}>
                {sending ? "Sending…" : invites.length ? `Send to ${invites.length} ${invites.length === 1 ? "person" : "people"}` : "Create it"}
              </Primary>
              <button onClick={() => router.push("/dashboard")} className="mt-1 h-11 px-4 text-sm text-ink-muted">Not now</button>
            </div>
          ) : (
            <p className="mt-3 rounded-lg bg-surface p-5 text-sm text-ink-muted">The host sets up the next one.</p>
          )}
        </section>
      </div>
    );
  }

  /* ----- The meeting page: past ----- */
  if (past) {
    const nextOne = z.meetings.filter((x) => !x.cancelled_at && !isPast(x) && x.scheduled_for).sort((a, b) => nextStart(a)! - nextStart(b)!)[0];
    return (
      <FlowScreen backTo="/dashboard" right={<button aria-label="Share" onClick={share}><Share className="size-5 text-ink" strokeWidth={1.75} /></button>} footer={nextOne ? (
        <Link href={`/meetings/${nextOne.room}`} className="flex h-[60px] items-center gap-3 rounded-lg bg-[#1f1d2b] px-4 text-white">
          <RefreshCw className="size-5" strokeWidth={1.75} />
          <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">Next: {nextOne.title}</span><span className="block text-[13px] text-call-ink-muted">{fmtDayTime(nextStart(nextOne)!)}</span></span>
          <ZIcon name="chevron" className="size-4" />
        </Link>
      ) : null}>
        <p className="text-sm text-ink-muted">{whenLine}</p>
        <h1 className="mt-1 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">{m.title}</h1>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Stat icon={<ZIcon name="tab-groups" className="size-5 text-brand" />} value={invites.length ? `${coming.length} of ${invites.length}` : "–"} label="Who came" onClick={() => setMode("came")} />
          <Stat icon={<ZIcon name="check" className="size-5 text-brand" />} value={String(m.decisions.length)} label="Decisions · recap" onClick={() => setMode("recap")} />
          <Stat icon={<ZIcon name="tab-items" className="size-5 text-brand" />} value={String(items.length)} label={`Items · ${items.filter((i) => !i.assignee_name).length} yours`} onClick={() => setMode("yours")} />
          {m.recording_path ? <Stat icon={<ZIcon name="video" className="size-5 text-brand" />} value={recLen(m.recording_secs) || "Watch"} label="Recording" onClick={() => openRecording(m.recording_path!)} /> : <Stat icon={<ZIcon name="video" className="size-5 text-brand" />} value={`${minutes} min`} label="Length · not recorded" onClick={() => setMode("wrap")} />}
          {player}
        </div>

        {m.agenda.length > 0 && (
          <>
            <SectionLabel className="mt-6">Agenda</SectionLabel>
            <div className="mt-2 rounded-lg bg-surface px-4">
              {m.agenda.map((a, i) => (
                <button key={i} disabled={!host} onClick={() => run(() => updateMeeting(m.room, { agenda: m.agenda.map((x, k) => (k === i ? { ...x, state: x.state === "covered" ? "moved" : "covered" } : x)) }))} className="flex h-[52px] w-full items-center gap-3 border-b border-line text-left last:border-b-0">
                  <span className={cn("size-1.5 rounded-full", a.state === "moved" ? "bg-line-strong" : "bg-brand")} />
                  <span className="flex-1 text-[15px]">{a.title}</span>
                  <span className="text-[13px] text-ink-muted">{a.state === "moved" ? "Moved on" : "Covered"}</span>
                </button>
              ))}
            </div>
          </>
        )}

        <SectionLabel className="mt-6">Decided</SectionLabel>
        <div className="mt-2 rounded-lg bg-surface px-4">
          {m.decisions.map((dx, i) => (
            <div key={i} className="flex items-center gap-3 border-b border-line py-3.5">
              <span className="flex-1 text-[15px]">{dx}</span>
              <button aria-label="Remove" className="text-[13px] text-ink-muted" onClick={() => run(() => updateMeeting(m.room, { decisions: m.decisions.filter((_, k) => k !== i) }))}>Remove</button>
            </div>
          ))}
          <form className="flex h-[52px] items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (decision.trim()) run(() => updateMeeting(m.room, { decisions: [...m.decisions, decision.trim()] }), () => setDecision("")); }}>
            <ZIcon name="plus-sm" className="size-[18px] text-ink-muted" />
            <input value={decision} onChange={(e) => setDecision(e.target.value)} placeholder="Add what was decided" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted" />
          </form>
        </div>

        <SectionLabel className="mt-6">Items</SectionLabel>
        <div className="mt-2 rounded-lg bg-surface px-4">
          {items.map((i) => <ItemRow key={i.id} item={i} />)}
          <form className="flex h-[52px] items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (newItem.trim()) run(() => addItem({ title: newItem, room: m.room, meetingTitle: m.title }), () => setNewItem("")); }}>
            <ZIcon name="plus-sm" className="size-[18px] text-ink-muted" />
            <input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Add something you owe" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted" />
          </form>
        </div>
      </FlowScreen>
    );
  }

  /* ----- The meeting page: upcoming ----- */
  return (
    <FlowScreen
      backTo="/dashboard"
      right={host && !m.cancelled_at ? <button aria-label="Edit" onClick={() => setMode("edit")}><Pencil className="size-5 text-ink" strokeWidth={1.75} /></button> : null}
      footer={
        m.cancelled_at ? null : (
          <>
            <div className="flex gap-2">
              <Secondary onClick={share}><ZIcon name="link" className="size-[18px]" /> Share link</Secondary>
              {host ? <Secondary onClick={() => setMode("move")}><RefreshCw className="size-[18px]" strokeWidth={1.75} /> Move it</Secondary> : myInvite ? <Secondary onClick={() => setMode("suggest")}><ZIcon name="calendar-sm" className="size-[18px]" /> Suggest a time</Secondary> : null}
            </div>
            <Primary asChild><Link href={`/room/${m.room}`}>{start && start - Date.now() > 5 * 60000 ? "Join early" : "Join"}</Link></Primary>
          </>
        )
      }
    >
      <p className="text-sm text-ink-muted">{whenLine}</p>
      <h1 className="mt-1 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">{m.title}</h1>
      {m.purpose && <p className="mt-1 text-sm text-accent-text">{m.purpose}</p>}
      {m.cancelled_at && <div className="mt-4 flex items-center gap-3 rounded-lg bg-accent-soft p-4 text-[15px]"><Ban className="size-5 text-accent-text" strokeWidth={1.75} /> Cancelled{m.cancel_note ? ` · ${m.cancel_note}` : ""}</div>}

      {start && !m.cancelled_at && (
        <div className="mt-4 flex h-14 items-center gap-3 rounded-lg bg-surface px-4">
          <ZIcon name="bell" className="size-5 text-brand" />
          <span className="flex-1 text-[15px]">Starts at {fmtTime(start)}{m.repeats !== "never" ? ` · ${REPEAT_LABEL[m.repeats].toLowerCase()}` : ""}</span>
          {myInvite && <button className="text-sm text-ink-muted" onClick={() => setCant(true)}>Can’t make it</button>}
        </div>
      )}

      <SectionLabel className="mt-5">Who’s coming</SectionLabel>
      <button onClick={() => setMode("who")} className="mt-2 flex h-[60px] w-full items-center gap-3 rounded-lg bg-surface px-4 text-left">
        {invites.length > 0 ? <AvatarStack names={(coming.length ? coming : invites).map((i) => i.name)} size={34} ring max={4} /> : <ZIcon name="tab-groups" className="size-5 text-ink-muted" />}
        <span className="flex-1 text-[15px]">{invites.length ? `${coming.length} coming` : "Just a link so far"}</span>
        {suggestion ? <Badge variant="accent">1 wants to move</Badge> : invites.some((i) => i.status === "pending") ? <Badge variant="secondary">{invites.filter((i) => i.status === "pending").length} no reply</Badge> : null}
      </button>

      <SectionLabel className="mt-5">Agenda</SectionLabel>
      <div className="mt-2 rounded-lg bg-surface px-4">
        {m.agenda.map((a, i) => (
          <div key={i} className="flex h-[52px] items-center gap-3 border-b border-line">
            <span className="w-3 text-sm text-ink-muted">{i + 1}</span>
            <span className="flex-1 truncate text-[15px]">{a.title}</span>
            <span className="rounded-full bg-surface-sunk px-2.5 py-1 text-xs font-semibold text-ink-muted">{a.mins}m</span>
            {host && <button aria-label="Remove topic" className="text-[13px] text-ink-muted" onClick={() => run(() => updateMeeting(m.room, { agenda: m.agenda.filter((_, k) => k !== i) }))}>Remove</button>}
          </div>
        ))}
        {host ? (
          <form className="flex h-[52px] items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (topic.trim()) run(() => updateMeeting(m.room, { agenda: [...m.agenda, { title: topic.trim(), mins: 10 }] }), () => setTopic("")); }}>
            <ZIcon name="plus-sm" className="size-[18px] text-ink-muted" />
            <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Add a topic" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted" />
          </form>
        ) : m.agenda.length === 0 ? <p className="py-4 text-sm text-ink-muted">No agenda yet.</p> : null}
      </div>
      {/* Figma 3.6: can't make it? */}
      <Dialog open={cant} onOpenChange={setCant}>
        <DialogContent showClose={false} className="mx-2 mb-2 w-auto gap-2 rounded-[34px] bg-background sm:mx-0 sm:mb-0 sm:w-full">
          <DialogTitle>Can’t make it?</DialogTitle>
          <DialogDescription className="sr-only">Tell the host what’s happening.</DialogDescription>
          {myInvite && [
            { icon: <ZIcon name="clock" className="size-5" />, label: "Running late", sub: "Tell them you’ll be 5 or 10 min", on: () => run(() => sendNote(myInvite.id, "Running 5–10 min late"), () => toast.success("The host can see you’re running late")) },
            { icon: <ZIcon name="calendar-sm" className="size-5" />, label: "Suggest another time", sub: "The host decides", on: () => setMode("suggest") },
            ...(series && start ? [{ icon: <Ban className="size-5 rotate-45" strokeWidth={1.6} />, label: "Skip this one", sub: `You stay in the ${m.repeats === "monthly" ? "monthly" : "weekly"} series`, on: () => run(() => skipDate(myInvite.id, new Date(start)), () => { toast("You’re out of this one"); finish("/dashboard"); }) }] : []),
            { icon: <Ban className="size-5" strokeWidth={1.6} />, label: "Decline", sub: "Let the host know", on: () => run(() => answerInvite(myInvite.id, "declined"), () => { toast("Declined"); finish("/dashboard"); }) },
          ].map((o) => (
            <button key={o.label} onClick={() => (setCant(false), o.on())} className="flex min-h-[64px] items-center gap-3.5 rounded-lg bg-surface px-4 py-3 text-left">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-sunk">{o.icon}</span>
              <span><span className="block text-base font-semibold">{o.label}</span><span className="block text-[13px] text-ink-muted">{o.sub}</span></span>
            </button>
          ))}
        </DialogContent>
      </Dialog>
    </FlowScreen>
  );
}

function EditRow({ icon, label, value, onClick, last }: { icon: React.ReactNode; label: string; value: string; onClick: () => void; last?: boolean }) {
  return (
    <button onClick={onClick} className={cn("flex h-14 w-full items-center gap-3.5 text-left", !last && "border-b border-line")}>
      <span className="grid size-5 place-items-center text-ink-muted">{icon}</span>
      <span className="flex-1 text-base">{label}</span>
      <span className="text-sm text-ink-muted">{value}</span>
      <ZIcon name="chevron" className="size-4 text-ink-muted" />
    </button>
  );
}
function Stat({ icon, value, label, onClick }: { icon: React.ReactNode; value: string; label: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} disabled={!onClick} className="flex flex-col items-start rounded-lg bg-surface p-4 text-left">
      {icon}
      <span className="mt-3 font-display text-[22px] font-bold tracking-[-0.4px] tabular-nums">{value}</span>
      <span className="mt-0.5 text-[13px] text-ink-muted">{label}</span>
    </button>
  );
}

export default function MeetingPage() {
  return (
    <React.Suspense>
      <MeetingPageInner />
    </React.Suspense>
  );
}
