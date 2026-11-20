"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { SectionLabel, Segmented, ZIcon } from "@/components/app/zora";
import { ItemRow } from "@/components/app/item-row";
import { type Item, addItem, useZora } from "@/lib/zora";

const today = () => new Date().toISOString().slice(0, 10);
const byDue = (a: Item, b: Item) => Number(!!a.done_at) - Number(!!b.done_at) || (a.due_on ?? "9").localeCompare(b.due_on ?? "9");

/** Items: everything owed after your meetings. Yours first, then what you're waiting on. */
export default function ItemsPage() {
  const z = useZora();
  const [view, setView] = React.useState<"deadline" | "meeting">("deadline");
  const [title, setTitle] = React.useState("");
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

  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <PageHeader title="Items" description={dueToday ? `${dueToday} due today` : open ? `${open} open` : "Nothing owed"} />
      <Segmented value={view} onChange={setView} options={[{ value: "deadline", label: "By deadline" }, { value: "meeting", label: "By meeting" }]} />

      {view === "deadline" ? (
        <>
          <SectionLabel className="mt-5">Yours</SectionLabel>
          <div>
            {mine.map((i) => <ItemRow key={i.id} item={i} />)}
            <form onSubmit={add} className="flex h-[58px] items-center gap-3.5 border-b border-line">
              <span className="grid size-7 place-items-center rounded-full border-2 border-dashed border-line-strong"><ZIcon name="plus-sm" className="size-3.5 text-ink-muted" /></span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add an item" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted" />
            </form>
          </div>
          <SectionLabel className="mt-6">Waiting on others</SectionLabel>
          {others.length === 0 && <p className="py-3 text-sm text-ink-muted">Nothing. Items you give to people in a meeting show up here.</p>}
          <div>{others.map((i) => <ItemRow key={i.id} item={i} />)}</div>
        </>
      ) : (
        groups.map((g) => (
          <div key={g.room}>
            <SectionLabel className="mt-5">{g.room ? <Link href={`/meetings/${g.room}`}>{g.title}</Link> : g.title}</SectionLabel>
            <div>{g.items.map((i) => <ItemRow key={i.id} item={i} />)}</div>
          </div>
        ))
      )}
      {!z.loading && z.items.length === 0 && view === "meeting" && <p className="py-6 text-sm text-ink-muted">No items yet.</p>}
    </div>
  );
}
