"use client";
import { Sheet } from "@/components/app/meeting-views";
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
  const [declining, setDeclining] = React.useState(false);
  const [note, setNote] = React.useState("");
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
  // Step 10: 48 hours to answer, or until a day before the slot if sooner.
  const answerBy = new Date(Math.min(Date.now() + 48 * 3600e3, Date.parse(b.start) - 24 * 3600e3));

  return (
    <FlowScreen
      close
      backTo="/bookings"
      footer={
        cancelled ? (
          <Secondary onClick={() => router.push("/bookings")}>All bookings</Secondary>
        ) : pending ? (
          <>
            <Primary onClick={() => save("confirmed", "Booking accepted")}>Accept</Primary>
            <Secondary onClick={() => setDeclining(true)}>Decline</Secondary>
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
      <h1 className="mt-3 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">
        {pending ? `${b.name.split(" ")[0]} wants to book ${an} ${b.event}` : `${b.name.split(" ")[0]} booked ${an} ${b.event}`}
      </h1>
      {pending && <p className="mt-1 text-[13px] text-[#6f6b80]">Answer by {fmtDate(answerBy.toISOString())}, {fmtTime(answerBy.toISOString())}{b.amount > 0 ? ". If you don’t, the request ends and their money is returned." : ". If you don’t, the request ends."}</p>}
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

      {/* Step 11: decline opens a sheet in place. Declining always refunds in full. */}
      <Sheet open={declining} onClose={() => setDeclining(false)} title={`Decline ${b.name.split(" ")[0]}’s booking?`}>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder={`A note to ${b.name.split(" ")[0]} (optional)`} className="w-full rounded-[14px] border border-[#eceaf2] p-3 text-[15px]" />
        {b.amount > 0 && <p className="mt-2 text-[13px] text-[#6f6b80]">They get their {formatMoney(b.amount)} back in full.</p>}
        <div className="mt-4 flex gap-2">
          <button onClick={() => setDeclining(false)} className="h-12 flex-1 rounded-full border border-[#dcd9e6] text-[15px]">Keep</button>
          <button onClick={() => { setDeclining(false); save("cancelled", "Booking declined", () => finish("/bookings")); }} className="h-12 flex-1 rounded-full bg-[#e5484d] text-[15px] font-semibold text-white">Decline</button>
        </div>
      </Sheet>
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
