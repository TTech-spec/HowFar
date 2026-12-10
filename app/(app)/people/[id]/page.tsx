"use client";
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Users } from "lucide-react";
import { PersonAvatar } from "@/components/app/zora";
import { Sheet } from "@/components/app/meeting-views";
import { AddRow, ContactCard, cardCls, rowCls } from "@/components/app/contact-card";
import { addToGroup, contactLine, removeContact, useZora } from "@/lib/zora";

/* Flow 6 step 5: the contact card that opens wherever a person is tapped. */
export default function PersonPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const z = useZora();
  const [groupSheet, setGroupSheet] = React.useState(false);
  const c = z.contacts.find((x) => x.id === id);
  if (z.loading) return <div className="min-h-[60vh]" aria-busy />;
  if (!c) return <p className="mt-20 text-center text-[15px] text-ink-muted">This person isn’t in your People.</p>;

  const rooms = new Set(z.meeting_invites.filter((i) => i.contact_id === c.id || (!!c.email && i.email === c.email)).map((i) => i.room));
  const items = z.items.filter((i) => i.room && rooms.has(i.room) && !i.done_at).length;
  const groupIds = new Set(z.group_members.filter((m) => m.contact_id === c.id).map((m) => m.group_id));
  const groups = z.groups.filter((g) => groupIds.has(g.id));
  const others = z.groups.filter((g) => !groupIds.has(g.id));

  return (
    <ContactCard
      back={() => router.back()}
      avatar={<PersonAvatar name={c.name} size={72} />}
      title={c.name}
      sub={contactLine(c)}
      newMeetingHref={`/meet/new?with=${c.id}`}
      itemsHref={`/items?person=${c.id}`}
      itemCount={items}
      rooms={rooms}
      menu={[
        { label: "Remove from People", danger: true, on: () => confirm(`Remove ${c.name} from People?`) && removeContact(c.id).then(() => (toast("Removed"), router.replace("/people"))).catch((e) => toast.error((e as Error).message)) },
        { label: "Block", danger: true, on: () => { try { localStorage.setItem(`zora:blocked:${c.id}`, "1"); } catch {} toast(`${c.name} is blocked`); } },
      ]}
    >
      <p className="mt-5 mb-2 px-1 text-[13px] text-ink-muted">Groups</p>
      <div className={cardCls}>
        {groups.map((g) => (
          <Link key={g.id} href={`/groups/${g.id}`} className={rowCls}>
            <span className="grid size-10 place-items-center rounded-[14px] bg-accent-soft text-accent-text"><Users className="size-4" /></span>
            <span className="flex-1">{g.name}</span>
          </Link>
        ))}
        <AddRow label="Add to a group" onClick={() => setGroupSheet(true)} />
      </div>
      <Sheet open={groupSheet} onClose={() => setGroupSheet(false)} title="Add to a group">
        <div className="mt-2 divide-y divide-line">
          <Link href={`/groups/new?with=${c.id}`} className="flex min-h-[52px] items-center gap-3 text-[15px] text-accent-text"><Plus className="size-[18px]" /> New group</Link>
          {others.map((g) => (
            <button key={g.id} type="button" onClick={() => addToGroup(g.id, [c.id]).then(() => (toast.success(`Added to ${g.name}`), setGroupSheet(false))).catch((e) => toast.error((e as Error).message))} className="flex min-h-[52px] w-full items-center gap-3 text-left text-[15px]">
              <span className="grid size-10 place-items-center rounded-[14px] bg-accent-soft text-accent-text"><Users className="size-4" /></span>
              <span className="flex-1">{g.name}</span>
            </button>
          ))}
        </div>
      </Sheet>
    </ContactCard>
  );
}
