"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Download, Filter, MoreHorizontal, RefreshCcw, Search, Sparkles, UserX, X, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { type BookingStatus } from "@/lib/mock-data";
import { useBookings } from "@/lib/data";
import { formatMoney, initials } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { BookingStatusBadge } from "@/components/app/status-badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { WhatsAppReminder } from "@/components/app/whatsapp-reminder";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const groups: Record<string, BookingStatus[]> = {
  upcoming: ["confirmed"],
  pending: ["pending_payment", "pending_approval"],
  past: ["completed", "no_show"],
  cancelled: ["cancelled"],
};

export default function BookingsPage() {
  const [tab, setTab] = React.useState("upcoming");
  const [q, setQ] = React.useState("");
  // Opened from search with ?q=…: start filtered to that person.
  React.useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("q");
    if (fromUrl) setQ(fromUrl);
  }, []);
  const { rows, setStatus: saveStatus, live, loading } = useBookings();

  const filtered = rows.filter((b) => groups[tab].includes(b.status) && (b.name + " " + b.email).toLowerCase().includes(q.toLowerCase()));
  const count = (k: string) => rows.filter((b) => groups[k].includes(b.status)).length;

  function setStatus(id: string, status: BookingStatus, msg: string) {
    saveStatus(id, status)
      .then(() => toast.success(msg))
      .catch((e: Error) => toast.error("Couldn’t update the booking", { description: e.message }));
  }

  function Actions({ id, status }: { id: string; status: BookingStatus }) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Booking actions">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {status === "pending_approval" && (
            <>
              <DropdownMenuItem onSelect={() => setStatus(id, "confirmed", "Booking approved, invitee notified")}>
                <Check /> Approve
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setStatus(id, "cancelled", "Booking declined")}>
                <X /> Decline
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem>
            <CalendarClock /> Reschedule
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setStatus(id, "no_show", "Marked as no-show")}>
            <UserX /> Mark no-show
          </DropdownMenuItem>
          <DropdownMenuItem>
            <RefreshCcw /> Refund
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-destructive" onSelect={() => setStatus(id, "cancelled", "Booking cancelled")}>
            <X className="!text-destructive" /> Cancel booking
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <div>
      <PageHeader
        title="Bookings"
        description={live ? "Every booking from your pages, with payment status." : "Sample bookings. Log in to see your real ones."}
        actions={
          <>
            <Button variant="outline" size="sm">
              <Download /> Export CSV
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="w-full sm:w-auto">
            {Object.keys(groups).map((k) => (
              <TabsTrigger key={k} value={k} className="capitalize">
                {k}
                <span className="rounded-full bg-muted-foreground/15 px-1.5 text-[11px] tabular-nums">{count(k)}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search by name" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Button variant="outline" size="icon" aria-label="Filter">
            <Filter />
          </Button>
        </div>
      </div>

      {/* Desktop: table */}
      <Card className="hidden overflow-hidden md:block">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-5 py-3 font-medium">Invitee</th>
              <th className="px-3 py-3 font-medium">Event</th>
              <th className="px-3 py-3 font-medium">When (WAT)</th>
              <th className="px-3 py-3 font-medium">Payment</th>
              <th className="px-3 py-3 font-medium">Status</th>
              <th className="w-12" />
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {filtered.map((b) => {
                const d = new Date(b.start);
                return (
                  <motion.tr key={b.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar className="size-8">
                          <AvatarFallback>{initials(b.name)}</AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">{b.name}</div>
                          <div className="text-xs text-muted-foreground">{b.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {b.event}
                      {b.noShowRisk === "high" && (
                        <Badge variant="warning" className="ml-2">
                          <Sparkles /> Risk
                        </Badge>
                      )}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {d.toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" })} ·{" "}
                      {d.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" })}
                    </td>
                    <td className="px-3 py-3">
                      {b.amount ? (
                        <div>
                          <div className="font-medium tabular-nums">{formatMoney(b.amount)}</div>
                          <div className="text-xs text-muted-foreground">{b.method}</div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">Free</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <BookingStatusBadge status={b.status} />
                        <WhatsAppReminder booking={b} compact />
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <Actions id={b.id} status={b.status} />
                    </td>
                  </motion.tr>
                );
              })}
            </AnimatePresence>
          </tbody>
        </table>
        {filtered.length === 0 && <Empty />}
      </Card>

      {/* Mobile: cards */}
      <div className="space-y-2 md:hidden">
        <AnimatePresence initial={false}>
          {filtered.map((b) => {
            const d = new Date(b.start);
            return (
              <motion.div key={b.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }}>
                <Card className="p-4">
                  <div className="flex items-start gap-3">
                    <Avatar>
                      <AvatarFallback>{initials(b.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">{b.name}</span>
                        <Actions id={b.id} status={b.status} />
                      </div>
                      <div className="text-sm text-muted-foreground">{b.event}</div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-md bg-muted px-2 py-1 font-medium tabular-nums">
                          {d.toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" })} ·{" "}
                          {d.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" })}
                        </span>
                        <BookingStatusBadge status={b.status} />
                        {b.amount > 0 && <span className="ml-auto font-medium tabular-nums">{formatMoney(b.amount)}</span>}
                      </div>
                      <div className="mt-2 empty:hidden">
                        <WhatsAppReminder booking={b} />
                      </div>
                      {b.status === "pending_approval" && (
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <Button size="sm" variant="outline" onClick={() => setStatus(b.id, "cancelled", "Booking declined")}>
                            Decline
                          </Button>
                          <Button size="sm" onClick={() => setStatus(b.id, "confirmed", "Booking approved")}>
                            Approve
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </AnimatePresence>
        {filtered.length === 0 && <Empty />}
      </div>
    </div>
  );
}

function Empty() {
  return (
    <div className="flex flex-col items-center gap-2 py-14 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-muted">
        <CalendarClock className="size-6 text-muted-foreground" />
      </div>
      <p className="font-medium">{"Nothing here yet"}</p>
      <p className="max-w-xs text-sm text-muted-foreground">Share your booking page and new bookings will show up here.</p>
    </div>
  );
}
