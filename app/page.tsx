"use client";
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { ArrowDown, Menu, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { ease } from "@/lib/motion";

/* Version 1 landing: cream, faces beside a giant headline, a wordmark screen, then the page turns yellow. */

const faces = [
  { initials: "PG", cls: "left-0 top-3 size-[104px] bg-[#1c1b17] text-[#f7d21e]" },
  { initials: "TA", cls: "left-[112px] top-0 size-[112px] bg-[#f08a3c] text-[#1c1b17]" },
  { initials: "NU", cls: "left-11 top-[118px] size-24 bg-[#2f6be0] text-white" },
  { initials: "AB", cls: "left-[140px] top-[118px] size-[100px] bg-[#ff6b8b] text-[#1c1b17]" },
];

const links = [
  { href: "/about", label: "about" },
  { href: "/features", label: "features" },
  { href: "/how-it-works", label: "how it works" },
];

function Header({ bg }: { bg: MotionValue<string> }) {
  const [open, setOpen] = React.useState(false);
  return (
    <motion.header style={{ backgroundColor: bg }} className="fixed inset-x-0 top-0 z-40">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-10">
        <Link href="/" aria-label="HowFar home" className="text-[#1c1b17]">
          <motion.span whileHover={{ rotate: [0, -12, 10, -6, 0] }} transition={{ duration: 0.6 }} className="inline-block">
            <Logo withText={false} className="[&_svg]:size-12" />
          </motion.span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-2 sm:gap-6">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hidden text-[17px] font-bold text-[#1c1b17] underline-offset-4 hover:underline md:inline">
              {l.label}
            </Link>
          ))}
          <Link href="/login" className="hidden text-[17px] font-bold text-[#1c1b17] underline-offset-4 hover:underline sm:inline">
            log in
          </Link>
          <Link href="/signup" className="pressable rounded-full border-2 border-[#1c1b17] px-5 py-3 text-[16px] font-bold text-[#1c1b17]">
            get howfar
          </Link>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} className="grid size-11 place-items-center rounded-full text-[#1c1b17] md:hidden">
            {open ? <X /> : <Menu />}
          </button>
        </nav>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            aria-label="Mobile"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t-2 border-[#1c1b17] md:hidden"
          >
            {[...links, { href: "/login", label: "log in" }].map((l) => (
              <Link key={l.href} href={l.href} className="block px-5 py-4 text-2xl font-extrabold text-[#1c1b17]">
                {l.label}
              </Link>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

export default function Landing() {
  const reduce = useReducedMotion();
  const yellowRef = React.useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: yellowRef, offset: ["start end", "start 30%"] });
  const bg = useTransform(scrollYProgress, [0, 1], ["#fdf6e7", "#f7d21e"]);

  const wordRef = React.useRef<HTMLElement>(null);
  const { scrollYProgress: wordP } = useScroll({ target: wordRef, offset: ["start end", "end start"] });
  const wordScale = useTransform(wordP, [0, 0.5, 1], [0.85, 1, 1.08]);

  return (
    <motion.div style={{ backgroundColor: bg }} className="min-h-dvh text-[#1c1b17]">
      <Header bg={bg} />

      {/* Hero */}
      <section id="top" className="mx-auto flex min-h-dvh max-w-7xl flex-col justify-center gap-12 px-5 pt-24 pb-16 sm:px-10">
        <div className="flex flex-wrap items-center justify-center gap-10 lg:gap-14">
          <div aria-hidden className="relative h-[230px] w-[240px] shrink-0">
            {faces.map((f, i) => (
              <motion.span
                key={f.initials}
                initial={reduce ? false : { scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.15 + i * 0.1 }}
                whileHover={{ scale: 1.1, zIndex: 10 }}
                className={`absolute grid place-items-center rounded-full border-[5px] border-[#fdf6e7] text-3xl font-extrabold ${f.cls}`}
              >
                {f.initials}
              </motion.span>
            ))}
          </div>
          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease, delay: 0.1 }}
            className="max-w-[820px] text-[clamp(52px,8vw,112px)] leading-[0.92] font-extrabold tracking-[-0.045em] max-lg:text-center"
          >
            book, meet &amp; get paid
          </motion.h1>
        </div>
        <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease, delay: 0.55 }} className="flex justify-center">
          <Link href="/signup" className="pressable rounded-full bg-[#1c1b17] px-8 py-4 text-lg font-bold text-[#fdf6e7]">
            start free
          </Link>
        </motion.div>
      </section>

      {/* Wordmark */}
      <section ref={wordRef} aria-label="HowFar" className="flex min-h-[85dvh] flex-col items-center justify-center gap-8 overflow-hidden px-5 text-center">
        <motion.p style={reduce ? undefined : { scale: wordScale }} className="text-[clamp(96px,19vw,290px)] leading-[0.82] font-extrabold tracking-[-0.055em]">
          howfar
        </motion.p>
        <motion.span animate={reduce ? undefined : { y: [0, 10, 0] }} transition={{ repeat: Infinity, duration: 1.6, ease: "easeInOut" }} aria-hidden>
          <ArrowDown className="size-10" strokeWidth={2.5} />
        </motion.span>
        <p className="max-w-lg text-lg font-medium text-[#4a4840]">booking pages, audio-first meetings and naira payments, for anyone who meets people</p>
      </section>

      {/* Yellow finish */}
      <section ref={yellowRef} className="flex min-h-dvh flex-col">
        <div className="flex flex-1 flex-col items-center justify-center gap-9 px-5 py-24 text-center">
          <motion.h2
            initial={reduce ? false : { opacity: 0, scale: 0.92 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: "-120px" }}
            transition={{ type: "spring", stiffness: 160, damping: 18 }}
            className="text-[clamp(48px,7vw,104px)] leading-[0.92] font-extrabold tracking-[-0.045em]"
          >
            how far? let’s meet.
          </motion.h2>
          <p className="max-w-xl text-xl font-medium">your booking page can be live before your tea gets cold. guests join from any phone, no app, no account.</p>
          <Link href="/signup" className="pressable rounded-full bg-white px-8 py-4 text-lg font-bold">
            get howfar
          </Link>
        </div>
        <footer className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-[15px] font-bold sm:px-10">
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-6">
            <Link href="/privacy">privacy</Link>
            <Link href="/privacy?doc=terms">terms</Link>
            <Link href="/about#faq">FAQs</Link>
            <a href="#x" aria-label="HowFar on X" className="transition-transform hover:scale-110">
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
                <path d="M4 4l16 16M20 4L4 20" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </a>
            <a href="#instagram" aria-label="HowFar on Instagram" className="transition-transform hover:scale-110">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
                <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="2.2" />
                <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2.2" />
              </svg>
            </a>
          </nav>
          <span className="font-medium">© 2026 HowFar · Lagos</span>
        </footer>
      </section>
    </motion.div>
  );
}
