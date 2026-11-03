"use client";
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { MarketingShell } from "@/components/marketing/site-header";
import { Reveal } from "@/components/marketing/motion";
import { cn } from "@/lib/utils";

const all = [
  { g: "booking", title: "Booking pages in 5 minutes", body: "One link for everything you offer. People pick a time in their own timezone and answer your questions." },
  { g: "booking", title: "Team scheduling", body: "Spread bookings across a team, or find a time when every person on a panel is free." },
  { g: "meetings", title: "Audio-first rooms", body: "Browser join with data saver on. Up to 500 people with chat, Q&A, polls, reactions and raise hand." },
  { g: "meetings", title: "Music in the room", body: "Lobby music while people wait, and playlists with per-person volume that dips when someone speaks." },
  { g: "attendance", title: "Attendance in seconds", body: "Join times captured automatically, one tap for present or late, and QR check-in for people in the hall." },
  { g: "payments", title: "Giving that feels easy", body: "Tithe, offering or a gift in two taps, with a Give button right inside the meeting." },
  { g: "payments", title: "Packages and credits", body: "Sell several sessions at once. Each booking uses a credit, and people get a nudge before they expire." },
  { g: "ai", title: "Summaries you approve", body: "Notes and action points drafted after the meeting. Nothing is sent until you say so." },
  { g: "ai", title: "Reminders that land", body: "WhatsApp, SMS and email reminders in formal English, warm Naija English or Pidgin." },
];
const tabs = [
  ["all", "All"],
  ["booking", "Booking"],
  ["meetings", "Meetings"],
  ["attendance", "Attendance"],
  ["payments", "Payments"],
  ["ai", "AI"],
] as const;
const tint: Record<string, string> = { booking: "bg-accent", meetings: "bg-accent", attendance: "bg-accent", payments: "bg-accent", ai: "bg-accent" };

export default function FeaturesPage() {
  const [tab, setTab] = React.useState<string>("all");
  const cards = all.filter((c) => tab === "all" || c.g === tab);

  return (
    <MarketingShell>
      <section className="mx-auto max-w-5xl px-4 pt-16 pb-10 text-center sm:px-8 sm:pt-24">
        <Reveal>
          <p className="text-sm font-extrabold tracking-[0.14em] text-muted-foreground uppercase">Features</p>
          <h1 className="mt-4 text-[clamp(44px,6.5vw,84px)] leading-[0.96] font-extrabold tracking-[-0.04em] text-balance">Everything between “can we meet?” and “thank you”</h1>
        </Reveal>
        <LayoutGroup>
          <div role="tablist" aria-label="Filter features" className="mt-10 flex flex-wrap justify-center gap-2">
            {tabs.map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className="relative rounded-full border-[3px] border-foreground px-5 py-2.5 text-base font-bold"
              >
                {tab === id && <motion.span layoutId="feat-tab" className="absolute inset-0 rounded-full bg-foreground" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
                <span className={cn("relative transition-colors", tab === id && "text-background")}>{label}</span>
              </button>
            ))}
          </div>
        </LayoutGroup>
      </section>

      <motion.section layout className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 pb-20 sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {cards.map((c) => (
            <motion.article
              layout
              key={c.title}
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ type: "spring", stiffness: 300, damping: 26 }}
              whileHover={{ y: -6 }}
              className="flex min-h-56 flex-col gap-3 rounded-[2rem] border-2 border-border bg-card p-7 transition-colors hover:border-foreground"
            >
              <span className={cn("w-fit rounded-full border-2 border-foreground px-3 py-1 text-xs font-extrabold tracking-wider uppercase text-foreground", tint[c.g])}>{c.g === "ai" ? "AI" : c.g}</span>
              <h2 className="text-2xl leading-tight font-extrabold">{c.title}</h2>
              <p className="text-base leading-relaxed text-muted-foreground">{c.body}</p>
            </motion.article>
          ))}
        </AnimatePresence>
      </motion.section>

      <section className="bg-accent text-[#1c1b17]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-12 px-4 py-20 sm:px-8">
          <Reveal className="flex-[1_1_420px]">
            <p className="text-sm font-extrabold tracking-[0.14em] uppercase">Pay your way</p>
            <h2 className="mt-3 text-[clamp(40px,5vw,60px)] leading-none font-extrabold tracking-[-0.03em]">Card, transfer, USSD or MoMo</h2>
            <p className="mt-5 text-lg leading-relaxed">People pay the way they already do. Money settles to your bank, receipts go out by email, and the booking confirms itself.</p>
          </Reveal>
          <div className="grid flex-[1_1_360px] grid-cols-2 gap-3">
            {[
              ["*737#", "dial to pay, no data"],
              ["₦25,000", "one-time transfer account"],
              ["MoMo", "Ghana, Kenya and more"],
              ["15 min", "slot held while they pay"],
            ].map(([a, b], i) => (
              <Reveal key={a} delay={i * 0.07}>
                <motion.div whileHover={{ scale: 1.04 }} className={cn("rounded-3xl p-6", i === 3 ? "bg-[#1c1b17] text-white" : "bg-white")}>
                  <div className="text-3xl font-extrabold">{a}</div>
                  <div className={cn("mt-1", i === 3 ? "text-white/75" : "text-[#4a4840]")}>{b}</div>
                </motion.div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-20 text-center">
        <Reveal>
          <h2 className="text-[clamp(36px,5vw,60px)] font-extrabold tracking-[-0.03em]">How far? Let’s meet.</h2>
          <Link href="/signup" className="pressable mt-8 inline-block rounded-full bg-foreground px-8 py-4 text-lg font-bold text-background">
            Start free
          </Link>
        </Reveal>
      </section>
    </MarketingShell>
  );
}
