"use client";
import * as React from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { SectionLabel, ZIcon } from "@/components/app/zora";
import { Primary } from "@/components/app/flow";
import { Switch } from "@/components/ui/switch";
import { useAvailability } from "@/lib/data";

type Range = { from: string; to: string };
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const times = Array.from({ length: 30 }, (_, i) => `${String(6 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const zones = ["Africa/Lagos", "Africa/Accra", "Africa/Nairobi", "Africa/Johannesburg", "Europe/London"];

/** A time shown as a pill; tapping it opens the phone's own picker list. */
function TimePill({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <span className="relative inline-flex h-10 items-center rounded-full bg-surface-sunk px-3.5 text-sm font-semibold tabular-nums">
      {value}
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {times.map((t) => <option key={t}>{t}</option>)}
      </select>
    </span>
  );
}

/** Availability: the hours people can book you, in the Figma's grouped-row style. */
export default function AvailabilityPage() {
  const { weekly: hours, setWeekly: setHours, timezone, setTimezone, daysOff, setDaysOff, save } = useAvailability();
  const [offDraft, setOffDraft] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const update = (day: string, fn: (r: Range[]) => Range[]) => setHours((h) => ({ ...h, [day]: fn(h[day] ?? []) }));
  const open = days.filter((d) => (hours[d] ?? []).length > 0);

  async function onSave() {
    setSaving(true);
    try {
      const r = await save();
      toast.success("Availability saved", { description: r.live ? "People can book these times now." : "Log in to save for real." });
    } catch (e) {
      toast.error("Couldn’t save", { description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3rem)] max-w-2xl flex-col lg:mx-0 lg:min-h-0">
      <PageHeader title="Availability" description={open.length ? `${open.length} ${open.length === 1 ? "day" : "days"} a week` : "No hours set"} />

      <SectionLabel>Weekly hours</SectionLabel>
      <div className="mt-2 rounded-lg bg-surface px-4">
        {days.map((day) => {
          const ranges = hours[day] ?? [];
          const on = ranges.length > 0;
          return (
            <div key={day} className="border-b border-line py-3 last:border-b-0">
              <label className="flex min-h-8 items-center gap-3">
                <span className="flex-1 text-base">{day}</span>
                {!on && <span className="text-sm text-ink-muted">Off</span>}
                <Switch aria-label={`${day} available`} checked={on} onCheckedChange={(c) => update(day, () => (c ? [{ from: "09:00", to: "17:00" }] : []))} />
              </label>
              {ranges.map((r, i) => (
                <div key={i} className="mt-2 flex items-center gap-2">
                  <TimePill label={`${day} from`} value={r.from} onChange={(v) => update(day, (rs) => rs.map((x, j) => (j === i ? { ...x, from: v } : x)))} />
                  <span className="text-ink-muted">to</span>
                  <TimePill label={`${day} to`} value={r.to} onChange={(v) => update(day, (rs) => rs.map((x, j) => (j === i ? { ...x, to: v } : x)))} />
                  <span className="flex-1" />
                  {ranges.length > 1 && (
                    <button aria-label="Remove these hours" onClick={() => update(day, (rs) => rs.filter((_, j) => j !== i))} className="grid size-9 place-items-center rounded-full text-ink-muted"><X className="size-4" /></button>
                  )}
                  {i === ranges.length - 1 && (
                    <button aria-label="Add more hours" onClick={() => update(day, (rs) => [...rs, { from: "18:00", to: "20:00" }])} className="grid size-9 place-items-center rounded-full bg-surface-sunk"><ZIcon name="plus-sm" className="size-4" /></button>
                  )}
                </div>
              ))}
              {on && day === open[0] && open.length > 1 && (
                <button className="mt-2 text-[13px] font-semibold text-accent-text" onClick={() => (setHours((h) => Object.fromEntries(Object.keys(h).map((d) => [d, h[d].length ? [...ranges] : []]))), toast("Copied to your other days"))}>
                  Use these hours for every day that’s on
                </button>
              )}
            </div>
          );
        })}
      </div>

      <SectionLabel className="mt-5">Timezone</SectionLabel>
      <div className="mt-2 flex flex-wrap gap-2">
        {zones.map((z) => (
          <button key={z} onClick={() => setTimezone(z)} aria-pressed={timezone === z} className={timezone === z ? "h-10 rounded-full bg-ink px-4 text-sm font-semibold text-background" : "h-10 rounded-full bg-surface px-4 text-sm font-semibold"}>
            {z.split("/")[1].replace(/_/g, " ")}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[13px] text-ink-muted">People who book you see times in their own timezone.</p>

      <SectionLabel className="mt-5">Days off</SectionLabel>
      <div className="mt-2 rounded-lg bg-surface px-4">
        {[...daysOff].sort().map((d) => (
          <div key={d} className="flex h-14 items-center gap-3.5 border-b border-line">
            <ZIcon name="calendar-sm" className="size-5 text-ink-muted" />
            <span className="flex-1 text-base">{new Date(d + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
            <button aria-label="Remove day off" onClick={() => setDaysOff(daysOff.filter((x) => x !== d))} className="text-[13px] text-ink-muted">Remove</button>
          </div>
        ))}
        <label className="flex h-14 items-center gap-3.5">
          <ZIcon name="plus-sm" className="size-5 text-ink-muted" />
          <span className="flex-1 text-base text-ink-muted">Add a day you’re away</span>
          <input type="date" value={offDraft} min={new Date().toISOString().slice(0, 10)} aria-label="Day off" onChange={(e) => { const v = e.target.value; setOffDraft(""); if (v && !daysOff.includes(v)) setDaysOff([...daysOff, v]); }} className="h-10 rounded-full bg-surface-sunk px-3 text-sm outline-none" />
        </label>
      </div>

      <div className="sticky bottom-0 mt-auto bg-background pt-6 pb-2 lg:static lg:max-w-sm">
        <Primary disabled={saving} onClick={onSave}>{saving ? "Saving…" : "Save"}</Primary>
      </div>
    </div>
  );
}
