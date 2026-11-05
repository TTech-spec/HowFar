"use client";
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { MarketingShell } from "@/components/marketing/site-header";
import { Reveal } from "@/components/marketing/motion";

type Note = { title: string; body: string; dot: string };
type Screen = { src: string; pos: string; zoom?: number };
const steps: { n: string; mark: string; rest: string; body: string; cta: string; tile: string; notes: Note[]; screen: Screen }[] = [
  {
    n: "01",
    mark: "Set up your page",
    rest: "in under five minutes",
    body: "Add your name, pick a link and choose what people can book. We fill in sensible reminders for you.",
    cta: "Create my page",
    tile: "bg-secondary",
    screen: { src: "/images/call-illustration.svg", pos: "50% 50%", zoom: 1.15 },
    notes: [
      { title: "Your page is live", body: "howfar.app/aminabello", dot: "bg-success" },
      { title: "Discovery call added", body: "20 min · free", dot: "bg-accent" },
      { title: "Google Calendar linked", body: "We’ll check for clashes", dot: "bg-foreground" },
    ],
  },
  {
    n: "02",
    mark: "Share one link",
    rest: "and people book and pay",
    body: "They choose a time in their own timezone and pay by card, transfer, USSD or mobile money. No account needed.",
    cta: "See a booking page",
    tile: "bg-secondary",
    screen: { src: "/images/phone-call.jpg", pos: "47% 44%", zoom: 2.05 },
    notes: [
      { title: "New booking: Chinedu", body: "Tue 4 Nov · 9:30 AM", dot: "bg-success" },
      { title: "₦25,000 received", body: "Bank transfer · settled", dot: "bg-accent" },
      { title: "WhatsApp reminder sent", body: "24 hours before", dot: "bg-foreground" },
    ],
  },
  {
    n: "03",
    mark: "Meet from any phone",
    rest: "and attendance takes itself",
    body: "Audio-first rooms with chat, polls and a Give button. Afterwards you get the register and a summary to approve.",
    cta: "Start free",
    tile: "bg-secondary",
    screen: { src: "/images/video-call-grid.jpg", pos: "50% 45%" },
    notes: [
      { title: "Present 42 / 60", body: "Midweek meetup", dot: "bg-success" },
      { title: "₦5,000 gift", body: "Given during the meeting", dot: "bg-accent" },
      { title: "Summary ready", body: "Review before it goes out", dot: "bg-foreground" },
    ],
  },
];

/** Phone where notifications pop up from below one after another, then clear and repeat. */
function NotifyPhone({ notes, screen }: { notes: Note[]; screen: Screen }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-80px" });
  const reduce = useReducedMotion();
  const [count, setCount] = React.useState(reduce ? notes.length : 0);
  React.useEffect(() => {
    if (!inView || reduce) return;
    const id = setInterval(() => setCount((c) => (c >= notes.length + 1 ? 0 : c + 1)), 1100);
    return () => clearInterval(id);
  }, [inView, reduce, notes.length]);
  const shown = notes.slice(0, Math.min(count, notes.length));
  return (
    <div ref={ref} className="h-[440px] w-[260px] rounded-[2.6rem] bg-[#1c1b17] p-2.5 shadow-2xl">
      <div className="relative flex h-full flex-col justify-end gap-2.5 overflow-hidden rounded-[2.1rem] bg-[#fdf6e7] p-3.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={screen.src} alt="" aria-hidden className="absolute inset-0 size-full object-cover" style={{ objectPosition: screen.pos, transform: screen.zoom ? `scale(${screen.zoom})` : undefined, transformOrigin: screen.pos }} loading="lazy" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent from-35% to-black/45" />
        <div aria-hidden className="absolute top-2.5 left-1/2 h-5 w-20 -translate-x-1/2 rounded-full bg-[#1c1b17]" />
        <AnimatePresence>
          {shown.map((n) => (
            <motion.div
              key={n.title}
              layout
              initial={{ opacity: 0, y: 40, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 380, damping: 26 }}
              className="relative flex items-start gap-2.5 rounded-2xl bg-white/95 p-3 text-[#1c1b17] shadow-md backdrop-blur"
            >
              <span className={`mt-1 size-3 shrink-0 rounded-full ${n.dot}`} />
              <span className="min-w-0">
                <span className="block text-sm font-extrabold">{n.title}</span>
                <span className="block text-xs text-[#4a4840]">{n.body}</span>
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function HowItWorksPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-4xl px-4 pt-16 pb-8 text-center sm:px-8 sm:pt-24">
        <Reveal>
          <p className="text-sm font-extrabold tracking-[0.14em] text-muted-foreground uppercase">How it works</p>
          <h1 className="mt-4 text-[clamp(44px,6.5vw,84px)] leading-[0.96] font-extrabold tracking-[-0.04em] text-balance">Three steps to a full calendar</h1>
        </Reveal>
      </section>

      <div className="mx-auto flex max-w-6xl flex-col px-4 pb-16 sm:px-8">
        {steps.map((s, i) => (
          <section key={s.n} className={`flex flex-wrap items-center gap-10 border-t-[3px] border-foreground py-14 ${i % 2 ? "flex-row-reverse" : ""}`}>
            <Reveal className="min-w-0 flex-[1_1_420px]">
              <span className="text-lg font-extrabold text-muted-foreground">{s.n}</span>
              <h2 className="mt-2 text-[clamp(36px,4.5vw,56px)] leading-[1.02] font-extrabold tracking-[-0.03em]">
                <motion.span
                  initial={{ backgroundSize: "0% 100%" }}
                  whileInView={{ backgroundSize: "100% 100%" }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="rounded-xl bg-gradient-to-r from-accent to-accent bg-no-repeat px-2 box-decoration-clone"
                >
                  {s.mark}
                </motion.span>{" "}
                {s.rest}
              </h2>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted-foreground">{s.body}</p>
              <Link href="/signup" className="pressable mt-7 inline-block rounded-full bg-foreground px-7 py-3.5 text-base font-bold text-background">
                {s.cta}
              </Link>
            </Reveal>
            <Reveal delay={0.1} className={`grid min-h-[500px] flex-[1_1_420px] place-items-center rounded-[2.5rem] p-6 ${s.tile}`}>
              <NotifyPhone notes={s.notes} screen={s.screen} />
            </Reveal>
          </section>
        ))}
      </div>

      <section className="bg-accent px-4 py-20 text-center text-[#1c1b17]">
        <Reveal>
          <h2 className="text-[clamp(40px,5.5vw,68px)] leading-none font-extrabold tracking-[-0.035em]">Your page could be live tonight</h2>
          <Link href="/signup" className="pressable mt-8 inline-block rounded-full bg-[#1c1b17] px-8 py-4 text-lg font-bold text-white">
            Get HowFar
          </Link>
        </Reveal>
      </section>
    </MarketingShell>
  );
}
