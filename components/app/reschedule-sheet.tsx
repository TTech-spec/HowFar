"use client";
import * as React from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Sheet } from "@/components/app/meeting-views";
import { Wheel } from "@/components/app/schedule-meeting";
import { type Meeting, askAgain, moveMeeting, moveOneDate, updateMeeting } from "@/lib/zora";

/* Flow 5 steps 5–8: the host reschedules from the same time sheet as Flow 1. */
const pad = (n: number) => String(n).padStart(2, "0");
const hm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const dayLabel = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const mins = (d: Date) => d.getHours() * 60 + d.getMinutes();

export function RescheduleSheet({ open, onClose, meeting, occurrence }: { open: boolean; onClose: () => void; meeting: Meeting; occurrence: Date }) {
  const series = meeting.repeats !== "never";
  const today = React.useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const [day, setDay] = React.useState(occurrence);
  const [start, setStart] = React.useState(mins(occurrence));
  const [end, setEnd] = React.useState(mins(occurrence) + meeting.duration_min);
  const [note, setNote] = React.useState("");
  const [scope, setScope] = React.useState<"one" | "after">("one");
  const [wheel, setWheel] = React.useState<"date" | "start" | "end" | null>(null);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    if (!open) return;
    setDay(occurrence);
    setStart(mins(occurrence));
    setEnd(mins(occurrence) + meeting.duration_min);
    setNote("");
    setWheel(null);
  }, [open, occurrence, meeting.duration_min]);

  const when = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(start / 60), start % 60);
  const changed = when.getTime() !== occurrence.getTime() || end - start !== meeting.duration_min;

  async function save() {
    setBusy(true);
    const before = { at: meeting.scheduled_for, dur: meeting.duration_min };
    try {
      if (series && scope === "one") await moveOneDate(meeting, occurrence.getTime(), when);
      else await moveMeeting(meeting.room, when);
      if (end - start !== meeting.duration_min || note.trim()) await updateMeeting(meeting.room, { duration_min: end - start, ...(note.trim() ? { cancel_note: note.trim() } : {}) });
      // Undo for about eight seconds, before anyone is asked again.
      const timer = setTimeout(() => void askAgain(meeting.room), 8000);
      toast("Rescheduled", {
        duration: 8000,
        action: {
          label: "Undo",
          onClick: () => {
            clearTimeout(timer);
            if (series && scope === "one") void moveOneDate(meeting, occurrence.getTime(), occurrence);
            else if (before.at) void moveMeeting(meeting.room, new Date(before.at));
            void updateMeeting(meeting.room, { duration_min: before.dur });
          },
        },
      });
      onClose();
    } catch (e) {
      toast.error("Couldn’t reschedule", { description: (e as Error).message });
    }
    setBusy(false);
  }

  const row = "flex min-h-[52px] w-full items-center gap-3 text-left text-[15px]";
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="flex items-center">
        <p className="flex-1 text-[17px] font-semibold">Reschedule</p>
        <button type="button" onClick={onClose} className="text-[15px] text-accent-text">Cancel</button>
      </div>
      {series && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {([["one", "This date"], ["after", "This and every date after"]] as const).map(([v, l]) => (
            <button key={v} type="button" onClick={() => setScope(v)} className={cn("min-h-[44px] rounded-[14px] px-3 text-[13px] font-medium", scope === v ? "bg-brand text-white" : "bg-accent-soft/70 text-accent-text")}>{l}</button>
          ))}
        </div>
      )}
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
        <button type="button" onClick={() => setWheel(wheel === "start" ? null : "start")} className={row}>
          <span className="flex-1">Starts</span>
          <span className="text-accent-text tabular-nums">{hm(start)}</span>
        </button>
        {wheel === "start" && <Wheel value={start} min={0} onChange={(m) => { const len = end - start; setStart(m); setEnd(Math.min(24 * 60 - 15, m + len)); }} />}
        <button type="button" onClick={() => setWheel(wheel === "end" ? null : "end")} className={row}>
          <span className="flex-1">Ends</span>
          <span className="text-accent-text tabular-nums">{hm(end)}</span>
        </button>
        {wheel === "end" && <Wheel value={end} min={start + 15} onChange={setEnd} />}
      </div>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Add a note" aria-label="Note" className="mt-3 w-full resize-none rounded-[16px] bg-[#f3f2f8] px-4 py-3 text-[15px] outline-none placeholder:text-ink-faint" />
      <button type="button" disabled={!changed || busy} onClick={save} className={cn("mt-4 h-[50px] w-full rounded-full text-[15px] font-semibold", changed ? "bg-brand text-white" : "bg-[#eceaf2] text-ink-faint")}>
        {busy ? "Saving…" : "Reschedule"}
      </button>
    </Sheet>
  );
}
