"use client";
import * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useBack } from "@/lib/nav";
import { useZora, fmtDay, fmtTime } from "@/lib/zora";
import { useBookings, useEventTypes } from "@/lib/data";
import { typeColour } from "@/lib/booking-colour";
import { PersonAvatar, ZIcon } from "@/components/app/zora";
import { cardCls } from "@/components/app/contact-card";

type Req = { key: string; href: string; lead: string; under: string; at: number; tile: { kind: "booking"; color: string } | { kind: "person"; name: string } };

/**
 * Flow 8 step 8: every request in one place. When the time is set (an invite, a booking) the meeting's name
 * leads; when you still pick the time (an ask to meet) the person leads, with what it's about underneath.
 * A booking is a square tile tinted in its type's colour; people are round initials.
 */
export default function RequestsPage() {
  const back = useBack("/dashboard");
  const z = useZora();
  const { rows: bookings } = useBookings();
  const { rows: types } = useEventTypes();
  const me = z.me;
  const [now] = React.useState(() => Date.now());

  const list: Req[] = [
    ...bookings.filter((b) => b.status === "pending_approval" && Date.parse(b.start) > now).map((b) => ({
      key: b.id, href: `/bookings/${b.id}`, lead: b.event, under: `${b.name} · ${fmtDay(b.start)}, ${fmtTime(b.start)}`, at: Date.parse(b.start),
      tile: { kind: "booking" as const, color: typeColour(types, b.event) },
    })),
    ...z.meeting_invites.filter((i) => i.status === "pending" && i.owner_id !== me?.id).map((i) => {
      const m = z.meetings.find((x) => x.room === i.room);
      return { key: i.id, href: `/meetings/${i.room}`, lead: m?.title ?? "A meeting", under: m?.scheduled_for ? `${fmtDay(m.scheduled_for)}, ${fmtTime(m.scheduled_for)}` : "Invite", at: m?.scheduled_for ? Date.parse(m.scheduled_for) : now, tile: { kind: "person" as const, name: m?.title ?? i.name } };
    }),
    ...z.meet_requests.filter((r) => r.status === "pending" && r.from_id !== me?.id).map((r) => ({
      key: r.id, href: `/requests/${r.id}`, lead: r.from_name, under: r.about || "Wants to find a time", at: Date.parse(r.created_at), tile: { kind: "person" as const, name: r.from_name },
    })),
    ...z.meeting_invites.filter((i) => i.suggested_for && i.owner_id === me?.id).map((i) => ({
      key: `s-${i.id}`, href: `/meetings/${i.room}`, lead: i.name, under: `Suggested ${fmtDay(i.suggested_for!)}, ${fmtTime(i.suggested_for!)}`, at: Date.parse(i.suggested_for!), tile: { kind: "person" as const, name: i.name },
    })),
    ...z.contact_requests.map((r) => ({ key: r.id, href: "/people", lead: r.owner_name ?? "Someone", under: "Wants to add you", at: now, tile: { kind: "person" as const, name: r.owner_name ?? "Someone" } })),
  ];

  return (
    <div className="mx-auto w-full max-w-[430px] lg:mx-0 lg:max-w-2xl">
      <button onClick={back} aria-label="Back" className="glass grid size-11 place-items-center rounded-full lg:hidden"><ZIcon name="back" /></button>
      <h1 className="mt-5 text-[26px] leading-[32px] font-bold tracking-[-0.6px] lg:mt-0">Requests</h1>
      {list.length === 0 ? (
        <p className="mt-4 text-[15px] text-[#6f6b80]">Nothing is waiting on you.</p>
      ) : (
        <div className={`${cardCls} mt-4 overflow-hidden`}>
          {list.map((r) => (
            <Link key={r.key} href={r.href} className="flex min-h-[68px] items-center gap-3 border-b border-[#eceaf2] px-4 py-3 last:border-0">
              {r.tile.kind === "booking" ? (
                <span className="relative size-10 shrink-0 overflow-hidden rounded-[12px]" style={{ background: `${r.tile.color}22` }}>
                  <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: r.tile.color }} />
                  <ZIcon name="calendar-sm" className="absolute inset-0 m-auto size-5" />
                </span>
              ) : (
                <PersonAvatar name={r.tile.name} size={40} />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold break-words">{r.lead}</span>
                <span className="block truncate text-[13px] text-[#6f6b80]">{r.under}</span>
              </span>
              <ChevronRight className="size-4 text-[#a29eb0]" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
