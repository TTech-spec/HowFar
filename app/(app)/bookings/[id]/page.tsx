"use client";
import { useBack, useFinish } from "@/lib/nav";
import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { CircleDollarSign } from "lucide-react";
import { toast } from "sonner";
import { type BookingStatus } from "@/lib/mock-data";
import { useBookings } from "@/lib/data";
import { formatMoney } from "@/lib/utils";
import { PersonAvatar, ZIcon } from "@/components/app/zora";
import { FlowScreen, FlowTitle, Primary, Secondary } from "@/components/app/flow";
import { WhatsAppReminder } from "@/components/app/whatsapp-reminder";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { fmtDate, fmtTime } from "@/lib/zora";

/** Flow 6a.2: someone booked you. Approve it, open the call, or cancel. */
export default function BookingPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const finish = useFinish();
  const { rows, loading, setStatus } = useBookings();
  const [confirm, setConfirm] = React.useState(false);
  const b = rows.find((x) => x.id === id);
  if (loading) return <div className="min-h-[60vh]" aria-busy />;
  if (!b) return <FlowScreen close backTo="/bookings"><FlowTitle sub="It may have been cancelled.">Booking not found</FlowTitle></FlowScreen>;

  const past = Date.parse(b.start) < Date.now() - 3600000;
  const cancelled = b.status === "cancelled";
  const pending = b.status === "pending_approval";
  const save = (status: BookingStatus, msg: string, then?: () => void) =>
    setStatus(b.id, status)
      .then(() => (toast.success(msg), then?.()))
      .catch((e: Error) => toast.error("Couldn’t update the booking", { description: e.message }));
  const an = /^[aeiou]/i.test(b.event) ? "an" : "a";

  return (
    <FlowScreen
      close
      backTo="/bookings"
      footer={
        cancelled ? (
          <Secondary onClick={() => router.push("/bookings")}>All bookings</Secondary>
        ) : pending ? (
          <>
            <Primary onClick={() => save("confirmed", "Booking approved")}>Approve</Primary>
            <Secondary onClick={() => save("cancelled", "Booking declined", () => finish("/bookings"))}>Decline</Secondary>
          </>
        ) : past ? (
          <>
            <Primary variant="default" onClick={() => router.push("/bookings")}>Done</Primary>
            {b.status !== "no_show" && <Secondary onClick={() => save("no_show", "Marked as missed")}>They didn’t come</Secondary>}
          </>
        ) : (
          <>
            <Primary onClick={() => router.push(`/room/${b.id}`)}>Open the call</Primary>
            <Secondary onClick={() => setConfirm(true)}>Cancel booking</Secondary>
          </>
        )
      }
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-accent-text">
        <ZIcon name="calendar-sm" className="size-4" /> {cancelled ? "Cancelled" : pending ? "Wants to book" : past ? "Past booking" : "New booking"}
      </p>
      <h1 className="mt-3 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">
        {b.name.split(" ")[0]} booked {an} {b.event}
      </h1>
      <div className="mt-4 rounded-lg bg-surface px-4">
        <div className="flex h-[52px] items-center gap-3.5 border-b border-line">
          <ZIcon name="calendar-sm" className="size-5 text-ink-muted" />
          <span className="flex-1 text-base">{fmtDate(b.start)} · {fmtTime(b.start)}</span>
        </div>
        <div className="flex min-h-[52px] items-center gap-3.5 border-b border-line py-2">
          <PersonAvatar name={b.name} size={28} />
          <span className="min-w-0 flex-1 truncate text-base">{b.name}</span>
          <span className="truncate text-sm text-ink-muted">{b.phone || b.email}</span>
        </div>
        <div className="flex h-[52px] items-center gap-3.5">
          <CircleDollarSign className="size-5 text-ink-muted" strokeWidth={1.6} />
          <span className="flex-1 text-base">{b.amount > 0 ? (b.status === "pending_payment" ? `Owes ${formatMoney(b.amount)}` : formatMoney(b.amount)) : "Free"}</span>
          {b.status === "pending_payment" && <span className="text-sm text-accent-text">Not paid yet</span>}
          {b.method && b.status !== "pending_payment" && <span className="text-sm text-ink-muted">{b.method}</span>}
        </div>
      </div>
      {Object.entries(b.answers ?? {}).filter(([k, v]) => k !== "whatsapp" && v !== "" && v !== false).length > 0 && (
        <div className="mt-4 rounded-lg bg-surface px-[18px] py-3.5">
          <p className="text-[13px] font-semibold text-ink-muted">What they told you</p>
          {Object.entries(b.answers ?? {}).filter(([k, v]) => k !== "whatsapp" && v !== "" && v !== false).map(([k, v]) => (
            <p key={k} className="mt-2 text-[15px] leading-snug">
              {k !== "note" && <span className="block text-[13px] text-ink-muted">{k}</span>}
              {v === true ? "Yes" : String(v)}
            </p>
          ))}
        </div>
      )}
      {!past && !cancelled && (
        <>
          <p className="mt-3 text-[13px] text-ink-muted">It’s on your Meetings screen. Reminders go out before it starts.</p>
          <div className="mt-3 empty:hidden">
            <WhatsAppReminder booking={b} />
          </div>
        </>
      )}

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent showClose={false} className="mx-2 mb-2 w-auto gap-3 rounded-[34px] bg-background sm:mx-0 sm:mb-0 sm:w-full">
          <DialogTitle>Cancel this booking?</DialogTitle>
          <DialogDescription className="text-[15px]">{b.name.split(" ")[0]} is told it’s off.</DialogDescription>
          <Button size="lg" variant="destructive" className="font-semibold" onClick={() => save("cancelled", "Booking cancelled", () => finish("/bookings"))}>Cancel booking</Button>
          <Secondary onClick={() => setConfirm(false)}>Keep it</Secondary>
        </DialogContent>
      </Dialog>
    </FlowScreen>
  );
}
