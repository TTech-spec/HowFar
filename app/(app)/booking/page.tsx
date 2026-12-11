"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, CalendarOff, ChevronRight, Clock, Copy, Gauge, Link2, Share2, Ticket } from "lucide-react";
import { toast } from "sonner";
import { useAvailability, useBookings, useEventTypes, useSession } from "@/lib/data";
import { Sheet } from "@/components/app/meeting-views";
import { cardCls } from "@/components/app/contact-card";
import { fmtDay, fmtTime } from "@/lib/zora";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TYPE_COLOURS = ["#5b5cf0", "#e5484d", "#f08c00", "#2f9e44", "#1c7ed6", "#ae3ec9", "#0ca678", "#d6336c", "#495057"];
const colourOf = (c: string | undefined, i: number) => c || TYPE_COLOURS[i % TYPE_COLOURS.length];
const LIMITS = ["No limit", "2", "4", "6", "8", "10"];

function Row({ icon, label, value, onClick, href }: { icon: React.ReactNode; label: string; value?: string; onClick?: () => void; href?: string }) {
  const body = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[#eeeefe] text-[#4546d6] [&_svg]:size-[18px]">{icon}</span>
      <span className="flex-1 text-[15px]">{label}</span>
      {value && <span className="max-w-[45%] truncate text-[13px] text-[#6f6b80]">{value}</span>}
      <ChevronRight className="size-4 text-[#a29eb0]" />
    </>
  );
  const cls = "flex min-h-[56px] w-full items-center gap-3 border-b border-[#eceaf2] px-4 text-left last:border-0";
  return href ? <Link href={href} className={cls}>{body}</Link> : <button onClick={onClick} className={cls}>{body}</button>;
}

/** Flow 8 step 1: Booking is a tab of its own. */
export default function BookingTab() {
  const router = useRouter();
  const { rows: types, loading } = useEventTypes();
  const { rows: bookings } = useBookings();
  const { profile } = useSession();
  const availability = useAvailability();
  const handle = profile?.username ?? "";
  const [origin, setOrigin] = React.useState("");
  React.useEffect(() => setOrigin(window.location.origin), []);
  const [share, setShare] = React.useState(false);
  const [limitOpen, setLimitOpen] = React.useState(false);
  const [limit, setLimit] = React.useState("No limit");
  React.useEffect(() => { try { setLimit(localStorage.getItem("zora:daily-limit") || "No limit"); } catch {} }, []);
  const pickLimit = (v: string) => { setLimit(v); try { localStorage.setItem("zora:daily-limit", v); } catch {} setLimitOpen(false); };

  const page = `${origin}/book/${handle}`;
  const copy = (url: string) => navigator.clipboard.writeText(url).then(() => toast("Link copied", { duration: 2000 }));
  const waiting = bookings.filter((b) => b.status === "pending_approval" || b.status === "pending_payment");
  const next = bookings.filter((b) => b.status === "confirmed" && new Date(b.start) > new Date()).sort((a, b) => +new Date(a.start) - +new Date(b.start))[0];
  const open = DAYS.filter((d) => (availability.weekly[d] ?? []).length > 0);
  const hours = open.length ? `${open[0].slice(0, 3)}${open.length > 1 ? `–${open[open.length - 1].slice(0, 3)}` : ""}` : "Mon–Fri, 9–5";
  const daysOff = (availability.daysOff ?? []).length;

  return (
    <div className="mx-auto w-full max-w-[430px] lg:mx-0 lg:max-w-2xl">
      <h1 className="text-[26px] leading-[32px] font-bold tracking-[-0.6px]">Booking</h1>

      {!loading && types.length === 0 ? (
        // Step 4: first time. Nothing is made for you.
        <div className={`${cardCls} mt-4 p-5 text-center`}>
          <Ticket className="mx-auto size-8 text-[#5b5cf0]" />
          <p className="mt-2 text-[15px]">Let people book time with you.</p>
          <p className="text-[13px] text-[#6f6b80]">Make a booking type and you get a link to share.</p>
          <Link href="/booking/new" className="mt-4 flex h-12 items-center justify-center rounded-full bg-[#5b5cf0] text-[15px] font-semibold text-white">Create a booking type</Link>
        </div>
      ) : (
        <>
          {/* Step 2: tapping the card copies; Share opens the sheet. */}
          <div role="button" tabIndex={0} onClick={() => handle ? copy(page) : router.push("/settings")} className={`${cardCls} mt-4 flex cursor-pointer items-center gap-3 p-4`}>
            <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-[#eeeefe] text-[#4546d6]"><Link2 className="size-[18px]" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-[#6f6b80]">Your booking link</span>
              <span className="block truncate text-[15px] font-semibold">{handle ? page.replace(/^https?:\/\//, "") : "Pick a username first"}</span>
            </span>
            {handle && <button onClick={(e) => { e.stopPropagation(); setShare(true); }} className="h-9 rounded-full bg-[#5b5cf0] px-4 text-[13px] font-semibold text-white">Share</button>}
          </div>

          {waiting.length > 0 && (
            <Link href="/bookings?tab=pending" className="mt-3 flex items-center gap-3 rounded-[18px] bg-[#fff1e0] px-4 py-3 text-[15px] text-[#8a4b00]">
              <span className="flex-1 font-semibold">{waiting.length === 1 ? "1 booking is waiting on you" : `${waiting.length} bookings are waiting on you`}</span>
              <ChevronRight className="size-4" />
            </Link>
          )}

          <div className={`${cardCls} mt-3 overflow-hidden`}>
            <Row icon={<CalendarDays />} label="Bookings" value={next ? `${next.name.split(" ")[0]} · ${fmtDay(next.start)}, ${fmtTime(next.start)}` : "None coming"} href="/bookings" />
          </div>

          <h2 className="mt-6 mb-2 text-[13px] font-semibold text-[#6f6b80]">Booking types</h2>
          <div className={`${cardCls} overflow-hidden`}>
            {types.map((t, i) => (
              <Link key={t.id} href={`/booking/types/${t.id}`} className="flex min-h-[56px] items-center gap-3 border-b border-[#eceaf2] px-4 py-2">
                <Ticket className="size-5 shrink-0" style={{ color: colourOf(t.color, i) }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] break-words">{t.title}</span>
                  <span className="block text-[13px] text-[#6f6b80]">{t.duration} min{t.price ? "" : " · Free"}</span>
                </span>
                {!t.active && <span className="text-[13px] text-[#a29eb0]">Off</span>}
                <ChevronRight className="size-4 text-[#a29eb0]" />
              </Link>
            ))}
            <Link href="/booking/new" className="flex min-h-[56px] items-center gap-3 px-4 text-[15px] text-[#5b5cf0]">+ Add a type</Link>
          </div>

          <h2 className="mt-6 mb-2 text-[13px] font-semibold text-[#6f6b80]">Availability</h2>
          <div className={`${cardCls} overflow-hidden`}>
            <Row icon={<Clock />} label="Hours" value={hours} href="/availability" />
            <Row icon={<CalendarOff />} label="Days off" value={daysOff ? `${daysOff} coming` : "None"} href="/availability#days-off" />
            <Row icon={<Gauge />} label="Daily limit" value={limit === "No limit" ? limit : `${limit} a day`} onClick={() => setLimitOpen(true)} />
            <Row icon={<CalendarDays />} label="Calendars" href="/settings/calendars" />
          </div>
        </>
      )}

      {/* Step 3: one sheet for every link. */}
      <Sheet open={share} onClose={() => setShare(false)} title="Share">
        <div className="flex flex-col">
          {[{ name: "Your page", url: page, c: "#5b5cf0" }, ...types.filter((t) => t.active).map((t, i) => ({ name: t.title, url: `${page}/${t.slug}`, c: colourOf(t.color, i) }))].map((l) => (
            <div key={l.url} className="flex min-h-[56px] items-center gap-3 border-b border-[#eceaf2]">
              <Ticket className="size-5 shrink-0" style={{ color: l.c }} />
              <span className="min-w-0 flex-1 truncate text-[15px]">{l.name}</span>
              <button onClick={() => copy(l.url)} className="flex h-9 items-center gap-1.5 rounded-full bg-[#eeeefe] px-3 text-[13px] font-semibold text-[#4546d6]"><Copy className="size-3.5" /> Copy</button>
            </div>
          ))}
          <button onClick={() => navigator.share?.({ url: page }).catch(() => {})} className="flex min-h-[56px] items-center gap-3 border-b border-[#eceaf2] text-left text-[15px]"><Share2 className="size-5 text-[#4546d6]" /> Send another way</button>
          <a href={page} target="_blank" rel="noreferrer" className="flex min-h-[56px] items-center gap-3 text-[15px]"><Link2 className="size-5 text-[#4546d6]" /> See your page</a>
        </div>
      </Sheet>

      <Sheet open={limitOpen} onClose={() => setLimitOpen(false)} title="Daily limit">
        <p className="mb-2 text-[13px] text-[#6f6b80]">Caps all bookings in a day, whatever their type.</p>
        {LIMITS.map((v) => (
          <button key={v} onClick={() => pickLimit(v)} className="flex min-h-[52px] w-full items-center border-b border-[#eceaf2] text-left text-[15px] last:border-0">
            <span className="flex-1">{v === "No limit" ? v : `${v} a day`}</span>{limit === v && <span className="text-[#5b5cf0]">✓</span>}
          </button>
        ))}
      </Sheet>
    </div>
  );
}
