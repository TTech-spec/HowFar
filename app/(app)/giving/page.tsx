"use client";
import Link from "next/link";
import { useApp } from "@/components/providers";
import { verticals } from "@/lib/verticals";
import { useBookings } from "@/lib/data";
import { formatMoney } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { PersonAvatar, SectionLabel, ZIcon } from "@/components/app/zora";
import { fmtDay } from "@/lib/zora";
import { CountUp } from "@/components/app/fx";

/** A naira total that counts up (GSAP). */
function Money({ value }: { value: number }) {
  return (
    <>
      ₦<CountUp value={Math.round(value / 100)} duration={1} />
    </>
  );
}

/** Money: what your paid bookings add up to. Taking payment in the app is still being set up. */
export default function GivingPage() {
  const { vertical } = useApp();
  const t = verticals[vertical];
  const { rows } = useBookings();
  const paid = rows.filter((b) => b.amount > 0 && ["confirmed", "completed"].includes(b.status));
  const owed = rows.filter((b) => b.amount > 0 && b.status === "pending_payment");
  const sum = (list: typeof rows) => list.reduce((a, b) => a + b.amount, 0);
  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <PageHeader title={t.money} description="From your paid booking links" />
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-surface p-4">
          <p className="text-[13px] text-ink-muted">Booked so far</p>
          <p className="mt-2 font-display text-[22px] font-bold tracking-[-0.4px] tabular-nums"><Money value={sum(paid)} /></p>
          <p className="text-[13px] text-ink-muted">{paid.length} {paid.length === 1 ? "booking" : "bookings"}</p>
        </div>
        <div className="rounded-lg bg-surface p-4">
          <p className="text-[13px] text-ink-muted">Still owed</p>
          <p className="mt-2 font-display text-[22px] font-bold tracking-[-0.4px] text-accent-text tabular-nums"><Money value={sum(owed)} /></p>
          <p className="text-[13px] text-ink-muted">{owed.length} not paid yet</p>
        </div>
      </div>
      <div className="mt-3 flex gap-3 rounded-lg bg-surface p-4 text-[15px] leading-snug">
        <ZIcon name="card" className="mt-0.5 size-5 shrink-0 text-brand" />
        Taking payment inside HowFar is still being set up. For now, people book and you tell them how to pay.
      </div>
      {[...owed, ...paid].length > 0 && <SectionLabel className="mt-6">Paid bookings</SectionLabel>}
      <div>
        {[...owed, ...paid].map((b) => (
          <Link key={b.id} href={`/bookings/${b.id}`} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
            <PersonAvatar name={b.name} size={36} />
            <span className="min-w-0 flex-1"><span className="block truncate text-base font-medium">{b.name}</span><span className="block truncate text-[13px] text-ink-muted">{b.event} · {fmtDay(b.start)}</span></span>
            <span className={b.status === "pending_payment" ? "text-[15px] font-semibold text-accent-text tabular-nums" : "text-[15px] font-semibold tabular-nums"}>{formatMoney(b.amount)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
