"use client";
import * as React from "react";
import { Check, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todayIso = () => iso(new Date());
const plusDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

/** Quick choices above a month (Flow 7 steps 10 and 15). */
export function DuePicker({ value, onPick }: { value: string | null; onPick: (d: string | null) => void }) {
  const [month, setMonth] = React.useState(() => { const d = value ? new Date(value + "T12:00") : new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const quick: [string, string | null][] = [["Today", todayIso()], ["Tomorrow", plusDays(1)], ["In a week", plusDays(7)], ["No date", null]];
  const lead = (month.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return (
    <div>
      <div className="mt-2 divide-y divide-line">
        {quick.map(([l, v]) => (
          <button key={l} type="button" onClick={() => onPick(v)} className="flex min-h-[48px] w-full items-center text-left text-[15px]">
            <span className="flex-1">{l}</span>
            {value === v && <Check className="size-[18px] text-brand" />}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center">
        <p className="flex-1 text-[15px] font-semibold">{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</p>
        <button type="button" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="grid size-9 place-items-center rounded-full bg-accent-soft/60"><ChevronRight className="size-4 rotate-180" /></button>
        <button type="button" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="ml-2 grid size-9 place-items-center rounded-full bg-accent-soft/60"><ChevronRight className="size-4" /></button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[13px]">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="py-1 text-ink-muted">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const v = iso(new Date(month.getFullYear(), month.getMonth(), i + 1));
          return (
            <button key={v} type="button" onClick={() => onPick(v)} className={cn("mx-auto grid size-9 place-items-center rounded-full text-[15px]", value === v ? "bg-brand text-white" : v === todayIso() ? "text-accent-text font-semibold" : "")}>
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

