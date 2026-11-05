"use client";
/**
 * HowFar toasts: a white "sticker" card (ink outline + hard offset shadow, like the
 * landing page buttons) with a round coloured badge that says what happened.
 *   success → yellow ✓    error → red !    warning → amber !    info → ink i    loading → spinner
 */
import { Toaster as Sonner } from "sonner";
import { AlertTriangle, Check, Info, Loader2, X } from "lucide-react";

const badge = "grid size-8 shrink-0 place-items-center rounded-full border-[1.5px] border-[#1c1b17] [&_svg]:size-4";

export function Toaster() {
  return (
    <Sonner
      position="top-center"
      closeButton
      gap={10}
      offset={16}
      mobileOffset={12}
      icons={{
        success: (
          <span className={`${badge} bg-[#f7d21e] text-[#1c1b17]`}>
            <Check strokeWidth={3.2} />
          </span>
        ),
        error: (
          <span className={`${badge} bg-destructive text-white`}>
            <X strokeWidth={3.2} />
          </span>
        ),
        warning: (
          <span className={`${badge} bg-warning text-[#1c1b17]`}>
            <AlertTriangle strokeWidth={2.6} />
          </span>
        ),
        info: (
          <span className={`${badge} bg-[#1c1b17] text-[#fdf6e7]`}>
            <Info strokeWidth={2.6} />
          </span>
        ),
        loading: (
          <span className={`${badge} bg-[#fdf6e7] text-[#1c1b17]`}>
            <Loader2 className="animate-spin" strokeWidth={2.6} />
          </span>
        ),
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "group pointer-events-auto relative flex w-full items-start gap-3 [&_[data-icon]]:order-first [&_[data-content]]:order-2 [&_[data-button]]:order-3 [&_[data-button]]:self-center [&_.sonner-loader]:!static [&_.sonner-loader]:!inset-auto [&_.sonner-loader]:!m-0 [&_.sonner-loader]:![transform:none] rounded-[1.25rem] border-[1.5px] border-[#1c1b17] bg-card py-3 pr-10 pl-3 text-[#1c1b17] shadow-[4px_4px_0_#1c1b17] sm:w-[380px] dark:border-[#fdf6e7]/80 dark:bg-[#24221c] dark:text-[#fdf6e7] dark:shadow-[4px_4px_0_rgb(253_246_231/0.25)]",
          success: "",
          error: "!border-destructive bg-[color-mix(in_oklch,var(--destructive)_7%,white)] shadow-[4px_4px_0_var(--destructive)] dark:bg-[#2d1c1a]",
          warning: "!border-warning shadow-[4px_4px_0_var(--warning)]",
          title: "pt-1 text-[15px] leading-tight font-extrabold tracking-[-0.01em]",
          description: "mt-0.5 text-[13.5px] leading-snug text-[#1c1b17]/70 dark:text-[#fdf6e7]/70",
          content: "min-w-0 flex-1",
          icon: "relative m-0 size-8 shrink-0",
          closeButton:
            "!absolute !top-3 !right-3 !left-auto !size-6 !translate-x-0 !translate-y-0 !rounded-full !border-0 !bg-transparent text-[#1c1b17]/50 hover:!bg-[#1c1b17]/10 hover:text-[#1c1b17] dark:text-[#fdf6e7]/60",
          actionButton: "!mt-0 !h-8 !rounded-full !bg-[#1c1b17] !px-3.5 !text-[13px] !font-bold !text-[#fdf6e7]",
          cancelButton: "!mt-0 !h-8 !rounded-full !bg-transparent !px-3 !text-[13px] !font-bold",
        },
      }}
    />
  );
}
