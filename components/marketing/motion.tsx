"use client";
import * as React from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import { ease } from "@/lib/motion";

/** Fades and lifts content in once it scrolls into view. Visible at rest when motion is reduced. */
export function Reveal({ delay = 0, y = 24, ...props }: HTMLMotionProps<"div"> & { delay?: number; y?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, delay, ease }}
      {...props}
    />
  );
}

/** Gentle endless bob for stickers and floating cards. */
export function Float({ children, className, amount = 10, duration = 5, delay = 0, rotate = 0 }: { children: React.ReactNode; className?: string; amount?: number; duration?: number; delay?: number; rotate?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={{ rotate }}
      animate={reduce ? undefined : { y: [0, -amount, 0], rotate: [rotate, rotate + 3, rotate] }}
      transition={{ duration, delay, repeat: Infinity, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  );
}
