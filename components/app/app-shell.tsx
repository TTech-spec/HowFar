"use client";
import { SearchHost } from "@/components/app/search";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronsUpDown, Moon, Settings, Sun, Check, LogOut, ExternalLink, Palette, Sparkles, Home, List, Users, Search, Plus, Ticket } from "lucide-react";
import { cn } from "@/lib/utils";
import { industryToVertical, verticalOrder, verticalToIndustry, verticals, type Vertical } from "@/lib/verticals";
import { useApp } from "@/components/providers";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AskZora } from "@/components/app/ask-howfar";
import { VoiceAssistant } from "@/components/app/voice-assistant";
import { RingWatcher } from "@/components/app/ring";
import { NavTracker } from "@/lib/nav";
import { RouteFx } from "@/components/app/fx";
import { switchWorkspace, useWorkspace } from "@/lib/team";
import { NewActionSheet } from "@/components/app/new-action-sheet";
import { PersonAvatar, ZIcon } from "@/components/app/zora";
import { useSession } from "@/lib/data";
import { useZora } from "@/lib/zora";
import { getSupabase } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type NavItem = { href: string; label: string; icon: string; also?: string[] };

// The Figma tab bar: Meetings, Items, the raised Meet button, People, Groups.
// Booking links, bookings, attendance, payments, messages and settings live under You — tap your face.
const TAB_ROOTS = ["/dashboard", "/items", "/people", "/groups", "/booking", "/search"];
// Soft glass: the tab bar also floats over a meeting's own page and a request.
const withTabs = (p: string) => TAB_ROOTS.includes(p) || /^\/(meetings|requests)\/[^/]+$/.test(p);
type TabIcon = React.ComponentType<{ className?: string; strokeWidth?: number; fill?: string }>;
const ICONS: Record<string, TabIcon> = { meetings: Home, items: List, people: Users, booking: Ticket, search: Search };
// Soft glass: four places. Groups live inside People; the calendar is a view of Meetings.
function useNav(): NavItem[] {
  const { vertical } = useApp();
  const t = verticals[vertical];
  return [
    { href: "/dashboard", label: t.meetings, icon: "meetings", also: ["/meetings", "/meet", "/requests", "/calendar"] },
    { href: "/items", label: "Items", icon: "items" },
    { href: "/people", label: "People", icon: "people", also: ["/groups"] },
    { href: "/booking", label: "Booking", icon: "booking", also: ["/bookings", "/event-types", "/availability"] },
    { href: "/search", label: "Search", icon: "search" },
  ];
}

function isActive(pathname: string, item: NavItem) {
  return [item.href, ...(item.also ?? [])].some((h) => pathname === h || pathname.startsWith(h + "/"));
}

function SideLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const active = isActive(pathname, item);
  const Icon = ICONS[item.icon];
  return (
    <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("relative flex h-12 items-center gap-3 rounded-full px-4 text-[15px] transition-colors", active ? "font-semibold text-accent-text" : "font-medium text-ink-muted hover:text-ink")}>
      {active && <motion.span layoutId="side-pill" className="absolute inset-0 rounded-full bg-accent-soft" transition={{ type: "spring", stiffness: 480, damping: 38 }} />}
      <motion.span className="relative grid" animate={{ scale: active ? 1.08 : 1 }} transition={{ type: "spring", stiffness: 400, damping: 16 }}>
        <Icon className="size-5" strokeWidth={1.75} fill={active && item.icon === "meetings" ? "currentColor" : "none"} />
      </motion.span>
      <span className="relative">{item.label}</span>
    </Link>
  );
}

export function WorkspaceSwitcher({ compact = false, row = false }: { compact?: boolean; row?: boolean }) {
  const { profile: wsProfile, user } = useSession();
  const ws = useWorkspace(user);
  const wsName = ws.team ? ws.team.owner_name || "Team workspace" : wsProfile?.full_name || "My workspace";
  const { vertical, setVertical } = useApp();
  const t = verticals[vertical];
  // The workspace follows the industry saved on the profile (chosen in onboarding).
  const synced = React.useRef(false);
  React.useEffect(() => {
    if (synced.current || !wsProfile) return;
    synced.current = true;
    const v = industryToVertical[wsProfile.industry ?? ""];
    if (v && v !== vertical) setVertical(v);
  }, [wsProfile, vertical, setVertical]);
  function choose(v: Vertical) {
    setVertical(v);
    if (wsProfile) getSupabase()?.from("profiles").update({ industry: verticalToIndustry[v] }).eq("id", wsProfile.id).then(() => {});
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className={cn(
            "flex w-full items-center gap-2.5 rounded-sm bg-surface p-2 text-left transition-colors hover:bg-surface/70 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
            compact && "w-auto border-0 bg-transparent p-1 shadow-none",
            // Inside a settings card: same height, icon and type as the rows around it.
            row && "min-h-14 gap-3.5 rounded-none bg-transparent px-0 py-2 hover:bg-transparent"
          )}
        >
          {row ? (
            <span className="grid size-5 shrink-0 place-items-center"><t.icon className="size-5" strokeWidth={1.6} /></span>
          ) : (
            <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-accent-text">
              <t.icon className="size-4" />
            </span>
          )}
          {!compact && (
            <span className="min-w-0 flex-1">
              <span className={cn("block truncate", row ? "text-base" : "text-sm font-semibold")}>{wsName}</span>
              <span className={cn("block truncate text-muted-foreground", row ? "text-[13px]" : "text-xs")}>{ws.team ? `Team · you’re a ${ws.team.role}` : `${t.label} workspace`}</span>
            </span>
          )}
          {row ? <ZIcon name="chevron" className="size-4 text-ink-muted" /> : <ChevronsUpDown className="size-4 text-muted-foreground" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        {ws.teams.length > 0 && (
          <>
            <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => switchWorkspace(null)}>
              <span className="grid size-6 place-items-center rounded-full bg-brand text-[11px] font-bold text-white">{(wsProfile?.full_name || "Me").slice(0, 1)}</span>
              <span className="flex-1">
                <span className="block text-foreground">{wsProfile?.full_name || "My workspace"}</span>
                <span className="block text-xs text-muted-foreground">Yours</span>
              </span>
              {!ws.team && <Check className="!text-primary" />}
            </DropdownMenuItem>
            {ws.teams.map((tm) => (
              <DropdownMenuItem key={tm.owner_id} onSelect={() => switchWorkspace(tm.owner_id)}>
                {tm.owner_avatar ? <img src={tm.owner_avatar} alt="" className="size-6 rounded-full object-cover" /> : <span className="grid size-6 place-items-center rounded-full bg-muted text-[11px] font-bold">{(tm.owner_name || "T").slice(0, 1)}</span>}
                <span className="flex-1">
                  <span className="block text-foreground">{tm.owner_name || "Team workspace"}</span>
                  <span className="block text-xs text-muted-foreground capitalize">{tm.role}</span>
                </span>
                {ws.team?.owner_id === tm.owner_id && <Check className="!text-primary" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuLabel>Workspace type</DropdownMenuLabel>
        {verticalOrder.map((v) => {
          const it = verticals[v];
          return (
            <DropdownMenuItem key={v} onSelect={() => choose(v)}>
              <it.icon />
              <span className="flex-1">
                <span className="block text-foreground">{it.label}</span>
                <span className="block text-xs text-muted-foreground">{it.tagline}</span>
              </span>
              {v === vertical && <Check className="!text-primary" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// Figma sidebar: the name, the four places, and you at the bottom. Everything else is under You.
function Sidebar() {
  const nav = useNav();
  const pathname = usePathname();
  const { profile } = useSession();
  const z = useZora();
  const name = profile?.full_name || z.me?.name || "You";
  const [photo, setPhoto] = React.useState<string | null>(null);
  React.useEffect(() => setPhoto(profile?.avatar_url ?? null), [profile?.avatar_url]);
  React.useEffect(() => {
    const on = (e: Event) => setPhoto((e as CustomEvent<string>).detail);
    window.addEventListener("hf-avatar", on);
    return () => window.removeEventListener("hf-avatar", on);
  }, []);
  const onYou = pathname === "/settings";
  return (
    <div className="flex h-full flex-col px-4 py-7">
      <Link href="/dashboard" className="flex h-10 items-center px-3.5">
        <Logo />
      </Link>
      <nav className="flex flex-col gap-1 pt-7" aria-label="Primary">
        {nav.map((i) => (
          <SideLink key={i.href} item={i} />
        ))}
      </nav>
      <Link href="/settings" aria-current={onYou ? "page" : undefined} className={cn("mt-auto flex h-12 items-center gap-2.5 rounded-full px-3", onYou && "bg-accent-soft")}>
        <PersonAvatar name={name} src={photo} size={32} />
        <span className="truncate text-sm font-medium">{name.split(" ")[0]}</span>
      </Link>
    </div>
  );
}

// Soft glass "Tab bar": a floating frosted bar with four places. The active one sits on a periwinkle pill.
function MobileTabBar() {
  const pathname = usePathname();
  const nav = useNav();
  // The tab bar floats over every tab root; deeper screens have a back arrow instead.
  if (!withTabs(pathname)) return null;
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] lg:hidden" data-tabs aria-label="Primary">
      <div className="glass pointer-events-auto mx-auto flex h-[62px] max-w-md items-center rounded-full p-1 shadow-[0_10px_30px_rgba(60,50,120,0.14)]">
        {nav.map((item) => {
          const active = isActive(pathname, item);
          const Icon = ICONS[item.icon];
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={cn("relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px]", active ? "font-semibold text-accent-text" : "font-medium text-ink-muted")}>
              {active && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-full bg-accent-soft" transition={{ type: "spring", stiffness: 480, damping: 36 }} />}
              <motion.span className="relative grid" animate={active ? { y: [0, -3, 0], scale: [1, 1.12, 1] } : { y: 0, scale: 1 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
                <Icon className="size-[22px]" strokeWidth={1.75} fill={active && item.icon === "meetings" ? "currentColor" : "none"} />
              </motion.span>
              <span className="relative max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

// Soft glass "New meeting button": floating over the Meetings screen. Arrives with its label, then shrinks to a round + so it stays out of the way.
function NewMeetingFab() {
  const pathname = usePathname();
  const [compact, setCompact] = React.useState(false);
  React.useEffect(() => {
    if (pathname !== "/dashboard") return;
    setCompact(false);
    const shrink = () => setCompact(true);
    const t = setTimeout(shrink, 1600);
    window.addEventListener("scroll", shrink, { passive: true, once: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("scroll", shrink);
    };
  }, [pathname]);
  if (pathname !== "/dashboard") return null;
  return (
    <div className="fab-lift pointer-events-none fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),1.5rem)+74px)] z-40 px-6 lg:hidden">
      <div className="mx-auto flex max-w-md justify-end">
        <NewActionSheet>
          <motion.button aria-label="New meeting" whileTap={{ scale: 0.94 }} transition={{ type: "spring", stiffness: 420, damping: 30 }} className="pointer-events-auto flex h-14 items-center rounded-full bg-brand px-4 text-[17px] font-semibold text-white shadow-[var(--shadow-fab)] ring-2 ring-white/40">
            <Plus className="size-6 shrink-0" strokeWidth={2} />
            <AnimatePresence initial={false}>
              {!compact && (
                <motion.span key="label" initial={{ width: 0, opacity: 0 }} animate={{ width: "auto", opacity: 1 }} exit={{ width: 0, opacity: 0 }} transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden whitespace-nowrap">
                  <span className="block pr-1.5 pl-2.5">New meeting</span>
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </NewActionSheet>
      </div>
    </div>
  );
}

function ConnectionBanner() {
  const { user, loading } = useSession();
  if (!isSupabaseConfigured && !isFirebaseConfigured)
    return (
      <div role="status" className="mb-4 rounded-lg bg-accent-soft px-4 py-2.5 text-[13px] leading-snug text-accent-text">
        <b>Preview mode.</b> No database is connected, so this is sample data saved in this browser only.
      </div>
    );
  if (!loading && !user)
    return (
      <div role="alert" className="mb-4 rounded-lg bg-accent-soft p-3 text-sm">
        You’re not logged in, so there’s nothing to show.{" "}
        <Link href="/start" className="font-bold underline">
          Log in
        </Link>
      </div>
    );
  return null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useSession();
  const ws = useWorkspace(user);
  const router = useRouter();
  // Came from a team invite link before logging in: go back to it.
  React.useEffect(() => {
    if (!user) return;
    try {
      const t = localStorage.getItem("hf-pending-team");
      if (t) {
        localStorage.removeItem("hf-pending-team");
        router.push(`/team/${t}`);
      }
    } catch {}
  }, [user, router]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh border-r border-white/60 bg-white/30 backdrop-blur-xl lg:block">
        <Sidebar />
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* Plain CSS fade on each page. (The old fade-out-then-in could get stuck invisible on iPhone.) */}
        <main
            key={pathname}
            className={cn("route-in mx-auto w-full max-w-[1200px] flex-1 px-6 pt-6 lg:px-12 lg:pt-9 lg:pb-24", withTabs(pathname) ? "pb-44" : "pb-6")}
          >
            <ConnectionBanner />
            {ws.team && (
              <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg bg-accent-soft px-4 py-2.5 text-sm">
                <span>
                  You’re working in <b>{ws.team.owner_name || "a team"}</b>’s workspace as a <b className="capitalize">{ws.team.role}</b>.
                </span>
                <button onClick={() => switchWorkspace(null)} className="ml-auto rounded-full bg-brand px-3 py-1.5 text-xs font-semibold text-white">
                  Back to mine
                </button>
              </div>
            )}
            {children}
        </main>
      </div>

      <NewMeetingFab />
      <MobileTabBar />
      <AskZora />
      <VoiceAssistant />
      <RingWatcher />
      <NavTracker />
      <RouteFx routeKey={pathname} />
      <SearchHost />
    </div>
  );
}
