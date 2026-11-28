"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { Plus, Users } from "lucide-react";
import { HeaderAvatar } from "@/components/app/header-avatar";
import { AvatarStack, GlassCard, PersonAvatar, SectionLabel, Segmented } from "@/components/app/zora";
import { SearchField } from "@/components/app/flow";
import { type Contact, answerContact, contactLine, ensureContact, first, fmtDay, isPast, nextStart, repeatLabel, useZora } from "@/lib/zora";

/* Soft glass · Screens · People (docs/figma-v2/home-search-people/2-5-people.png). */

const DAY = 86400000;
/** "today" · "tomorrow" · "Fri" */
const near = (t: number, now: number) => {
  const d = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
  return d === 0 ? "today" : d === 1 ? "tomorrow" : d === -1 ? "yesterday" : fmtDay(t).split(" ")[0];
};
/** "Last met 2 weeks ago" · "Last met in October" */
const lastMet = (t: number, now: number) => {
  const days = Math.max(0, Math.round((now - t) / DAY));
  if (days <= 1) return days === 0 ? "Met today" : "Met yesterday";
  if (days < 7) return `Last met ${days} days ago`;
  if (days < 28) return `Last met ${Math.round(days / 7)} ${Math.round(days / 7) === 1 ? "week" : "weeks"} ago`;
  return `Last met in ${new Date(t).toLocaleDateString(undefined, { month: "long" })}`;
};

export default function PeoplePage() {
  const z = useZora();
  const [tab, setTab] = React.useState<"people" | "groups">("people");
  const [q, setQ] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [now, setNow] = React.useState<number | null>(null);
  React.useEffect(() => {
    setNow(Date.now());
    if (new URLSearchParams(window.location.search).get("tab") === "groups") setTab("groups");
  }, []);
  if (now === null) return <div className="min-h-[60vh]" aria-busy />;

  // For each person: the meeting that is next with them, or the last one you had.
  const info = (c: Contact) => {
    const rooms = new Set(z.meeting_invites.filter((i) => i.contact_id === c.id || (!!c.email && i.email === c.email)).map((i) => i.room));
    const ms = z.meetings.filter((m) => rooms.has(m.room) && !m.cancelled_at);
    const next = ms.filter((m) => !isPast(m, now)).map((m) => ({ m, at: nextStart(m, now) })).filter((x) => x.at !== null).sort((a, b) => a.at! - b.at!)[0];
    const last = ms.filter((m) => isPast(m, now)).map((m) => ({ m, at: Date.parse(m.scheduled_for ?? m.created_at) })).sort((a, b) => b.at - a.at)[0];
    return { next, last };
  };
  const rows = z.contacts.map((c) => ({ c, ...info(c) }));
  const recent = rows
    .filter((r) => (r.next && r.next.at! - now < 7 * DAY) || (r.last && now - r.last.at < 3 * DAY))
    .sort((a, b) => (a.next?.at ?? now + 9 * DAY) - (b.next?.at ?? now + 9 * DAY))
    .slice(0, 5);
  const recentIds = new Set(recent.map((r) => r.c.id));
  const match = (c: Contact) => !q || [c.name, c.email, c.phone].some((v) => v?.toLowerCase().includes(q.toLowerCase().replace(/^@/, "")));
  const everyone = rows.filter((r) => !recentIds.has(r.c.id) && match(r.c)).sort((a, b) => (b.last?.at ?? 0) - (a.last?.at ?? 0) || a.c.name.localeCompare(b.c.name));
  const shownRecent = recent.filter((r) => match(r.c));
  const canAdd = q.trim().length > 1 && shownRecent.length + everyone.length === 0;

  const add = () => ensureContact(q).then(() => (setQ(""), setAdding(false))).catch((e) => toast.error((e as Error).message));
  const answer = (r: Contact, accept: boolean) => {
    setBusy(r.id);
    answerContact(r.id, accept)
      .then(() => toast.success(accept ? `You and ${first(r.owner_name ?? "they")} are connected` : "Request declined"))
      .catch((e) => toast.error((e as Error).message))
      .finally(() => setBusy(null));
  };

  const person = (r: (typeof rows)[number]) => {
    const sub =
      r.c.status === "pending" ? "Asked. Waiting for them to accept"
      : r.c.status === "declined" ? "Declined your request"
      : r.next ? `${r.next.m.title} · ${near(r.next.at!, now)}`
      : r.last ? (now - r.last.at < 3 * DAY ? `${r.last.m.title} · ${near(r.last.at, now)}` : lastMet(r.last.at, now))
      : contactLine(r.c) ?? "Not met yet";
    return (
      <Link key={r.c.id} href={`/people/${r.c.id}`} className="flex min-h-[65px] items-center gap-3 border-b border-line/70 px-4 py-2.5 last:border-b-0 active:bg-white/50">
        <PersonAvatar name={r.c.name} size={40} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] leading-[22px] font-semibold">{r.c.name}</span>
          <span className="block truncate text-sm text-ink-muted">{sub}</span>
        </span>
        {r.c.status === "accepted" && <span className="shrink-0 rounded-full bg-success-soft px-2 py-1 text-xs font-semibold text-success">Accepted</span>}
      </Link>
    );
  };

  return (
    <div className="mx-auto max-w-[560px] lg:mx-0">
      <div className="flex items-center gap-2.5">
        <h1 className="min-w-0 flex-1 text-[32px] leading-[35px] font-bold tracking-[-1px]">People</h1>
        <button aria-label={tab === "people" ? "Add someone" : "New group"} onClick={() => (tab === "people" ? setAdding((a) => !a) : (window.location.href = "/groups/new"))} className="grid size-11 place-items-center rounded-full bg-accent-tint text-accent-text transition-transform active:scale-90">
          <Plus className="size-5" strokeWidth={2} />
        </button>
        <HeaderAvatar className="lg:hidden" />
      </div>
      <Segmented className="mt-4" value={tab} onChange={setTab} options={[{ value: "people", label: "People" }, { value: "groups", label: "Groups" }]} />

      {tab === "people" ? (
        <div className="mt-4 space-y-5">
          <AnimatePresence initial={false}>
            {(adding || q) && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <SearchField value={q} onChange={setQ} placeholder="Name, @username, email or phone" onEnter={() => canAdd && add()} />
                {canAdd && (
                  <button onClick={add} className="mt-2 flex h-12 w-full items-center gap-2.5 rounded-full bg-accent-soft px-4 text-left text-[15px] font-semibold text-accent-text">
                    <Plus className="size-[18px]" /> Add “{q.trim()}”
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Attention: someone wants to add you */}
          <AnimatePresence initial={false}>
            {z.contact_requests.map((r) => (
              <motion.div key={r.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -24 }} className="bg-attention flex items-center gap-3 rounded-[22px] py-2.5 pr-3 pl-3.5 text-white shadow-[var(--shadow-attention)]">
                <PersonAvatar name={r.owner_name ?? "Someone"} size={34} className="ring-2 ring-white/70" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold">{first(r.owner_name ?? "Someone")} wants to add you</span>
                  <button disabled={busy === r.id} onClick={() => answer(r, false)} className="text-sm text-white/85 underline-offset-2 hover:underline">Not now</button>
                </span>
                <button disabled={busy === r.id} onClick={() => answer(r, true)} className="grid h-9 shrink-0 place-items-center rounded-full bg-white px-3.5 text-sm font-semibold text-attention-text">Accept</button>
              </motion.div>
            ))}
          </AnimatePresence>

          {shownRecent.length > 0 && (
            <section>
              <SectionLabel className="mb-2 px-0.5 text-sm font-medium">Met recently</SectionLabel>
              <GlassCard className="overflow-hidden">{shownRecent.map(person)}</GlassCard>
            </section>
          )}
          {everyone.length > 0 && (
            <section>
              <SectionLabel className="mb-2 px-0.5 text-sm font-medium">Everyone · {z.contacts.length}</SectionLabel>
              <GlassCard className="overflow-hidden">{everyone.map(person)}</GlassCard>
            </section>
          )}
          {!z.loading && z.contacts.length === 0 && (
            <GlassCard className="flex flex-col items-center px-5 py-7 text-center">
              <p className="text-base font-semibold">No one yet</p>
              <p className="mt-1.5 text-sm text-ink-muted">People you meet show up here.</p>
              <button onClick={() => setAdding(true)} className="mt-4 grid h-10 place-items-center rounded-full bg-accent-soft px-4 text-[15px] font-semibold text-accent-text">Add someone</button>
            </GlassCard>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {z.groups.length > 0 && (
            <GlassCard className="overflow-hidden">
              {z.groups.map((g) => {
                const members = z.group_members.filter((m) => m.group_id === g.id).map((m) => z.contacts.find((c) => c.id === m.contact_id)?.name).filter(Boolean) as string[];
                const series = z.meetings.find((m) => m.group_id === g.id && m.repeats !== "never" && !m.cancelled_at);
                return (
                  <Link key={g.id} href={`/groups/${g.id}`} className="flex min-h-[65px] items-center gap-3 border-b border-line/70 px-4 py-2.5 last:border-b-0 active:bg-white/50">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-tint text-accent-text"><Users className="size-[18px]" strokeWidth={1.75} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[17px] leading-[22px] font-semibold">{g.name}</span>
                      <span className="block truncate text-sm text-ink-muted">{members.length} {members.length === 1 ? "person" : "people"}{series ? ` · ${repeatLabel(series)}` : ""}</span>
                    </span>
                    <AvatarStack names={members} size={26} max={3} ring />
                  </Link>
                );
              })}
            </GlassCard>
          )}
          <Link href="/groups/new" className="flex h-[52px] items-center justify-center gap-2 rounded-full bg-accent-soft text-base font-semibold text-accent-text transition-transform active:scale-[0.98]">
            <Plus className="size-5" /> New group
          </Link>
          <p className="px-0.5 text-sm leading-snug text-ink-muted">Groups are private lists only you see. People in a group just get your invites.</p>
        </div>
      )}
    </div>
  );
}
