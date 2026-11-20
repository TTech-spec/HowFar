import * as React from "react";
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
  return (
    <div className={cn("mb-5 flex flex-col gap-4 lg:mb-7 lg:flex-row lg:items-end lg:justify-between", className)}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {description && <p className="mb-1 text-sm text-ink-muted">{description}</p>}
          <h1 className="text-[32px] leading-[1.1] font-bold tracking-[-0.9px] text-balance lg:text-[34px] lg:tracking-[-1px]">{title}</h1>
        </div>
        <HeaderAvatar className="lg:hidden" />
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
