"use client";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CalendarPlus, ChevronLeft, ChevronRight, Clock, CreditCard, MapPin, Ticket, Video } from "lucide-react";
import { toast } from "sonner";
import { cancelBooking, createBooking, loadBusy, loadPublicHost, slotsForDay, type EventTypeRow, type PublicHost } from "@/lib/data";
import { formatMoney } from "@/lib/utils";
import { PersonAvatar } from "@/components/app/zora";

type Step = "month" | "time" | "details" | "pay" | "done";
type Q = { id?: string; text?: string; label?: string; kind?: string; type?: string; required: boolean; options?: string[] };
const card = "rounded-[22px] bg-white/70 ring-1 ring-white shadow-[0_8px_24px_rgba(60,50,140,0.07)]";
const field = "h-12 w-full rounded-[14px] border border-[#e4e2ec] bg-white px-3 text-[15px] outline-none focus:border-[#5b5cf0]";

/** Flow 8 steps 41–49: the type, a date, a time, their details, payment, then booked or request sent. */
export default function BookingFlowPage() {
  const { slug, username } = useParams<{ slug: string; username: string }>();
  const [host, setHost] = React.useState<PublicHost | null | undefined>(undefined);
  const [busy, setBusy] = React.useState<{ start: number; end: number }[]>([]);
  React.useEffect(() => {
    loadPublicHost(username).then(async (h) => {
      setHost(h);
      if (h?.live) setBusy(await loadBusy(h.id, new Date(), new Date(Date.now() + 120 * 864e5)));
    });
  }, [username]);
  const event = host?.events.find((e) => e.slug === slug) ?? (host && !host.live ? host.events[0] : undefined);

  if (host === undefined) return <Shell><p className="text-[15px] text-[#6f6b80]">Loading…</p></Shell>;
  if (!host) return <Shell><h1 className="text-[26px] font-bold">This page doesn’t exist</h1></Shell>;
  if (!event || !event.active) return <NotAccepting host={host} />;
  return <Flow host={host} event={event} busy={busy} setBusy={setBusy} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-[linear-gradient(160deg,#eceaff,#f6f4fb_45%,#fbeef4)] px-4 py-6"><div className="mx-auto max-w-[460px]">{children}</div></div>;
}

/** Step 51: not accepting bookings. Lists only types shown on the booking page. */
function NotAccepting({ host }: { host: PublicHost }) {
  const others = host.events.filter((e) => e.active && (e.settings as { hidden?: boolean } | undefined)?.hidden !== true);
  return (
    <Shell>
      <PersonAvatar name={host.name} size={56} />
      <h1 className="mt-3 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">This isn’t taking bookings right now</h1>
      {others.length > 0 && <p className="mt-2 text-[15px] text-[#6f6b80]">You can book {host.name.split(" ")[0]} for one of these instead.</p>}
      <div className={`${card} mt-4 overflow-hidden`}>
        {others.map((e) => (
          <Link key={e.id} href={`/book/${host.username}/${e.slug}`} className="flex min-h-[56px] items-center gap-3 border-b border-[#eceaf2] px-4 last:border-0">
            <Ticket className="size-5 text-[#5b5cf0]" /><span className="flex-1 text-[15px]">{e.title}</span><span className="text-[13px] text-[#6f6b80]">{e.duration} min</span>
          </Link>
        ))}
      </div>
    </Shell>
  );
}

function Flow({ host, event, busy, setBusy }: { host: PublicHost; event: EventTypeRow; busy: { start: number; end: number }[]; setBusy: React.Dispatch<React.SetStateAction<{ start: number; end: number }[]>> }) {
  const s = (event.settings ?? {}) as { approval?: boolean; allowGuests?: boolean; refund?: string; questions?: Q[] };
  const paid = event.price > 0;
  const approval = !!s.approval;
  const parts = paid ? 4 : 3;
  const questions: Q[] = (s.questions?.length ? s.questions : (event.questions as Q[] | undefined)) ?? [];

  const [tz, setTz] = React.useState(() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return "UTC"; } });
  const [step, setStep] = React.useState<Step>("month");
  const [day, setDay] = React.useState<Date | null>(null);
  const [time, setTime] = React.useState<string | null>(null);
  const [taken, setTaken] = React.useState(false);
  const [v, setV] = React.useState({ name: "", email: "", phone: "", guests: "" });
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [tried, setTried] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [bookingId, setBookingId] = React.useState<string | null>(null);

  const today = React.useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const slots = React.useCallback((d: Date) => slotsForDay(d, host.weekly, event.duration, busy, host.timezone, host.daysOff, event), [host, event, busy]);
  // Step 41: open on the first month that has a time.
  const firstFree = React.useMemo(() => { for (let i = 0; i < 120; i++) { const d = new Date(today); d.setDate(d.getDate() + i); if (slots(d).length) return d; } return null; }, [slots, today]);
  const [month, setMonth] = React.useState<Date | null>(null);
  const m = month ?? new Date((firstFree ?? today).getFullYear(), (firstFree ?? today).getMonth(), 1);

  const fmtT = (iso: string | Date) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZone: tz });
  const fmtD = (d: Date | string, long = false) => new Date(d).toLocaleDateString(undefined, { weekday: long ? "long" : "short", day: "numeric", month: long ? "long" : "short", timeZone: tz });
  const qLabel = (q: Q) => q.text ?? q.label ?? "";
  const missing = !v.name.trim() || !/\S+@\S+\.\S+/.test(v.email) || questions.some((q) => q.required && !answers[qLabel(q)]?.trim());
  const refundUntil = time ? new Date(Date.parse(time) - (/48/.test(s.refund ?? "") ? 48 : /7 days/.test(s.refund ?? "") ? 168 : /Any/.test(s.refund ?? "") ? 0 : 24) * 3600e3) : null;
  const answerBy = time ? new Date(Math.min(Date.now() + 48 * 3600e3, Date.parse(time) - 24 * 3600e3)) : null;
  const at = { month: 1, time: 2, details: 3, pay: 4, done: parts }[step];

  async function book() {
    if (!time) return;
    setSaving(true); setFailed(false);
    try {
      if (!host.live) { setBookingId("preview"); setStep("done"); return; }
      const res = await createBooking({ eventTypeId: event.id, start: new Date(time), name: v.name, email: v.email, phone: v.phone || undefined, answers: { ...answers, ...(v.guests ? { guests: v.guests } : {}) }, method: paid ? "checkout" : undefined, live: host.live });
      setBookingId(res.id);
      fetch(`/api/bookings/${res.id}/notify`, { method: "POST" }).catch(() => {});
      setStep("done");
    } catch (e) {
      const msg = (e as Error).message;
      if (/taken|unavailable|overlap|booked/i.test(msg)) {
        // Step 49: the time was just taken. Details are kept.
        setBusy((b) => [...b, { start: Date.parse(time), end: Date.parse(time) + event.duration * 60000 }]);
        setTime(null); setTaken(true);
        setStep(day && slots(day).filter((x) => x.toISOString() !== time).length ? "time" : "month");
      } else if (paid) setFailed(true);
      else toast.error("Couldn’t book this time", { description: msg });
    } finally { setSaving(false); }
  }

  const lead = (m.getDay() + 6) % 7;
  const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const monthHasTime = Array.from({ length: days }).some((_, i) => slots(new Date(m.getFullYear(), m.getMonth(), i + 1)).length);
  const nextAfter = React.useMemo(() => { for (let i = 0; i < 120; i++) { const d = new Date(m); d.setDate(d.getDate() + i); if (d >= today && slots(d).length) return d; } return null; }, [m, slots, today]);

  return (
    <Shell>
      <div className="mb-4 flex items-center gap-3">
        {step !== "month" && step !== "done" && (
          <button aria-label="Back" onClick={() => setStep(step === "time" ? "month" : step === "details" ? "time" : "details")} className="grid size-10 place-items-center rounded-full bg-white/70"><ChevronLeft className="size-5" /></button>
        )}
        <div className="flex flex-1 gap-1.5">{Array.from({ length: parts }).map((_, i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < at ? "bg-[#5b5cf0]" : "bg-[#e4e2ec]"}`} />)}</div>
      </div>

      {step === "month" && (
        <>
          <Link href={`/book/${host.username}`} className="flex items-center gap-2 text-[13px] text-[#6f6b80]"><PersonAvatar name={host.name} size={24} /> {host.name}</Link>
          <h1 className="mt-2 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{event.title}</h1>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[#6f6b80]">
            <span className="flex items-center gap-1"><Clock className="size-4" /> {event.duration} min</span>
            <span className="flex items-center gap-1">{/call|zora/i.test(event.location) ? <Video className="size-4" /> : <MapPin className="size-4" />} {event.location || "Zora call"}</span>
            <span className="flex items-center gap-1"><CreditCard className="size-4" /> {paid ? formatMoney(event.price) : "Free"}</span>
          </div>
          {event.description && <p className="mt-3 text-[15px] whitespace-pre-line">{event.description}</p>}
          {taken && <p className="mt-3 rounded-[14px] bg-[#fff1e0] px-3 py-2 text-[13px] text-[#8a4b00]">That time was just taken, and it was the last one that day. Pick another day.</p>}
          <div className={`${card} mt-4 p-4`}>
            <div className="mb-2 flex items-center">
              <span className="flex-1 text-[15px] font-semibold">{m.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span>
              <button aria-label="Previous month" disabled={m <= new Date(today.getFullYear(), today.getMonth(), 1)} onClick={() => setMonth(new Date(m.getFullYear(), m.getMonth() - 1, 1))} className="grid size-9 place-items-center disabled:opacity-30"><ChevronLeft className="size-5" /></button>
              <button aria-label="Next month" onClick={() => setMonth(new Date(m.getFullYear(), m.getMonth() + 1, 1))} className="grid size-9 place-items-center"><ChevronRight className="size-5" /></button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="text-[13px] text-[#a29eb0]">{d}</span>)}
              {Array.from({ length: lead }).map((_, i) => <span key={`b${i}`} />)}
              {Array.from({ length: days }).map((_, i) => {
                const d = new Date(m.getFullYear(), m.getMonth(), i + 1);
                const free = slots(d).length > 0;
                return <button key={i} disabled={!free} onClick={() => { setDay(d); setTaken(false); setStep("time"); }} className={`mx-auto grid size-10 place-items-center rounded-full text-[15px] ${free ? "bg-[#eeeefe] font-semibold text-[#4546d6]" : "text-[#cfccd9]"}`}>{i + 1}</button>;
              })}
            </div>
            {/* Step 50: a month with no times offers the next date that has one. */}
            {!monthHasTime && nextAfter && (
              <button onClick={() => { setMonth(new Date(nextAfter.getFullYear(), nextAfter.getMonth(), 1)); }} className="mt-3 w-full rounded-[14px] bg-[#f5f3fa] px-3 py-2.5 text-[13px]">No times this month. Next is <b>{fmtD(nextAfter, true)}</b></button>
            )}
            <label className="mt-3 flex items-center gap-2 border-t border-[#eceaf2] pt-3 text-[13px] text-[#6f6b80]">
              Times in
              <select value={tz} onChange={(e) => setTz(e.target.value)} className="flex-1 truncate bg-transparent text-[#1f1d2b] outline-none">
                {Array.from(new Set([tz, host.timezone, "UTC", "Europe/London", "Africa/Lagos", "America/New_York", "America/Los_Angeles", "Asia/Dubai"])).map((z) => <option key={z}>{z}</option>)}
              </select>
            </label>
          </div>
        </>
      )}

      {step === "time" && day && (
        <>
          <h1 className="text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{fmtD(day, true)}</h1>
          {taken && <p className="mt-2 rounded-[14px] bg-[#fff1e0] px-3 py-2 text-[13px] text-[#8a4b00]">That time was just taken. Your details are kept; pick another.</p>}
          <div className={`${card} mt-4 overflow-hidden`}>
            {slots(day).map((t) => {
              const iso = t.toISOString();
              return (
                <button key={iso} onClick={() => setTime(iso)} className={`flex min-h-[56px] w-full items-center border-b border-[#eceaf2] px-4 text-left text-[15px] last:border-0 ${time === iso ? "bg-[#eeeefe]" : ""}`}>
                  <span className="flex-1 font-semibold">{fmtT(t)}</span>
                  <span className="text-[13px] text-[#6f6b80]">to {fmtT(new Date(t.getTime() + event.duration * 60000))}</span>
                  {time === iso && <span className="ml-3 text-[#5b5cf0]">✓</span>}
                </button>
              );
            })}
          </div>
          <button disabled={!time} onClick={() => { setTaken(false); setStep("details"); }} className="mt-4 h-[52px] w-full rounded-full bg-[#5b5cf0] text-[15px] font-semibold text-white disabled:opacity-40">Continue</button>
        </>
      )}

      {step === "details" && time && (
        <>
          <h1 className="text-[26px] leading-[32px] font-bold tracking-[-0.6px]">Your details</h1>
          <p className="mt-1 text-[13px] text-[#6f6b80]">{event.title} · {fmtD(time)}, {fmtT(time)}</p>
          <div className="mt-4 flex flex-col gap-3">
            {([["name", "Name *", "text"], ["email", "Email *", "email"], ["phone", "Phone number", "tel"]] as const).map(([k, label, type]) => (
              <label key={k} className="block">
                <span className="mb-1 block text-[13px] text-[#6f6b80]">{label}</span>
                <input type={type} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} placeholder={k === "phone" ? "For reminders" : undefined} className={`${field} ${tried && k !== "phone" && !(k === "email" ? /\S+@\S+\.\S+/.test(v.email) : v[k].trim()) ? "border-[#e5484d]" : ""}`} />
              </label>
            ))}
            {questions.map((q) => {
              const l = qLabel(q);
              const long = q.kind === "long" || q.type === "long";
              const choice = q.kind === "choice" || q.type === "dropdown";
              const bad = tried && q.required && !answers[l]?.trim();
              return (
                <label key={l} className="block">
                  <span className="mb-1 block text-[13px] text-[#6f6b80]">{l}{q.required ? " *" : ""}</span>
                  {choice ? (
                    <select value={answers[l] ?? ""} onChange={(e) => setAnswers({ ...answers, [l]: e.target.value })} className={`${field} ${bad ? "border-[#e5484d]" : ""}`}><option value="" />{(q.options ?? []).filter(Boolean).map((o) => <option key={o}>{o}</option>)}</select>
                  ) : long ? (
                    <textarea rows={4} value={answers[l] ?? ""} onChange={(e) => setAnswers({ ...answers, [l]: e.target.value })} className={`${field} h-auto py-2 ${bad ? "border-[#e5484d]" : ""}`} />
                  ) : (
                    <input value={answers[l] ?? ""} onChange={(e) => setAnswers({ ...answers, [l]: e.target.value })} className={`${field} ${bad ? "border-[#e5484d]" : ""}`} />
                  )}
                </label>
              );
            })}
            {s.allowGuests && (
              <label className="block"><span className="mb-1 block text-[13px] text-[#6f6b80]">Add guests</span><input value={v.guests} onChange={(e) => setV({ ...v, guests: e.target.value })} placeholder="Their emails, separated by commas" className={field} /></label>
            )}
          </div>
          {tried && missing && <p className="mt-2 text-[13px] text-[#e5484d]">Fill in the starred boxes.</p>}
          <button disabled={saving} onClick={() => { setTried(true); if (missing) return; if (paid) setStep("pay"); else book(); }} className="mt-5 h-[52px] w-full rounded-full bg-[#5b5cf0] text-[15px] font-semibold text-white disabled:opacity-60">
            {paid ? "Continue" : saving ? "Booking…" : approval ? "Send request" : "Book"}
          </button>
        </>
      )}

      {step === "pay" && time && (
        <>
          <h1 className="text-[26px] leading-[32px] font-bold tracking-[-0.6px]">Payment</h1>
          {/* Step 48: nothing was taken; the time is held for ten minutes. */}
          {failed && <p className="mt-2 rounded-[14px] bg-[#fdecec] px-3 py-2 text-[13px] text-[#b42318]">The payment didn’t go through and nothing was taken. Your time is held for ten minutes.</p>}
          <div className={`${card} mt-4 overflow-hidden`}>
            <div className="flex min-h-[56px] items-center border-b border-[#eceaf2] px-4"><span className="flex-1 text-[15px]">{event.title}</span><b className="text-[15px]">{formatMoney(event.price)}</b></div>
            {approval && <p className="border-b border-[#eceaf2] px-4 py-3 text-[13px] text-[#6f6b80]">The money is held until {host.name.split(" ")[0]} accepts. If they don’t, it’s returned.</p>}
            {refundUntil && refundUntil > new Date() && <p className="px-4 py-3 text-[13px] text-[#6f6b80]">Cancel by {fmtD(refundUntil)}, {fmtT(refundUntil)} for a full refund.</p>}
          </div>
          <button disabled={saving} onClick={book} className="mt-5 h-[52px] w-full rounded-full bg-[#5b5cf0] text-[15px] font-semibold text-white disabled:opacity-60">{saving ? "Opening checkout…" : `Pay ${formatMoney(event.price)}`}</button>
        </>
      )}

      {step === "done" && time && (
        <>
          <h1 className="text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{approval ? "Request sent" : "You’re booked"}</h1>
          <p className="mt-1 text-[15px] text-[#6f6b80]">{event.title} with {host.name} · {fmtD(time, true)}, {fmtT(time)}</p>
          {approval ? (
            <div className={`${card} mt-4 p-4 text-[15px]`}>
              {host.name.split(" ")[0]} will answer by {answerBy && `${fmtD(answerBy)}, ${fmtT(answerBy)}`}.{paid ? " If there’s no answer, your money is returned." : ""}
            </div>
          ) : (
            <div className={`${card} mt-4 overflow-hidden`}>
              {paid && <p className="border-b border-[#eceaf2] px-4 py-3 text-[13px] text-[#6f6b80]">Paid {formatMoney(event.price)}.{refundUntil && refundUntil > new Date() ? ` Cancel by ${fmtD(refundUntil)}, ${fmtT(refundUntil)} for a full refund.` : ""}</p>}
              {bookingId && <a href={`/room/${bookingId}`} className="flex min-h-[56px] items-center gap-3 border-b border-[#eceaf2] px-4 text-[15px]"><Video className="size-5 text-[#4546d6]" /> Meeting link</a>}
              <a href={calendarUrl(event, host, time, bookingId)} target="_blank" rel="noreferrer" className="flex min-h-[56px] items-center gap-3 border-b border-[#eceaf2] px-4 text-[15px]"><CalendarPlus className="size-5 text-[#4546d6]" /> Add to calendar</a>
              <button onClick={() => cancel(true)} className="flex min-h-[56px] w-full items-center gap-3 border-b border-[#eceaf2] px-4 text-[15px]">Reschedule</button>
              <button onClick={() => cancel(false)} className="flex min-h-[56px] w-full items-center gap-3 px-4 text-[15px] text-[#e5484d]">Cancel</button>
            </div>
          )}
          {approval && <button onClick={() => cancel(false)} className="mt-4 h-12 w-full text-[15px] text-[#e5484d]">Cancel the request</button>}
        </>
      )}
    </Shell>
  );

  async function cancel(reschedule: boolean) {
    if (!reschedule && !window.confirm(approval ? "Cancel this request?" : "Cancel this booking?")) return;
    try {
      if (bookingId && bookingId !== "preview") await cancelBooking(bookingId, v.email);
      setBusy((b) => b.filter((x) => x.start !== Date.parse(time ?? "")));
      setBookingId(null); setTime(null); setStep("month");
      toast(reschedule ? "Your old time is freed up. Pick a new one." : "Cancelled");
    } catch (e) { toast.error("Couldn’t cancel", { description: (e as Error).message }); }
  }
}

function calendarUrl(event: EventTypeRow, host: PublicHost, time: string, id: string | null) {
  const start = new Date(time);
  const end = new Date(start.getTime() + event.duration * 60000);
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const join = typeof window !== "undefined" && id ? `${window.location.origin}/room/${id}` : "";
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`${event.title} with ${host.name}`)}&dates=${f(start)}/${f(end)}&details=${encodeURIComponent(join)}`;
}
