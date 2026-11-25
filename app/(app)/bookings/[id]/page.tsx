"use client";
import { useParams, useRouter } from "next/navigation";
import { CircleDollarSign } from "lucide-react";
import { useBookings } from "@/lib/data";
import { formatMoney } from "@/lib/utils";
import { ZIcon } from "@/components/app/zora";
import { FlowScreen, FlowTitle, Primary, Secondary } from "@/components/app/flow";
import { fmtDate, fmtTime } from "@/lib/zora";

/** Flow 6a.2: someone booked you. */
export default function BookingPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { rows, loading } = useBookings();
  const b = rows.find((x) => x.id === id);
  if (loading) return <div className="min-h-[60vh]" aria-busy />;
  if (!b) return <FlowScreen close onBack={() => router.push("/dashboard")}><FlowTitle sub="It may have been cancelled.">Booking not found</FlowTitle></FlowScreen>;
  const past = Date.parse(b.start) < Date.now() - 3600000;
  return (
    <FlowScreen close onBack={() => router.push("/dashboard")} footer={
      <>
        <Primary onClick={() => router.push(past ? "/dashboard" : `/room/${b.id}`)}>{past ? "Done" : "Open the call"}</Primary>
        <Secondary onClick={() => router.push("/bookings")}>All bookings</Secondary>
      </>
    }>
      <p className="flex items-center gap-2 text-sm font-semibold text-accent-text"><ZIcon name="calendar-sm" className="size-4" /> {b.status === "cancelled" ? "Cancelled" : b.status === "pending_approval" ? "Wants to book" : "New booking"}</p>
      <h1 className="mt-3 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">{b.name.split(" ")[0]} booked {/^[aeiou]/i.test(b.event) ? "an" : "a"} {b.event}</h1>
      <div className="mt-4 rounded-lg bg-surface px-4">
        <div className="flex h-[52px] items-center gap-3.5 border-b border-line">
          <ZIcon name="calendar-sm" className="size-5 text-ink-muted" />
          <span className="flex-1 text-base">{fmtDate(b.start)} · {fmtTime(b.start)}</span>
        </div>
        <div className="flex h-[52px] items-center gap-3.5 border-b border-line">
          <ZIcon name="tab-people" className="size-5 text-ink-muted" />
          <span className="flex-1 truncate text-base">{b.name}</span>
          <span className="truncate text-sm text-ink-muted">{b.phone || b.email}</span>
        </div>
        <div className="flex h-[52px] items-center gap-3.5">
          <CircleDollarSign className="size-5 text-ink-muted" strokeWidth={1.6} />
          <span className="flex-1 text-base">{b.amount > 0 ? (b.status === "pending_payment" ? `Owes ${formatMoney(b.amount)}` : formatMoney(b.amount)) : "Free"}</span>
          {b.status === "pending_payment" && <span className="text-sm text-accent-text">Not paid yet</span>}
        </div>
      </div>
      {!past && b.status !== "cancelled" && <p className="mt-3 text-[13px] text-ink-muted">It’s on your Meetings screen. Reminders go out before it starts.</p>}
    </FlowScreen>
  );
}
