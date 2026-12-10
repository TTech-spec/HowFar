"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowUpDown, Calendar, Check, ChevronDown, ChevronRight, ListChecks, Plus, Search, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet } from "@/components/app/meeting-views";
import { DuePicker } from "@/components/app/due-picker";
import { type Item, addItem, deleteItem, fmtDate, toggleItem, useZora } from "@/lib/zora";

/* Flow 7 (6 Dec handover): one list, a sort button, groups that fold, swipe to reveal delete. */

type Sort = "due" | "added" | "meeting" | "type";
const SORTS: { value: Sort; label: string }[] = [
  { value: "due", label: "Due date" },
  { value: "added", label: "Date added" },
  { value: "meeting", label: "Meeting" },
  { value: "type", label: "Item type" },
];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todayIso = () => iso(new Date());
const plusDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const isQuestion = (i: Item) => i.title.trim().endsWith("?");
const FOLD_KEY = "zora:items-folded";

function dueText(i: Item) {
  if (!i.due_on) return null;
  if (i.due_on === todayIso()) return "Today";
  if (i.due_on === plusDays(1)) return "Tomorrow";
  return fmtDate(i.due_on + "T12:00");
}

function groupsFor(items: Item[], sort: Sort): { key: string; title: string; href?: string; items: Item[] }[] {
  const open = items.filter((i) => !i.done_at);
  if (sort === "due") {
    const t = todayIso();
    const week = plusDays(6);
    const by = (f: (i: Item) => boolean) => open.filter(f).sort((a, b) => (a.due_on ?? "").localeCompare(b.due_on ?? ""));
    return [
      { key: "late", title: "Late", items: by((i) => !!i.due_on && i.due_on < t) },
      { key: "week", title: "This week", items: by((i) => !!i.due_on && i.due_on >= t && i.due_on <= week) },
      { key: "later", title: "Later", items: by((i) => !!i.due_on && i.due_on > week) },
      { key: "none", title: "No date", items: open.filter((i) => !i.due_on) },
    ];
  }
  if (sort === "added") return [{ key: "added", title: "Newest first", items: [...open].sort((a, b) => b.created_at.localeCompare(a.created_at)) }];
  if (sort === "type")
    return [
      { key: "todo", title: "To-dos", items: open.filter((i) => !isQuestion(i)) },
      { key: "question", title: "Open questions", items: open.filter(isQuestion) },
    ];
  const rooms = Array.from(new Set(open.map((i) => i.room ?? "")));
  return rooms.map((room) => ({ key: `m-${room}`, title: open.find((i) => (i.room ?? "") === room)?.meeting_title ?? "Added by you", href: room ? `/meetings/${room}?tab=recap` : undefined, items: open.filter((i) => (i.room ?? "") === room) }));
}

/** A row: square tick, name, meeting on the second line. Swipe left to reveal the bin; nothing deletes until it is tapped. */
function Row({ item, sort }: { item: Item; sort: Sort }) {
  const router = useRouter();
  const [dx, setDx] = React.useState(0);
  const start = React.useRef<number | null>(null);
  const open = dx <= -60;
  const due = dueText(item);
  const late = !item.done_at && !!item.due_on && item.due_on < todayIso();
  const second = [sort !== "meeting" ? item.meeting_title : null, sort !== "due" || late ? due : null].filter(Boolean).join(" · ");
  return (
    <div className="relative overflow-hidden border-b border-line/70 last:border-b-0">
      {dx < 0 && <button type="button" aria-label={`Delete ${item.title}`} onClick={() => deleteItem(item.id).then(() => toast("Item deleted")).catch((e) => toast.error((e as Error).message))} className="absolute inset-y-0 right-0 grid w-[72px] place-items-center bg-danger text-white">
        <Trash2 className="size-5" />
      </button>}
      <div
        className="relative flex min-h-[56px] items-center gap-3 bg-[#fcfbff] py-3 transition-transform"
        style={{ transform: `translateX(${open ? -72 : Math.min(0, dx)}px)` }}
        onTouchStart={(e) => (start.current = e.touches[0].clientX)}
        onTouchMove={(e) => start.current !== null && setDx(Math.max(-90, e.touches[0].clientX - start.current + (open ? -72 : 0)))}
        onTouchEnd={() => { start.current = null; setDx((d) => (d < -40 ? -72 : 0)); }}
      >
        <button type="button" aria-label={item.done_at ? "Mark not done" : "Mark done"} onClick={() => toggleItem(item).catch((e) => toast.error((e as Error).message))} className={cn("grid size-[22px] shrink-0 place-items-center rounded-[6px] border-2", item.done_at ? "border-brand bg-brand text-white" : isQuestion(item) ? "border-dashed border-line-strong" : "border-line-strong")}>
          {item.done_at && <Check className="size-3.5" strokeWidth={3} />}
        </button>
        <button type="button" onClick={() => (open ? setDx(0) : router.push(`/items/${item.id}`))} className="min-w-0 flex-1 text-left">
          <span className={cn("block text-[15px] leading-[21px]", item.done_at && "text-ink-muted line-through")}>{item.title}</span>
          {second && <span className={cn("block truncate text-[13px]", late ? "text-[#cc353b]" : "text-ink-muted")}>{second}</span>}
        </button>
      </div>
    </div>
  );
}

export default function ItemsPage() {
  const z = useZora();
  const [sort, setSort] = React.useState<Sort>("due");
  const [sortOpen, setSortOpen] = React.useState(false);
  const [addOpen, setAddOpen] = React.useState(false);
  const [folded, setFolded] = React.useState<string[]>(["done"]);
  React.useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(FOLD_KEY) ?? "null");
      if (Array.isArray(v)) setFolded(v);
    } catch {}
  }, []);
  const fold = (k: string) =>
    setFolded((f) => {
      const n = f.includes(k) ? f.filter((x) => x !== k) : [...f, k];
      try { localStorage.setItem(FOLD_KEY, JSON.stringify(n)); } catch {}
      return n;
    });

  // Flow 6 step 6: opened from a person or a group, the list is narrowed to their meetings.
  const [scope, setScope] = React.useState<{ kind: "person" | "group"; id: string } | null>(null);
  React.useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const p = sp.get("person");
    const g = sp.get("group");
    if (p) setScope({ kind: "person", id: p });
    else if (g) setScope({ kind: "group", id: g });
  }, []);
  const scopeRooms = React.useMemo(() => {
    if (!scope) return null;
    if (scope.kind === "group") return new Set(z.meetings.filter((m) => m.group_id === scope.id).map((m) => m.room));
    const c = z.contacts.find((x) => x.id === scope.id);
    return new Set(z.meeting_invites.filter((i) => i.contact_id === scope.id || (!!c?.email && i.email === c.email)).map((i) => i.room));
  }, [scope, z.meetings, z.contacts, z.meeting_invites]);
  const scopeName = scope ? (scope.kind === "group" ? z.groups.find((g) => g.id === scope.id)?.name : z.contacts.find((c) => c.id === scope.id)?.name) : null;
  const mine = z.items.filter((i) => !i.assignee_name && (!scopeRooms || (!!i.room && scopeRooms.has(i.room))));
  const groups = groupsFor(mine, sort).filter((g) => g.items.length);
  const done = mine.filter((i) => i.done_at).sort((a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? ""));
  const empty = !z.loading && mine.length === 0;

  const head = (k: string, title: React.ReactNode, n: number) => (
    <button type="button" onClick={() => fold(k)} className="mt-5 mb-2 flex w-full items-center gap-1.5 px-1 text-left text-[13px] text-ink-muted">
      <ChevronDown className={cn("size-4 transition-transform", folded.includes(k) && "-rotate-90")} />
      <span className="flex-1">{title}</span>
      <span className="tabular-nums">{n}</span>
    </button>
  );

  return (
    <div className="mx-auto max-w-2xl pb-28">
      <div className="flex items-center gap-3">
        <h1 className="min-w-0 flex-1 truncate text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{scopeName ? `Items · ${scopeName}` : "Items"}</h1>
        {!empty && (
          <button type="button" aria-label="Sort" onClick={() => setSortOpen(true)} className="glass grid size-10 place-items-center rounded-full">
            <ArrowUpDown className="size-[18px]" />
          </button>
        )}
      </div>

      {empty ? (
        <div className="mt-24 grid place-items-center text-center">
          <span className="grid size-14 place-items-center rounded-[18px] bg-accent-soft text-accent-text"><ListChecks className="size-6" /></span>
          <p className="mt-4 text-[15px] text-ink-muted">What you take on in meetings lands here.</p>
          <button type="button" onClick={() => setAddOpen(true)} className="mt-2 text-[15px] font-medium text-accent-text">Add your own</button>
        </div>
      ) : (
        <>
          {groups.map((g) => (
            <section key={g.key}>
              {head(g.key, g.href ? <Link href={g.href} onClick={(e) => e.stopPropagation()} className="hover:text-ink">{g.title}</Link> : g.title, g.items.length)}
              {!folded.includes(g.key) && <div className="glass rounded-[22px] px-4">{g.items.map((i) => <Row key={i.id} item={i} sort={sort} />)}</div>}
            </section>
          ))}
          {done.length > 0 && (
            <section>
              {head("done", "Done", done.length)}
              {!folded.includes("done") && <div className="glass rounded-[22px] px-4">{done.map((i) => <Row key={i.id} item={i} sort={sort} />)}</div>}
            </section>
          )}
        </>
      )}

      <button type="button" aria-label="Add an item" onClick={() => setAddOpen(true)} className="fab-lift fixed right-6 bottom-[calc(max(env(safe-area-inset-bottom),1rem)+84px)] z-30 grid size-14 place-items-center rounded-full bg-brand text-white shadow-[var(--shadow-fab)] lg:bottom-10">
        <Plus className="size-6" />
      </button>

      <Sheet open={sortOpen} onClose={() => setSortOpen(false)} title="Sort by">
        <div className="mt-2 divide-y divide-line">
          {SORTS.map((s) => (
            <button key={s.value} type="button" onClick={() => (setSort(s.value), setSortOpen(false))} className="flex min-h-[52px] w-full items-center text-left text-[15px]">
              <span className="flex-1">{s.label}</span>
              {sort === s.value && <Check className="size-[18px] text-brand" />}
            </button>
          ))}
        </div>
      </Sheet>
      <AddItemSheet open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
}

/** Flow 7 steps 14–17: what it is, a due date, a meeting, and Add. */
function AddItemSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const z = useZora();
  const [title, setTitle] = React.useState("");
  const [due, setDue] = React.useState<string | null>(null);
  const [room, setRoom] = React.useState<string | null>(null);
  const [view, setView] = React.useState<"main" | "due" | "meeting">("main");
  const [q, setQ] = React.useState("");
  React.useEffect(() => { if (open) { setTitle(""); setDue(null); setRoom(null); setView("main"); setQ(""); } }, [open]);
  const meeting = room ? z.meetings.find((m) => m.room === room) : undefined;
  const meetings = z.meetings
    .filter((m) => !m.cancelled_at && m.scheduled_for && Math.abs(Date.parse(m.scheduled_for) - Date.now()) < 30 * 86400000)
    .filter((m) => !q.trim() || m.title.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => Math.abs(Date.parse(a.scheduled_for!) - Date.now()) - Math.abs(Date.parse(b.scheduled_for!) - Date.now()))
    .slice(0, 8);
  async function add() {
    if (!title.trim()) return;
    try {
      await addItem({ title, due, room, meetingTitle: meeting?.title ?? null });
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  const row = "flex min-h-[52px] w-full items-center gap-3 text-left text-[15px]";
  return (
    <Sheet open={open} onClose={onClose} title={view === "due" ? "Due date" : view === "meeting" ? "Link to a meeting" : "Add an item"}>
      {view === "main" && (
        <>
          <textarea autoFocus value={title} onChange={(e) => setTitle(e.target.value)} rows={2} placeholder="What is it?" aria-label="What is it" className="mt-3 w-full resize-none rounded-[16px] bg-[#f3f2f8] px-4 py-3 text-[15px] outline-none placeholder:text-ink-faint" />
          <div className="mt-2 divide-y divide-line">
            <div className={row}>
              <Calendar className="size-[18px] text-accent-text" />
              <button type="button" onClick={() => setView("due")} className={cn("flex-1 text-left", !due && "text-accent-text")}>{due ? `Due ${fmtDate(due + "T12:00")}` : "Add a due date"}</button>
              {due && <button type="button" aria-label="Clear due date" onClick={() => setDue(null)} className="text-ink-faint"><X className="size-4" /></button>}
            </div>
            <div className={row}>
              <ListChecks className="size-[18px] text-accent-text" />
              <button type="button" onClick={() => setView("meeting")} className={cn("flex-1 truncate text-left", !meeting && "text-accent-text")}>{meeting ? meeting.title : "Link to a meeting"}</button>
              {meeting && <button type="button" aria-label="Clear meeting" onClick={() => setRoom(null)} className="text-ink-faint"><X className="size-4" /></button>}
            </div>
          </div>
          <button type="button" disabled={!title.trim()} onClick={add} className={cn("mt-4 h-[50px] w-full rounded-full text-[15px] font-semibold", title.trim() ? "bg-brand text-white" : "bg-[#eceaf2] text-ink-faint")}>Add</button>
        </>
      )}
      {view === "due" && <DuePicker value={due} onPick={(d) => (setDue(d), setView("main"))} />}
      {view === "meeting" && (
        <>
          <div className="mt-3 flex items-center gap-2 rounded-full bg-[#f3f2f8] px-4">
            <Search className="size-4 text-ink-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search meetings" className="h-11 flex-1 bg-transparent text-[15px] outline-none" />
          </div>
          <div className="mt-2 divide-y divide-line">
            {meetings.map((m) => (
              <button key={m.room} type="button" onClick={() => (setRoom(m.room), setView("main"))} className={row}>
                <span className="min-w-0 flex-1"><span className="block truncate">{m.title}</span><span className="text-[13px] text-ink-muted">{fmtDate(m.scheduled_for!)}</span></span>
                {room === m.room && <Check className="size-[18px] text-brand" />}
              </button>
            ))}
            {!meetings.length && <p className="py-4 text-[13px] text-ink-muted">No meetings found.</p>}
          </div>
        </>
      )}
    </Sheet>
  );
}
