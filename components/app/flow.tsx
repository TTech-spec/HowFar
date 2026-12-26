"use client";
import { useBack } from "@/lib/nav";
import * as React from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Search, X } from "lucide-react";
import { motion } from "framer-motion";
import { useCelebrate } from "@/components/app/fx";
import { cn } from "@/lib/utils";
import { PersonAvatar, SectionLabel, ZIcon } from "@/components/app/zora";
import { Button } from "@/components/ui/button";
import { type Contact, type Group, type GroupMember, first } from "@/lib/zora";

/** One step of a flow: close or back, progress dashes, content, and the action pinned to the bottom. */
export function FlowScreen({ onBack, backTo, close, closeRight, step, steps, right, footer, children, className }: { onBack?: () => void; /** Where Back goes when there is no screen to return to. */ backTo?: string; close?: boolean; /** Desktop: the close button sits top right in a white circle, with a quiet label top left. */ closeRight?: string; step?: number; steps?: number; right?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode; className?: string }) {
  const goBack = useBack(backTo ?? "/dashboard");
  const back = onBack ?? goBack;
  return (
    <div className={closeRight ? "lg:relative lg:w-full" : "contents"}>
    <div className={cn("mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-[430px] flex-col lg:min-h-[calc(100dvh-8rem)]", className)}>
      <div className="flex h-11 items-center justify-between">
        <button onClick={back} aria-label={close ? "Close" : "Back"} className={cn("glass grid size-11 place-items-center rounded-full text-ink transition-transform active:scale-90", closeRight && "lg:absolute lg:-top-2 lg:right-0 lg:z-10 lg:ml-0 lg:rounded-full lg:bg-surface lg:transition-transform lg:hover:scale-105 lg:active:scale-95 lg:[&_svg]:size-5")}>
          {close ? <X className="size-5" strokeWidth={2} /> : <ChevronLeft className="size-5" strokeWidth={2} />}
        </button>
        <div className="text-sm text-ink-muted">{right}</div>
      </div>
      {closeRight && <p className="absolute top-0 left-0 hidden text-[13px] text-ink-muted lg:block">{closeRight}</p>}
      {steps ? (
        <div className="mt-3 flex gap-2" aria-label={`Step ${step} of ${steps}`}>
          {Array.from({ length: steps }, (_, i) => (
            <span key={i} className="relative h-[3px] w-7 overflow-hidden rounded-full bg-line-strong/70">
              <motion.span className="absolute inset-0 origin-left rounded-full bg-brand" initial={false} animate={{ scaleX: i < (step ?? 0) ? 1 : 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} />
            </span>
          ))}
        </div>
      ) : null}
      <motion.div key={step ?? "x"} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="flex-1 pt-7">
        {children}
      </motion.div>
      {footer && <div className="callbar-stick sticky bottom-0 -mx-1 flex flex-col gap-2 px-1 pt-3 pb-2">{footer}</div>}
    </div>
    </div>
  );
}

export const FlowTitle = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => (
  <div>
    <h1 className="overflow-hidden pb-1 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">
      <motion.span className="block" initial={{ y: "105%" }} animate={{ y: 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>{children}</motion.span>
    </h1>
    {sub && <p className="mt-1 text-[15px] text-ink-muted">{sub}</p>}
  </div>
);

/** The round mark with rings shown when something is sent, booked or moved. */
export function Rings({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("relative mx-auto grid size-[190px] place-items-center", className)}>
      <span data-fx="ring" className="absolute inset-0 rounded-full bg-accent-tint" />
      <span data-fx="ring" className="absolute inset-[26px] rounded-full bg-accent-tint" />
      <span data-fx="pop" className="relative grid size-[92px] place-items-center rounded-full bg-brand text-white shadow-[var(--shadow-fab)]">{children}</span>
    </div>
  );
}

export function Done({ mark, title, accent, sub, children }: { mark: React.ReactNode; title: string; accent?: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  const ref = useCelebrate<HTMLDivElement>([title]);
  return (
    <div ref={ref} className="flex flex-col items-center pt-[14vh] text-center">
      {mark}
      <h1 data-fx="rise" className="mt-6 text-[26px] font-bold tracking-[-0.6px]">{title}</h1>
      {accent && <p data-fx="rise" className="mt-1 font-display text-lg font-bold text-accent-text">{accent}</p>}
      {sub && <p data-fx="rise" className="mt-2 max-w-[260px] text-[15px] leading-snug text-ink-muted lg:max-w-none lg:text-[13px]">{sub}</p>}
      {children}
    </div>
  );
}

/** Figma "Chip": filter pills. Selected = filled periwinkle; default = glass. */
export function Chip({ selected, children, className, ...props }: React.ComponentProps<"button"> & { selected?: boolean }) {
  return (
    <button {...props} className={cn("h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition-[background-color,color,transform] active:scale-95", selected ? "bg-brand text-white shadow-[0_4px_12px_rgba(91,92,240,0.3)]" : "glass text-ink", className)}>
      {children}
    </button>
  );
}

/* ---------- picking a day and a time ---------- */

const startOfDay = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
export const SLOTS = ["09:00", "09:30", "10:00", "10:30", "11:00", "14:00", "15:30", "16:00", "17:00"];
export const slotDate = (day: Date, slot: string) => {
  const [h, m] = slot.split(":").map(Number);
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
};

/** A week of days. `marked` puts a dot under days that already hold a pick. */
export function DayStrip({ value, onChange, marked }: { value: Date; onChange: (d: Date) => void; marked?: (d: Date) => boolean }) {
  const today = startOfDay(new Date());
  // Start on the week that holds the chosen day (it may be weeks ahead when opened from the calendar).
  const [offset, setOffset] = React.useState(() => Math.max(0, Math.floor((startOfDay(value).getTime() - today.getTime()) / 86400000 / 7) * 7));
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + offset + i);
    return d;
  });
  // Moving a week also moves the selected day, so the times below always belong to a day you can see.
  const shift = (by: number) => {
    const next = Math.max(0, offset + by);
    setOffset(next);
    const d = new Date(today);
    d.setDate(today.getDate() + next);
    onChange(d);
  };
  return (
    <div className="glass rounded-[22px] p-3">
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="text-[15px] font-semibold">{days[0].toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span>
        <span className="flex gap-1.5">
          <button aria-label="Earlier" disabled={offset === 0} onClick={() => shift(-7)} className="grid size-8 place-items-center rounded-full bg-white/80 shadow-[var(--shadow-card)] disabled:opacity-30"><ChevronLeft className="size-4" /></button>
          <button aria-label="Later" onClick={() => shift(7)} className="grid size-8 place-items-center rounded-full bg-white/80 shadow-[var(--shadow-card)]"><ChevronLeft className="size-4 rotate-180" /></button>
        </span>
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          const sel = d.getTime() === startOfDay(value).getTime();
          return (
            <button key={d.getTime()} onClick={() => onChange(d)} className="flex flex-col items-center gap-1">
              <span className="text-[13px] text-ink-muted">{d.toLocaleDateString(undefined, { weekday: "narrow" })}</span>
              <span className={cn("relative grid size-10 place-items-center rounded-full text-[17px] font-medium tabular-nums transition-colors", sel ? "bg-brand text-white shadow-[var(--shadow-fab)]" : "text-ink")}>{d.getDate()}</span>
              <span className={cn("size-1 rounded-full", marked?.(d) && !sel ? "bg-brand" : "bg-transparent")} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Time buttons for a day. Past times and busy times are crossed out. */
export function TimeGrid({ day, selected, onPick, busy }: { day: Date; selected: (d: Date) => boolean; onPick: (d: Date) => void; busy?: (d: Date) => boolean }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {SLOTS.map((s) => {
        const d = slotDate(day, s);
        const off = d.getTime() < Date.now() || !!busy?.(d);
        const on = selected(d);
        return (
          <button key={s} disabled={off} onClick={() => onPick(d)} className={cn("h-12 rounded-full text-[17px] font-medium tabular-nums transition-[background-color,color,transform] active:scale-95", on ? "bg-brand text-white shadow-[var(--shadow-fab)]" : off ? "bg-surface-sunk/60 text-ink-faint line-through" : "glass text-ink")}>
            {s}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- picking people ---------- */

export function SearchField({ value, onChange, placeholder, onEnter }: { value: string; onChange: (v: string) => void; placeholder: string; onEnter?: () => void }) {
  return (
    <label className="glass flex h-12 items-center gap-2.5 rounded-full px-4">
      <Search className="size-[18px] text-ink-muted" strokeWidth={1.75} />
      <input value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onEnter?.()} placeholder={placeholder} className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted" />
    </label>
  );
}

/** Recent people as a grid of faces, your groups below, and a search box that also adds new people. */
export function PeoplePicker({ contacts, groups, members, selected, onToggle, onAddNew, onGroup, single }: { contacts: Contact[]; groups?: Group[]; members?: GroupMember[]; selected: string[]; onToggle: (c: Contact) => void; onAddNew: (text: string) => void; onGroup?: (g: Group) => void; single?: boolean }) {
  const [q, setQ] = React.useState("");
  const list = contacts.filter((c) => !q || [c.name, c.email, c.phone].some((v) => v?.toLowerCase().includes(q.toLowerCase())));
  const canAdd = q.trim().length > 1 && !contacts.some((c) => c.name.toLowerCase() === q.trim().toLowerCase() || c.email === q.trim().toLowerCase());
  const add = () => {
    if (!canAdd) return;
    onAddNew(q.trim());
    setQ("");
  };
  return (
    <div>
      <SearchField value={q} onChange={setQ} placeholder="Name, @username, email or phone" onEnter={add} />
      {canAdd && (
        <button onClick={add} className="mt-2 flex h-12 w-full items-center gap-2.5 rounded-full bg-accent-soft px-4 text-left text-[15px] font-semibold text-accent-text">
          <ZIcon name="plus-sm" className="size-[18px]" /> Add “{q.trim()}”
        </button>
      )}
      <SectionLabel className="mt-6">{q ? "Matches" : "Recent"}</SectionLabel>
      {list.length === 0 && <p className="mt-3 text-sm text-ink-muted">{q ? "No one by that name yet." : "No one yet. Type a name, email or phone number above."}</p>}
      <div className="mt-3 grid grid-cols-4 gap-y-4">
        {list.slice(0, 12).map((c) => {
          const on = selected.includes(c.id);
          return (
            <button key={c.id} onClick={() => onToggle(c)} aria-pressed={on} className="flex flex-col items-center gap-1.5">
              <span className={cn("relative rounded-full", on && "ring-2 ring-brand ring-offset-2 ring-offset-white/0")}>
                <PersonAvatar name={c.name} size={56} />
                {on && !single && (
                  <span className="absolute -right-0.5 -bottom-0.5 grid size-5 place-items-center rounded-full bg-brand text-white ring-2 ring-background">
                    <ZIcon name="check" className="size-3" />
                  </span>
                )}
              </span>
              <span className="max-w-[72px] truncate text-[13px]">{first(c.name)}</span>
            </button>
          );
        })}
      </div>
      {groups && groups.length > 0 && !q && (
        <>
          <SectionLabel className="mt-6">Your groups</SectionLabel>
          <div className="mt-3 flex flex-col items-start gap-2">
            {groups.map((g) => (
              <button key={g.id} onClick={() => onGroup?.(g)} className="glass flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium">
                <ZIcon name="tab-groups" className="size-[18px]" /> {g.name} · {members?.filter((m) => m.group_id === g.id).length ?? 0}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export const Primary = ({ className, ...props }: React.ComponentProps<typeof Button>) => <Button size="lg" className={cn("w-full", className)} {...props} />;
export const Secondary = ({ className, ...props }: React.ComponentProps<typeof Button>) => <Button size="lg" variant="secondary" className={cn("w-full min-w-0 shrink", className)} {...props} />;
