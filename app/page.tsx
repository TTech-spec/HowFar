"use client";
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { MarketingShell } from "@/components/marketing/site-header";
import { Float, Reveal } from "@/components/marketing/motion";
import { PhoneTrio } from "@/components/marketing/phones";
import { ease } from "@/lib/motion";

/* Photo placeholders: friends looking down into the lens. Swap for real photos when ready. */
const people = [
  { cls: "left-[2%] -top-10 w-[30vw] max-w-[260px] h-[300px] rounded-b-[140px]", bg: "from-[#b98a5e] to-[#6e4a31]", speed: -60 },
  { cls: "left-[38%] -top-28 w-[24vw] max-w-[220px] h-[260px] rounded-b-[120px]", bg: "from-[#8a6248] to-[#3e2a1f]", speed: -90 },
  { cls: "right-[2%] -top-8 w-[30vw] max-w-[280px] h-[320px] rounded-b-[150px]", bg: "from-[#a36b4a] to-[#4b2e20]", speed: -50 },
  { cls: "left-[7%] bottom-0 w-[28vw] max-w-[240px] h-[300px] rounded-t-[130px]", bg: "from-[#e2a2b8] to-[#8b4a6a]", speed: 40 },
  { cls: "left-1/2 -translate-x-1/2 bottom-0 w-[22vw] max-w-[200px] h-[260px] rounded-t-[110px]", bg: "from-[#c99b72] to-[#2f5d8a]", speed: 70 },
  { cls: "right-[7%] bottom-0 w-[28vw] max-w-[250px] h-[330px] rounded-t-[130px]", bg: "from-[#d9b48c] to-[#e8d7bd]", speed: 30 },
];

const stickers = [
  { label: "Book", pos: "left-[18%] top-36", style: "bg-pink", rotate: 16 },
  { label: "Meet", pos: "right-[18%] top-32", style: "bg-accent", rotate: -14 },
  { label: "Get paid", pos: "left-[20%] bottom-40", style: "bg-violet text-white", rotate: -10 },
  { label: "Show up", pos: "right-[20%] bottom-44", style: "bg-info text-white", rotate: 8 },
];

function Person({ p }: { p: (typeof people)[number] }) {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 700], [0, p.speed]);
  return <motion.div style={{ y }} className={`absolute bg-gradient-to-b ${p.bg} ${p.cls}`} />;
}

export default function Landing() {
  const reduce = useReducedMotion();
  const [storeMsg, setStoreMsg] = React.useState<string | null>(null);

  return (
    <MarketingShell overHero>
      {/* HERO */}
      <section className="relative isolate flex min-h-[640px] items-center justify-center overflow-hidden bg-gradient-to-b from-[#8fc4f2] via-[#cfe6fb] to-[#f2f7fd] pt-20 sm:min-h-[760px]">
        <div aria-hidden className="absolute inset-0 -z-10">
          {people.map((p, i) => (
            <Person key={i} p={p} />
          ))}
          <p className="absolute bottom-3 left-1/2 -translate-x-1/2 text-xs font-bold whitespace-nowrap text-white/90">[PHOTO: friends looking down into the camera]</p>
        </div>

        {stickers.map((s, i) => (
          <motion.div
            key={s.label}
            initial={reduce ? false : { opacity: 0, y: -80, scale: 0.6 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.35 + i * 0.12 }}
            className={`absolute z-10 max-sm:hidden ${s.pos}`}
          >
            <Float rotate={s.rotate} amount={8} duration={4 + i}>
              <motion.span
                whileHover={{ scale: 1.12, rotate: s.rotate - 8 }}
                className={`inline-block cursor-default rounded-full border-[3px] border-foreground px-5 py-2 text-xl font-extrabold shadow-[0_4px_0_var(--foreground)] ${s.style}`}
              >
                {s.label}
              </motion.span>
            </Float>
          </motion.div>
        ))}

        <div className="relative z-10 flex flex-col items-center px-4 text-center">
          <motion.h1
            initial={reduce ? false : { scale: 0.4, opacity: 0, rotate: -6 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 12, delay: 0.1 }}
            className="text-outline text-[clamp(84px,17vw,220px)] leading-[0.85] font-extrabold tracking-[-0.045em] text-accent [text-shadow:0_8px_0_var(--foreground)]"
          >
            HowFar
          </motion.h1>
          <motion.p
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.7, ease }}
            className="mt-6 rounded-full bg-background/85 px-5 py-2 text-lg font-bold backdrop-blur"
          >
            book, meet &amp; get paid, from one link
          </motion.p>
        </div>
      </section>

      {/* MEET */}
      <section className="relative overflow-hidden px-4 pt-24 text-center sm:px-8">
        <Reveal>
          <h2 className="mx-auto max-w-3xl text-[clamp(42px,6vw,78px)] leading-[0.98] font-extrabold tracking-[-0.035em] text-balance">Meet without the back-and-forth</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">Share one link. People pick a time, pay in naira and join from any phone, even on 3G.</p>
        </Reveal>
        <Reveal delay={0.1} className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => setStoreMsg("Google Play link goes here at launch")} className="pressable flex items-center gap-3 rounded-2xl bg-foreground px-5 py-3 text-left text-background">
            <svg width="22" height="24" viewBox="0 0 24 26" aria-hidden>
              <path d="M2 1l13 12L2 25Z" fill="#34a853" />
              <path d="M2 1l17 9.5-4 2.5Z" fill="#4285f4" />
              <path d="M2 25l17-9.5-4-2.5Z" fill="#ea4335" />
              <path d="M19 10.5l4 2.5-4 2.5-4-2.5Z" fill="#fbbc05" />
            </svg>
            <span>
              <span className="block text-[11px] opacity-80">GET IT ON</span>
              <span className="block text-lg font-bold">Google Play</span>
            </span>
          </button>
          <button type="button" onClick={() => setStoreMsg("App Store link goes here at launch")} className="pressable flex items-center gap-3 rounded-2xl bg-foreground px-5 py-3 text-left text-background">
            <svg width="20" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7a4.6 4.6 0 0 0-3.6-2c-1.5-.2-3 .9-3.7.9-.8 0-2-.9-3.2-.9-1.7 0-3.2 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4a10 10 0 0 0 1.3-2.8s-2.4-.9-2.4-3.7ZM14 5.4c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1 0 2.1-.6 2.8-1.4Z" />
            </svg>
            <span>
              <span className="block text-[11px] opacity-80">Download on the</span>
              <span className="block text-lg font-bold">App Store</span>
            </span>
          </button>
          <Link href="/signup" className="pressable flex items-center gap-2 rounded-2xl bg-accent px-6 py-3 text-lg font-bold">
            Use it on the web <ArrowRight className="size-5" />
          </Link>
        </Reveal>
        <div className="h-8" role="status" aria-live="polite">
          <AnimatePresence>
            {storeMsg && (
              <motion.p key={storeMsg} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 text-sm font-bold text-muted-foreground">
                {storeMsg}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <Float className="absolute top-80 left-[10%] text-5xl max-md:hidden" rotate={-14}>
          <span aria-hidden>✌🏾</span>
        </Float>
        <Float className="absolute top-72 right-[11%] text-5xl max-md:hidden" rotate={10} delay={1}>
          <span aria-hidden>👍🏾</span>
        </Float>

        <div className="mt-10">
          <PhoneTrio />
        </div>
      </section>

      {/* Short hand-off to the rest of the story */}
      <section className="bg-accent px-4 py-16 sm:px-8">
        <Reveal className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-6">
          <h2 className="text-[clamp(32px,4vw,52px)] leading-none font-extrabold tracking-[-0.03em]">How far? Let’s meet.</h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/about" className="pressable rounded-full border-[3px] border-foreground px-6 py-3 text-lg font-bold">
              Our story
            </Link>
            <Link href="/signup" className="pressable rounded-full bg-foreground px-6 py-3 text-lg font-bold text-background">
              Get HowFar free
            </Link>
          </div>
        </Reveal>
      </section>
    </MarketingShell>
  );
}
