"use client";
import { useApp } from "@/components/providers";
import Link from "next/link";
import { motion } from "framer-motion";
import { Clock, Copy, ExternalLink, MapPin, MoreVertical, Plus, Users, Video, Package } from "lucide-react";
import { toast } from "sonner";
import { useEventTypes, useSession } from "@/lib/data";
import { cn, formatMoney } from "@/lib/utils";
import { stagger, fadeUp } from "@/lib/motion";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";

const kindIcon = { "one-on-one": Video, group: Users, package: Package } as const;

const templateHint: Record<string, string> = {
  general: "Intro call · Catch-up · Paid session",
  coach: "Discovery call · Coaching session · Package",
  corporate: "Sales demo · Team meeting · Town hall",
  hr: "Screening call · Interview panel · Onboarding",
  musician: "Music lesson · Rehearsal · Listening session",
  education: "Class · Tutoring · Parent meeting",
  church: "Sunday service · Counselling · Cell group",
};

export default function EventTypesPage() {
  const { vertical } = useApp();
  const { rows: eventTypes, setActive, live, loading } = useEventTypes();
  const { profile } = useSession();
  const handle = profile?.username ?? "";
  return (
    <div>
      <PageHeader
        title="Event types"
        description="Templates people book from. Each has its own link, price and meeting settings."
        actions={
          <Button asChild>
            <Link href="/event-types/new">
              <Plus /> New event type
            </Link>
          </Button>
        }
      />
      <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {eventTypes.map((e) => {
          const Icon = kindIcon[e.kind as keyof typeof kindIcon] ?? Video;
          return (
            <motion.div key={e.id} variants={fadeUp} whileHover={{ y: -2 }}>
              <Card className={cn("group relative h-full overflow-hidden p-5", !e.active && "opacity-60")}>
                <span className={cn("absolute inset-y-0 left-0 w-1", e.color)} />
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-secondary text-primary">
                      <Icon className="size-5" />
                    </span>
                    <div>
                      <h3 className="leading-tight font-semibold">{e.title}</h3>
                      <p className="text-xs text-muted-foreground">/{handle}/{e.slug}</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon-sm" aria-label="More">
                    <MoreVertical />
                  </Button>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <Badge variant="secondary">
                    <Clock /> {e.duration} min
                  </Badge>
                  <Badge variant="secondary">
                    {e.location === "video" ? <Video /> : <MapPin />} {e.location === "video" ? "HowFar video" : "In person"}
                  </Badge>
                  {e.capacity && (
                    <Badge variant="secondary">
                      <Users /> Up to {e.capacity}
                    </Badge>
                  )}
                </div>
                <div className="mt-5 flex items-center justify-between border-t pt-4">
                  <div>
                    <div className="text-lg font-semibold tabular-nums">{e.price ? formatMoney(e.price) : "Free"}</div>
                    <div className="text-xs text-muted-foreground">{e.bookings} bookings</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon-sm" aria-label="Copy link" onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}/book/${handle}/${e.slug}`).catch(() => {}); toast.success("Link copied"); }}>
                      <Copy />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Open" asChild>
                      <Link href={`/book/${handle}/${e.slug}`}>
                        <ExternalLink />
                      </Link>
                    </Button>
                    <Switch checked={e.active} onCheckedChange={(c) => setActive(e.id, c).then(() => toast.success(c ? "Bookings turned on" : "Bookings paused")).catch((err: Error) => toast.error(err.message))} aria-label="Active" />
                  </div>
                </div>
              </Card>
            </motion.div>
          );
        })}
        {live && !loading && eventTypes.length === 0 && (
          <motion.p variants={fadeUp} className="col-span-full rounded-xl border bg-card p-6 text-sm text-muted-foreground">
            You have no event types yet. Create your first one and share the link.
          </motion.p>
        )}
        <motion.div variants={fadeUp}>
          <Link
            href="/event-types/new"
            className="flex h-full min-h-48 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
          >
            <Plus className="size-6" />
            <span className="text-sm font-medium">Create from a template</span>
            <span className="text-xs">{templateHint[vertical] ?? "Intro call · Team meeting · Paid session"}</span>
          </Link>
        </motion.div>
      </motion.div>
    </div>
  );
}
