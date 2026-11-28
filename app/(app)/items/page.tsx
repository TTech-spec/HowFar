"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { Bell, Trash2 } from "lucide-react";
import { GlassCard, SectionLabel, Segmented, ZIcon } from "@/components/app/zora";
import { ItemRow, dueLabel } from "@/components/app/item-row";
import { cn } from "@/lib/utils";
import { type Item, addItem, deleteItem, fmtDate, toggleItem, updateItem, useZora } from "@/lib/zora";

const today = () => new Date().toISOString().slice(0, 10);
const byDue = (a: Item, b: Item) => Number(!!a.done_at) - Number(!!b.done_at) || (a.due_on ?? "9").localeCompare(b.due_on ?? "9");

/** Items: everything owed after your meetings. Yours first, then what you're waiting on. */
export default function ItemsPage() {
  const z = useZora();
  const [view, setView] = React.useState<"deadline" | "meeting">("deadline");
  const [title, setTitle] = React.useState("");
  const [openId, setOpenId] = React.useState<string | null>(null);
  const mine = z.items.filter((i) => !i.assignee_name).sort(byDue);
  const others = z.items.filter((i) => i.assignee_name).sort(byDue);
  const dueToday = mine.filter((i) => !i.done_at && i.due_on === today()).length;
  const open = mine.filter((i) => !i.done_at).length;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await addItem({ title, due: today() });
      setTitle("");
    } catch (err) {
      toast.error((err as Error).message);
    }
  }
  /** "Remind me": a reminder on the phone tomorrow (tap again to cancel it). */
  const remind = (i: Item) => {
    const on = !i.remind_on;
    const d = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    updateItem(i.id, { remind_on: on ? d : null })
      .then(() => toast(on ? "We’ll remind you tomorrow" : "Reminder cancelled", { description: on ? "It comes to your phone if alerts are on." : undefined }))
      .catch((err) => toast.error((err as Error).message));
  };
  const groups = Array.from(new Set(z.items.map((i) => i.room ?? ""))).map((room) => ({ room, title: z.items.find((i) => (i.room ?? "") === room)?.meeting_title ?? "No meeting", items: z.items.filter((i) => (i.room ?? "") === room).sort(byDue) }));

  const sel = z.items.find((i) => i.id === openId) ?? mine.find((i) => !i.done_at) ?? z.items[0];
  const selMeeting = sel?.room ? z.meetings.find((m) => m.room === sel.room) : undefined;
  // On desktop a row opens in the panel on the right; the tick still works on its own.
  const pick = (i: Item) => (
    <div key={i.id} onClick={() => setOpenId(i.id)} className={cn("lg:cursor-pointer lg:rounded-lg lg:px-3.5", sel?.id === i.id && "lg:bg-accent-tint")}>
      <ItemRow item={i} wide />
    </div>
  );

  return (
    <div className="lg:flex lg:items-start lg:gap-8">
    <div className="mx-auto max-w-2xl min-w-0 lg:mx-0 lg:max-w-none lg:flex-1">
      <PageHeader
        title="Items"
        description={<span className="lg:hidden">{dueToday ? `${dueToday} due today` : open ? `${open} open` : "Nothing owed"}</span>}
        actions={<Segmented className="hidden w-[250px] lg:flex" value={view} onChange={setView} options={[{ value: "deadline", label: "By deadline" }, { value: "meeting", label: "By meeting" }]} />}
      />
      <Segmented className="lg:hidden" value={view} onChange={setView} options={[{ value: "deadline", label: "By deadline" }, { value: "meeting", label: "By meeting" }]} />

      {view === "deadline" ? (
        <>
          <SectionLabel className="mt-5"><span className="lg:hidden">Yours</span><span className="hidden lg:inline">This week</span></SectionLabel>
          <GlassCard className="mt-2 px-4">
            {mine.map(pick)}
            <form onSubmit={add} className="flex h-[58px] items-center gap-3.5">
              <span className="grid size-7 place-items-center rounded-full border-2 border-dashed border-line-strong"><ZIcon name="plus-sm" className="size-3.5 text-ink-muted" /></span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add an item" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted" />
            </form>
          </GlassCard>
          <SectionLabel className="mt-6">Waiting on others</SectionLabel>
          {others.length === 0 && <p className="py-3 text-sm text-ink-muted">Nothing. Items you give to people in a meeting show up here.</p>}
          {others.length > 0 && <GlassCard className="mt-2 px-4">{others.map(pick)}</GlassCard>}
        </>
      ) : (
        groups.map((g) => (
          <div key={g.room}>
            <SectionLabel className="mt-5">{g.room ? <Link href={`/meetings/${g.room}`}>{g.title}</Link> : g.title}</SectionLabel>
            <GlassCard className="mt-2 px-4">{g.items.map(pick)}</GlassCard>
          </div>
        ))
      )}
      {!z.loading && z.items.length === 0 && view === "meeting" && <p className="py-6 text-sm text-ink-muted">No items yet.</p>}
    </div>
      {sel && (
        <aside className="sticky top-9 hidden min-h-[calc(100dvh-4.5rem)] w-[380px] shrink-0 flex-col rounded-xl bg-surface p-7 lg:flex">
          <div className="flex items-center gap-2">
            <label className="relative cursor-pointer text-[13px] text-ink-muted hover:text-ink" title="Change the date">
              {sel.done_at ? dueLabel(sel) : sel.due_on ? `Due ${dueLabel(sel) === "Today" || dueLabel(sel) === "Tomorrow" ? dueLabel(sel).toLowerCase() : fmtDate(sel.due_on + "T12:00")}` : "No due date"}
              {sel.assignee_name ? ` · ${sel.assignee_name}` : ""}
              <input type="date" aria-label="Due date" value={sel.due_on ?? ""} onChange={(e) => updateItem(sel.id, { due_on: e.target.value || null }).catch((err) => toast.error((err as Error).message))} onClick={(e) => (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()} className="absolute inset-0 cursor-pointer opacity-0" />
            </label>
            {!sel.given_by && (
              <button onClick={() => confirm("Remove this item?") && deleteItem(sel.id).then(() => setOpenId(null)).catch((err) => toast.error((err as Error).message))} aria-label="Remove item" className="ml-auto grid size-8 place-items-center rounded-full text-ink-faint hover:bg-background hover:text-danger">
                <Trash2 className="size-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
          <h2 className="mt-2 text-[22px] leading-tight font-bold tracking-[-0.4px]">{sel.title}</h2>
          {sel.meeting_title && (
            <Link href={sel.room ? `/meetings/${sel.room}` : "#"} className="mt-5 flex items-center gap-3.5 rounded-md bg-background px-4 py-3">
              <ZIcon name="calendar-sm" className="size-5 text-brand" />
              <span><span className="block text-[15px] font-semibold">{sel.meeting_title}</span>{selMeeting?.scheduled_for && <span className="block text-[13px] text-ink-muted">{fmtDate(selMeeting.scheduled_for)} · {selMeeting.duration_min} min</span>}</span>
            </Link>
          )}
          {/* Figma 5 desktop: what the meeting decided, so the item has its context */}
          {selMeeting && selMeeting.decisions.length > 0 && (
            <div className="mt-5">
              <p className="text-[13px] font-semibold text-ink-muted">From the recap</p>
              {selMeeting.decisions.slice(0, 3).map((d) => (
                <p key={d} className="mt-1.5 text-[15px] leading-snug">“{d}”</p>
              ))}
            </div>
          )}
          <div className="mt-auto flex gap-2 pt-6">
            <button onClick={() => toggleItem(sel)} className="h-14 rounded-full bg-ink px-5 text-base font-medium text-background transition-transform active:scale-95">{sel.done_at ? "Mark not done" : "Mark done"}</button>
            {!sel.done_at && (
              <button onClick={() => remind(sel)} aria-pressed={!!sel.remind_on} className="flex h-14 items-center gap-2 rounded-full border border-line-strong px-5 text-[15px] transition-transform active:scale-95">
                <Bell className="size-[18px]" strokeWidth={1.75} /> {sel.remind_on ? "Reminder set" : "Remind me"}
              </button>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
