"use client";
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, Clock, Quote, Search as SearchIcon, SquareCheck, X } from "lucide-react";
import { GlassCard, PersonAvatar, SectionLabel } from "@/components/app/zora";
import { Chip } from "@/components/app/flow";
import { cn } from "@/lib/utils";
import { contactLine, first, fmtDate, fmtDay, fmtTime, nextStart, useZora } from "@/lib/zora";

/* Soft glass · Screens · Search (docs/figma-v2/home-search-people/2-2 … 2-4). */

type Kind = "all" | "meetings" | "people" | "items" | "said";
type Recent = { q: string; at: number };
const KEY = "zora-recent-search";
const readRecent = (): Recent[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]") as Recent[];
  } catch {
    return [];
  }
};
const ago = (t: number) => {
  const d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86400000);
  return d === 0 ? "Searched today" : d === 1 ? "Searched yesterday" : `Searched ${fmtDay(t).split(" ")[0]}`;
};
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The matching part of a line sits on a soft sunset highlight. */
function Hit({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const parts = text.split(new RegExp(`(${esc(q)})`, "ig"));
  return (
    <>
      {parts.map((p, i) => (p.toLowerCase() === q.toLowerCase() ? <b key={i} className="font-bold text-ink">{p}</b> : <React.Fragment key={i}>{p}</React.Fragment>))}
    </>
  );
}
const IconBox = ({ children }: { children: React.ReactNode }) => <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-accent-tint text-accent-text [&_svg]:size-[18px]">{children}</span>;

export default function SearchPage() {
  const z = useZora();
  const [q, setQ] = React.useState("");
  const [active, setActive] = React.useState(false);
  const [kind, setKind] = React.useState<Kind>("all");
  const [recent, setRecent] = React.useState<Recent[]>([]);
  const input = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    setRecent(readRecent());
    const fromUrl = new URLSearchParams(window.location.search).get("q");
    if (fromUrl) (setQ(fromUrl), setActive(true));
  }, []);
  const term = q.trim();
  const remember = (text: string) => {
    if (text.length < 2) return;
    const next = [{ q: text, at: Date.now() }, ...readRecent().filter((r) => r.q.toLowerCase() !== text.toLowerCase())].slice(0, 6);
    setRecent(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  };
  const has = (s: string | null | undefined) => !!s && s.toLowerCase().includes(term.toLowerCase());

  // People you meet most: by how many meetings you've invited them to.
  const most = z.contacts
    .map((c) => ({ c, n: z.meeting_invites.filter((i) => i.contact_id === c.id).length }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);

  const meetings = term
    ? z.meetings
        .filter((m) => !m.cancelled_at && (has(m.title) || m.agenda.some((a) => has(a.title)) || has(m.purpose)))
        .map((m) => {
          const at = nextStart(m) ?? (m.scheduled_for ? Date.parse(m.scheduled_for) : null);
          const topic = !has(m.title) ? m.agenda.find((a) => has(a.title))?.title : undefined;
          const group = m.group_id ? z.groups.find((g) => g.id === m.group_id)?.name : undefined;
          return { m, sub: [at ? `${fmtDate(at)} · ${fmtTime(at)}` : "Open link", topic ? `agenda: ${topic}` : group].filter(Boolean).join(" · ") };
        })
        .slice(0, 8)
    : [];
  const said = term ? z.meetings.flatMap((m) => m.decisions.filter(has).map((d) => ({ m, d }))).slice(0, 8) : [];
  const items = term ? z.items.filter((i) => has(i.title)).slice(0, 8) : [];
  const people = term ? z.contacts.filter((c) => has(c.name) || has(c.email) || has(c.phone)).slice(0, 8) : [];
  const total = meetings.length + said.length + items.length + people.length;
  const show = (k: Kind) => kind === "all" || kind === k;
  const card = "flex min-h-[62px] items-center gap-3 border-b border-line/70 px-4 py-2.5 last:border-b-0 active:bg-white/50";

  return (
    <div className="mx-auto max-w-[560px] lg:mx-0">
      {!active && <h1 className="text-[26px] leading-[32px] font-bold tracking-[-0.6px]">Search</h1>}
      <div className={cn("flex items-center gap-3", !active && "mt-4")}>
        <label className={cn("flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full px-4 transition-shadow", active ? "bg-white shadow-[0_0_0_2px_var(--brand),var(--shadow-card)]" : "glass")}>
          <SearchIcon className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onFocus={() => setActive(true)}
            onKeyDown={(e) => e.key === "Enter" && (remember(term), input.current?.blur())}
            enterKeyHint="search"
            placeholder={active ? "Search everything" : "Meetings, people, items"}
            aria-label="Search"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-muted"
          />
          {q && (
            <button aria-label="Clear" onClick={() => (setQ(""), input.current?.focus())} className="grid size-6 place-items-center rounded-full bg-line-strong text-white">
              <X className="size-3.5" strokeWidth={2.5} />
            </button>
          )}
        </label>
        {active && (
          <button onClick={() => (setActive(false), setQ(""), setKind("all"), input.current?.blur())} className="shrink-0 text-base font-semibold text-accent-text">
            Cancel
          </button>
        )}
      </div>

      {term && kind !== "all" && (
        <button onClick={() => setKind("all")} className="mt-3 flex items-center gap-1 px-1 text-[13px] font-medium text-accent-text">‹ All results</button>
      )}
      <AnimatePresence mode="wait" initial={false}>
        {!term ? (
          <motion.div key="idle" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="mt-5 space-y-5">
            {recent.length > 0 && (
              <section>
                <SectionLabel className="mb-2 px-0.5 text-sm font-medium">Recent</SectionLabel>
                <GlassCard className="overflow-hidden">
                  {recent.slice(0, 6).map((r) => (
                    <div key={r.q} className={card}>
                      <button onClick={() => (setQ(r.q), setActive(true))} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                        <IconBox><Clock strokeWidth={1.75} /></IconBox>
                        <span className="block truncate text-[15px]">{r.q}</span>
                      </button>
                      <button aria-label={`Remove ${r.q}`} onClick={() => { const n = recent.filter((x) => x.q !== r.q); setRecent(n); try { localStorage.setItem(KEY, JSON.stringify(n)); } catch {} }} className="text-ink-faint"><X className="size-4" /></button>
                    </div>
                  ))}
                </GlassCard>
              </section>
            )}
            {recent.length === 0 && <p className="px-1 text-[15px] text-ink-muted">Meetings, people, items and what was said.</p>}
          </motion.div>
        ) : (
          <motion.div key="results" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="mt-4 space-y-5">
            {show("meetings") && meetings.length > 0 && (
              <section>
                <SectionLabel className="mb-2 px-1 text-[13px] font-normal">Meetings</SectionLabel>
                <GlassCard className="overflow-hidden">
                  {(kind === "all" ? meetings.slice(0, 3) : meetings).map(({ m, sub }) => (
                    <Link key={m.room} href={`/meetings/${m.room}`} onClick={() => remember(term)} className={card}>
                      <IconBox><CalendarDays strokeWidth={1.75} /></IconBox>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] leading-[21px] font-medium"><Hit text={m.title} q={term} /></span>
                        <span className="block truncate text-[13px] text-ink-muted"><Hit text={sub} q={term} /></span>
                      </span>
                    </Link>
                  ))}
                  {kind === "all" && meetings.length > 3 && <button onClick={() => setKind("meetings")} className={cn(card, "w-full text-left text-[15px] text-accent-text")}>See all {meetings.length}</button>}
                </GlassCard>
              </section>
            )}
            {show("said") && said.length > 0 && (
              <section>
                <SectionLabel className="mb-2 px-1 text-[13px] font-normal">What was said</SectionLabel>
                <GlassCard className="overflow-hidden">
                  {(kind === "all" ? said.slice(0, 2) : said).map(({ m, d }, i) => (
                    <Link key={m.room + i} href={`/meetings/${m.room}`} onClick={() => remember(term)} className={card}>
                      <IconBox><Quote strokeWidth={1.75} /></IconBox>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] leading-[21px] font-medium">Decided in {m.title}</span>
                        <span className="block truncate text-[13px] text-ink-muted">“<Hit text={d} q={term} />”</span>
                      </span>
                    </Link>
                  ))}
                  {kind === "all" && said.length > 2 && <button onClick={() => setKind("said")} className={cn(card, "w-full text-left text-[15px] text-accent-text")}>See all {said.length}</button>}
                </GlassCard>
              </section>
            )}
            {show("people") && people.length > 0 && (
              <section>
                <SectionLabel className="mb-2 px-1 text-[13px] font-normal">People</SectionLabel>
                <GlassCard className="overflow-hidden">
                  {(kind === "all" ? people.slice(0, 3) : people).map((c) => (
                    <Link key={c.id} href={`/people/${c.id}`} onClick={() => remember(term)} className={card}>
                      <PersonAvatar name={c.name} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] leading-[21px] font-medium"><Hit text={c.name} q={term} /></span>
                        <span className="block truncate text-[13px] text-ink-muted">{contactLine(c) ?? "In your people"}</span>
                      </span>
                    </Link>
                  ))}
                  {kind === "all" && people.length > 3 && <button onClick={() => setKind("people")} className={cn(card, "w-full text-left text-[15px] text-accent-text")}>See all {people.length}</button>}
                </GlassCard>
              </section>
            )}
            {show("items") && items.length > 0 && (
              <section>
                <SectionLabel className="mb-2 px-1 text-[13px] font-normal">Items</SectionLabel>
                <GlassCard className="overflow-hidden">
                  {(kind === "all" ? items.slice(0, 3) : items).map((it) => (
                    <Link key={it.id} href={`/items/${it.id}`} onClick={() => remember(term)} className={card}>
                      <IconBox><SquareCheck strokeWidth={1.75} /></IconBox>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] leading-[21px] font-medium"><Hit text={it.title} q={term} /></span>
                        <span className="block truncate text-[13px] text-ink-muted">{it.assignee_name ? first(it.assignee_name) : "Yours"}{it.due_on ? ` · due ${fmtDay(it.due_on + "T12:00").split(" ")[0]}` : ""}</span>
                      </span>
                      {it.done_at ? <span className="rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">Done</span> : <span className="bg-attention rounded-full px-2.5 py-1 text-xs font-semibold text-white">Open</span>}
                    </Link>
                  ))}
                  {kind === "all" && items.length > 3 && <button onClick={() => setKind("items")} className={cn(card, "w-full text-left text-[15px] text-accent-text")}>See all {items.length}</button>}
                </GlassCard>
              </section>
            )}
            {(total === 0 || (kind !== "all" && { meetings, people, items, said }[kind].length === 0)) && <div className="mt-16 grid place-items-center text-center"><SearchIcon className="size-8 text-ink-faint" /><p className="mt-3 text-[15px] text-ink-muted">Nothing matches “{term}”.</p></div>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
