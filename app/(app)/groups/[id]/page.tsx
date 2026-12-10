"use client";
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Search, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { PersonAvatar } from "@/components/app/zora";
import { Sheet } from "@/components/app/meeting-views";
import { AddRow, ContactCard, cardCls, rowCls } from "@/components/app/contact-card";
import { addToGroup, contactLine, deleteGroup, removeFromGroup, renameGroup, useZora } from "@/lib/zora";

/* Flow 6 step 11: a group's page mirrors a person's page. */
export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const z = useZora();
  const [addOpen, setAddOpen] = React.useState(false);
  const [renaming, setRenaming] = React.useState(false);
  const [name, setName] = React.useState("");
  const [showAll, setShowAll] = React.useState(false);
  const [picked, setPicked] = React.useState<string[]>([]);
  const [q, setQ] = React.useState("");
  const g = z.groups.find((x) => x.id === id);
  if (z.loading) return <div className="min-h-[60vh]" aria-busy />;
  if (!g) return <p className="mt-20 text-center text-[15px] text-ink-muted">This group has gone.</p>;

  const members = z.group_members.filter((m) => m.group_id === g.id);
  const people = members.map((m) => ({ m, c: z.contacts.find((c) => c.id === m.contact_id) })).filter((x) => x.c).sort((a, b) => a.c!.name.localeCompare(b.c!.name));
  const rooms = new Set(z.meetings.filter((m) => m.group_id === g.id).map((m) => m.room));
  const items = z.items.filter((i) => i.room && rooms.has(i.room) && !i.done_at).length;
  const shown = showAll ? people : people.slice(0, 6);
  const outside = z.contacts.filter((c) => !members.some((m) => m.contact_id === c.id) && (!q.trim() || [c.name, c.email].some((v) => v?.toLowerCase().includes(q.trim().toLowerCase())))).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <ContactCard
      back={() => router.back()}
      avatar={<span className="grid size-[72px] place-items-center rounded-[22px] bg-accent-soft text-accent-text"><Users className="size-8" /></span>}
      title={g.name}
      sub={`${people.length} ${people.length === 1 ? "person" : "people"}`}
      newMeetingHref={`/meet/new?group=${g.id}`}
      itemsHref={`/items?group=${g.id}`}
      itemCount={items}
      rooms={rooms}
      menu={[
        { label: "Rename", on: () => (setName(g.name), setRenaming(true)) },
        { label: "Delete group", danger: true, on: () => confirm(`Delete ${g.name}? The people stay in People.`) && deleteGroup(g.id).then(() => router.replace("/people?tab=groups")).catch((e) => toast.error((e as Error).message)) },
      ]}
    >
      <p className="mt-5 mb-2 px-1 text-[13px] text-ink-muted">People</p>
      <div className={cardCls}>
        {shown.map(({ m, c }) => (
          <div key={m.id} className={rowCls}>
            <Link href={`/people/${c!.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <PersonAvatar name={c!.name} size={40} />
              <span className="min-w-0 flex-1"><span className="block truncate">{c!.name}</span><span className="block truncate text-[13px] text-ink-muted">{contactLine(c!) ?? ""}</span></span>
            </Link>
            <button type="button" aria-label={`Remove ${c!.name} from the group`} onClick={() => removeFromGroup(m.id).catch((e) => toast.error((e as Error).message))} className="text-ink-faint"><X className="size-4" /></button>
          </div>
        ))}
        {people.length > 6 && !showAll && <button type="button" onClick={() => setShowAll(true)} className={cn(rowCls, "text-accent-text")}>See all {people.length}</button>}
        <AddRow label="Add people" onClick={() => (setPicked([]), setQ(""), setAddOpen(true))} />
      </div>

      <Sheet open={renaming} onClose={() => setRenaming(false)} title="Rename">
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} aria-label="Group name" className="mt-3 h-12 w-full rounded-[16px] bg-[#f3f2f8] px-4 text-[15px] outline-none" />
        <button type="button" disabled={!name.trim()} onClick={() => renameGroup(g.id, name).then(() => setRenaming(false)).catch((e) => toast.error((e as Error).message))} className="mt-4 h-[50px] w-full rounded-full bg-brand text-[15px] font-semibold text-white">Save</button>
      </Sheet>
      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="Add people">
        <div className="mt-3 flex items-center gap-2 rounded-full bg-[#f3f2f8] px-4">
          <Search className="size-4 text-ink-faint" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your people" className="h-11 flex-1 bg-transparent text-[15px] outline-none" />
        </div>
        <div className="mt-2 max-h-[50vh] overflow-y-auto">
          {outside.map((c) => {
            const on = picked.includes(c.id);
            return (
              <button key={c.id} type="button" onClick={() => setPicked((p) => (on ? p.filter((x) => x !== c.id) : [...p, c.id]))} className="flex min-h-[56px] w-full items-center gap-3 text-left">
                <PersonAvatar name={c.name} size={40} />
                <span className="min-w-0 flex-1"><span className="block truncate text-[15px]">{c.name}</span><span className="block truncate text-[13px] text-ink-muted">{contactLine(c) ?? ""}</span></span>
                <span className={cn("grid size-[22px] place-items-center rounded-full border", on ? "border-brand bg-brand text-white" : "border-line-strong")}>{on && <Check className="size-3.5" />}</span>
              </button>
            );
          })}
        </div>
        <button type="button" disabled={!picked.length} onClick={() => addToGroup(g.id, picked).then(() => setAddOpen(false)).catch((e) => toast.error((e as Error).message))} className={cn("mt-3 h-[50px] w-full rounded-full text-[15px] font-semibold", picked.length ? "bg-brand text-white" : "bg-[#eceaf2] text-ink-faint")}>
          {picked.length ? `Add ${picked.length}` : "Add"}
        </button>
      </Sheet>
    </ContactCard>
  );
}
