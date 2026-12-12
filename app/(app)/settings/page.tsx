"use client";
import { fbSignOut } from "@/lib/firebase/client";
import { useBack } from "@/lib/nav";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Bell, CalendarDays, CalendarOff, Check, ChevronRight, Clock, Landmark, Mic, PhoneIncoming, Users, Video, BarChart3 } from "lucide-react";
import { useAvailability, useSession } from "@/lib/data";
import { useZora } from "@/lib/zora";
import { type RingMode, useRingMode } from "@/components/app/ring";
import { getSupabase } from "@/lib/supabase/client";
import { PersonAvatar, ZIcon } from "@/components/app/zora";
import { WorkspaceSwitcher } from "@/components/app/app-shell";
import { Sheet } from "@/components/app/meeting-views";
import { cardCls } from "@/components/app/contact-card";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const RING: Record<RingMode, string> = { ring: "Ring", vibrate: "Vibrate", notify: "Notification only" };
const WHO = ["People I’ve met with", "Nobody"];

function Row({ icon, label, value, href, onClick }: { icon: React.ReactNode; label: string; value?: string; href?: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[#eeeefe] text-[#4546d6] [&_svg]:size-[18px]">{icon}</span>
      <span className="shrink-0 text-[15px]">{label}</span><span className="flex-1" />
      {value && <span className="min-w-0 truncate text-[13px] text-[#6f6b80]">{value}</span>}
      <ChevronRight className="size-4 shrink-0 text-[#a29eb0]" />
    </>
  );
  const cls = "flex min-h-[56px] w-full items-center gap-3 border-b border-[#eceaf2] px-4 text-left last:border-b-0";
  return href ? <Link href={href} className={cls}>{inner}</Link> : <button onClick={onClick} className={cls}>{inner}</button>;
}

function Menu({ open, onClose, title, options, value, pick, note }: { open: boolean; onClose: () => void; title: string; options: string[]; value: string; pick: (v: string) => void; note?: string }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {note && <p className="mb-2 text-[13px] text-[#6f6b80]">{note}</p>}
      {options.map((o) => (
        <button key={o} onClick={() => { pick(o); onClose(); }} className="flex min-h-[52px] w-full items-center border-b border-[#eceaf2] text-left text-[15px] last:border-0">
          <span className="flex-1">{o}</span>{value === o && <Check className="size-5 text-[#5b5cf0]" />}
        </button>
      ))}
    </Sheet>
  );
}

/** Flow 9 step 1: You. Three cards: what reaches you, your time and money, recording. Your name opens Profile. */
export default function YouPage() {
  const router = useRouter();
  const back = useBack("/dashboard");
  const { profile } = useSession();
  const availability = useAvailability();
  const z = useZora();
  const name = profile?.full_name || z.me?.name || "You";
  const handle = profile?.username ?? z.me?.username ?? "";
  const [ring, setRing] = useRingMode();
  const [ringOpen, setRingOpen] = React.useState(false);
  const [who, setWho] = React.useState(WHO[0]);
  const [whoOpen, setWhoOpen] = React.useState(false);
  React.useEffect(() => { try { const v = localStorage.getItem("zora:who-rings"); if (v && WHO.includes(v)) setWho(v); } catch {} }, []);
  const open = DAYS.filter((d) => (availability.weekly[d] ?? []).length > 0).map((d) => d.slice(0, 3));
  const hours = open.length === 0 ? "Not set" : open.length === 1 ? open[0] : `${open[0]}–${open[open.length - 1]}`;
  const daysOff = availability.daysOff.filter((d) => d >= new Date().toISOString().slice(0, 10)).length;

  async function signOut() {
    await getSupabase()?.auth.signOut();
    await fbSignOut();
    router.push("/start");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-[430px] pb-10 lg:mx-0 lg:max-w-2xl">
      <button onClick={back} aria-label="Back" className="glass grid size-11 place-items-center rounded-full text-ink lg:hidden"><ZIcon name="back" /></button>

      <Link href="/settings/profile" className={`${cardCls} mt-4 flex items-center gap-3 p-4 lg:mt-0`}>
        <PersonAvatar name={name} src={profile?.avatar_url} size={56} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[20px] font-bold tracking-[-0.3px]">{name}</span>
          <span className="block truncate text-[13px] text-[#6f6b80]">{handle ? `@${handle}` : "Add an @tag"}</span>
        </span>
        <ChevronRight className="size-4 text-[#a29eb0]" />
      </Link>

      <h2 className="mt-6 mb-2 text-[13px] font-semibold text-[#6f6b80]">What reaches you</h2>
      <div className={`${cardCls} overflow-hidden`}>
        <Row icon={<Bell />} label="When meetings start" value={RING[ring]} onClick={() => setRingOpen(true)} />
        <Row icon={<PhoneIncoming />} label="Who can ring me" value={who} onClick={() => setWhoOpen(true)} />
        <Row icon={<Bell />} label="Notifications" href="/settings/notifications" />
        <Row icon={<Ban />} label="Blocked" href="/settings/blocked" />
      </div>

      <h2 className="mt-6 mb-2 text-[13px] font-semibold text-[#6f6b80]">Your time and money</h2>
      <div className={`${cardCls} overflow-hidden`}>
        <Row icon={<Clock />} label="Hours" value={hours} href="/availability" />
        <Row icon={<CalendarOff />} label="Days off" value={daysOff ? `${daysOff} coming` : "None"} href="/availability#days-off" />
        <Row icon={<CalendarDays />} label="Calendars" href="/settings/calendars" />
        <Row icon={<Landmark />} label="Payouts" href="/settings/payouts" />
      </div>

      <h2 className="mt-6 mb-2 text-[13px] font-semibold text-[#6f6b80]">Recording</h2>
      <div className={`${cardCls} overflow-hidden`}>
        <Row icon={<Mic />} label="Recording" value="Transcript and recap" href="/settings/recording" />
      </div>

      {/* Kept from before, not in the 6 Dec drawing: calls, team, attendance and workspace. */}
      <h2 className="mt-6 mb-2 text-[13px] font-semibold text-[#6f6b80]">More</h2>
      <div className={`${cardCls} overflow-hidden`}>
        <Row icon={<Video />} label="Calls" href="/settings/calls" />
        <Row icon={<Users />} label="Team" href="/settings/team" />
        <Row icon={<BarChart3 />} label="Attendance" href="/attendance" />
        <div className="px-4"><WorkspaceSwitcher row /></div>
      </div>

      <button onClick={signOut} className={`${cardCls} mt-6 h-14 w-full text-[15px] font-semibold text-[#e5484d]`}>Sign out</button>
      <Link href="/settings/account" className="mt-3 block text-center text-[15px] text-[#e5484d]">Delete account</Link>

      <Menu open={ringOpen} onClose={() => setRingOpen(false)} title="When meetings start" note="Your default. A meeting’s page can change it for that meeting." options={Object.values(RING)} value={RING[ring]} pick={(v) => setRing((Object.keys(RING) as RingMode[]).find((k) => RING[k] === v)!)} />
      <Menu open={whoOpen} onClose={() => setWhoOpen(false)} title="Who can ring me" note="Being rung into a call that has just started. Meetings you accepted still ring." options={WHO} value={who} pick={(v) => { setWho(v); try { localStorage.setItem("zora:who-rings", v); } catch {} }} />
    </div>
  );
}
