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
      el.textContent = String(value);
      return;
    }
    const o = { n: 0 };
    const t = gsap.to(o, { n: value, duration, ease: "power2.out", onUpdate: () => (el.textContent = String(Math.round(o.n))) });
    return () => {
      t.kill();
    };
  }, [value, duration]);
  return (
    <span ref={ref} className={className}>
      {value}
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
