"use client";
import { useBack } from "@/lib/nav";
import * as React from "react";
import { usePathname } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { HeaderAvatar } from "@/components/app/header-avatar";

/** Figma tab-root header: a quiet caption, the big title, and your face top right (mobile). */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  const pathname = usePathname();
  const back = useBack("/settings");
  const root = ["/dashboard", "/items", "/people", "/groups"].includes(pathname);
  return (
    <div className={cn("mb-5 flex flex-col gap-4 lg:mb-7 lg:flex-row lg:items-end lg:justify-between", className)}>
      {!root && (
        <button onClick={back} aria-label="Back" className="glass grid size-11 place-items-center rounded-full transition-transform active:scale-90 lg:hidden">
          <ChevronLeft className="size-5" strokeWidth={2} />
        </button>
      )}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {description && <p className="mb-1 text-[15px] text-ink-muted">{description}</p>}
          <h1 className="overflow-hidden pb-1 text-[26px] leading-[32px] font-bold tracking-[-0.6px] text-balance">
            <motion.span className="block" initial={{ y: "105%" }} animate={{ y: 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>{title}</motion.span>
          </h1>
        </div>
        {root && <HeaderAvatar className="lg:hidden" />}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
