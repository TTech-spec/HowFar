"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CalendarCheck2, ClipboardCheck, HandCoins, Headphones, MessageCircle, Sparkles, Video, WifiLow, Check } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { verticals, type Vertical } from "@/lib/verticals";
import { stagger, fadeUp } from "@/lib/motion";

const features = [
  { icon: CalendarCheck2, title: "Booking pages", body: "Round-robin, group and panel scheduling. Set up in under 5 minutes from a template." },
  { icon: Video, title: "Audio-first meetings", body: "Browser join, no app. Up to 500 per room with chat, Q&A, polls and reactions." },
  { icon: HandCoins, title: "Local payments", body: "Card, bank transfer, USSD and mobile money. Settles straight to your account." },
  { icon: ClipboardCheck, title: "Attendance in seconds", body: "Auto-capture, one-tap register, or QR check-in. Certificates included." },
  { icon: MessageCircle, title: "WhatsApp & SMS reminders", body: "Fewer no-shows, with reminders sent where people actually read them." },
  { icon: Sparkles, title: "AI that saves time", body: "Summaries, follow-ups and pastoral alerts. Drafted by AI, approved by you." },
];

export default function Landing() {
  return (
    <div className="min-h-dvh overflow-x-hidden">
      <header className="sticky top-0 z-30 border-b border-transparent bg-background/80 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Logo />
          <nav className="ml-6 hidden gap-6 text-sm text-muted-foreground md:flex">
            <a href="#features" className="hover:text-foreground">
              Features
            </a>
            <a href="#for" className="hover:text-foreground">
              Who it&apos;s for
            </a>
            <Link href="/design" className="hover:text-foreground">
              Design system
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" asChild className="hidden sm:inline-flex">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild>
              <Link href="/onboarding">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="relative">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_70%_10%,color-mix(in_oklch,var(--accent)_30%,transparent),transparent),radial-gradient(50%_50%_at_10%_30%,color-mix(in_oklch,var(--primary)_18%,transparent),transparent)]" />
        <motion.div variants={stagger} initial="hidden" animate="show" className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-20 sm:px-6 lg:grid-cols-2 lg:pt-24">
          <div>
            <motion.div variants={fadeUp}>
              <Badge variant="accent" className="mb-5">
                <WifiLow /> Built for low data · priced in naira
              </Badge>
            </motion.div>
            <motion.h1 variants={fadeUp} className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              Schedule, meet <span className="text-primary">&amp; get paid.</span> All in one place.
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-5 max-w-lg text-lg text-muted-foreground">
              HowFar replaces your calendar link, video tool and payment app with one platform built for churches, coaches, HR teams and companies.
            </motion.p>
            <motion.div variants={fadeUp} className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link href="/onboarding">
                  Start free <ArrowRight />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/dashboard">See the dashboard</Link>
              </Button>
            </motion.div>
            <motion.ul variants={fadeUp} className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              {["No card required", "Guests join without an account", "NDPA & GDPR ready"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-4 text-primary" /> {t}
                </li>
              ))}
            </motion.ul>
          </div>

          {/* Hero visual: phone + floating cards */}
          <motion.div variants={fadeUp} className="relative mx-auto w-full max-w-sm lg:max-w-none">
            <div className="relative mx-auto w-[280px] rounded-[2.5rem] border-[10px] border-foreground bg-stage p-3 text-white shadow-2xl">
              <div className="mb-3 flex items-center justify-between text-[11px] text-white/60">
                <span>Sunday Service</span>
                <Badge variant="live" className="text-[10px]">
                  LIVE
                </Badge>
              </div>
              <div className="grid aspect-[4/5] place-items-center rounded-2xl bg-gradient-to-br from-emerald-800 to-stage-tile">
                <motion.div
                  animate={{ boxShadow: ["0 0 0 0 rgba(52,211,153,.5)", "0 0 0 16px rgba(52,211,153,0)"] }}
                  transition={{ repeat: Infinity, duration: 1.8 }}
                  className="grid size-20 place-items-center rounded-full bg-emerald-700 text-2xl font-semibold"
                >
                  PG
                </motion.div>
              </div>
              <div className="mt-3 flex justify-center gap-2">
                {["🙏", "🙌", "❤️"].map((e, i) => (
                  <motion.span key={e} animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 2, delay: i * 0.3 }} className="grid size-10 place-items-center rounded-full bg-white/10 text-lg">
                    {e}
                  </motion.span>
                ))}
                <span className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground">
                  <HandCoins className="size-4" />
                </span>
              </div>
            </div>
            <motion.div animate={{ y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 5 }} className="absolute top-8 -left-2 sm:-left-10">
              <Card className="flex items-center gap-3 p-3 shadow-xl">
                <span className="grid size-9 place-items-center rounded-lg bg-success/15 text-success">
                  <ClipboardCheck className="size-5" />
                </span>
                <div className="text-xs">
                  <div className="font-semibold">Present 312 / 360</div>
                  <div className="text-muted-foreground">Auto-captured</div>
                </div>
              </Card>
            </motion.div>
            <motion.div animate={{ y: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 6 }} className="absolute -right-2 bottom-16 sm:-right-8">
              <Card className="flex items-center gap-3 p-3 shadow-xl">
                <span className="grid size-9 place-items-center rounded-lg bg-accent/30 text-accent-foreground">
                  <HandCoins className="size-5" />
                </span>
                <div className="text-xs">
                  <div className="font-semibold">₦50,000 tithe</div>
                  <div className="text-muted-foreground">via USSD · just now</div>
                </div>
              </Card>
            </motion.div>
            <motion.div animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 4.5 }} className="absolute right-6 -top-4 hidden sm:block">
              <Card className="flex items-center gap-2 p-2.5 shadow-xl">
                <Headphones className="size-4 text-primary" />
                <span className="text-xs font-medium">Worship mode</span>
              </Card>
            </motion.div>
          </motion.div>
        </motion.div>
      </section>

      <section id="for" className="border-y bg-muted/40 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight">One core, four ways to work</h2>
          <p className="mx-auto mt-2 max-w-xl text-center text-muted-foreground">Pick your world at sign-up and we preload the right templates, words and dashboards.</p>
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(Object.keys(verticals) as Vertical[]).map((v, i) => {
              const it = verticals[v];
              return (
                <motion.div key={v} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }}>
                  <Card className="h-full p-5">
                    <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
                      <it.icon className="size-5" />
                    </span>
                    <h3 className="mt-4 font-semibold">{it.label}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{it.tagline}</p>
                    <div className="mt-4 flex gap-1 text-lg">{it.reactions.slice(0, 4).join(" ")}</div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="features" className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <motion.div key={f.title} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }}>
                <f.icon className="size-6 text-primary" />
                <h3 className="mt-3 font-semibold">{f.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
              </motion.div>
            ))}
          </div>
          <Card className="relative mt-16 overflow-hidden border-0 bg-primary p-8 text-center text-primary-foreground sm:p-12">
            <div className="pointer-events-none absolute -bottom-20 left-1/2 size-80 -translate-x-1/2 rounded-full bg-accent/30 blur-3xl" />
            <h2 className="relative text-3xl font-semibold tracking-tight">How far? Let&apos;s get you set up.</h2>
            <p className="relative mt-2 text-primary-foreground/80">Your booking page can be live before your tea gets cold.</p>
            <Button size="lg" variant="accent" className="relative mt-6" asChild>
              <Link href="/onboarding">
                Get started free <ArrowRight />
              </Link>
            </Button>
          </Card>
        </div>
      </section>
      <footer className="border-t py-8 text-center text-xs text-muted-foreground">© 2026 HowFar · Lagos · Accra · Nairobi</footer>
    </div>
  );
}
