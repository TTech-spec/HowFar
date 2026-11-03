"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MarketingShell } from "@/components/marketing/site-header";
import { Reveal } from "@/components/marketing/motion";
import { cn } from "@/lib/utils";

type Doc = "privacy" | "terms";
const docs: Record<Doc, { title: string; sections: { id: string; title: string; body: string }[] }> = {
  privacy: {
    title: "Privacy policy",
    sections: [
      { id: "p1", title: "What we collect", body: "Your name, email and phone number; bookings, payments and attendance records; and, only if you switch them on, meeting recordings and transcripts." },
      { id: "p2", title: "How we use it", body: "To run your bookings and meetings, send the reminders you ask for, process payments through our payment partners, and keep your account secure. We never sell your data." },
      { id: "p3", title: "Sensitive information", body: "Counselling notes, HR records, religious information and giving history are encrypted, access is limited by role, and every view is logged." },
      { id: "p4", title: "Recordings and AI", body: "Recording and transcription are off by default for sensitive meetings. Everyone in the room sees a notice when they are on. Our AI providers may not train on your data." },
      { id: "p5", title: "How long we keep it", body: "You choose how long recordings, chat and attendance are kept, and they are deleted automatically after that. Financial records are kept as the law requires." },
      { id: "p6", title: "Your rights", body: "Under the NDPA, GDPR, POPIA and Kenya’s DPA you can see, correct, export or delete your data at any time from settings, or by emailing us." },
    ],
  },
  terms: {
    title: "Terms of service",
    sections: [
      { id: "t1", title: "Who can use HowFar", body: "Anyone 18 or older. Under-18s may join meetings only where the host has parental consent and safeguarding settings are on." },
      { id: "t2", title: "Your account", body: "Keep your login safe. You are responsible for what happens in your account, including who you give admin or finance access to." },
      { id: "t3", title: "Payments and refunds", body: "Payments are processed by licensed providers and settle to your account. You set your own refund policy; HowFar fees are not refundable once a payment succeeds." },
      { id: "t4", title: "Music and content", body: "Only upload music you have the rights to play. We remove content when we get a valid takedown request." },
      { id: "t5", title: "Acceptable use", body: "No spam, fraud, harassment or harmful content. We may suspend accounts that put other people at risk." },
      { id: "t6", title: "Changes", body: "If we change these terms in a way that matters, we tell you by email at least 30 days before the change takes effect." },
    ],
  },
};

export default function PrivacyPage() {
  const [doc, setDoc] = React.useState<Doc>("privacy");
  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("doc") === "terms") setDoc("terms");
  }, []);
  const d = docs[doc];

  return (
    <MarketingShell>
      <section className="mx-auto max-w-6xl px-4 pt-14 pb-6 sm:px-8 sm:pt-20">
        <Reveal>
          <AnimatePresence mode="wait">
            <motion.h1 key={d.title} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }} className="text-[clamp(44px,6vw,76px)] font-extrabold tracking-[-0.04em]">
              {d.title}
            </motion.h1>
          </AnimatePresence>
          <p className="mt-2 text-muted-foreground">Last updated November 2026 · privacy@howfar.app [CONFIRM ADDRESS]</p>
          <div role="tablist" aria-label="Document" className="mt-7 inline-flex gap-1 rounded-full bg-muted p-1.5">
            {(["privacy", "terms"] as Doc[]).map((k) => (
              <button key={k} role="tab" aria-selected={doc === k} onClick={() => setDoc(k)} className="relative rounded-full px-5 py-2.5 text-base font-bold">
                {doc === k && <motion.span layoutId="doc-tab" className="absolute inset-0 rounded-full bg-foreground" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
                <span className={cn("relative", doc === k && "text-background")}>{k === "privacy" ? "Privacy policy" : "Terms of service"}</span>
              </button>
            ))}
          </div>
        </Reveal>
      </section>

      <div className="mx-auto flex max-w-6xl flex-wrap items-start gap-10 px-4 pb-24 sm:px-8">
        <nav aria-label="On this page" className="w-full rounded-3xl border-[3px] border-foreground bg-card p-5 md:sticky md:top-24 md:w-72">
          <p className="mb-2 text-xs font-extrabold tracking-[0.12em] text-muted-foreground uppercase">On this page</p>
          {d.sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="block border-t border-border py-2.5 font-bold transition-colors hover:underline">
              {s.title}
            </a>
          ))}
        </nav>
        <AnimatePresence mode="wait">
          <motion.article key={doc} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }} className="min-w-0 flex-[999_1_520px]">
            {d.sections.map((s) => (
              <section key={s.id} id={s.id} className="scroll-mt-24 pb-9">
                <h2 className="text-2xl font-extrabold">{s.title}</h2>
                <p className="mt-2 max-w-2xl text-lg leading-relaxed text-muted-foreground">{s.body}</p>
              </section>
            ))}
            <div className="rounded-3xl bg-accent p-6 text-lg text-[#1c1b17]">
              <b>Plain-language summary, not legal advice.</b> A lawyer needs to review the final wording before launch.
            </div>
          </motion.article>
        </AnimatePresence>
      </div>
    </MarketingShell>
  );
}
