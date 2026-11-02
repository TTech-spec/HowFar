import type { Transition, Variants } from "framer-motion";

/**
 * Motion tokens. Keep durations short (150–300ms) and use springs for
 * physical things (sheets, tiles, reactions). Everything respects
 * prefers-reduced-motion via <MotionConfig reducedMotion="user"> in providers.
 */
export const spring: Transition = { type: "spring", stiffness: 380, damping: 32, mass: 0.8 };
export const springSoft: Transition = { type: "spring", stiffness: 220, damping: 26 };
export const ease = [0.22, 1, 0.36, 1] as const;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease } },
};

export const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } },
};

export const pageTransition: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease } },
};
