"use client";
import * as React from "react";
import { useFinish } from "@/lib/nav";
import { getSupabase } from "@/lib/supabase/client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { AvatarStack, PersonAvatar, SectionLabel } from "@/components/app/zora";
import { FlowScreen, FlowTitle, Primary, Secondary } from "@/components/app/flow";
import { CountUp, useGrow } from "@/components/app/fx";
import { contactLine, createMeeting, deleteGroup, fmtDay, fmtTime, isPast, nextStart, repeatLabel, useZora } from "@/lib/zora";

/** A group: who's in it, how the last meetings went, what's next, and Meet with everyone. */
export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const finish = useFinish();
  const z = useZora();
  const g = z.groups.find((x) => x.id === id);
  const growRef = useGrow<HTMLDivElement>([z.loading]);
  // Who really joined each past call (from the call's own attendance record).
  const [joined, setJoined] = React.useState<Record<string, string[]>>({});
  const [calling, setCalling] = React.useState(false);
  const pastRooms = z.meetings.filter((m) => m.group_id === id && !m.cancelled_at && isPast(m)).map((m) => m.room).join(",");
  React.useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || z.demo || !pastRooms) return;
    let alive = true;
    supabase.from("attendance").select("room, display_name, status").in("room", pastRooms.split(",")).then(({ data }) => {
      if (!alive || !data) return;
      const by: Record<string, string[]> = {};
      for (const r of data as { room: string; display_name: string; status: string }[]) if (r.status !== "absent") (by[r.room] ??= []).push(r.display_name.toLowerCase());
      setJoined(by);
    });
    return () => {
      alive = false;
    };
  }, [pastRooms, z.demo]);
  if (z.loading) return <div className="min-h-[60vh]" aria-busy />;
  if (!g) return <FlowScreen backTo="/groups"><FlowTitle>Group not found</FlowTitle></FlowScreen>;

  const members = z.group_members.filter((m) => m.group_id === g.id).map((m) => z.contacts.find((c) => c.id === m.contact_id)).filter((c) => !!c);
  const meetings = z.meetings.filter((m) => m.group_id === g.id && !m.cancelled_at);
  const series = meetings.find((m) => m.repeats !== "never");
  const upcoming = meetings.filter((m) => !isPast(m)).sort((a, b) => (nextStart(a) ?? 0) - (nextStart(b) ?? 0));
  const past = meetings.filter((m) => isPast(m)).sort((a, b) => Date.parse(a.scheduled_for ?? a.created_at) - Date.parse(b.scheduled_for ?? b.created_at)).slice(-4);
  const inv = (room: string) => z.meeting_invites.filter((i) => i.room === room);
  /** Start a call with the whole group right now: everyone's phone rings as soon as you're in. */
  async function callNow() {
    setCalling(true);
    try {
      const m = await createMeeting({ title: `${g!.name} call`, when: new Date(), duration: 30, groupId: g!.id, invitees: members.map((c) => ({ contact_id: c!.id, name: c!.name, email: c!.email })) });
      const noEmail = members.filter((c) => !c!.email).length;
      if (noEmail > 0) toast(`${noEmail} ${noEmail === 1 ? "person has" : "people have"} no email`, { description: "They can’t be rung. Share the call link with them instead." });
      router.push(`/room/${m.room}`);
    } catch (e) {
      toast.error("Couldn’t start the call", { description: (e as Error).message });
      setCalling(false);
    }
  }
  const firstName = (n: string) => n.toLowerCase().split(" ")[0];
  /** Did this person come? The call record when there is one, otherwise their answer to the invite. */
  const came = (room: string, c: { id: string; name: string }) => (joined[room] ? joined[room].some((n) => n === c.name.toLowerCase() || firstName(n) === firstName(c.name)) : inv(room).some((i) => i.contact_id === c.id && i.status === "accepted"));
  const count = (room: string) => (joined[room] ? Math.min(members.length, Math.max(members.filter((c) => came(room, c!)).length, joined[room].length - 1)) : inv(room).filter((i) => i.status === "accepted").length);
  const last = upcoming[0] ?? past[past.length - 1];
  const lastIn = last ? count(last.room) : 0;
  const bars = (past.length ? past : upcoming.slice(0, 1)).map((m) => ({ label: new Date(m.scheduled_for ?? m.created_at).getDate(), n: count(m.room) }));
  const max = Math.max(1, ...bars.map((b) => b.n));
  // People who came to none of the recent meetings (or, before the first one, haven't accepted).
  const recent = past.length ? past : meetings;
  const quiet = members.filter((c) => recent.length > 0 && !recent.some((m) => came(m.room, c!)));

  return (
    <FlowScreen backTo="/groups" right={<button aria-label="Delete group" onClick={() => confirm(`Delete ${g.name}? The people stay in People.`) && deleteGroup(g.id).then(() => finish("/groups")).catch((e) => toast.error((e as Error).message))}><Trash2 className="size-5 text-ink" strokeWidth={1.75} /></button>} footer={
      <div className="flex flex-col gap-2">
        <Primary disabled={calling || members.length === 0} onClick={callNow}>{calling ? "Calling…" : "Call everyone now"}</Primary>
        <Secondary onClick={() => router.push(`/meet/new?group=${g.id}`)}>Plan a meeting</Secondary>
      </div>
    }>
      <p className="text-sm text-ink-muted">{members.length} {members.length === 1 ? "person" : "people"}{series ? ` · ${repeatLabel(series)}, ${fmtTime(series.scheduled_for!)}` : ""}</p>
      <h1 className="mt-1 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{g.name}</h1>

      <div ref={growRef} className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-surface p-4">
          <p className="text-[13px] text-ink-muted">{upcoming[0] ? "Coming next time" : "Came last time"}</p>
          <p className="mt-2 font-display text-[22px] font-bold tracking-[-0.4px]"><CountUp value={lastIn} duration={0.8} /> of {members.length}</p>
          <div className="mt-3 flex h-12 items-end gap-1.5">
            {bars.map((b, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <span data-bar className={i === bars.length - 1 ? "w-full rounded-[6px] bg-brand" : "w-full rounded-[6px] bg-accent-tint"} style={{ height: `${Math.max(12, (b.n / max) * 100)}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-1.5">{bars.map((b, i) => <span key={i} className="flex-1 text-center text-[11px] text-ink-muted">{b.label}</span>)}</div>
        </div>
        <Link href="/giving" className="flex flex-col rounded-lg bg-surface p-4">
          <p className="text-[13px] text-ink-muted">Giving and payments</p>
          <p className="mt-auto font-display text-[22px] font-bold tracking-[-0.4px]">Open</p>
          <p className="text-[13px] text-ink-muted">See what came in</p>
        </Link>
      </div>

      {quiet.length > 0 && (
        <>
          <SectionLabel className="mt-5">Needs a check-in</SectionLabel>
          {quiet.slice(0, 3).map((c) => (
            <Link key={c!.id} href={`/people/${c!.id}`} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
              <PersonAvatar name={c!.name} size={40} />
              <span className="min-w-0 flex-1"><span className="block truncate text-base font-medium">{c!.name}</span><span className="block text-[13px] text-ink-muted">{past.length ? `Missed the last ${past.length === 1 ? "meeting" : past.length}` : "Hasn’t accepted yet"}</span></span>
              <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-text">Check in</span>
            </Link>
          ))}
        </>
      )}

      {upcoming.length > 0 && (
        <>
          <SectionLabel className="mt-5">Next</SectionLabel>
          {upcoming.slice(0, 2).map((m) => (
            <Link key={m.room} href={`/meetings/${m.room}`} className="flex items-center gap-3.5 border-b border-line py-3.5 last:border-b-0">
              <span className="w-[52px] shrink-0 text-[13px] text-ink-muted">{fmtDay(nextStart(m) ?? m.created_at)}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-base font-medium">{m.title}</span><span className="mt-[3px] block text-[13px] text-ink-muted">{m.scheduled_for ? fmtTime(nextStart(m)!) : "Open link"} · {inv(m.room).filter((i) => i.status === "accepted").length} of {inv(m.room).length} accepted</span></span>
              <AvatarStack names={inv(m.room).map((i) => i.name)} size={26} max={3} />
            </Link>
          ))}
        </>
      )}

      <SectionLabel className="mt-5">In this group</SectionLabel>
      {members.map((c) => (
        <Link key={c!.id} href={`/people/${c!.id}`} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
          <PersonAvatar name={c!.name} size={36} />
          <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{c!.name}</span>
          <span className="truncate text-[13px] text-ink-muted">{contactLine(c!) ?? ""}</span>
        </Link>
      ))}
    </FlowScreen>
  );
}
