"use client";
import { SearchButton } from "@/components/app/search";
import { NotificationBell } from "@/components/app/notifications";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  CalendarCheck2,
  CalendarClock,
  ChevronsUpDown,
  ClipboardCheck,
  HandCoins,
  LayoutDashboard,
  LayoutGrid,
  Megaphone,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Video,
  Wallet,
  Layers,
  Check,
  LogOut,
  ExternalLink,
  Palette,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { industryToVertical, verticalOrder, verticalToIndustry, verticals, type Vertical } from "@/lib/verticals";
import { useApp } from "@/components/providers";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { AskHowFar } from "@/components/app/ask-howfar";
import { VoiceAssistant } from "@/components/app/voice-assistant";
import { switchWorkspace, useWorkspace } from "@/lib/team";
import { NewActionSheet } from "@/components/app/new-action-sheet";
import { useSession } from "@/lib/data";
import { getSupabase } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; badge?: string };

function useNav(): { main: NavItem[]; manage: NavItem[] } {
  const { vertical } = useApp();
  const t = verticals[vertical];
  const moneyIcon = vertical === "church" ? HandCoins : Wallet;
  return {
    main: [
      { href: "/dashboard", label: "Home", icon: LayoutDashboard },
      { href: "/bookings", label: "Bookings", icon: CalendarCheck2 },
      { href: "/meetings", label: t.meetings, icon: Video },
      { href: "/attendance", label: "Attendance", icon: ClipboardCheck },
      { href: "/giving", label: t.money, icon: moneyIcon },
    ],
    manage: [
      { href: "/event-types", label: "Event types", icon: Layers },
      { href: "/availability", label: "Availability", icon: CalendarClock },
      { href: "/messages", label: "Messages", icon: Megaphone },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  };
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

function NavLink({ item, onClick }: { item: NavItem; onClick?: () => void }) {
  const pathname = usePathname();
  const active = isActive(pathname, item.href);
  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={cn(
        "group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground",
        active && "text-foreground"
      )}
    >
      {active && (
        <motion.span
          layoutId="sidebar-active"
          className="absolute inset-0 rounded-lg bg-sidebar-accent"
          transition={{ type: "spring", stiffness: 500, damping: 40 }}
        />
      )}
      <item.icon className={cn("relative size-[18px]", active && "text-primary")} />
      <span className="relative flex-1">{item.label}</span>
      {item.badge && (
        <span className="relative rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">{item.badge}</span>
      )}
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
            "flex w-full items-center gap-2.5 rounded-xl border bg-card p-2 text-left shadow-xs transition-colors hover:bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
            compact && "w-auto border-0 bg-transparent p-1 shadow-none"
          )}
        >
          <span className="grid size-8 place-items-center rounded-lg bg-accent text-accent-foreground">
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
              <span className="grid size-6 place-items-center rounded-full bg-accent text-[11px] font-extrabold text-[#1c1b17]">{(wsProfile?.full_name || "Me").slice(0, 1)}</span>
              <span className="flex-1">
                <span className="block text-foreground">{wsProfile?.full_name || "My workspace"}</span>
                <span className="block text-xs text-muted-foreground">Yours</span>
              </span>
              {!ws.team && <Check className="!text-primary" />}
            </DropdownMenuItem>
            {ws.teams.map((tm) => (
              <DropdownMenuItem key={tm.owner_id} onSelect={() => switchWorkspace(tm.owner_id)}>
                {tm.owner_avatar ? <img src={tm.owner_avatar} alt="" className="size-6 rounded-full object-cover" /> : <span className="grid size-6 place-items-center rounded-full bg-muted text-[11px] font-extrabold">{(tm.owner_name || "T").slice(0, 1)}</span>}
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
        <button className="rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40">
          <Avatar className="size-9 ring-2 ring-background">
            {photo && <AvatarImage src={photo} alt="" className="object-cover" />}
            <AvatarFallback className="bg-accent font-bold text-accent-foreground">{name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <span className="block text-sm text-foreground">{name}</span>
          <span className="font-normal">howfar.app/{handle}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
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

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const nav = useNav();
  return (
    <div className="flex h-full flex-col gap-4 p-3">
      <div className="px-2 pt-2">
        <Logo />
      </div>
      <WorkspaceSwitcher />
      <nav className="flex flex-col gap-0.5">
        {nav.main.map((i) => (
          <NavLink key={i.href} item={i} onClick={onNavigate} />
        ))}
      </nav>
      <div className="px-3 pt-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Manage</div>
      <nav className="-mt-2 flex flex-col gap-0.5">
        {nav.manage.map((i) => (
          <NavLink key={i.href} item={i} onClick={onNavigate} />
        ))}
      </nav>
    </div>
  );
}

function MobileTabBar() {
  const pathname = usePathname();
  const nav = useNav();
  const [moreOpen, setMoreOpen] = React.useState(false);
  const tabs = [nav.main[0], nav.main[1], null, nav.main[2]] as (NavItem | null)[];
  const moreActive = [...nav.main.slice(3), ...nav.manage].some((i) => isActive(pathname, i.href));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/90 pb-safe backdrop-blur-lg lg:hidden" aria-label="Primary">
      <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pt-1.5">
        {tabs.map((item, idx) =>
          item ? (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] font-medium text-muted-foreground",
                isActive(pathname, item.href) && "text-primary"
              )}
            >
              <item.icon className="size-[22px]" />
              {item.label}
              {item.badge && <span className="absolute top-0.5 right-[22%] size-2 rounded-full bg-destructive ring-2 ring-card" />}
            </Link>
          ) : (
            <div key={idx} className="flex justify-center">
              <NewActionSheet>
                <button
                  aria-label="Create new"
                  className="-mt-5 grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-background transition-transform active:scale-95"
                >
                  <Plus className="size-6" />
                </button>
              </NewActionSheet>
            </div>
          )
        )}
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetTrigger asChild>
            <button
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] font-medium text-muted-foreground",
                moreActive && "text-primary"
              )}
            >
              <LayoutGrid className="size-[22px]" />
              More
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className="p-4">
            <SheetTitle className="px-1">More</SheetTitle>
            <div className="grid grid-cols-3 gap-2">
              {[...nav.main.slice(3), ...nav.manage].map((i) => (
                <Link
                  key={i.href}
                  href={i.href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-xl border bg-card p-3 text-xs font-medium",
                    isActive(pathname, i.href) && "border-primary bg-secondary"
                  )}
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-muted">
                    <i.icon className="size-5" />
                  </span>
                  {i.label}
                </Link>
              ))}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
}

function ConnectionBanner() {
  const { user, loading } = useSession();
  if (!isSupabaseConfigured)
    return (
      <div role="alert" className="mb-4 rounded-xl border-[1.5px] border-destructive bg-destructive/10 p-3 text-sm">
        <b>Not connected to the database.</b> This build has the Supabase URL: <b>{process.env.NEXT_PUBLIC_SUPABASE_URL_FOUND ? "yes" : "no"}</b>, the Supabase key: <b>{process.env.NEXT_PUBLIC_SUPABASE_KEY_FOUND ? "yes" : "no"}</b>. In Vercel → Settings → Environment Variables, add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> with <b>Production</b> ticked, then Deployments → ⋯ → <b>Redeploy</b>. Variables only take effect after a new deploy.
      </div>
    );
  if (!loading && !user)
    return (
      <div role="alert" className="mb-4 rounded-xl border-[1.5px] border-foreground bg-accent/40 p-3 text-sm">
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
  const { theme, toggleTheme } = useApp();
  const [drawer, setDrawer] = React.useState(false);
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
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh border-r bg-sidebar lg:block">
        <SidebarBody />
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-lg sm:px-6 lg:h-16">
          <Sheet open={drawer} onOpenChange={setDrawer}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="hidden sm:inline-flex lg:hidden" aria-label="Open navigation">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="bg-sidebar p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SidebarBody onNavigate={() => setDrawer(false)} />
            </SheetContent>
          </Sheet>
          <div className="flex items-center gap-1 sm:hidden">
            <Logo withText={false} />
            <WorkspaceSwitcher compact />
          </div>

          <SearchButton />

          <div className="flex items-center gap-1 sm:ml-auto">
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme" className="hidden sm:inline-flex">
              {theme === "dark" ? <Sun /> : <Moon />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-primary lg:hidden"
              aria-label="Ask HowFar"
              onClick={() => window.dispatchEvent(new Event("howfar:ask"))}
            >
              <Sparkles />
            </Button>
            <NotificationBell />
            <NewActionSheet>
              <Button className="hidden md:inline-flex">
                <Plus /> New
              </Button>
            </NewActionSheet>
            <UserMenu />
          </div>
        </header>

        <AnimatePresence mode="wait">
          <motion.main
            key={pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-24"
          >
            <ConnectionBanner />
            {ws.team && (
              <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-accent/40 px-4 py-2.5 text-sm">
                <span>
                  You’re working in <b>{ws.team.owner_name || "a team"}</b>’s workspace as a <b className="capitalize">{ws.team.role}</b>.
                </span>
                <button onClick={() => switchWorkspace(null)} className="ml-auto rounded-full bg-foreground px-3 py-1 text-xs font-extrabold text-background">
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
    </div>
  );
}
