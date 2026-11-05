"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { Bell, CalendarCheck2, Church, Briefcase, GraduationCap, Music, Users, Video, Wallet } from "lucide-react";
import { MarketingShell } from "@/components/marketing/site-header";
import { Reveal } from "@/components/marketing/motion";

const features = [
  {
    icon: Video,
    title: "AI powered real-time meetings",
    body: "Join and host meetings with a smooth audio and video experience. Keep everyone involved with the tools people already expect in a room.",
    tags: ["Chats", "Q&A", "Polls", "Music", "Screen sharing", "Data saver"],
  },
  {
    icon: CalendarCheck2,
    title: "Book meetings",
    body: "Connect your calendars, schedule your meetings and appointments with a personalised link, set your hours and control exactly when you’re available to meet.",
  },
  {
    icon: Wallet,
    title: "Flexible built-in payment tools",
    body: "Charge upfront for meetings, sell packages and send invoices with local payment features that make it easy to get paid.",
  },
  {
    icon: Bell,
    title: "Automated reminders",
    body: "Reduce no-shows with personalised email, WhatsApp and text reminders, and let invitees reschedule when needed without the back-and-forth.",
  },
];

const industries = [
  { icon: GraduationCap, name: "Coaches & consultants", line: "Paid sessions, packages and client calls." },
  { icon: Briefcase, name: "Corporates", line: "Demos, team meetings and town halls." },
  { icon: Users, name: "HR", line: "Interviews, panels and training." },
  { icon: Music, name: "Musicians", line: "Paid lessons, sessions and listening rooms." },
  { icon: GraduationCap, name: "Tutors & schools", line: "Classes, lessons and parent meetings." },
  { icon: Church, name: "Churches & communities", line: "Services, groups and counselling." },
];

export default function FeaturesPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-4xl px-4 pt-16 pb-12 text-center sm:px-8 sm:pt-24">
        <Reveal>
          <p className="text-sm font-extrabold tracking-[0.14em] text-muted-foreground uppercase">Features</p>
          <h1 className="mt-4 text-[clamp(44px,6.5vw,84px)] leading-[0.96] font-extrabold tracking-[-0.04em] text-balance">Book, meet and get paid</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
            Bring your video meetings, your calendar and your payments together, so clients can book you, pay you and show up on time.
          </p>
        </Reveal>
      </section>

      <section className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 pb-20 sm:px-8 md:grid-cols-2">
        {features.map((f, i) => (
          <Reveal key={f.title} delay={i * 0.06}>
            <motion.article whileHover={{ y: -6 }} className="flex h-full flex-col gap-4 rounded-[2rem] border-2 border-border bg-card p-8 transition-colors hover:border-foreground">
              <span className="grid size-14 place-items-center rounded-2xl bg-accent text-[#1c1b17]">
                <f.icon className="size-6" />
              </span>
              <h2 className="text-2xl leading-tight font-extrabold sm:text-[28px]">{f.title}</h2>
              <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">{f.body}</p>
              {f.tags && (
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  {f.tags.map((t) => (
                    <span key={t} className="rounded-full bg-secondary px-3 py-1 text-sm font-bold">
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </motion.article>
          </Reveal>
        ))}
      </section>

      <section id="industries" className="scroll-mt-24 bg-accent px-4 py-20 text-[#1c1b17] sm:px-8">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <p className="text-sm font-extrabold tracking-[0.14em] uppercase">By industry</p>
            <h2 className="mt-3 text-[clamp(36px,5vw,60px)] leading-none font-extrabold tracking-[-0.03em]">Made for the way you meet</h2>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {industries.map((x, i) => (
              <Reveal key={x.name} delay={i * 0.05}>
                <motion.div whileHover={{ y: -6 }} className="h-full rounded-[1.75rem] bg-white p-6">
                  <x.icon className="size-7" />
                  <h3 className="mt-4 text-xl font-extrabold">{x.name}</h3>
                  <p className="mt-1 text-[15px] text-[#4a4840]">{x.line}</p>
                </motion.div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-20 text-center">
        <Reveal>
          <h2 className="text-[clamp(36px,5vw,60px)] font-extrabold tracking-[-0.03em]">HowFar? Let’s meet.</h2>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/login?next=/meetings" className="pressable rounded-full bg-foreground px-8 py-4 text-lg font-bold text-background">
              Meet
            </Link>
            <Link href="/login?next=/event-types" className="pressable rounded-full border-2 border-foreground px-8 py-4 text-lg font-bold">
              Bookings
            </Link>
          </div>
        </Reveal>
      </section>
    </MarketingShell>
  );
}
