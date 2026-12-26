"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpDown, Check, Plus, Search, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet } from "@/components/app/meeting-views";
import { HeaderAvatar } from "@/components/app/header-avatar";
import { AvatarStack, GlassCard, PersonAvatar, SectionLabel, Segmented } from "@/components/app/zora";
import { SearchField } from "@/components/app/flow";
import { type Contact, addToGroup, updateContact, answerContact, contactLine, ensureContact, first, fmtDay, isPast, nextStart, repeatLabel, useZora } from "@/lib/zora";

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
  const [sort, setSort] = React.useState<"name" | "last" | "next">("name");
  const [sortOpen, setSortOpen] = React.useState(false);
  const [selecting, setSelecting] = React.useState(false);
  const [chosen, setChosen] = React.useState<string[]>([]);
  const [groupSheet, setGroupSheet] = React.useState(false);
  const [addOpen, setAddOpen] = React.useState(false);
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
  const sorted = rows.filter((r) => match(r.c)).sort((a, b) =>
    sort === "last" ? (b.last?.at ?? 0) - (a.last?.at ?? 0) : sort === "next" ? (a.next?.at ?? Infinity) - (b.next?.at ?? Infinity) : a.c.name.localeCompare(b.c.name)
  );
  const lettered: [string, typeof sorted][] =
    sort === "name"
      ? Object.entries(sorted.reduce<Record<string, typeof sorted>>((g, r) => ((g[(r.c.name[0] ?? "#").toUpperCase()] ??= []).push(r), g), {}))
      : sorted.length ? [[sort === "last" ? "Last met" : "Next meeting", sorted]] : [];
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
        <h1 className="min-w-0 flex-1 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">People</h1>
        {tab === "people" && (
          <>
            <button aria-label="Sort" onClick={() => setSortOpen(true)} className="glass grid size-10 place-items-center rounded-full"><ArrowUpDown className="size-[18px]" /></button>
            <button aria-label="Add to People" onClick={() => setAddOpen(true)} className="glass grid size-10 place-items-center rounded-full"><Plus className="size-[18px]" /></button>
          </>
        )}
        <HeaderAvatar className="lg:hidden" />
      </div>
      <Segmented className="mt-4" value={tab} onChange={setTab} options={[{ value: "people", label: "People" }, { value: "groups", label: "Groups" }]} />

      {tab === "people" ? (
        <div className="mt-4 space-y-5">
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

          <div className="flex items-center gap-2 rounded-full bg-white/60 px-4">
            <Search className="size-4 text-ink-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your people" aria-label="Search your people" className="h-11 flex-1 bg-transparent text-[15px] outline-none" />
          </div>
          {z.contacts.length > 0 && (
            <div className="flex items-center px-1 text-[13px] text-ink-muted">
              <span className="flex-1">{selecting ? `${chosen.length} selected` : `${z.contacts.length} ${z.contacts.length === 1 ? "person" : "people"}`}</span>
              {selecting ? (
                <button onClick={() => (setSelecting(false), setChosen([]))} className="font-medium text-accent-text">Cancel</button>
              ) : (
                <button onClick={() => setSelecting(true)} className="font-medium text-accent-text">Select</button>
              )}
            </div>
          )}
          {lettered.map(([letter, list]) => (
            <section key={letter}>
              <p className="mb-2 px-1 text-[13px] text-ink-muted">{letter}</p>
              <GlassCard className="overflow-hidden px-4">
                {list.map((r) =>
                  selecting ? (
                    <button key={r.c.id} onClick={() => setChosen((x) => (x.includes(r.c.id) ? x.filter((y) => y !== r.c.id) : [...x, r.c.id]))} className="flex min-h-[60px] w-full items-center gap-3 border-b border-line/70 text-left last:border-b-0">
                      <PersonAvatar name={r.c.name} size={40} />
                      <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{r.c.name}</span><span className="block truncate text-[13px] text-ink-muted">{contactLine(r.c) ?? ""}</span></span>
                      <span className={cn("grid size-[22px] place-items-center rounded-full border", chosen.includes(r.c.id) ? "border-brand bg-brand text-white" : "border-line-strong")}>{chosen.includes(r.c.id) && <Check className="size-3.5" />}</span>
                    </button>
                  ) : (
                    <Link key={r.c.id} href={`/people/${r.c.id}`} className="flex min-h-[60px] items-center gap-3 border-b border-line/70 last:border-b-0">
                      <PersonAvatar name={r.c.name} size={40} />
                      <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{r.c.name}</span><span className="block truncate text-[13px] text-ink-muted">{r.c.status === "pending" ? "Waiting for them to accept" : contactLine(r.c) ?? ""}</span></span>
                    </Link>
                  )
                )}
              </GlassCard>
            </section>
          ))}
          {!z.loading && z.contacts.length === 0 && (
            <GlassCard className="flex flex-col items-center px-5 py-7 text-center">
              <p className="text-[15px] font-semibold">No one yet</p>
              <button onClick={() => setAddOpen(true)} className="mt-2 text-[15px] font-medium text-accent-text">Add to People</button>
            </GlassCard>
          )}
          {selecting && chosen.length > 0 && (
            <div className="callbar-stick-tabs sticky bottom-[calc(max(env(safe-area-inset-bottom),1rem)+84px)] z-20">
              <button onClick={() => setGroupSheet(true)} className="h-[50px] w-full rounded-full bg-brand text-[15px] font-semibold text-white shadow-[var(--shadow-fab)]">Add to a group</button>
            </div>
          )}
          <Sheet open={sortOpen} onClose={() => setSortOpen(false)} title="Sort by">
            <div className="mt-2 divide-y divide-line">
              {(([["name", "Name"], ["last", "Last met"], ["next", "Next meeting"]]) as const).map(([v, l]) => (
                <button key={v} onClick={() => (setSort(v), setSortOpen(false))} className="flex min-h-[52px] w-full items-center text-left text-[15px]">
                  <span className="flex-1">{l}</span>
                  {sort === v && <Check className="size-[18px] text-brand" />}
                </button>
              ))}
            </div>
          </Sheet>
          <Sheet open={groupSheet} onClose={() => setGroupSheet(false)} title="Add to a group">
            <div className="mt-2 divide-y divide-line">
              <Link href={`/groups/new?with=${chosen.join(",")}`} className="flex min-h-[52px] items-center gap-3 text-[15px] text-accent-text"><Plus className="size-[18px]" /> New group</Link>
              {z.groups.map((g) => (
                <button key={g.id} onClick={() => addToGroup(g.id, chosen).then(() => (toast.success(`Added to ${g.name}`), setGroupSheet(false), setSelecting(false), setChosen([]))).catch((e) => toast.error((e as Error).message))} className="flex min-h-[52px] w-full items-center gap-3 text-left text-[15px]">
                  <span className="grid size-10 place-items-center rounded-[14px] bg-accent-soft text-accent-text"><Users className="size-4" /></span>
                  <span className="flex-1">{g.name}</span>
                </button>
              ))}
            </div>
          </Sheet>
          <AddPersonSheet open={addOpen} onClose={() => setAddOpen(false)} />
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

/** Flow 6 step 9: email or @tag identifies the person; name and phone are kept. Adding tells them nothing. */
function AddPersonSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [id, setId] = React.useState("");
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { if (open) { setId(""); setName(""); setPhone(""); } }, [open]);
  const ok = /^\S+@\S+\.\S+$/.test(id.trim()) || /^@[a-z0-9-]{3,30}$/i.test(id.trim());
  async function add() {
    setBusy(true);
    try {
      const c = await ensureContact(id);
      const patch: { name?: string; phone?: string } = {};
      if (name.trim()) patch.name = name.trim();
      if (phone.trim()) patch.phone = phone.trim();
      if (Object.keys(patch).length) await updateContact(c.id, patch);
      toast.success(`${name.trim() || c.name} added`);
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(false);
  }
  const field = "h-12 w-full rounded-[16px] bg-[#f3f2f8] px-4 text-[15px] outline-none placeholder:text-ink-faint";
  return (
    <Sheet open={open} onClose={onClose} title="Add to People">
      <div className="mt-3 grid gap-2">
        <input autoFocus value={id} onChange={(e) => setId(e.target.value)} placeholder="Email or @tag *" aria-label="Email or @tag" className={field} />
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" aria-label="Name" className={field} />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" placeholder="Phone number" aria-label="Phone number" className={field} />
      </div>
      <button disabled={!ok || busy} onClick={add} className={cn("mt-4 h-[50px] w-full rounded-full text-[15px] font-semibold", ok ? "bg-brand text-white" : "bg-[#eceaf2] text-ink-faint")}>{busy ? "Adding…" : "Add"}</button>
    </Sheet>
  );
}
