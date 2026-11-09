"use client";
// Privacy policy + terms of service (shared by /privacy and /terms).
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MarketingShell } from "@/components/marketing/site-header";
import { Reveal } from "@/components/marketing/motion";
import { cn } from "@/lib/utils";

export type Doc = "privacy" | "terms";
const docs: Record<Doc, { title: string; sections: { id: string; title: string; body: string }[] }> = {
  privacy: {
    title: "Privacy policy",
    sections: [
      { id: "p1", title: "What we collect", body: "Your name, email, phone number and profile photo; your booking link, bio and services; the bookings people make with you (their name, email, phone and answers); who joined each meeting and when; notifications; and your settings. If you connect a calendar, we read only when you are busy, not the details of your events." },
      { id: "p2", title: "How we use it", body: "To run your bookings and meetings, show your booking page, and send the confirmations and reminders you ask for by email, Telegram or phone alert. We never sell your data and we don’t show ads." },
      { id: "p3", title: "Calls", body: "Video and audio travel through our call provider while the call is live. HowFar does not record calls." },
      { id: "p4", title: "AI features", body: "The voice assistant and the private call assistant send the text needed to answer (for example what was said in a call) to our AI provider to get a reply. The private assistant turns speech into text on each person’s own computer and only shows notes to the person who opened it. Its notes stay on that device. Everyone joining a call is told that calls may use private AI notes. Our AI providers may not train on your data." },
      { id: "p5", title: "Who helps us", body: "Supabase (database, login and photos), LiveKit (calls), Vercel (hosting), Google (sign-in and email delivery), Telegram (reminders, if you connect it) and our AI providers (Anthropic or OpenRouter). They only get what they need to do their job." },
      { id: "p6", title: "How long we keep it", body: "Your data stays while your account is open. When you delete your account, your profile, photo, event types, availability, bookings and meeting history are deleted straight away. Copies in backups are gone within 30 days." },
      { id: "p7", title: "Your rights", body: "Under Nigeria’s Data Protection Act (NDPA) and similar laws (GDPR, POPIA, Kenya’s DPA) you can see, correct or delete your data. Edit your details in Settings, and delete everything with Settings → Delete my account. For anything else, reply to any HowFar email." },
      { id: "p8", title: "Children", body: "HowFar is for people 18 or older. Younger people may join a meeting only when the host is responsible for having their parent’s or guardian’s permission." },
    ],
  },
  terms: {
    title: "Terms of service",
    sections: [
      { id: "t1", title: "Who can use HowFar", body: "Anyone 18 or older. If you use HowFar for a business, church or school, you confirm you’re allowed to act for it." },
      { id: "t2", title: "Your account", body: "Keep your login safe. You are responsible for what happens in your account and in your workspaces, including who you add to your team." },
      { id: "t3", title: "Your meetings and the people you meet", body: "You are responsible for your meetings and for telling the people you meet how you use their information, especially if you use the private AI assistant. Don’t record or transcribe people where the law says you need their permission and you don’t have it." },
      { id: "t4", title: "Payments", body: "Paid bookings are coming. Until then, any payment for your sessions is arranged between you and your client, and HowFar is not part of it." },
      { id: "t5", title: "AI features", body: "AI suggestions and summaries can be wrong. Check them before you rely on them, and don’t use them to cheat in interviews, exams or anything where you must answer on your own." },
      { id: "t6", title: "Acceptable use", body: "No spam, fraud, harassment, hate, or content that sexualises children or puts people at risk. Only play or share music and files you have the right to. We may remove content or suspend accounts that break these rules." },
      { id: "t7", title: "Availability", body: "We work to keep HowFar running but can’t promise it will never go down. Calls and reminders depend on internet connections and on the services we use." },
      { id: "t8", title: "Ending your account", body: "You can delete your account any time in Settings. We may close accounts that break these terms; where we can, we’ll tell you first." },
      { id: "t9", title: "Changes", body: "If we change these terms in a way that matters, we’ll tell you by email at least 30 days before." },
    ],
  },
};

export function LegalDocs({ initial }: { initial: Doc }) {
  const [doc, setDoc] = React.useState<Doc>(initial);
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
          <p className="mt-2 text-muted-foreground">Last updated November 2026 · Questions? Reply to any HowFar email.</p>
          <div role="tablist" aria-label="Document" className="mt-7 inline-flex gap-1 rounded-full bg-muted p-1.5">
            {(["privacy", "terms"] as Doc[]).map((k) => (
              <button key={k} role="tab" aria-selected={doc === k} onClick={() => (setDoc(k), window.history.replaceState(null, "", k === "terms" ? "/terms" : "/privacy"))} className="relative rounded-full px-5 py-2.5 text-base font-bold">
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
