"use client";
import Link from "next/link";
import { FriendlyFace } from "@/components/ui/friendly-face";

/** Shown if a page crashes, instead of a blank screen. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6 text-center">
      <div className="flex max-w-sm flex-col items-center gap-3">
        <FriendlyFace size={64} />
        <h1 className="text-3xl font-extrabold tracking-tight">Omo, something broke</h1>
        <p className="text-muted-foreground">It’s not you. Try again, and if it keeps happening, go back home.</p>
        <div className="mt-2 flex gap-2">
          <button onClick={reset} className="rounded-full bg-[#f7d21e] px-6 py-3 font-extrabold text-[#1c1b17]">
            Try again
          </button>
          <Link href="/" className="rounded-full border-[1.5px] border-foreground px-6 py-3 font-bold">
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
