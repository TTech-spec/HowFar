"use client";
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Banknote, MessageCircle, Plus, ShieldCheck, Users } from "lucide-react";
import { MarketingShell } from "@/components/marketing/site-header";
import { Float, Reveal } from "@/components/marketing/motion";
import { cn } from "@/lib/utils";
import { MeetSection, SkyHero } from "@/components/marketing/sky-hero";

const points = [
  { icon: MessageCircle, title: "Built for how we meet", body: "Audio-first rooms that keep going on 3G. Guests join from the browser, with no app and no account.", tone: "bg-accent" },
  { icon: Banknote, title: "Money in naira, not dollars", body: "Bookings, packages, tithes and offerings settle straight to your own account. We never hold your money.", tone: "bg-pink" },
  { icon: Users, title: "For everybody", body: "Churches, coaches, HR teams, companies, tutors and friends. If you meet people, HowFar works for you.", tone: "bg-sky" },
  { icon: ShieldCheck, title: "Private by default", body: "Sensitive meetings are never recorded unless you choose. AI drafts, and you decide what gets sent.", tone: "bg-violet text-white" },
];

const faqs = [
  { q: "What is HowFar?", a: "A place to book, meet and get paid. People book you from your link, pay in naira, then join the meeting from their phone." },
  { q: "Do my guests need an account?", a: "No. Guests book, pay and join with just a name and email." },
  { q: "How do I get paid?", a: "Payments settle directly to your bank account through Paystack or Flutterwave. HowFar takes a small fee per payment." },
  { q: "Is it free?", a: "You can start free. Paid plans add more WhatsApp and SMS reminders, recording storage and AI summaries. [PRICING TO CONFIRM]" },
];

function Faq() {
  const [open, setOpen] = React.useState<number | null>(0);
  return (
    <div className="border-t-[3px] border-foreground">
      {faqs.map((f, i) => {
        const isOpen = open === i;
        return (
          <div key={f.q} className="border-b border-border">
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-4 py-6 text-left text-xl font-extrabold sm:text-2xl"
              >
                {f.q}
                <motion.span animate={{ rotate: isOpen ? 45 : 0 }} transition={{ type: "spring", stiffness: 400, damping: 25 }} className="grid size-10 shrink-0 place-items-center rounded-full bg-accent">
                  <Plus className="size-5" />
                </motion.span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <p className="max-w-2xl pb-6 text-lg leading-relaxed text-muted-foreground">{f.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

export default function AboutPage() {
  return (
    <MarketingShell overHero>
      <SkyHero tagline="the story behind your new favourite link" />

      {/* Story */}
      <section className="mx-auto max-w-4xl px-4 pt-20 pb-6 sm:px-8 sm:pt-24">
        <Reveal>
          <p className="text-sm font-extrabold tracking-[0.14em] text-info uppercase">About HowFar</p>
          <h1 className="mt-4 text-[clamp(44px,6.5vw,84px)] leading-[0.96] font-extrabold tracking-[-0.04em] text-balance">
            Every meeting should end with <span className="rounded-2xl bg-accent px-3 box-decoration-clone">“see you next time.”</span>
          </h1>
        </Reveal>
        <Reveal delay={0.1} className="mt-8 space-y-5 text-xl leading-relaxed text-muted-foreground">
          <p>
            HowFar started with a simple frustration. A pastor, a coach and an HR manager we knew were all running their week on four apps: a calendar link, a video tool, a bank app
            for transfers and a WhatsApp group for reminders. Nothing talked to anything else.
          </p>
          <p>So we built one place to book, meet and get paid. It works on a phone with low data, takes money in naira, and turns attendance into one tap.</p>
        </Reveal>
      </section>

      <MeetSection />

      {/* Straight to the real meeting */}
      <section className="flex flex-wrap items-stretch bg-[#eceffa] dark:bg-[#1f2130]">
        <Reveal className="flex flex-[1_1_420px] flex-col justify-center px-6 py-20 sm:px-12">
          <h2 className="text-[clamp(40px,5vw,68px)] leading-none font-extrabold tracking-[-0.035em]">Straight to the real meeting</h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">No app to install, no account to make. Tap the link, say hi, and you’re in.</p>
          <Link href="/signup" className="pressable mt-8 w-fit rounded-full bg-foreground px-7 py-4 text-lg font-bold text-background">
            Start free
          </Link>
        </Reveal>
        <div aria-hidden className="relative min-h-[420px] flex-[1_1_520px] overflow-hidden bg-gradient-to-b from-[#c9d7f7] to-[#f5e9dc]">
          <motion.div initial={{ y: 80 }} whileInView={{ y: 0 }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 90, damping: 16 }} className="absolute bottom-0 left-[18%] h-[360px] w-[200px] rounded-t-[110px] bg-gradient-to-b from-[#b48ad6] to-[#6f4aa0]" />
          <motion.div initial={{ y: 120 }} whileInView={{ y: 0 }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 90, damping: 16, delay: 0.1 }} className="absolute bottom-0 left-[48%] h-[390px] w-[210px] rounded-t-[115px] bg-gradient-to-b from-[#a6d98f] to-[#d7ef9a]" />
          <Float className="absolute top-12 right-10" rotate={-8}>
            <span className="inline-block rounded-full border-[3px] border-foreground bg-accent px-4 py-1.5 text-lg font-extrabold text-foreground">You’re in ✓</span>
          </Float>
          <p className="absolute bottom-3 left-4 text-xs font-bold text-[#4a4840]">[PHOTO: two friends laughing at a phone]</p>
        </div>
      </section>

      {/* Points */}
      <section className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 py-20 sm:grid-cols-2 sm:px-8">
        {points.map((p, i) => (
          <Reveal key={p.title} delay={i * 0.06}>
            <motion.div whileHover={{ y: -6, rotate: i % 2 ? 0.6 : -0.6 }} transition={{ type: "spring", stiffness: 300, damping: 20 }} className="h-full rounded-[2rem] border-[3px] border-foreground bg-card p-8">
              <span className={cn("grid size-14 place-items-center rounded-2xl border-[3px] border-foreground", p.tone)}>
                <p.icon className="size-6" />
              </span>
              <h2 className="mt-5 text-2xl font-extrabold">{p.title}</h2>
              <p className="mt-2 text-lg leading-relaxed text-muted-foreground">{p.body}</p>
            </motion.div>
          </Reveal>
        ))}
      </section>

      {/* Flow with your week */}
      <section className="bg-accent px-4 py-20 text-foreground sm:px-8 dark:text-[#1c1b17]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-8">
          <Reveal className="flex-[1_1_420px]">
            <h2 className="text-[clamp(44px,5.5vw,76px)] leading-none font-extrabold tracking-[-0.035em]">Flow with your week</h2>
          </Reveal>
          <Reveal delay={0.1} className="flex-[0_1_380px] text-lg leading-relaxed">
            Reminders land on WhatsApp, attendance takes itself and money settles to your bank. You just show up.
          </Reveal>
        </div>
        <div className="mx-auto mt-12 grid max-w-6xl grid-cols-1 gap-5 md:grid-cols-3">
          {[
            { big: "1 link", small: "for bookings, payments and the meeting room", dark: false },
            { big: "₦ · USSD · MoMo", small: "people pay the way they already do", dark: true },
            { big: "1 tap", small: "to mark who showed up", dark: false },
          ].map((c, i) => (
            <Reveal key={c.big} delay={i * 0.08}>
              <motion.div
                whileHover={{ y: -6 }}
                className={cn("h-full rounded-[2rem] border-[3px] border-[#1c1b17] p-7", c.dark ? "bg-[#1c1b17] text-white" : "bg-white text-[#1c1b17]")}
              >
                <div className="text-4xl font-extrabold">{c.big}</div>
                <p className={cn("mt-2 text-base", c.dark ? "text-white/75" : "text-[#4a4840]")}>{c.small}</p>
              </motion.div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-4xl scroll-mt-24 px-4 py-20 sm:px-8">
        <Reveal>
          <h2 className="mb-8 text-[clamp(36px,4.5vw,56px)] font-extrabold tracking-[-0.03em]">Questions people ask</h2>
        </Reveal>
        <Faq />
        <Reveal className="mt-14 text-center">
          <Link href="/signup" className="pressable inline-block rounded-full bg-foreground px-8 py-4 text-lg font-bold text-background">
            Get HowFar free
          </Link>
        </Reveal>
      </section>
    </MarketingShell>
  );
}
