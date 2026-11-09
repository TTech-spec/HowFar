"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";

export const marketingLinks = [
  { href: "/about", label: "About" },
  { href: "/features", label: "Features" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/features#industries", label: "Industries" },
];

/** Floating header: transparent over the hero, turns into a cream bar once you scroll. */
export function SiteHeader({ overHero = false }: { overHero?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (v) => setScrolled(v > 24));
  React.useEffect(() => setOpen(false), [pathname]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-[background-color,box-shadow,backdrop-filter] duration-300",
        scrolled || !overHero ? "bg-background/85 shadow-[0_1px_0_var(--border)] backdrop-blur-lg" : "bg-transparent"
      )}
    >
      <div className="mx-auto flex h-18 max-w-7xl items-center gap-3 px-4 sm:px-8">
        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="grid size-11 place-items-center rounded-full md:hidden"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={open ? "x" : "m"} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.18 }}>
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </motion.span>
          </AnimatePresence>
        </button>
        <Link href="/" className="max-md:order-first" aria-label="HowFar home">
          <Logo />
        </Link>

        <nav aria-label="Main" className="ml-6 hidden items-center gap-1 md:flex">
          {marketingLinks.map((l) => {
            const active = pathname === l.href;
            return (
              <Link key={l.href} href={l.href} className="relative rounded-full px-4 py-2 text-[15px] font-bold">
                {active && <motion.span layoutId="mk-nav" className="absolute inset-0 rounded-full bg-accent" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <span className="relative">{l.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link href="/login" className="hidden rounded-full px-4 py-2 text-[15px] font-bold hover:bg-muted sm:block">
            Log in
          </Link>
          <Link href="/signup" className="rounded-full border-[1.5px] border-current px-4 py-2 text-[15px] font-bold transition-opacity hover:opacity-80 md:px-5 md:py-2.5">
            get howfar
          </Link>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            aria-label="Mobile"
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="absolute top-20 left-4 w-60 origin-top-left rounded-3xl bg-card p-2 shadow-2xl ring-1 ring-border md:hidden"
          >
            {[{ href: "/", label: "Home" }, ...marketingLinks, { href: "/privacy", label: "Privacy" }, { href: "/terms", label: "Terms" }, { href: "/login", label: "Log in" }].map((l, i) => (
              <motion.div key={l.href} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.03 * i }}>
                <Link href={l.href} className={cn("block rounded-2xl px-4 py-3 text-lg font-bold hover:bg-muted", pathname === l.href && "bg-accent")}>
                  {l.label}
                </Link>
              </motion.div>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-7xl flex-col-reverse items-center gap-3 px-4 py-8 text-[13px] sm:flex-row sm:justify-between sm:px-8">
        <p className="opacity-70">© {new Date().getFullYear()} HowFar</p>
        <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-6 gap-y-1 font-bold">
          {[...marketingLinks, { href: "/about#faq", label: "FAQs" }, { href: "/privacy", label: "Privacy" }, { href: "/terms", label: "Terms" }].map((l) => (
            <Link key={l.label} href={l.href} className="hover:underline">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}

/** Shared page frame for the public pages. */
export function MarketingShell({ children, overHero = false }: { children: React.ReactNode; overHero?: boolean }) {
  return (
    <div className="min-h-dvh bg-background">
      <SiteHeader overHero={overHero} />
      <main className={overHero ? "" : "pt-18"}>{children}</main>
      <SiteFooter />
    </div>
  );
}
