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
import { PastMeetingView, Sheet, UpcomingMeetingView } from "@/components/app/meeting-views";
import { TopicsEditor } from "@/components/app/topics-editor";
import { type RingMode, useRingMode } from "@/components/app/ring";
import { useFinish } from "@/lib/nav";
import { getSupabase } from "@/lib/supabase/client";
import { CountUp, useCelebrate, useGrow, useStagger } from "@/components/app/fx";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { type AttendanceRow, loadAttendance, meetingUrl } from "@/lib/meetings";
import { RescheduleSheet } from "@/components/app/reschedule-sheet";
import { type Meeting, type Repeats, addItem, answerInvite, createMeeting, cancelMeeting, dismissSuggestion, first, fmtDate, fmtDay, fmtDayTime, fmtTime, isIn, isPast, moveMeeting, moveOneDate, nextOccurrence, removeInvite, nextStart, repeatLabel, sendNote, skipDate, suggestTime, updateMeeting, useZora } from "@/lib/zora";

const REPEATS: Repeats[] = ["never", "weekly", "biweekly", "monthly"];
const REPEAT_LABEL: Record<Repeats, string> = { never: "Never", daily: "Every day", weekly: "Every week", biweekly: "Every 2 weeks", monthly: "Every month" };
type Mode = "page" | "topics" | "who" | "move" | "moved" | "edit" | "suggest" | "in" | "wrap" | "yours" | "recap" | "next" | "came";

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
  const [resched, setResched] = React.useState(false);
  const [renameOpen, setRenameOpen] = React.useState(false);
  const [personSheet, setPersonSheet] = React.useState<string | null>(null);
  // Co-hosts chosen before the meeting; kept on this device until the server keeps them.
  const coKey = `zora:cohosts:${id}`;
  const [cohosts, setCohosts] = React.useState<string[]>([]);
  React.useEffect(() => {
    try {
      setCohosts(JSON.parse(localStorage.getItem(coKey) ?? "[]"));
    } catch {}
  }, [coKey]);
  const toggleCohost = (inviteId: string) =>
    setCohosts((c) => {
      const next = c.includes(inviteId) ? c.filter((x) => x !== inviteId) : [...c, inviteId];
      try {
        localStorage.setItem(coKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  const [newName, setNewName] = React.useState("");
  React.useEffect(() => {
    if (mode === "page") return;
    document.body.dataset.flow = "1";
    return () => void delete document.body.dataset.flow;
  }, [mode]);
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
      <FlowScreen close onBack={() => setMode("page")} footer={<Primary variant="default" onClick={() => setMode("page")}>Done</Primary>}>
        <Done mark={<Rings><RefreshCw className="size-9" strokeWidth={2} /></Rings>} title={`Moved to ${slot ? slot.toLocaleDateString(undefined, { weekday: "long" }) : "a new time"}`} accent={slot ? `${fmtDate(slot)} · ${fmtTime(slot)}` : undefined} sub={invites.length ? `All ${invites.length} see the new time on their Meetings screen.` : undefined} />
      </FlowScreen>
    );

  /* ----- Flow 7.2: who's coming ----- */
  if (mode === "who")
    return (
      <FlowScreen onBack={() => setMode("page")}>
        <p className="text-sm text-ink-muted">{m.title}{start ? ` · ${fmtDay(start)}, ${fmtTime(start)}` : ""}</p>
        <FlowTitle>People</FlowTitle>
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
          <div key={i.id} role={host ? "button" : undefined} onClick={host ? () => setPersonSheet(i.id) : undefined} className={cn("flex items-center gap-3 border-b border-line py-3 last:border-b-0", host && "cursor-pointer")}>
            <PersonAvatar name={i.name} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-medium">{i.name}</p>
              {cohosts.includes(i.id) && <p className="text-[13px] font-medium text-[#4546d6]">Co-host</p>}
              <p className={cn("text-[13px]", i.note ? "text-accent-text" : "text-ink-muted")}>{i.note ?? (i.status === "accepted" ? `Accepted ${i.responded_at ? fmtDay(i.responded_at) : ""}` : i.status === "declined" ? (i.only_for ? "Skipping one date" : "Can’t make it") : "No reply yet")}</p>
            </div>
            <Badge variant={i.status === "accepted" ? "success" : i.status === "declined" ? "secondary" : "accent"}>{i.status === "accepted" ? "Coming" : i.status === "declined" ? "Declined" : "Waiting"}</Badge>
          </div>
        ))}
        {(() => {
          const p = invites.find((x) => x.id === personSheet);
          const can = p && p.status === "accepted" && !!p.contact_id;
          const isCo = p ? cohosts.includes(p.id) : false;
          return (
            <Sheet open={!!p} onClose={() => setPersonSheet(null)} title={p?.name}>
              <div className="mt-3 overflow-hidden rounded-2xl bg-[#f7f6fb]">
                {p && (isCo || can) && (
                  <button onClick={() => { toggleCohost(p.id); setPersonSheet(null); toast.success(isCo ? `${first(p.name)} is no longer a co-host` : `${first(p.name)} is a co-host`, isCo ? undefined : { description: "They can let people in and run the meeting if you aren’t there." }); }} className="flex min-h-[56px] w-full items-center border-b border-[#eceaf2] px-4 text-left text-[17px]">
                    {isCo ? "Remove co-host" : "Make co-host"}
                  </button>
                )}
                {p && !can && !isCo && <p className="border-b border-[#eceaf2] px-4 py-3 text-[14px] text-ink-muted">Only someone who’s coming and has a Zora account can be a co-host.</p>}
                {p && (
                  <button onClick={() => { const id = p.id; setPersonSheet(null); if (isCo) toggleCohost(id); run(() => removeInvite(id), () => toast("Removed")); }} className="flex min-h-[56px] w-full items-center px-4 text-left text-[17px] text-[#e5484d]">
                    Remove
                  </button>
                )}
              </div>
            </Sheet>
          );
        })()}
      </FlowScreen>
    );

  /* ----- Flow 12.2: topics ----- */
  if (mode === "topics")
    return (
      <TopicsEditor
        title={m.title}
        initial={m.agenda.map((a) => a.title)}
        series={m.repeats !== "never"}
        onBack={() => setMode("page")}
        onSave={(titles) => {
          // The start counts as a change: a save after it is refused.
          if (m.started_at) return void toast.error("This meeting changed. Look again.");
          const old = new Map(m.agenda.map((a) => [a.title, a]));
          run(() => updateMeeting(m.room, { agenda: titles.map((t) => old.get(t) ?? { title: t, mins: 0 }) }), () => { toast.success("Topics saved"); setMode("page"); });
        }}
      />
    );

  /* ----- Flow 7.6–7.7: edit and cancel ----- */
  if (mode === "edit") {
    const d = { ...m, ...draft };
    return (
      <FlowScreen close onBack={() => { setDraft({}); setMode("page"); }} right={<button className="font-semibold text-accent-text" onClick={() => run(() => updateMeeting(m.room, draft), () => { setDraft({}); toast.success("Saved"); setMode("page"); })}>Save</button>} footer={<button className="h-12 text-[15px] font-semibold text-accent-text" onClick={() => setCancelOpen(true)}>Cancel meeting</button>}>
        <p className="text-sm text-ink-muted">{whenLine}</p>
        <h1 className="mt-1 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{d.title}</h1>
        <div className="mt-5 rounded-lg bg-surface px-4">
          <label className="flex h-14 items-center gap-3.5 border-b border-line">
            <Pencil className="size-5 text-ink-muted" strokeWidth={1.6} />
            <span className="text-base">Name</span>
            <input value={d.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="min-w-0 flex-1 bg-transparent text-right text-sm text-ink-muted outline-none" />
          </label>
          <EditRow icon={<ZIcon name="calendar-sm" className="size-5" />} label="When" value={start ? `${fmtDay(start)} · ${fmtTime(start)}` : "Anytime"} onClick={() => setMode("move")} />
          <EditRow icon={<ZIcon name="tab-groups" className="size-5" />} label="People" value={String(invites.length)} onClick={() => setMode("who")} />
          <EditRow icon={<ZIcon name="tab-items" className="size-5" />} label="Topics" value={`${d.agenda.length} ${d.agenda.length === 1 ? "topic" : "topics"}`} onClick={() => setMode("topics")} />
          <EditRow icon={<RefreshCw className="size-5" strokeWidth={1.6} />} label="Repeats" value={REPEAT_LABEL[d.repeats]} onClick={() => setDraft({ ...draft, repeats: REPEATS[(REPEATS.indexOf(d.repeats) + 1) % REPEATS.length] })} />
          <EditRow last icon={<ZIcon name="link" className="size-5" />} label="Join by link" value={d.share_by_link ? "On" : "Off"} onClick={() => setDraft({ ...draft, share_by_link: !d.share_by_link })} />
        </div>
        <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
          <DialogContent showClose={false} className="mx-2 mb-2 w-auto gap-3 rounded-[34px] bg-background sm:mx-0 sm:mb-0 sm:w-full">
            <DialogTitle>Cancel {m.title}?</DialogTitle>
            <DialogDescription className="text-[15px]">{invites.length ? `All ${invites.length} see that it’s off.` : "The link stops working."}</DialogDescription>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note (optional)" className="h-12 rounded-[16px] border border-line bg-white px-4 text-[15px] outline-none transition-shadow placeholder:text-ink-muted focus:border-brand focus:shadow-[0_0_0_4px_rgba(91,92,240,0.14)]" />
            <Button size="lg" variant="destructive" className="font-semibold" onClick={() => run(() => cancelMeeting(m.room, note), () => { toast.success("Meeting cancelled"); finish("/dashboard"); })}>Cancel meeting</Button>
            <Secondary onClick={() => setCancelOpen(false)}>Keep it</Secondary>
          </DialogContent>
        </Dialog>
      </FlowScreen>
    );
  }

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
      <Button className="mt-3" variant="default" disabled={writing || (!notes && paste.trim().length < 10)} onClick={() => writeRecap(notes || paste)}>{writing ? "Writing…" : "Write it"}</Button>
    </div>
  );

  /* ----- The meeting page: past (soft glass · Past meeting) ----- */
  const menu = [
    ...(host && !m.cancelled_at && !past ? [{ label: "Edit", on: () => setMode("edit") }, { label: "Rename", on: () => (setNewName(m.title), setRenameOpen(true)) }, ...(m.started_at ? [] : [{ label: "Topics", on: () => setMode("topics") }]), { label: "Reschedule", on: () => setResched(true) }] : []),
    ...(!past ? [{ label: "Share link", on: share }] : []),
    { label: "People", on: () => setMode("who") },
    ...(host && !m.cancelled_at && !past ? [{ label: "Cancel meeting", on: () => setMode("edit"), danger: true }] : []),
  ];
  if (past)
    return (
      <>
        {player}
        <PastMeetingView m={m} host={host} invites={invites} items={items} attendance={attendance} openRecording={() => openRecording(m.recording_path!)} writeBox={writeBox} onBack={() => finish("/dashboard")} menu={[{ label: "Share link", on: share }]} />
      </>
    );

  /* ----- The meeting page: upcoming (soft glass · Flow 3) ----- */
  const occ = nextOccurrence(m) ?? (m.scheduled_for ? Date.parse(m.scheduled_for) : null);
  return (
    <>
    <Sheet open={renameOpen} onClose={() => setRenameOpen(false)} title={m.repeats !== "never" ? "Rename the series" : "Rename"}>
      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          const n = newName.trim();
          if (!n || n === m.title) return;
          run(() => updateMeeting(m.room, { title: n }), () => { setRenameOpen(false); toast.success("Renamed"); });
        }}
      >
        <input
          autoFocus
          maxLength={60}
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
          aria-label="Meeting name"
          className="h-14 w-full rounded-2xl border-2 border-[#e7e4f0] bg-white px-4 text-[17px] outline-none focus:border-[#5b5cf0]"
        />
        <p className="mt-2 text-[13px] text-[#a29eb0]">{m.repeats !== "never" ? "Every date uses this name. Nobody is told." : "Nobody is told."}</p>
        <button type="submit" disabled={!newName.trim() || newName.trim() === m.title} className="pressable mt-5 h-[52px] w-full rounded-full bg-[#5b5cf0] text-[17px] font-bold text-white disabled:opacity-40">Save</button>
      </form>
    </Sheet>
    {host && occ !== null && <RescheduleSheet open={resched} onClose={() => setResched(false)} meeting={m} occurrence={new Date(occ)} />}
    <UpcomingMeetingView
      m={m}
      host={host}
      hostName={host ? z.me?.name ?? "You" : "Your host"}
      invites={invites}
      myInvite={myInvite}
      onBack={() => finish("/dashboard")}
      menu={menu}
      onAccept={() => myInvite && run(() => answerInvite(myInvite.id, "accepted"), () => toast.success("You’re in", { description: "It’s on your Meetings screen." }))}
      onDecline={() => myInvite && run(() => answerInvite(myInvite.id, "declined"), () => { toast("Declined"); finish("/dashboard"); })}
      onSkip={(d) => myInvite && run(() => skipDate(myInvite.id, d), () => toast.success(`Skipped ${fmtDate(d)}`, { description: "You stay in the series." }))}
      onUnskip={() => myInvite && run(() => answerInvite(myInvite.id, "accepted"))}
      onSuggest={() => setMode("suggest")}
    />
    </>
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
