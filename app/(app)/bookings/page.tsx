"use client";
import * as React from "react";
import Link from "next/link";
import { type BookingStatus } from "@/lib/mock-data";
import { useBookings } from "@/lib/data";
import { formatMoney } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { PersonAvatar, SectionLabel } from "@/components/app/zora";
import { Chip, SearchField } from "@/components/app/flow";
import { Badge } from "@/components/ui/badge";
import { fmtDay, fmtTime } from "@/lib/zora";

const groups: Record<string, BookingStatus[]> = {
  upcoming: ["confirmed"],
  pending: ["pending_payment", "pending_approval"],
  past: ["completed", "no_show"],
  cancelled: ["cancelled"],
};
const LABEL: Record<string, string> = { upcoming: "Upcoming", pending: "Waiting", past: "Past", cancelled: "Cancelled" };
const TAG: Partial<Record<BookingStatus, { text: string; variant: "success" | "accent" | "secondary" }>> = {
  pending_payment: { text: "Not paid", variant: "accent" },
  pending_approval: { text: "Approve?", variant: "accent" },
  no_show: { text: "Missed", variant: "secondary" },
  completed: { text: "Done", variant: "success" },
  cancelled: { text: "Cancelled", variant: "secondary" },
};

/** Bookings: everyone who booked you through a booking link. Tap one to approve, cancel or open the call. */
export default function BookingsPage() {
  const [tab, setTab] = React.useState("upcoming");
  const [q, setQ] = React.useState("");
  // Opened from search with ?q=…: start filtered to that person.
  React.useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("q");
    if (fromUrl) setQ(fromUrl);
  }, []);
  const { rows, loading } = useBookings();
  const count = (k: string) => rows.filter((b) => groups[k].includes(b.status)).length;
  const filtered = rows
    .filter((b) => groups[tab].includes(b.status) && (b.name + " " + b.email).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (tab === "past" || tab === "cancelled" ? -1 : 1) * (Date.parse(a.start) - Date.parse(b.start)));

  function exportCsv() {
    const csv = [["Name", "Email", "Meeting", "When", "Status", "Amount"], ...rows.map((b) => [b.name, b.email, b.event, b.start, b.status, String(b.amount / 100)])].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "howfar-bookings.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <PageHeader title="Bookings" description={`${count("upcoming")} coming up${count("pending") ? ` · ${count("pending")} waiting on you` : ""}`} />
      <SearchField value={q} onChange={setQ} placeholder="Search by name" />
      <div className="-mx-6 mt-3 flex gap-2 overflow-x-auto px-6 scrollbar-none">
        {Object.keys(groups).map((k) => (
          <Chip key={k} selected={tab === k} onClick={() => setTab(k)}>
            {LABEL[k]}
            {count(k) > 0 ? ` · ${count(k)}` : ""}
          </Chip>
        ))}
      </div>

      <SectionLabel className="mt-5">{LABEL[tab]}</SectionLabel>
      <div>
        {filtered.map((b) => {
          const tag = TAG[b.status];
          return (
            <Link key={b.id} href={`/bookings/${b.id}`} className="flex items-center gap-3.5 border-b border-line py-3.5 last:border-b-0">
              <span className="w-[52px] shrink-0">
                <span className="block text-[13px] text-ink-muted">{fmtDay(b.start)}</span>
                <span className="block text-[15px] font-semibold tabular-nums">{fmtTime(b.start)}</span>
              </span>
              <PersonAvatar name={b.name} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-medium">{b.name}</span>
                <span className="mt-[3px] block truncate text-[13px] text-ink-muted">
                  {b.event}
                  {b.amount > 0 ? ` · ${formatMoney(b.amount)}` : ""}
                </span>
              </span>
              {tag && <Badge variant={tag.variant}>{tag.text}</Badge>}
            </Link>
          );
        })}
      </div>
      {!loading && filtered.length === 0 && <p className="py-6 text-sm text-ink-muted">{q ? "No one by that name here." : "Nothing here yet. Share your booking link and new bookings show up here."}</p>}

      {rows.length > 0 && (
        <button onClick={exportCsv} className="mt-5 h-12 w-full rounded-full border border-line-strong text-[15px] text-ink-muted lg:w-auto lg:px-6">
          Download as a spreadsheet
        </button>
      )}
    </div>
  );
}
