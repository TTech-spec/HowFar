"use client";
import * as React from "react";
import { Building2, Languages, Lock, Palette, ShieldCheck, Sparkles, Users, Webhook, Baby, Mic } from "lucide-react";
import { toast } from "sonner";
import { ProfileCard } from "@/components/app/profile-card";
import { useApp } from "@/components/providers";
import { verticals } from "@/lib/verticals";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const sections = [
  { id: "org", label: "Organisation", icon: Building2 },
  { id: "brand", label: "Branding", icon: Palette },
  { id: "team", label: "Roles & branches", icon: Users },
  { id: "privacy", label: "Privacy & safety", icon: ShieldCheck },
  { id: "ai", label: "AI", icon: Sparkles },
  { id: "api", label: "API & webhooks", icon: Webhook },
];

function Row({ icon: Icon, title, desc, defaultChecked, badge }: { icon: React.ComponentType<{ className?: string }>; title: string; desc: string; defaultChecked?: boolean; badge?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-3">
      <Icon className="mt-0.5 size-5 text-muted-foreground" />
      <div className="flex-1">
        <div className="flex items-center gap-2 text-sm font-medium">
          {title} {badge && <Badge variant="secondary">{badge}</Badge>}
        </div>
        <div className="text-xs text-muted-foreground">{desc}</div>
      </div>
      <Switch defaultChecked={defaultChecked} />
    </label>
  );
}

export default function SettingsPage() {
  const { vertical } = useApp();
  const t = verticals[vertical];
  const [active, setActive] = React.useState("org");
  const [color, setColor] = React.useState("#1c1b17");

  return (
    <div>
      <PageHeader title="Settings" description="Workspace-wide policies. Branch admins can only change their own branch." actions={<Button onClick={() => toast.success("Settings saved")}>Save</Button>} />
      <ProfileCard />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        {/* Section nav: horizontal scroll chips on mobile, vertical list on desktop */}
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none lg:mx-0 lg:flex-col lg:gap-0.5 lg:px-0">
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              onClick={() => setActive(s.id)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground lg:rounded-lg lg:border-0 lg:py-2",
                active === s.id && "border-primary bg-secondary text-foreground"
              )}
            >
              <s.icon className="size-4" /> {s.label}
            </a>
          ))}
        </nav>

        <div className="space-y-4">
          <Card id="org" className="scroll-mt-24">
            <CardHeader>
              <CardTitle>Organisation</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="org-name">Name</Label>
                <Input id="org-name" defaultValue={t.org} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="org-slug">Public URL</Label>
                <Input id="org-slug" defaultValue={t.org.toLowerCase().replace(/[^a-z]+/g, "-")} />
              </div>
              <div className="grid gap-2">
                <Label>Default timezone</Label>
                <Select defaultValue="lagos">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lagos">Africa/Lagos (WAT)</SelectItem>
                    <SelectItem value="nairobi">Africa/Nairobi (EAT)</SelectItem>
                    <SelectItem value="accra">Africa/Accra (GMT)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label className="flex items-center gap-1.5">
                  <Languages className="size-4" /> Language
                </Label>
                <Select defaultValue="en">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["English", "Yorùbá", "Igbo", "Hausa", "Naijá (Pidgin)", "Français", "Kiswahili"].map((l, i) => (
                      <SelectItem key={l} value={i === 0 ? "en" : l}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card id="brand" className="scroll-mt-24">
            <CardHeader>
              <CardTitle>Branding</CardTitle>
              <CardDescription>Applied to booking pages, emails, the giving page and the meeting lobby.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="grid gap-3">
                <Label>Brand colour</Label>
                <div className="flex flex-wrap gap-2">
                  {["#1c1b17", "#1d4ed8", "#7c3aed", "#b91c1c", "#c2410c", "#0f172a"].map((c) => (
                    <button
                      key={c}
                      aria-label={`Use ${c}`}
                      onClick={() => setColor(c)}
                      className={cn("size-9 rounded-full ring-offset-2 ring-offset-card transition-transform hover:scale-110", color === c && "ring-2 ring-foreground")}
                      style={{ background: c }}
                    />
                  ))}
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="domain">Custom domain</Label>
                  <Input id="domain" placeholder="book.graceassembly.org" />
                </div>
              </div>
              <div className="w-full rounded-xl border p-3 sm:w-48">
                <div className="h-10 rounded-md" style={{ background: color }} />
                <div className="mt-2 h-2 w-3/4 rounded bg-muted" />
                <div className="mt-1 h-2 w-1/2 rounded bg-muted" />
                <div className="mt-3 h-7 rounded-md text-center text-xs leading-7 font-medium text-white" style={{ background: color }}>
                  Book now
                </div>
              </div>
            </CardContent>
          </Card>

          <Card id="team" className="scroll-mt-24">
            <CardHeader>
              <CardTitle>Roles &amp; branches</CardTitle>
              <CardDescription>Organisation → Branch → Group → Member</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {[
                { n: "Lekki Campus", r: "Branch Admin: Pastor Grace", m: 640 },
                { n: "Ikeja Campus", r: "Branch Admin: Pastor Femi", m: 420 },
                { n: "Abuja Campus", r: "Branch Admin: Pastor Musa", m: 180 },
              ].map((b) => (
                <div key={b.n} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <div className="text-sm font-medium">{b.n}</div>
                    <div className="text-xs text-muted-foreground">{b.r}</div>
                  </div>
                  <Badge variant="secondary">{b.m} members</Badge>
                </div>
              ))}
              <div className="flex flex-wrap gap-1.5 pt-2">
                {["Owner", "Admin", "Branch Admin", "Host", "Moderator/Media", "Register Keeper", "Finance", "Member", "Guest"].map((r) => (
                  <Badge key={r} variant="outline">
                    {r}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card id="privacy" className="scroll-mt-24">
            <CardHeader>
              <CardTitle>Privacy &amp; safety</CardTitle>
            </CardHeader>
            <CardContent className="divide-y">
              <Row icon={Mic} title="Recording off by default for sensitive types" desc="Counselling, HR hearings and exit interviews" defaultChecked />
              <Row icon={Baby} title="Child safeguarding" desc="Disable DMs when minors are present and require two adults" defaultChecked />
              <Row icon={Lock} title="Enforce 2FA for admins" desc="TOTP, required for Owner, Admin and Finance" defaultChecked />
              <Row icon={ShieldCheck} title="Branch isolation" desc="Branch admins can't see other branches' giving or counselling records" defaultChecked />
            </CardContent>
          </Card>

          <Card id="ai" className="scroll-mt-24">
            <CardHeader>
              <CardTitle>AI</CardTitle>
              <CardDescription>Opt-in and consent-based. Your data is never used to train models.</CardDescription>
            </CardHeader>
            <CardContent className="divide-y">
              <Row icon={Sparkles} title="Writing assistant" desc="Drafts messages, reminders and announcements" defaultChecked />
              <Row icon={Mic} title="Transcription & summaries" desc="Off by default. A banner is shown in the room when it's on." badge="Beta" />
              <Row icon={Languages} title="African language captions" desc="Yorùbá, Igbo, Hausa and Pidgin. Accuracy varies, so confidence is shown." badge="Beta" />
            </CardContent>
          </Card>

          <Card id="api" className="scroll-mt-24">
            <CardHeader>
              <CardTitle>API &amp; webhooks</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3 font-mono text-xs">
                <span className="flex-1 truncate">hf_live_••••••••••••••••3f9a</span>
                <Button size="sm" variant="outline">
                  Reveal
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {["booking.created", "booking.cancelled", "payment.succeeded", "meeting.ended", "attendance.finalized"].map((e) => (
                  <code key={e} className="rounded bg-muted px-1.5 py-0.5 text-[11px]">
                    {e}
                  </code>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
