"use client";
/**
 * HowFar toasts: a small dark "island" pill that drops in at the top.
 *   success → yellow ✓    error → red ✕    warning → amber !    info → cream i    loading → spinner
 */
import { Toaster as Sonner } from "sonner";
import { AlertTriangle, Check, Info, X } from "lucide-react";

const dot = "grid size-[26px] shrink-0 place-items-center rounded-full";

export function Toaster() {
  return (
    <Sonner
      position="top-center"
      className="max-[600px]:!right-0 max-[600px]:!left-0 max-[600px]:!mx-auto max-[600px]:!w-full max-[600px]:!max-w-none max-[600px]:!translate-x-0"
      gap={8}
      offset={14}
      mobileOffset={10}
      icons={{
        success: (
          <span className={`${dot} bg-[#f7d21e] text-[#1c1b17]`}>
            <Check className="size-3.5" strokeWidth={3.4} />
          </span>
        ),
        error: (
          <span className={`${dot} bg-[#ef5b4c] text-white`}>
            <X className="size-3.5" strokeWidth={3.4} />
          </span>
        ),
        warning: (
          <span className={`${dot} bg-[#f0a23b] text-[#1c1b17]`}>
            <AlertTriangle className="size-3.5" strokeWidth={2.8} />
          </span>
        ),
        info: (
          <span className={`${dot} bg-[#fdf6e7] text-[#1c1b17]`}>
            <Info className="size-3.5" strokeWidth={2.8} />
          </span>
        ),
        loading: <span className={`${dot} animate-spin border-[2.5px] border-[#5a574c] border-t-[#f7d21e]`} />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "pointer-events-auto !right-0 !left-0 mx-auto flex !w-fit max-w-[min(calc(100vw-24px),440px)] [&:not(:has([data-icon]))]:pl-5 items-center gap-2.5 rounded-full bg-[#1c1b17] py-2 pr-5 pl-2 text-[#fdf6e7] dark:bg-[#fdf6e7] dark:text-[#1c1b17] [&_[data-icon]]:order-first [&_[data-content]]:order-2 [&_[data-button]]:order-3 [&_.sonner-loader]:!static [&_.sonner-loader]:![transform:none] [&_.sonner-loader]:!inset-auto [&_.sonner-loader]:!m-0",
          title: "text-[15px] leading-tight font-bold",
          description: "mt-0.5 line-clamp-2 text-[13px] leading-snug text-[#fdf6e7]/65 dark:text-[#1c1b17]/65",
          content: "min-w-0 py-0.5",
          icon: "relative m-0 size-[26px] shrink-0",
          actionButton: "!ml-1 !h-auto !rounded-full !bg-transparent !p-0 !text-[14px] !font-extrabold !text-[#f7d21e]",
          cancelButton: "!ml-1 !h-auto !rounded-full !bg-transparent !p-0 !text-[14px] !font-bold !text-[#fdf6e7]/70",
        },
      }}
    />
  );
}
