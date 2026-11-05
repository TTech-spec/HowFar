"use client";
/**
 * HowFar landing page: a minimal scroll story (same mechanics as the NetFun landing page).
 *   1. Cream screen, a big "HowFar" whose letters rise in, a bouncing arrow, and a yellow
 *      wave at the bottom: "Scroll for more".
 *   2. Scrolling brings the yellow up from the bottom once, while "HowFar" fades.
 *   3. On yellow, the line keeps changing as you scroll. One "get howfar" button stays,
 *      and the faces join on the last line.
 * The screen is fixed; scroll distances are in large-viewport units (lvh) so phones'
 * sliding address bars don't make it jump. Longer content lives on its own pages.
 */
import { InstallAppButton } from "@/components/install-app";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { Logo } from "@/components/logo";
import { getSupabase } from "@/lib/supabase/client";

const CREAM = "#fdf6e7";
const INK = "#1c1b17";
const YELLOW = "#f7d21e";

const LINES: { text: string; color: string }[] = [
  { text: "howfar?", color: INK },
  { text: "let’s meet.", color: INK },
  { text: "get booked faster", color: INK },
  { text: "host meetings", color: INK },
];
const LAST = LINES.length - 1;

// Scroll distances, in screens.
const RISE = 0.9;
const PER_LINE = 0.75;
const TOTAL = 1 + RISE + PER_LINE * LAST + 0.25;

const clamp = (x: number) => Math.max(0, Math.min(1, x));

/** Scroll position measured in screens (lvh), steady while the address bar moves. */
function useScreens() {
  const [s, setS] = React.useState(0);
  React.useEffect(() => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:absolute;visibility:hidden;height:100lvh;width:0;top:0";
    document.body.appendChild(probe);
    let screenPx = probe.offsetHeight || window.innerHeight;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setS(window.scrollY / screenPx));
    };
    const onResize = () => {
      screenPx = probe.offsetHeight || window.innerHeight;
      onScroll();
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
      probe.remove();
    };
  }, []);
  return s;
}

const FACES = [
  { src: "/images/avatar-1.svg", cls: "left-0 top-[22%] size-[58px] md:size-[72px]" },
  { src: "/images/avatar-2.svg", cls: "left-[44%] top-0 size-[50px] md:size-[62px]" },
  { src: "/images/avatar-3.svg", cls: "left-[36%] top-[48%] size-[46px] md:size-[58px]" },
];

export default function Landing() {
  const router = useRouter();
  const at = useScreens();
  const still = useReducedMotion();

  // People who are already signed in skip the landing page.
  React.useEffect(() => {
    getSupabase()
      ?.auth.getSession()
      .then(({ data }) => {
        if (data.session) router.replace("/dashboard");
      });
  }, [router]);

  const rawRise = clamp(at / RISE);
  const f = still ? (rawRise > 0.5 ? 1 : 0) : rawRise; // yellow rise, 0..1
  const firstOut = clamp((f - 0.15) / 0.3); // "HowFar" fades as the yellow passes it
  const secondIn = clamp((f - 0.42) / 0.3); // the lines and button arrive
  const filled = f > 0.96;
  const line = Math.min(LAST, Math.max(0, Math.floor((at - RISE) / PER_LINE + 0.15)));
  const lastLine = line === LAST && filled;

  return (
    <div className="w-full" style={{ height: `${TOTAL * 100}lvh` }}>
      <div className="fixed inset-0 flex flex-col overflow-hidden [--band:52px] md:[--band:72px]" style={{ background: filled ? YELLOW : CREAM, color: INK }}>
        <h1 className="sr-only">HowFar? Let’s meet.</h1>
        <p className="sr-only">You can bring your video meetings, your calendar and your payments together, so clients can book you, pay you and show up on time.</p>

        {/* Yellow rising once, with a soft wave on top */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col" style={{ height: `calc(var(--band) + (100% - var(--band)) * ${f.toFixed(4)})` }} aria-hidden>
          <svg className="-mb-px h-6 w-full shrink-0 md:h-9" viewBox="0 0 1440 60" preserveAspectRatio="none">
            <path d="M0 40 C 360 0, 1080 0, 1440 40 L 1440 60 L 0 60 Z" fill={YELLOW} />
          </svg>
          <div className="relative flex-1" style={{ background: YELLOW }}>
            <p className="absolute inset-x-0 bottom-2 text-center text-[13px] font-bold md:bottom-3.5 md:text-[15px]" style={{ opacity: 1 - clamp(f / 0.15) }}>
              Scroll for more
            </p>
          </div>
        </div>

        {/* Header: small and quiet */}
        <header className="relative z-10 flex items-center justify-between px-5 pt-4 md:px-12 md:pt-7">
          <Link href="/" aria-label="HowFar home">
            <Logo withText={false} className="[&_svg]:size-10 md:[&_svg]:size-12" />
          </Link>
          <nav className="flex items-center gap-4 text-[14px] font-bold md:gap-6 md:text-[15px]">
            <InstallAppButton className="hover:opacity-70">install</InstallAppButton>
            <Link href="/login" className="hover:opacity-70">
              log in
            </Link>
            <Link href="/signup" className="rounded-full border-[1.5px] border-current px-4 py-2 transition-opacity hover:opacity-80 md:px-5 md:py-2.5">
              get howfar
            </Link>
          </nav>
        </header>

        <main className="relative z-10 flex-1">
          {/* 1. The wordmark */}
          <div
            aria-hidden={firstOut >= 1}
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-6"
            style={{ opacity: 1 - firstOut, transform: `translateY(${-24 * firstOut}px)` }}
          >
            <h2 aria-label="HowFar" className="flex overflow-hidden px-2 pb-[0.06em] text-[clamp(4.5rem,min(22vw,26vh),15rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">
              {"HowFar".split("").map((ch, i) => (
                <motion.span
                  key={i}
                  aria-hidden
                  className="inline-block"
                  initial={still ? false : { y: "105%", rotate: 8, opacity: 0 }}
                  animate={{ y: "0%", rotate: 0, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 170, damping: 18, delay: 0.15 + i * 0.07 }}
                >
                  {ch}
                </motion.span>
              ))}
            </h2>
            <motion.svg
              initial={still ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.9, duration: 0.4 }}
              viewBox="0 0 24 24"
              className={`size-8 ${still ? "" : "animate-bounce"}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M12 4v15" />
              <path d="m6 14 6 6 6-6" />
            </motion.svg>
          </div>

          {/* 2. The changing line, one button, and the faces on the last line */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-6 px-6"
            style={{ opacity: secondIn, transform: `translateY(${16 * (1 - secondIn)}px)`, pointerEvents: secondIn > 0.5 ? "auto" : "none" }}
          >
            <div className={`relative h-[86px] w-[112px] shrink-0 md:h-[110px] md:w-[140px] ${still ? "" : "transition-all duration-500 ease-out"} ${lastLine ? "scale-100 opacity-100" : "scale-90 opacity-0"}`} aria-hidden>
              {FACES.map((x) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={x.src} src={x.src} alt="" className={`absolute rounded-full border-2 border-white/80 ${x.cls}`} />
              ))}
            </div>

            <div className="relative grid w-full place-items-center">
              {LINES.map((l, i) => (
                <p
                  key={l.text}
                  aria-hidden={i !== line}
                  className={`col-start-1 row-start-1 max-w-[min(72rem,92vw)] text-center text-[clamp(3rem,min(13vw,15vh),9rem)] leading-[0.95] font-extrabold tracking-[-0.04em] ${
                    still ? "" : i === line ? "transition-all delay-150 duration-500 ease-out" : "transition-all duration-150 ease-in"
                  } ${i === line ? "translate-y-0 opacity-100" : i < line ? "-translate-y-5 opacity-0" : "translate-y-5 opacity-0"}`}
                  style={{ color: l.color }}
                >
                  {l.text}
                </p>
              ))}
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/login?next=/meetings" tabIndex={secondIn > 0.5 ? 0 : -1} className="rounded-full bg-[#1c1b17] px-7 py-3 text-[15px] font-bold text-white transition-transform hover:scale-[1.03] active:scale-95 md:py-3.5 md:text-[16px]">
                Meet
              </Link>
              <Link href="/login?next=/event-types" tabIndex={secondIn > 0.5 ? 0 : -1} className="rounded-full bg-white px-7 py-3 text-[15px] font-bold transition-transform hover:scale-[1.03] active:scale-95 md:py-3.5 md:text-[16px]">
                Bookings
              </Link>
            </div>
          </div>
        </main>

        {/* Footer: small and tidy */}
        <footer className="relative z-10 flex flex-col-reverse items-center gap-1.5 px-5 pb-3 text-[11.5px] md:flex-row md:justify-between md:px-12 md:pb-5 md:text-[13px]">
          <p className="opacity-70">© {new Date().getFullYear()} HowFar</p>
          <nav aria-label="More about HowFar" className="flex flex-wrap justify-center gap-x-4 gap-y-1 font-bold md:gap-x-6">
            <Link href="/about" className="hover:underline">
              about
            </Link>
            <Link href="/features" className="hover:underline">
              features
            </Link>
            <Link href="/how-it-works" className="hover:underline">
              how it works
            </Link>
            <Link href="/features#industries" className="hover:underline">
              industries
            </Link>
            <Link href="/about#faq" className="hover:underline">
              FAQs
            </Link>
            <Link href="/privacy" className="hover:underline">
              privacy
            </Link>
          </nav>
        </footer>

        <div className="h-[var(--band)] shrink-0" aria-hidden />
      </div>
    </div>
  );
}
