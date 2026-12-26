"use client";
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bell, Calendar, Check, ChevronLeft, GripVertical, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet } from "@/components/app/meeting-views";
import { DuePicker } from "@/components/app/due-picker";
import { deleteItem, fmtDate, toggleItem, updateItem, useZora } from "@/lib/zora";

/* Flow 7 steps 8–13: an item is a screen. Steps and notes are kept on this device until the server fields exist. */

type Step = { id: string; text: string; done: boolean };
const load = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? d; } catch { return d; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const card = "glass rounded-[22px] px-4";
const row = "flex min-h-[52px] w-full items-center gap-3 text-left text-[15px]";

export default function ItemPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const z = useZora();
  const item = z.items.find((i) => i.id === id);
  const meeting = item?.room ? z.meetings.find((m) => m.room === item.room) : undefined;

  const [steps, setSteps] = React.useState<Step[]>([]);
  const [notes, setNotes] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [editing, setEditing] = React.useState<string | null>(null);
  const [moving, setMoving] = React.useState(false);
  const [stepMenu, setStepMenu] = React.useState<string | null>(null);
  const [dueOpen, setDueOpen] = React.useState(false);
  const [menu, setMenu] = React.useState(false);
  const drag = React.useRef<number | null>(null);

  React.useEffect(() => {
    setSteps(load(`zora:item-steps:${id}`, []));
    setNotes(load(`zora:item-notes:${id}`, ""));
  }, [id]);
  const put = (s: Step[]) => (setSteps(s), save(`zora:item-steps:${id}`, s));

  if (!item) return <p className="mt-20 text-center text-[15px] text-ink-muted">{z.loading ? "" : "This item has gone."}</p>;
  const late = !item.done_at && !!item.due_on && item.due_on < new Date().toISOString().slice(0, 10);

  function addStep() {
    if (!draft.trim()) return setAdding(false);
    put([...steps, { id: crypto.randomUUID(), text: draft.trim(), done: false }]);
    setDraft(""); // the next one opens straight away
  }

  return (
    <div className="mx-auto max-w-[520px] pb-32">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Back" onClick={() => router.back()} className="glass grid size-10 place-items-center rounded-full"><ChevronLeft className="size-5" /></button>
        <button type="button" aria-label="More" onClick={() => setMenu(true)} className="glass grid size-10 place-items-center rounded-full"><MoreHorizontal className="size-5" /></button>
      </div>
      <h1 className={cn("mt-5 text-[26px] leading-[32px] font-bold tracking-[-0.6px]", item.done_at && "text-ink-muted line-through")}>{item.title}</h1>

      <div className={cn(card, "mt-4 divide-y divide-line")}>
        <button type="button" onClick={() => setDueOpen(true)} className={row}>
          <Calendar className="size-[18px] text-accent-text" />
          <span className="flex-1">Due</span>
          <span className={cn("text-[13px]", late ? "text-[#cc353b]" : item.due_on ? "text-accent-text" : "text-ink-muted")}>{item.due_on ? fmtDate(item.due_on + "T12:00") : "Add a date"}</span>
        </button>
        {item.remind_on && (
          <div className={row}>
            <Bell className="size-[18px] text-accent-text" />
            <span className="flex-1">Reminder</span>
            <span className="text-[13px] text-accent-text">{fmtDate(item.remind_on + "T12:00")}</span>
          </div>
        )}
      </div>

      {item.room && (
        <Link href={`/meetings/${item.room}?tab=recap`} className={cn(card, "mt-3 block py-3")}>
          <span className="block text-[15px] font-medium">{item.meeting_title ?? meeting?.title ?? "Meeting"}</span>
          {meeting?.scheduled_for && <span className="block text-[13px] text-ink-muted">{fmtDate(meeting.scheduled_for)}</span>}
          {meeting?.decisions?.[0] && <span className="mt-2 block text-[15px] leading-[21px] text-ink-muted">“{meeting.decisions[0]}”</span>}
        </Link>
      )}

      <div className="mt-5 mb-2 flex items-center px-1">
        <p className="flex-1 text-[13px] text-ink-muted">Steps</p>
        {moving && <button type="button" onClick={() => setMoving(false)} className="text-[13px] font-medium text-accent-text">Done</button>}
      </div>
      <div className={cn(card, "divide-y divide-line")}>
        {steps.map((s, i) => (
          <div
            key={s.id}
            className={row}
            draggable={moving}
            onDragStart={() => (drag.current = i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (drag.current === null || drag.current === i) return;
              const n = [...steps];
              const [x] = n.splice(drag.current, 1);
              n.splice(i, 0, x);
              put(n);
              drag.current = null;
            }}
          >
            {moving ? (
              <GripVertical className="size-[18px] text-ink-faint" />
            ) : (
              <button type="button" aria-label={s.done ? "Mark step not done" : "Mark step done"} onClick={() => put(steps.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))} className={cn("grid size-[20px] place-items-center rounded-[6px] border-2", s.done ? "border-brand bg-brand text-white" : "border-line-strong")}>
                {s.done && <Check className="size-3" strokeWidth={3} />}
              </button>
            )}
            {editing === s.id ? (
              <input autoFocus defaultValue={s.text} onBlur={(e) => (put(steps.map((x) => (x.id === s.id ? { ...x, text: e.target.value.trim() || x.text } : x))), setEditing(null))} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} className="flex-1 bg-transparent outline-none" />
            ) : (
              <span className={cn("flex-1", s.done && "text-ink-muted line-through")}>{s.text}</span>
            )}
            {!moving && <button type="button" aria-label="Step options" onClick={() => setStepMenu(s.id)} className="text-ink-faint"><MoreHorizontal className="size-[18px]" /></button>}
          </div>
        ))}
        {adding ? (
          <form className={row} onSubmit={(e) => (e.preventDefault(), addStep())}>
            <Plus className="size-[18px] text-accent-text" />
            <input autoFocus enterKeyHint="done" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={addStep} placeholder="A step" className="flex-1 bg-transparent outline-none" />
          </form>
        ) : (
          !moving && <button type="button" onClick={() => setAdding(true)} className={cn(row, "text-accent-text")}><Plus className="size-[18px]" /> Add a step</button>
        )}
      </div>

      <p className="mt-5 mb-2 px-1 text-[13px] text-ink-muted">Notes</p>
      <div className={cn(card, "py-3")}>
        <textarea value={notes} onChange={(e) => (setNotes(e.target.value), save(`zora:item-notes:${id}`, e.target.value))} rows={4} placeholder="Add notes" aria-label="Notes" className="w-full resize-none bg-transparent text-[15px] leading-[21px] outline-none placeholder:text-ink-faint" />
      </div>

      <div className="fab-lift fixed inset-x-0 bottom-0 z-20 px-6 pt-3 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
        <button type="button" onClick={() => toggleItem(item).catch((e) => toast.error((e as Error).message))} className="mx-auto block h-[50px] w-full max-w-[472px] rounded-full bg-brand text-[15px] font-semibold text-white shadow-[var(--shadow-fab)]">
          {item.done_at ? "Reopen" : "Mark done"}
        </button>
      </div>

      <Sheet open={dueOpen} onClose={() => setDueOpen(false)} title="Due date">
        <DuePicker value={item.due_on} onPick={(d) => (updateItem(item.id, { due_on: d }).catch((e) => toast.error((e as Error).message)), setDueOpen(false))} />
      </Sheet>
      <Sheet open={!!stepMenu} onClose={() => setStepMenu(null)} title="Step">
        <div className="mt-2 divide-y divide-line">
          <button type="button" onClick={() => (setEditing(stepMenu), setStepMenu(null))} className={row}>Edit</button>
          <button type="button" onClick={() => (setMoving(true), setStepMenu(null))} className={row}>Move</button>
          <button type="button" onClick={() => (put(steps.filter((x) => x.id !== stepMenu)), setStepMenu(null))} className={cn(row, "text-[#cc353b]")}>Delete</button>
        </div>
      </Sheet>
      <Sheet open={menu} onClose={() => setMenu(false)} title="Item">
        <button type="button" onClick={() => deleteItem(item.id).then(() => (toast("Item deleted"), router.back())).catch((e) => toast.error((e as Error).message))} className={cn(row, "mt-2 text-[#cc353b]")}>
          <Trash2 className="size-[18px]" /> Delete item
        </button>
      </Sheet>
    </div>
  );
}
