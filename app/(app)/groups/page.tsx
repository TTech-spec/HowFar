"use client";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { AvatarStack, ZIcon } from "@/components/app/zora";
import { repeatLabel, useZora } from "@/lib/zora";

/** Groups: private lists only you see. People in a group just get your invites. */
export default function GroupsPage() {
  const z = useZora();
  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <PageHeader title="Groups" description="Private lists only you see" />
      <div>
        {z.groups.map((g) => {
          const members = z.group_members.filter((m) => m.group_id === g.id).map((m) => z.contacts.find((c) => c.id === m.contact_id)?.name).filter(Boolean) as string[];
          const series = z.meetings.find((m) => m.group_id === g.id && m.repeats !== "never" && !m.cancelled_at);
          return (
            <Link key={g.id} href={`/groups/${g.id}`} className="flex items-center gap-3.5 border-b border-line py-3.5">
              <span className="grid size-11 place-items-center rounded-sm bg-surface text-brand"><ZIcon name="tab-groups" className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-medium">{g.name}</span>
                <span className="block truncate text-[13px] text-ink-muted">{members.length} {members.length === 1 ? "person" : "people"}{series ? ` · ${repeatLabel(series)}` : ""}</span>
              </span>
              <AvatarStack names={members} size={26} max={3} />
            </Link>
          );
        })}
      </div>
      <Link href="/groups/new" className="mt-4 flex h-14 items-center justify-center gap-2 rounded-lg border border-line-strong text-[15px] text-ink-muted">
        <ZIcon name="plus-sm" className="size-[18px]" /> New group
      </Link>
      <p className="mt-3 text-[13px] leading-snug text-ink-muted">People in a group don’t see the list or each other. They just get your invites.</p>
    </div>
  );
}
