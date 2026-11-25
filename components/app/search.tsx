"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck2, CheckSquare, FileText, Layers, Link2, Search, User, Users, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useBookings, useEventTypes } from "@/lib/data";
import { contactLine, fmtDayTime, nextStart, useZora } from "@/lib/zora";
import { cn } from "@/lib/utils";

type Result = { id: string; group: string; title: string; sub?: string; href: string; icon: React.ComponentType<{ className?: string }> };

const pages: Result[] = [
  ["Meetings", "/dashboard"],
  ["Items", "/items"],
  ["People", "/people"],
  ["Groups", "/groups"],
  ["New meeting", "/meet/new"],
  ["Ask someone to meet", "/meet/ask"],
  ["Booking links", "/event-types"],
  ["Calendar", "/calendar"],
  ["Bookings", "/bookings"],
  ["Who came", "/attendance"],
  ["Availability", "/availability"],
  ["Messages", "/messages"],
  ["Notifications", "/notifications"],
  ["You", "/settings"],
].map(([title, href]) => ({ id: `page-${href}`, group: "Pages", title, href, icon: FileText }));

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Searches people, groups, meetings, items, bookings, booking links and pages. */
/** Search has no button of its own now: it opens from You, or with Ctrl/⌘ K. */
export function SearchHost() {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("howfar:search", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("howfar:search", onOpen);
    };
  }, []);
  return open ? <SearchDialog onClose={() => setOpen(false)} /> : null;
}

export function SearchButton() {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Search"
        className="grid size-10 place-items-center rounded-full text-ink transition-colors hover:bg-surface"
      >
        <Search className="size-5" />
      </button>
      {open && <SearchDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [active, setActive] = React.useState(0);
  const { rows: bookings } = useBookings();
  const { rows: events } = useEventTypes();
  const z = useZora();
  const fmt = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

  const results = React.useMemo(() => {
    const t = norm(q.trim());
    const all: Result[] = [];
    // People you know first, then anyone who booked you and isn't in People yet.
    const seen = new Set<string>();
    for (const c of z.contacts) {
      if (c.email) seen.add(c.email.toLowerCase());
      all.push({ id: `c-${c.id}`, group: "People", title: c.name, sub: contactLine(c) ?? undefined, href: `/people/${c.id}`, icon: User });
    }
    for (const b of [...bookings].sort((a, c) => Date.parse(c.start) - Date.parse(a.start))) {
      const key = b.email.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      all.push({ id: `person-${key}`, group: "People", title: b.name, sub: b.email, href: `/bookings?q=${encodeURIComponent(b.email)}`, icon: User });
    }
    for (const g of z.groups) all.push({ id: `g-${g.id}`, group: "Groups", title: g.name, sub: `${z.group_members.filter((m) => m.group_id === g.id).length} people`, href: `/groups/${g.id}`, icon: Users });
    for (const m of z.meetings.filter((x) => !x.booking_id)) {
      const start = nextStart(m);
      const who = z.meeting_invites.filter((i) => i.room === m.room).map((i) => i.name).join(", ");
      all.push({ id: `m-${m.room}`, group: "Meetings", title: m.title, sub: [m.cancelled_at ? "Cancelled" : start ? fmtDayTime(start) : m.scheduled_for ? fmtDayTime(m.scheduled_for) : "Open link", who].filter(Boolean).join(" · "), href: `/meetings/${m.room}`, icon: Link2 });
    }
    for (const it of z.items) all.push({ id: `i-${it.id}`, group: "Items", title: it.title, sub: [it.done_at ? "Done" : it.assignee_name ? `Waiting on ${it.assignee_name}` : "Yours", it.meeting_title].filter(Boolean).join(" · "), href: "/items", icon: CheckSquare });
    for (const b of bookings) all.push({ id: `b-${b.id}`, group: "Bookings", title: `${b.event} · ${b.name}`, sub: `${fmt(b.start)}${b.status === "cancelled" ? " · cancelled" : ""}`, href: `/bookings/${b.id}`, icon: CalendarCheck2 });
    for (const e of events) all.push({ id: `e-${e.id}`, group: "Booking links", title: e.title, sub: `${e.duration} min`, href: `/event-types`, icon: Layers });
    all.push(...pages);
    if (!t) return [...pages.slice(0, 4), ...all.filter((r) => r.group === "Meetings").slice(0, 3)];
    return all
      .map((r) => {
        const hay = norm(`${r.title} ${r.sub ?? ""}`);
        const score = norm(r.title).startsWith(t) ? 0 : hay.split(/\s|·|@/).some((w) => w.startsWith(t)) ? 1 : hay.includes(t) ? 2 : -1;
        return { r, score };
      })
      .filter((x) => x.score >= 0)
      .sort((a, b) => a.score - b.score)
      .slice(0, 30)
      .map((x) => x.r);
  }, [q, bookings, z, events]);

  React.useEffect(() => setActive(0), [q]);
  const go = (r: Result) => {
    onClose();
    router.push(r.href);
  };
  const groups = Array.from(new Set(results.map((r) => r.group)));
  const ordered = groups.flatMap((g) => results.filter((r) => r.group === g)); // same order as on screen
  let i = -1;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent showClose={false} className="mx-2 mb-2 w-auto gap-3 rounded-[34px] bg-background p-5 sm:mx-0 sm:mb-0 sm:w-full sm:max-w-xl">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <div className="flex h-12 items-center gap-2.5 rounded-full bg-surface px-4">
          <Search className="size-[18px] shrink-0 text-ink-muted" strokeWidth={1.75} />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") (e.preventDefault(), setActive((a) => Math.min(a + 1, ordered.length - 1)));
              if (e.key === "ArrowUp") (e.preventDefault(), setActive((a) => Math.max(a - 1, 0)));
              if (e.key === "Enter" && ordered[active]) go(ordered[active]);
            }}
            placeholder="Search people, meetings, items…"
            aria-label="Search"
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted"
          />
          <button onClick={onClose} aria-label="Close search" className="grid size-8 place-items-center rounded-full text-ink-muted">
            <X className="size-4" />
          </button>
        </div>
        <div className="max-h-[56vh] overflow-y-auto" role="listbox" aria-label="Results">
          {results.length === 0 && <p className="py-6 text-sm text-ink-muted">Nothing matches “{q}”.</p>}
          {groups.map((g) => (
            <div key={g} className="pb-1">
              <p className="pt-2 pb-1 text-[13px] font-semibold text-ink-muted">{q ? g : g === "Pages" ? "Go to" : "Meetings"}</p>
              {results
                .filter((r) => r.group === g)
                .map((r) => {
                  i++;
                  const idx = i;
                  return (
                    <button
                      key={r.id}
                      role="option"
                      aria-selected={idx === active}
                      onMouseEnter={() => setActive(idx)}
                      onClick={() => go(r)}
                      className={cn("flex w-full items-center gap-3 rounded-sm border-b border-line px-2 py-3 text-left last:border-b-0", idx === active && "bg-surface")}
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-sunk">
                        <r.icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-medium">{r.title}</span>
                        {r.sub && <span className="block truncate text-[13px] text-ink-muted">{r.sub}</span>}
                      </span>
                      
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
