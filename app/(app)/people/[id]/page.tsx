"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AvatarStack, PersonAvatar, SectionLabel } from "@/components/app/zora";
import { FlowScreen, FlowTitle, Primary, Secondary } from "@/components/app/flow";
import { type Meeting, contactLine, first, fmtDay, fmtTime, isPast, nextStart, useZora } from "@/lib/zora";

/** A person: how often you've met, what's next together, and Ask to meet. */
export default function PersonPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const z = useZora();
  const c = z.contacts.find((x) => x.id === id);
  if (z.loading) return <div className="min-h-[60vh]" aria-busy />;
  if (!c) return <FlowScreen backTo="/people"><FlowTitle>Person not found</FlowTitle></FlowScreen>;

  const theirs = z.meeting_invites.filter((i) => i.contact_id === c.id);
  const meetings = z.meetings.filter((m) => !m.cancelled_at && theirs.some((i) => i.room === m.room));
  const upcoming = meetings.filter((m) => !isPast(m)).sort((a, b) => (nextStart(a) ?? 0) - (nextStart(b) ?? 0));
  const past = meetings.filter((m) => isPast(m)).sort((a, b) => Date.parse(b.scheduled_for ?? b.created_at) - Date.parse(a.scheduled_for ?? a.created_at));
  const came = past.filter((m) => theirs.find((i) => i.room === m.room)?.status === "accepted").length;

  const row = (m: Meeting, sub: string) => (
    <Link key={m.room} href={`/meetings/${m.room}`} className="flex items-center gap-3.5 border-b border-line py-3.5 last:border-b-0">
      <span className="w-[52px] shrink-0 text-[13px] text-ink-muted">{m.scheduled_for ? fmtDay(nextStart(m) ?? m.scheduled_for) : "Anytime"}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium">{m.title}</span>
        <span className="mt-[3px] block truncate text-[13px] text-ink-muted">{sub}</span>
      </span>
      <AvatarStack names={z.meeting_invites.filter((i) => i.room === m.room).map((i) => i.name)} size={26} max={3} />
    </Link>
  );

  return (
    <FlowScreen backTo="/people" footer={
      <>
        <Primary onClick={() => router.push(`/meet/ask?with=${c.id}`)}>Ask {first(c.name)} to meet</Primary>
        <Secondary onClick={() => router.push(`/meet/new?with=${c.id}`)}>Set a time yourself</Secondary>
      </>
    }>
      <PersonAvatar name={c.name} size={72} />
      <p className="mt-3.5 text-sm text-ink-muted">{contactLine(c) ?? "No contact details yet"}</p>
      <h1 className="mt-1 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{c.name}</h1>
      {c.status && (
        <span className={c.status === "accepted" ? "mt-2 inline-block rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success" : "mt-2 inline-block rounded-full bg-surface-sunk px-2.5 py-1 text-xs font-semibold text-ink-muted"}>
          {c.status === "accepted" ? "Accepted your request" : c.status === "pending" ? "Waiting for them to accept" : "Declined your request"}
        </span>
      )}
      <p className="mt-1 text-sm text-ink-muted">{past.length ? `Came to ${came} of ${past.length} ${past.length === 1 ? "meeting" : "meetings"} with you` : "You haven’t met yet"}</p>

      {upcoming.length > 0 && <><SectionLabel className="mt-5">Next together</SectionLabel><div>{upcoming.map((m) => row(m, `${m.scheduled_for ? fmtTime(nextStart(m)!) : "Open link"} · ${theirs.find((i) => i.room === m.room)?.status === "accepted" ? "accepted" : "no reply yet"}`))}</div></>}
      {past.length > 0 && <><SectionLabel className="mt-5">Past together</SectionLabel><div>{past.map((m) => { const n = z.items.filter((i) => i.room === m.room).length; return row(m, `${m.duration_min} min${n ? ` · ${n} ${n === 1 ? "item" : "items"}` : ""}`); })}</div></>}
    </FlowScreen>
  );
}
