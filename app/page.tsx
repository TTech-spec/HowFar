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
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Logo } from "@/components/logo";
import { getSupabase } from "@/lib/supabase/client";

const CREAM = "#fdf6e7";
const INK = "#1c1b17";
const YELLOW = "#f7d21e";

const LINES: { text: string; color: string }[] = [
  { text: "Let’s meet.", color: INK },
  { text: "Get booked faster", color: INK },
  { text: "Host meetings", color: INK },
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
            <Link href="/login" className="hover:opacity-70">
              Log in
            </Link>
            <InstallAppButton fallbackHref="/signup" className="rounded-full border-[1.5px] border-current px-4 py-2 transition-opacity hover:opacity-80 md:px-5 md:py-2.5">
              Get HowFar
            </InstallAppButton>
          </nav>
        </header>

        <main className="relative z-10 flex-1">
          {/* 1. The wordmark */}
          <div
            aria-hidden={firstOut >= 1}
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-6"
            style={{ opacity: 1 - firstOut, transform: `translateY(${-24 * firstOut}px)` }}
          >
            <h2 aria-label="HowFar?" className="flex overflow-hidden px-2 pb-[0.06em] text-[clamp(4rem,min(19vw,24vh),14rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">
              <TypedWord word="HowFar?" still={!!still} />
            </h2>
            <motion.svg
              initial={still ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: still ? 0 : 2.3, duration: 0.4 }}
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

            {/* Speech-bubble buttons: one from each side, like a conversation */}
            <div className="flex w-full max-w-[22rem] flex-col items-stretch gap-4 sm:mt-4 sm:max-w-none sm:flex-row sm:justify-center sm:gap-6">
              <Link
                href="/login?next=/meetings"
                tabIndex={secondIn > 0.5 ? 0 : -1}
                className="group relative grid h-[68px] place-items-center rounded-[34px_34px_34px_8px] bg-[#1c1b17] px-10 text-[21px] font-extrabold tracking-[-0.01em] text-[#fdf6e7] transition-transform duration-200 hover:-translate-y-1 active:translate-y-0 active:scale-[0.98] sm:h-[80px] sm:min-w-[300px] sm:text-[24px]"
              >
                Let’s meet
                <svg aria-hidden viewBox="0 0 20 16" className="absolute -bottom-[11px] left-0 h-4 w-5 fill-[#1c1b17]">
                  <path d="M0 0h14C12 6 7 12 0 16Z" />
                </svg>
              </Link>
              <Link
                href="/login?next=/event-types"
                tabIndex={secondIn > 0.5 ? 0 : -1}
                className="group relative grid h-[68px] place-items-center rounded-[34px_34px_8px_34px] border-2 border-[#1c1b17] bg-[#fdf6e7] px-10 text-[21px] font-extrabold tracking-[-0.01em] text-[#1c1b17] transition-transform duration-200 hover:-translate-y-1 active:translate-y-0 active:scale-[0.98] sm:h-[80px] sm:min-w-[300px] sm:text-[24px]"
              >
                Book me
                <svg aria-hidden viewBox="0 0 20 16" className="absolute -right-[2px] -bottom-[12px] h-4 w-5">
                  <path d="M19 -3H6c2 7 7 13 13 17Z" fill="#fdf6e7" />
                  <path d="M6 -1c2 7 7 13 13 17V-1" fill="none" stroke="#1c1b17" strokeWidth="2" strokeLinejoin="round" />
                </svg>
              </Link>
            </div>
          </div>
        </main>

        {/* Footer: small and tidy */}
        <footer className="relative z-10 flex flex-col-reverse items-center gap-1.5 px-5 pb-3 text-[11.5px] md:flex-row md:justify-between md:px-12 md:pb-5 md:text-[13px]">
          <p className="opacity-70">© {new Date().getFullYear()} HowFar</p>
          <nav aria-label="More about HowFar" className="flex flex-wrap justify-center gap-x-4 gap-y-1 font-bold md:gap-x-6">
            <Link href="/about" className="hover:underline">
              About
            </Link>
            <Link href="/features" className="hover:underline">
              Features
            </Link>
            <Link href="/how-it-works" className="hover:underline">
              How it works
            </Link>
            <Link href="/features#industries" className="hover:underline">
              Industries
            </Link>
            <Link href="/about#faq" className="hover:underline">
              FAQs
            </Link>
            <Link href="/privacy" className="hover:underline">
              Privacy
            </Link>
            <Link href="/terms" className="hover:underline">
              Terms
            </Link>
          </nav>
        </footer>

        <div className="h-[var(--band)] shrink-0" aria-hidden />
      </div>
    </div>
  );
}

/**
 * "HowFar?" arrives like a chat message: typing dots, then the word types out
 * letter by letter with a blinking cursor that fades once it's done.
 */
function TypedWord({ word, still }: { word: string; still: boolean }) {
  const [n, setN] = React.useState(still ? word.length : 0);
  const [typing, setTyping] = React.useState(!still);
  const [cursor, setCursor] = React.useState(!still);
  React.useEffect(() => {
    if (still) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => setTyping(false), 900));
    for (let i = 1; i <= word.length; i++) timers.push(setTimeout(() => setN(i), 900 + i * 150 + (i === word.length ? 180 : 0)));
    timers.push(setTimeout(() => setCursor(false), 900 + word.length * 150 + 1400));
    return () => timers.forEach(clearTimeout);
  }, [still, word]);
  return (
    <span className="relative inline-flex items-center">
      {/* invisible full word reserves the width so nothing jumps */}
      <span className="invisible" aria-hidden>
        {word}
      </span>
      <span className="absolute inset-y-0 left-0 flex items-center whitespace-pre" aria-hidden>
        {word.slice(0, n)}
        {cursor && !typing && <span className="ml-[0.04em] inline-block h-[0.8em] w-[0.07em] animate-[hf-blink_1s_steps(1)_infinite] rounded-full bg-current" />}
      </span>
      <AnimatePresence>
        {typing && (
          <motion.span
            key="dots"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ type: "spring", stiffness: 400, damping: 22 }}
            className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 gap-[0.18em] rounded-[0.5em] bg-[#f7d21e] px-[0.35em] py-[0.25em]"
          >
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="block size-[0.14em] rounded-full bg-current"
                animate={{ y: ["0em", "-0.08em", "0em"], opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.15 }}
              />
            ))}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
