"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { SectionLabel, Segmented, ZIcon } from "@/components/app/zora";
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
  const groups = Array.from(new Set(z.items.map((i) => i.room ?? ""))).map((room) => ({ room, title: z.items.find((i) => (i.room ?? "") === room)?.meeting_title ?? "No meeting", items: z.items.filter((i) => (i.room ?? "") === room).sort(byDue) }));

  const sel = z.items.find((i) => i.id === openId) ?? mine.find((i) => !i.done_at) ?? z.items[0];
  const selMeeting = sel?.room ? z.meetings.find((m) => m.room === sel.room) : undefined;
  // On desktop a row opens in the panel on the right; the tick still works on its own.
  const pick = (i: Item) => (
    <div key={i.id} onClick={() => setOpenId(i.id)} className={cn("lg:cursor-pointer lg:rounded-lg lg:px-3.5", sel?.id === i.id && "lg:bg-surface")}>
      <ItemRow item={i} />
    </div>
  );

  return (
    <div className="lg:flex lg:items-start lg:gap-8">
    <div className="mx-auto max-w-2xl min-w-0 lg:mx-0 lg:max-w-none lg:flex-1">
      <PageHeader
        title="Items"
        description={dueToday ? `${dueToday} due today` : open ? `${open} open` : "Nothing owed"}
        actions={<Segmented className="hidden w-[250px] lg:flex" value={view} onChange={setView} options={[{ value: "deadline", label: "By deadline" }, { value: "meeting", label: "By meeting" }]} />}
      />
      <Segmented className="lg:hidden" value={view} onChange={setView} options={[{ value: "deadline", label: "By deadline" }, { value: "meeting", label: "By meeting" }]} />

      {view === "deadline" ? (
        <>
          <SectionLabel className="mt-5">Yours</SectionLabel>
          <div>
            {mine.map(pick)}
            <form onSubmit={add} className="flex h-[58px] items-center gap-3.5 border-b border-line">
              <span className="grid size-7 place-items-center rounded-full border-2 border-dashed border-line-strong"><ZIcon name="plus-sm" className="size-3.5 text-ink-muted" /></span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add an item" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted" />
            </form>
          </div>
          <SectionLabel className="mt-6">Waiting on others</SectionLabel>
          {others.length === 0 && <p className="py-3 text-sm text-ink-muted">Nothing. Items you give to people in a meeting show up here.</p>}
          <div>{others.map(pick)}</div>
        </>
      ) : (
        groups.map((g) => (
          <div key={g.room}>
            <SectionLabel className="mt-5">{g.room ? <Link href={`/meetings/${g.room}`}>{g.title}</Link> : g.title}</SectionLabel>
            <div>{g.items.map(pick)}</div>
          </div>
        ))
      )}
      {!z.loading && z.items.length === 0 && view === "meeting" && <p className="py-6 text-sm text-ink-muted">No items yet.</p>}
    </div>
      {sel && (
        <aside className="sticky top-9 hidden min-h-[calc(100dvh-4.5rem)] w-[380px] shrink-0 flex-col rounded-xl bg-surface p-7 lg:flex">
          <p className="text-[13px] text-ink-muted">{sel.done_at ? dueLabel(sel) : sel.due_on ? `Due ${dueLabel(sel) === "Today" || dueLabel(sel) === "Tomorrow" ? dueLabel(sel).toLowerCase() : fmtDate(sel.due_on + "T12:00")}` : "No due date"}{sel.assignee_name ? ` · ${sel.assignee_name}` : ""}</p>
          <h2 className="mt-2 text-[22px] leading-tight font-bold tracking-[-0.4px]">{sel.title}</h2>
          {sel.meeting_title && (
            <Link href={sel.room ? `/meetings/${sel.room}` : "#"} className="mt-5 flex items-center gap-3.5 rounded-md bg-background px-4 py-3">
              <ZIcon name="calendar-sm" className="size-5 text-brand" />
              <span><span className="block text-[15px] font-semibold">{sel.meeting_title}</span>{selMeeting?.scheduled_for && <span className="block text-[13px] text-ink-muted">{fmtDate(selMeeting.scheduled_for)} · {selMeeting.duration_min} min</span>}</span>
            </Link>
          )}
          <label className="mt-5 block text-[13px] font-semibold text-ink-muted">
            Due
            <input type="date" value={sel.due_on ?? ""} onChange={(e) => updateItem(sel.id, { due_on: e.target.value || null }).catch((err) => toast.error((err as Error).message))} className="mt-1.5 block h-11 w-full rounded-sm bg-background px-3.5 text-[15px] font-normal text-ink outline-none" />
          </label>
          <div className="mt-auto flex gap-2 pt-6">
            <button onClick={() => toggleItem(sel)} className="h-14 rounded-full bg-ink px-5 text-base font-medium text-background">{sel.done_at ? "Mark not done" : "Mark done"}</button>
            {!sel.given_by && <button onClick={() => deleteItem(sel.id).then(() => setOpenId(null)).catch((err) => toast.error((err as Error).message))} className="h-14 rounded-full border border-line-strong px-5 text-[15px]">Remove</button>}
          </div>
        </aside>
      )}
    </div>
  );
}
