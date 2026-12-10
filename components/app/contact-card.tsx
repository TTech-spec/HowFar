"use client";
import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ListChecks, MoreHorizontal, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet } from "@/components/app/meeting-views";
import { type Meeting, fmtDay, fmtTime, isPast, nextStart, useZora } from "@/lib/zora";

/* Flow 6 steps 5 and 11: a person's page and a group's page share this layout. */
export const cardCls = "glass rounded-[22px] px-4";
export const rowCls = "flex min-h-[56px] w-full items-center gap-3 border-b border-line/70 text-left text-[15px] last:border-b-0";

export function ContactCard({
  back,
  avatar,
  title,
  sub,
  topRight,
  newMeetingHref,
  itemsHref,
  itemCount,
  rooms,
  menu,
  children,
}: {
  back: () => void;
  avatar: React.ReactNode;
  title: string;
  sub?: string | null;
  topRight?: React.ReactNode;
  newMeetingHref: string;
  itemsHref: string;
  itemCount: number;
  rooms: Set<string>;
  menu: { label: string; on: () => void; danger?: boolean }[];
  children?: React.ReactNode;
}) {
  const z = useZora();
  const [open, setOpen] = React.useState(false);
  const meetings = z.meetings.filter((m) => !m.cancelled_at && rooms.has(m.room));
  const upcoming = meetings.filter((m) => !isPast(m)).sort((a, b) => (nextStart(a) ?? 0) - (nextStart(b) ?? 0)).slice(0, 3);
  const past = meetings.filter((m) => isPast(m)).sort((a, b) => Date.parse(b.scheduled_for ?? b.created_at) - Date.parse(a.scheduled_for ?? a.created_at));
  const meetingRow = (m: Meeting) => {
    const at = nextStart(m) ?? (m.scheduled_for ? Date.parse(m.scheduled_for) : null);
    return (
      <Link key={m.room} href={`/meetings/${m.room}`} className={rowCls}>
        <span className="w-12 shrink-0 text-[13px] text-ink-muted tabular-nums">{at ? fmtTime(at) : "—"}</span>
        <span className="min-w-0 flex-1"><span className="block truncate">{m.title}</span><span className="block text-[13px] text-ink-muted">{at ? fmtDay(at) : "Open link"}</span></span>
        <span className="text-[13px] text-ink-muted">{m.duration_min} min</span>
      </Link>
    );
  };
  return (
    <div className="mx-auto max-w-[520px] pb-16">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Back" onClick={back} className="glass grid size-10 place-items-center rounded-full"><ChevronLeft className="size-5" /></button>
        <div className="flex items-center gap-2">
          {topRight}
          {menu.length > 0 && <button type="button" aria-label="More" onClick={() => setOpen(true)} className="glass grid size-10 place-items-center rounded-full"><MoreHorizontal className="size-5" /></button>}
        </div>
      </div>
      <div className="mt-5">{avatar}</div>
      <h1 className="mt-3 text-[26px] leading-[32px] font-bold tracking-[-0.6px] break-words">{title}</h1>
      {sub && <p className="mt-1 text-[13px] break-all text-ink-muted">{sub}</p>}

      <Link href={newMeetingHref} className="mt-5 flex h-[50px] items-center justify-center rounded-full bg-brand text-[15px] font-semibold text-white">New meeting</Link>
      <Link href={itemsHref} className={cn(cardCls, "mt-3 flex min-h-[56px] items-center gap-3 text-[15px]")}>
        <span className="grid size-10 place-items-center rounded-[14px] bg-accent-soft text-accent-text"><ListChecks className="size-[18px]" /></span>
        <span className="flex-1">Items</span>
        <span className="text-[13px] text-ink-muted tabular-nums">{itemCount}</span>
        <ChevronRight className="size-4 text-ink-faint" />
      </Link>

      {upcoming.length > 0 && (<><p className="mt-5 mb-2 px-1 text-[13px] text-ink-muted">Upcoming</p><div className={cardCls}>{upcoming.map(meetingRow)}</div></>)}
      {past.length > 0 && (<><p className="mt-5 mb-2 px-1 text-[13px] text-ink-muted">Past</p><div className={cardCls}>{past.slice(0, 5).map(meetingRow)}</div></>)}
      {children}

      <Sheet open={open} onClose={() => setOpen(false)}>
        <div className="mt-1 divide-y divide-line">
          {menu.map((x) => (
            <button key={x.label} type="button" onClick={() => (setOpen(false), x.on())} className={cn("flex min-h-[52px] w-full items-center text-left text-[15px]", x.danger && "text-[#cc353b]")}>{x.label}</button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

export function AddRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn(rowCls, "text-accent-text")}>
      <Plus className="size-[18px]" /> {label}
    </button>
  );
}
