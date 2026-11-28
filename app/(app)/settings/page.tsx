"use client";
import { useBack } from "@/lib/nav";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers";
import { verticals } from "@/lib/verticals";
import { useAvailability, useEventTypes, useSession } from "@/lib/data";
import { useZora } from "@/lib/zora";
import { type RingMode, useRingMode } from "@/components/app/ring";
import { getSupabase } from "@/lib/supabase/client";
import { PersonAvatar, SectionLabel, ZIcon } from "@/components/app/zora";
import { Megaphone, Moon, Search, Sparkles } from "lucide-react";
import { useNotifications } from "@/lib/notifications";
import { WorkspaceSwitcher } from "@/components/app/app-shell";

type RowProps = { icon: React.ReactNode; label: string; value?: string; href?: string; onClick?: () => void };

function Row({ icon, label, value, href, onClick }: RowProps) {
  const inner = (
    <>
      <span className="grid size-5 shrink-0 place-items-center">{icon}</span>
      <span className="min-w-0 flex-1 truncate text-base">{label}</span>
      {value && <span className="shrink-0 text-sm text-ink-muted">{value}</span>}
      <ZIcon name="chevron" className="size-4 text-ink-muted" />
    </>
  );
  const cls = "flex h-14 w-full items-center gap-3.5 border-b border-line text-left last:border-b-0";
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <button onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}
const Group = ({ children }: { children: React.ReactNode }) => <div className="glass mt-2 rounded-[22px] px-4">{children}</div>;

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** You: tap your face, top right of every tab. Everything about you and how the app behaves. */
export default function YouPage() {
  const router = useRouter();
  const back = useBack("/dashboard");
  const { vertical, theme, toggleTheme, dataSaver, setDataSaver } = useApp();
  const t = verticals[vertical];
  const { profile } = useSession();
  const eventTypes = useEventTypes();
  const availability = useAvailability();
  const z = useZora();
  const name = profile?.full_name || z.me?.name || "You";
  const handle = profile?.username ?? z.me?.username ?? "";
  const [host, setHost] = React.useState("");
  const [ring, setRing] = useRingMode();
  const notif = useNotifications();
  const RING: Record<RingMode, string> = { ring: "Ring", vibrate: "Vibrate", notify: "Just notify" };
  const ORDER: RingMode[] = ["ring", "vibrate", "notify"];
  React.useEffect(() => setHost(window.location.host), []);

  const open = DAYS.filter((d) => (availability.weekly[d] ?? []).length > 0).map((d) => d.slice(0, 3));
  const hours = open.length === 0 ? "Not set" : open.length === 1 ? open[0] : `${open[0]}–${open[open.length - 1]}`;
  const types = eventTypes.rows.length;

  async function signOut() {
    await getSupabase()?.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <button onClick={back} aria-label="Back" className="glass grid size-11 place-items-center rounded-full text-ink transition-transform active:scale-90 lg:hidden">
        <ZIcon name="back" />
      </button>
      <div className="pt-3 lg:pt-0">
        <PersonAvatar name={name} src={profile?.avatar_url} size={72} />
      </div>
      <p className="mt-3.5 truncate text-sm text-ink-muted">{handle ? `@${handle} · ${host}/book/${handle}` : "Pick a username below to get your booking link"}</p>
      <h1 className="mt-1 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">{name}</h1>

      <SectionLabel className="mt-[22px]">Your {t.meetings.toLowerCase()}</SectionLabel>
      <Group>
        <Row icon={<ZIcon name="calendar-sm" className="size-5" />} label="Booking links" value={`${types} ${types === 1 ? "type" : "types"}`} href="/event-types" />
        <Row icon={<ZIcon name="tab-items" className="size-5" />} label="Bookings" href="/bookings" />
        <Row icon={<ZIcon name="clock" className="size-5" />} label="Availability" value={hours} href="/availability" />
        <Row icon={<ZIcon name="tab-people" className="size-5" />} label="Attendance" href="/attendance" />
        <Row icon={<ZIcon name="bell" className="size-5" />} label="When Zora rings you" value={RING[ring]} onClick={() => setRing(ORDER[(ORDER.indexOf(ring) + 1) % 3])} />
        <Row icon={<ZIcon name="clock" className="size-5" />} label="Reminders" href="/settings/reminders" />
      </Group>

      <SectionLabel className="mt-[18px]">Money</SectionLabel>
      <Group>
        <Row icon={<ZIcon name="card" className="size-5" />} label={t.money} href="/giving" />
      </Group>

      <SectionLabel className="mt-[18px]">App</SectionLabel>
      <Group>
        <Row icon={<ZIcon name="bell" className="size-5" />} label="Notifications" value={notif.unread ? `${notif.unread} new` : undefined} href="/notifications" />
        <Row icon={<Search className="size-5" strokeWidth={1.6} />} label="Search" onClick={() => window.dispatchEvent(new Event("howfar:search"))} />
        <Row icon={<Sparkles className="size-5" strokeWidth={1.6} />} label="Ask Zora" onClick={() => window.dispatchEvent(new Event("howfar:ask"))} />
        <Row icon={<Megaphone className="size-5" strokeWidth={1.6} />} label="Messages" href="/messages" />
        <Row icon={<ZIcon name="leaf" className="size-5" />} label="Data saver" value={dataSaver ? "On" : "Off"} onClick={() => setDataSaver(!dataSaver)} />
        <Row icon={<ZIcon name="globe" className="size-5" />} label="Calendar" href="/calendar" />
        <Row icon={<Moon className="size-5" strokeWidth={1.6} />} label="Dark mode" value={theme === "dark" ? "On" : "Off"} onClick={toggleTheme} />
      </Group>

      <SectionLabel className="mt-[18px]">Workspace</SectionLabel>
      <Group>
        <WorkspaceSwitcher row />
      </Group>

      <SectionLabel className="mt-[18px]">You</SectionLabel>
      <Group>
        <Row icon={<ZIcon name="tab-people" className="size-5" />} label="Your profile" value={handle ? `@${handle}` : "Set a username"} href="/settings/profile" />
        <Row icon={<ZIcon name="video" className="size-5" />} label="Calls" href="/settings/calls" />
        <Row icon={<ZIcon name="tab-groups" className="size-5" />} label="Team" href="/settings/team" />
        <Row icon={<ZIcon name="person" className="size-5" />} label="Account" href="/settings/account" />
      </Group>

      <button onClick={signOut} className="glass mt-6 h-14 w-full rounded-full text-[17px] font-semibold text-danger transition-transform active:scale-[0.98]">
        Sign out
      </button>
    </div>
  );
}
