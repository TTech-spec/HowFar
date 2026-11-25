"use client";
import { SearchButton } from "@/components/app/search";
import { NotificationBell } from "@/components/app/notifications";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronsUpDown, Moon, Settings, Sun, Check, LogOut, ExternalLink, Palette, Sparkles } from "lucide-react";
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
import { AskHowFar } from "@/components/app/ask-howfar";
import { VoiceAssistant } from "@/components/app/voice-assistant";
import { RingWatcher } from "@/components/app/ring";
import { switchWorkspace, useWorkspace } from "@/lib/team";
import { NewActionSheet } from "@/components/app/new-action-sheet";
import { PersonAvatar, ZIcon } from "@/components/app/zora";
import { useSession } from "@/lib/data";
import { getSupabase } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type NavItem = { href: string; label: string; icon: string; also?: string[] };

// The Figma tab bar: Meetings, Items, the raised Meet button, People, Groups.
// Booking links, bookings, attendance, payments, messages and settings live under You — tap your face.
const TAB_ROOTS = ["/dashboard", "/items", "/people", "/groups"];
function useNav(): NavItem[] {
  const { vertical } = useApp();
  const t = verticals[vertical];
  return [
    { href: "/dashboard", label: t.meetings, icon: "tab-meetings", also: ["/meetings", "/meet", "/requests"] },
    { href: "/items", label: "Items", icon: "tab-items" },
    { href: "/people", label: "People", icon: "tab-people" },
    { href: "/groups", label: "Groups", icon: "tab-groups" },
  ];
}

function isActive(pathname: string, item: NavItem) {
  return [item.href, ...(item.also ?? [])].some((h) => pathname === h || pathname.startsWith(h + "/"));
}

function SideLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const active = isActive(pathname, item);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn("flex h-11 items-center gap-3 rounded-sm px-3.5 text-[15px] transition-colors", active ? "bg-surface font-semibold text-ink" : "font-medium text-ink-muted hover:text-ink")}
    >
      <ZIcon name={item.icon} className="size-5" />
      {item.label}
    </Link>
  );
}

function WorkspaceSwitcher({ compact = false }: { compact?: boolean }) {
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
            compact && "w-auto border-0 bg-transparent p-1 shadow-none"
          )}
        >
          <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-accent-text">
            <t.icon className="size-4" />
          </span>
          {!compact && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{wsName}</span>
              <span className="block truncate text-xs text-muted-foreground">{ws.team ? `Team · you’re a ${ws.team.role}` : `${t.label} workspace`}</span>
            </span>
          )}
          <ChevronsUpDown className="size-4 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        {ws.teams.length > 0 && (
          <>
            <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => switchWorkspace(null)}>
              <span className="grid size-6 place-items-center rounded-full bg-accent text-[11px] font-bold text-[#1f1d2b]">{(wsProfile?.full_name || "Me").slice(0, 1)}</span>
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

function UserMenu() {
  const { vertical, theme, toggleTheme } = useApp();
  const t = verticals[vertical];
  const router = useRouter();
  const { profile, live } = useSession();
  const name = profile?.full_name || "You";
  const [photo, setPhoto] = React.useState<string | null>(null);
  React.useEffect(() => setPhoto(profile?.avatar_url ?? null), [profile?.avatar_url]);
  React.useEffect(() => {
    const on = (e: Event) => setPhoto((e as CustomEvent<string>).detail);
    window.addEventListener("hf-avatar", on);
    return () => window.removeEventListener("hf-avatar", on);
  }, []);
  const handle = profile?.username ?? "";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex h-11 w-full items-center gap-2.5 rounded-sm px-3.5 text-left outline-none hover:bg-surface focus-visible:ring-[3px] focus-visible:ring-ring/40">
          <PersonAvatar name={name} src={photo} size={32} />
          <span className="truncate text-sm font-medium">{name.split(" ")[0]}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-60">
        <DropdownMenuLabel>
          <span className="block text-sm text-foreground">{name}</span>
          <span className="font-normal">howfar.app/{handle}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings /> You and settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={handle ? `/book/${handle}` : "/settings"}>
            <ExternalLink /> View booking page
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={toggleTheme}>
          {theme === "dark" ? <Sun /> : <Moon />} {theme === "dark" ? "Light" : "Dark"} mode
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/design">
            <Palette /> Design system
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link
            href="/login"
            onClick={async (e) => {
              const supabase = getSupabase();
              if (!supabase) return;
              e.preventDefault();
              await supabase.auth.signOut();
              router.push("/login");
              router.refresh();
            }}
          >
            <LogOut /> Sign out
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Sidebar() {
  const nav = useNav();
  const { theme, toggleTheme } = useApp();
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
      <div className="mt-auto flex flex-col gap-2">
        <div className="flex items-center gap-1 px-1.5">
          <SearchButton />
          <NotificationBell />
          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === "dark" ? <Sun /> : <Moon />}
          </Button>
        </div>
        <WorkspaceSwitcher />
        <UserMenu />
      </div>
    </div>
  );
}

// Figma "Tab bar": bottom of every tab root. + opens the Meet sheet.
function MobileTabBar() {
  const pathname = usePathname();
  const nav = useNav();
  // The tab bar sits at the bottom of every tab root; deeper screens have a back arrow instead.
  if (!TAB_ROOTS.includes(pathname)) return null;
  const tabs = [nav[0], nav[1], null, nav[2], nav[3]];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-background lg:hidden" aria-label="Primary">
      <div className="mx-auto flex max-w-md items-center px-6 pt-2.5 pb-[max(env(safe-area-inset-bottom),1rem)]">
        {tabs.map((item, idx) => {
          if (!item)
            return (
              <div key={idx} className="relative h-[34px] w-[60px] shrink-0">
                <NewActionSheet>
                  <motion.button aria-label="Meet" whileTap={{ scale: 0.9, rotate: 90 }} whileHover={{ scale: 1.05 }} transition={{ type: "spring", stiffness: 420, damping: 18 }} className="absolute -top-[26px] left-0 grid size-[60px] place-items-center rounded-full bg-brand text-white shadow-[var(--shadow-fab)]">
                    <ZIcon name="plus" className="size-7" />
                  </motion.button>
                </NewActionSheet>
              </div>
            );
          const active = isActive(pathname, item);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={cn("flex min-w-0 flex-1 flex-col items-center gap-1 text-xs", active ? "font-semibold text-ink" : "font-medium text-ink-muted")}>
              <ZIcon name={item.icon} />
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function ConnectionBanner() {
  const { user, loading } = useSession();
  if (!isSupabaseConfigured)
    return (
      <div role="status" className="mb-4 rounded-lg bg-accent-soft px-4 py-2.5 text-[13px] leading-snug text-accent-text">
        <b>Preview mode.</b> No database is connected, so this is sample data saved in this browser only.
      </div>
    );
  if (!loading && !user)
    return (
      <div role="alert" className="mb-4 rounded-lg bg-accent-soft p-3 text-sm">
        You’re not logged in, so there’s nothing to show.{" "}
        <Link href="/login" className="font-bold underline">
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
      <aside className="sticky top-0 hidden h-dvh border-r border-line lg:block">
        <Sidebar />
      </aside>

      <div className="flex min-w-0 flex-col">
        <AnimatePresence mode="wait">
          <motion.main
            key={pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn("mx-auto w-full max-w-[1200px] flex-1 px-6 pt-6 lg:px-12 lg:pt-9 lg:pb-24", TAB_ROOTS.includes(pathname) ? "pb-32" : "pb-6")}
          >
            <ConnectionBanner />
            {ws.team && (
              <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg bg-accent-soft px-4 py-2.5 text-sm">
                <span>
                  You’re working in <b>{ws.team.owner_name || "a team"}</b>’s workspace as a <b className="capitalize">{ws.team.role}</b>.
                </span>
                <button onClick={() => switchWorkspace(null)} className="ml-auto rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-background">
                  Back to mine
                </button>
              </div>
            )}
            {children}
          </motion.main>
        </AnimatePresence>
      </div>

      <MobileTabBar />
      <AskHowFar />
      <VoiceAssistant />
      <RingWatcher />
    </div>
  );
}
