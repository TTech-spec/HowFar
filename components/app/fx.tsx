"use client";
import * as React from "react";
import gsap from "gsap";

// Screens differ in which animated parts they have; a missing one is fine.
gsap.config({ nullTargetWarn: false });

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * GSAP entrance for the "sent / booked / moved" marks: rings ripple out, the mark pops, the text rises.
 * Mark elements with data-fx="ring" | "pop" | "rise" inside the returned ref.
 */
export function useCelebrate<T extends HTMLElement>(deps: React.DependencyList = []) {
  const ref = React.useRef<T>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from('[data-fx="pop"]', { scale: 0, duration: 0.55, ease: "back.out(2)" })
        .from('[data-fx="ring"]', { scale: 0.55, opacity: 0, duration: 0.8, stagger: 0.12 }, 0.1)
        .from('[data-fx="rise"]', { y: 18, opacity: 0, duration: 0.5, stagger: 0.08 }, 0.3);
      // After the entrance the rings keep breathing gently.
      gsap.to('[data-fx="ring"]', { scale: 1.04, duration: 2.4, ease: "sine.inOut", repeat: -1, yoyo: true, stagger: 0.3, delay: 1.2 });
    }, el);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

/** A number that counts up to its value (GSAP), e.g. the minutes on "That's a wrap". */
export function CountUp({ value, className, duration = 1.1 }: { value: number; className?: string; duration?: number }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced()) {
      el.textContent = value.toLocaleString();
      return;
    }
    const o = { n: 0 };
    const t = gsap.to(o, { n: value, duration, ease: "power2.out", onUpdate: () => (el.textContent = Math.round(o.n).toLocaleString()) });
    return () => {
      t.kill();
    };
  }, [value, duration]);
  return (
    <span ref={ref} className={className}>
      {value.toLocaleString()}
    </span>
  );
}

/** The rings on the next-meeting card drift slowly, so the card feels alive. */
export function useDrift<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const ctx = gsap.context(() => {
      gsap.from("img", { scale: 0.8, opacity: 0, duration: 1.2, ease: "power3.out" });
      gsap.to("img", { rotation: 360, duration: 90, ease: "none", repeat: -1, transformOrigin: "50% 50%" });
      gsap.to("img", { scale: 1.06, duration: 5, ease: "sine.inOut", repeat: -1, yoyo: true, delay: 1.2 });
    }, el);
    return () => ctx.revert();
  }, []);
  return ref;
}

/** Rows that rise in one after another when a list first appears (GSAP). */
export function useStagger<T extends HTMLElement>(deps: React.DependencyList = []) {
  const ref = React.useRef<T>(null);
  const ran = React.useRef(false);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || ran.current || reduced() || el.children.length === 0) return;
    ran.current = true;
    const ctx = gsap.context(() => {
      gsap.from(el.children, { y: 14, opacity: 0, duration: 0.45, ease: "power2.out", stagger: 0.05, clearProps: "transform,opacity" });
    }, el);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

/**
 * The next-meeting card: its lines rise in one after another, the button pops,
 * and the rings lean gently toward your pointer (GSAP).
 */
export function useHeroIntro<T extends HTMLElement>(deps: React.DependencyList = []) {
  const ref = React.useRef<T>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const ctx = gsap.context(() => {
      gsap.from(el, { scale: 0.96, opacity: 0, duration: 0.6, ease: "power3.out", clearProps: "transform,opacity" });
      gsap.from("[data-hero]", { y: 18, opacity: 0, duration: 0.55, ease: "power3.out", stagger: 0.09, delay: 0.12, clearProps: "transform,opacity" });
      gsap.from("[data-hero-pop]", { scale: 0, duration: 0.6, ease: "back.out(2.2)", delay: 0.45, clearProps: "transform" });
    }, el);
    const rings = el.querySelectorAll<HTMLElement>("[data-rings]");
    const moves = Array.from(rings).map((r) => ({ x: gsap.quickTo(r, "x", { duration: 0.9, ease: "power3.out" }), y: gsap.quickTo(r, "y", { duration: 0.9, ease: "power3.out" }) }));
    const onMove = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      const dx = (e.clientX - b.left) / b.width - 0.5;
      const dy = (e.clientY - b.top) / b.height - 0.5;
      moves.forEach((m) => (m.x(dx * 26), m.y(dy * 18)));
    };
    const onLeave = () => moves.forEach((m) => (m.x(0), m.y(0)));
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

/** Bars that grow up from the baseline (attendance, totals). Mark each with data-bar. */
export function useGrow<T extends HTMLElement>(deps: React.DependencyList = []) {
  const ref = React.useRef<T>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const ctx = gsap.context(() => {
      gsap.from("[data-bar]", { scaleY: 0, transformOrigin: "50% 100%", duration: 0.7, ease: "back.out(1.6)", stagger: 0.08, delay: 0.15 });
      gsap.from("[data-fill]", { scaleX: 0, transformOrigin: "0% 50%", duration: 0.6, ease: "power3.out", stagger: 0.05, delay: 0.1 });
    }, el);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

/**
 * Every screen: the white cards on it rise in softly, one after another, when the screen opens.
 * Mounted once in the app shell and re-run on each route.
 */
export function RouteFx({ routeKey }: { routeKey: string }) {
  React.useEffect(() => {
    if (reduced()) return;
    const main = document.querySelector("main");
    if (!main) return;
    // Wait a beat so the page's own content is in place.
    const id = window.setTimeout(() => {
      const cards = Array.from(main.querySelectorAll<HTMLElement>(".glass, .rounded-lg.bg-surface, .rounded-xl.bg-surface, [data-rise]")).filter((c) => {
        if (c.closest("[data-fx], [data-nofx]") || c.dataset.fxDone) return false;
        const r = c.getBoundingClientRect();
        return r.top < window.innerHeight && r.bottom > 0 && !c.parentElement?.closest(".glass, .rounded-lg.bg-surface, .rounded-xl.bg-surface") && !c.closest("nav, [role=dialog]");
      });
      cards.forEach((c) => (c.dataset.fxDone = "1"));
      if (cards.length) gsap.from(cards.slice(0, 14), { y: 18, opacity: 0, scale: 0.98, filter: "blur(6px)", duration: 0.6, ease: "power3.out", stagger: 0.06, clearProps: "transform,opacity,filter" });
      // Titles slide up out of a soft blur.
      const h = main.querySelector<HTMLElement>("h1");
      if (h && !h.dataset.fxDone) {
        h.dataset.fxDone = "1";
        gsap.from(h, { y: 12, opacity: 0, filter: "blur(4px)", duration: 0.55, ease: "power3.out", clearProps: "transform,opacity,filter" });
      }
    }, 60);
    return () => window.clearTimeout(id);
  }, [routeKey]);
  return null;
}
