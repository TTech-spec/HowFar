"use client";
import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, Bell, Check, Moon, Plus, Sparkles, Sun } from "lucide-react";
import { useApp } from "@/components/providers";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { attendanceStyles } from "@/components/app/status-badge";
import { cn } from "@/lib/utils";

const colors = [
  { name: "primary", cls: "bg-primary", fg: "text-primary-foreground", note: "Lagos green: actions, links, focus" },
  { name: "accent", cls: "bg-accent", fg: "text-accent-foreground", note: "Marigold: giving, highlights, celebration" },
  { name: "secondary", cls: "bg-secondary", fg: "text-secondary-foreground", note: "Selected / soft surfaces" },
  { name: "muted", cls: "bg-muted", fg: "text-muted-foreground", note: "Wells, inactive chips" },
  { name: "success", cls: "bg-success", fg: "text-success-foreground", note: "Present · paid · confirmed" },
  { name: "warning", cls: "bg-warning", fg: "text-warning-foreground", note: "Late · pending · risk" },
  { name: "destructive", cls: "bg-destructive", fg: "text-destructive-foreground", note: "Absent · failed · leave · LIVE" },
  { name: "info", cls: "bg-info", fg: "text-info-foreground", note: "Excused · approval · polls" },
  { name: "stage", cls: "bg-stage", fg: "text-white", note: "Meeting room canvas (always dark)" },
];

const patterns = [
  ["Navigation", "Bottom tab bar + raised “New” + More sheet", "264px sidebar with workspace switcher"],
  ["Dialogs", "Bottom sheet with grab handle", "Centred modal (max-w-lg)"],
  ["Lists / tables", "Stacked cards with inline primary action", "Data table with row menu"],
  ["Forms", "Single column, sticky save bar above tab bar", "Two columns: form + sticky live preview"],
  ["Meeting panels", "Bottom sheet with chip tabs", "360px side panel with animated tabs"],
  ["Booking flow", "Stepper → sticky full-width CTA", "Summary rail + calendar + slots in one card"],
  ["Settings nav", "Horizontal scrolling chips", "Vertical anchor list"],
  ["Ask HowFar (AI)", "Full-height panel above tab bar", "380×560 floating card bottom-right"],
];

function Section({ id, title, children, desc }: { id: string; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 py-10">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {desc && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{desc}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export default function DesignSystemPage() {
  const { theme, toggleTheme } = useApp();
  const [pop, setPop] = React.useState(0);
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Button variant="ghost" size="icon-sm" asChild aria-label="Back">
            <Link href="/dashboard">
              <ArrowLeft />
            </Link>
          </Button>
          <Logo />
          <Badge variant="secondary">Design system v0.1</Badge>
          <Button variant="ghost" size="icon" className="ml-auto" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === "dark" ? <Sun /> : <Moon />}
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl divide-y px-4 sm:px-6">
        <div className="py-12">
          <h1 className="text-4xl font-semibold tracking-tight">HowFar design system</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            shadcn/ui components (Radix + Tailwind v4) re-themed with our own tokens, Framer Motion for movement, Lucide icons, and React Hook Form + Zod for every form.
            Principles: <b className="text-foreground">mobile-first</b>, <b className="text-foreground">low-data</b>, <b className="text-foreground">warm &amp; trustworthy</b>, and <b className="text-foreground">AI drafts, humans decide</b>.
          </p>
        </div>

        <Section id="color" title="Colour" desc="OKLCH tokens defined in app/globals.css, with a light and dark set. Semantic colours double as attendance and payment states.">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {colors.map((c) => (
              <div key={c.name} className="overflow-hidden rounded-xl border">
                <div className={cn("flex h-20 items-end p-3 text-xs font-semibold", c.cls, c.fg)}>{c.name}</div>
                <div className="p-3 text-xs text-muted-foreground">{c.note}</div>
              </div>
            ))}
          </div>
        </Section>

        <Section id="type" title="Typography" desc="Geist Sans, with tabular numbers for money, counts and times. Tight tracking on headings.">
          <div className="space-y-4">
            <div className="text-5xl font-semibold tracking-tight">Schedule, meet &amp; get paid</div>
            <div className="text-3xl font-semibold tracking-tight">Page title · 28/30</div>
            <div className="text-xl font-semibold">Section title · 20</div>
            <div className="text-base">Body · 16 (mobile inputs stay 16px to stop iOS from zooming)</div>
            <div className="text-sm text-muted-foreground">Secondary · 14 muted</div>
            <div className="text-2xl font-semibold tabular-nums">₦1,250,000 · 331 / 360</div>
            <div className="font-mono text-sm">*737*000*8823# · 4827</div>
          </div>
        </Section>

        <Section id="components" title="Components">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Buttons</CardTitle>
                <CardDescription>Minimum 40px tall. Primary actions on mobile are 48px.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button>Primary</Button>
                <Button variant="accent">Give</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="destructive">Leave</Button>
                <Button size="icon" aria-label="Add">
                  <Plus />
                </Button>
                <Button variant="outline" size="sm" className="border-primary/30 text-primary">
                  <Sparkles /> Write with AI
                </Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Badges &amp; status</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Badge variant="success">Confirmed</Badge>
                <Badge variant="warning">Awaiting payment</Badge>
                <Badge variant="info">Needs approval</Badge>
                <Badge variant="destructive">No-show</Badge>
                <Badge variant="accent">Draft</Badge>
                <Badge variant="live">LIVE</Badge>
                <Badge variant="outline">Cancelled</Badge>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Form controls</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="ds-in">Input</Label>
                  <Input id="ds-in" placeholder="you@church.org" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="ds-err" className="text-destructive">
                    Invalid
                  </Label>
                  <Input id="ds-err" aria-invalid defaultValue="amina@" />
                  <p className="text-xs font-medium text-destructive">Enter a valid email address</p>
                </div>
                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 text-sm">
                    <Switch defaultChecked /> Switch
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox defaultChecked /> Checkbox
                  </label>
                </div>
                <Slider defaultValue={[60]} aria-label="Slider" />
                <Progress value={62} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Attendance chips</CardTitle>
                <CardDescription>40px tap targets. One tap marks, a second tap clears.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  {(["present", "late", "absent", "excused"] as const).map((s) => (
                    <div key={s} className="flex flex-col items-center gap-1">
                      <span className={cn("grid size-10 place-items-center rounded-lg border text-xs font-semibold", attendanceStyles[s].chip)}>{s[0].toUpperCase()}</span>
                      <span className="text-[11px] text-muted-foreground">{attendanceStyles[s].label}</span>
                    </div>
                  ))}
                </div>
                <Tabs defaultValue="a">
                  <TabsList>
                    <TabsTrigger value="a">Upcoming</TabsTrigger>
                    <TabsTrigger value="b">Pending</TabsTrigger>
                    <TabsTrigger value="c">Past</TabsTrigger>
                  </TabsList>
                </Tabs>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline">Open responsive dialog</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Responsive dialog</DialogTitle>
                      <DialogDescription>A bottom sheet below 640px and a centred modal above it. Resize the window to see both.</DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                      <Button>Got it</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardContent>
            </Card>
          </div>
        </Section>

        <Section id="motion" title="Motion" desc="Framer Motion. Springs for physical things, 150–300ms eases for fades. prefers-reduced-motion is respected globally via <MotionConfig reducedMotion='user'>.">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card className="flex flex-col items-center gap-3 p-6">
              <motion.button
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.92 }}
                onClick={() => setPop((p) => p + 1)}
                className="grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg"
                aria-label="Tap me"
              >
                <Bell className="size-6" />
              </motion.button>
              <span className="text-xs text-muted-foreground">Tap: scale 0.92 · hover lift</span>
            </Card>
            <Card className="relative flex flex-col items-center gap-3 overflow-hidden p-6">
              <div className="flex h-14 items-end gap-1">
                {[0, 1, 2, 3, 4].map((i) => (
                  <motion.span key={`${pop}-${i}`} initial={{ height: 0 }} animate={{ height: 12 + i * 10 }} transition={{ delay: i * 0.05, type: "spring", stiffness: 300, damping: 18 }} className="w-3 rounded bg-accent" />
                ))}
              </div>
              <span className="text-xs text-muted-foreground">Stagger 50ms · spring</span>
            </Card>
            <Card className="flex flex-col items-center gap-3 p-6">
              <motion.div key={pop} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14 }} className="grid size-14 place-items-center rounded-full bg-success text-success-foreground">
                <Check className="size-7" strokeWidth={3} />
              </motion.div>
              <span className="text-xs text-muted-foreground">Success pop (booking, giving)</span>
            </Card>
          </div>
        </Section>

        <Section id="responsive" title="Mobile ↔ desktop patterns" desc="Breakpoints: sm 640 · md 768 · lg 1024 (sidebar appears) · xl 1280. Design at 375 first, then expand.">
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Pattern</th>
                    <th className="px-4 py-3 font-medium">Mobile (&lt; 1024)</th>
                    <th className="px-4 py-3 font-medium">Desktop (≥ 1024)</th>
                  </tr>
                </thead>
                <tbody>
                  {patterns.map(([a, b, c]) => (
                    <tr key={a} className="border-b last:border-0">
                      <td className="px-4 py-3 font-medium">{a}</td>
                      <td className="px-4 py-3 text-muted-foreground">{b}</td>
                      <td className="px-4 py-3 text-muted-foreground">{c}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </Section>

        <Section id="screens" title="Screens">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["/", "Landing"],
              ["/login", "Sign in"],
              ["/onboarding", "Onboarding: “What do you do?”"],
              ["/dashboard", "Dashboard (per vertical)"],
              ["/bookings", "Bookings"],
              ["/event-types", "Event types"],
              ["/event-types/new", "Event type builder (RHF + Zod)"],
              ["/availability", "Availability"],
              ["/meetings", "Meetings"],
              ["/meetings/m9", "Post-meeting AI summary"],
              ["/attendance", "Attendance register"],
              ["/giving", "Giving / earnings"],
              ["/messages", "Broadcasts + Write with AI"],
              ["/settings", "Settings"],
              ["/book/tunde", "Public booking page"],
              ["/book/tunde/coaching-session", "Booking flow + local payment"],
              ["/give/grace-assembly", "Public giving page"],
              ["/room/live-demo", "Meeting room (lobby → stage)"],
            ].map(([href, label]) => (
              <Link key={href} href={href} className="flex items-center justify-between rounded-lg border bg-card px-4 py-3 text-sm transition-colors hover:border-primary/40 hover:bg-secondary/40">
                {label}
                <code className="text-xs text-muted-foreground">{href}</code>
              </Link>
            ))}
          </div>
        </Section>
      </main>
    </div>
  );
}
