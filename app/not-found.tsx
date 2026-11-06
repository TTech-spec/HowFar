import Link from "next/link";
import { FriendlyFace } from "@/components/ui/friendly-face";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6 text-center">
      <div className="flex max-w-sm flex-col items-center gap-3">
        <FriendlyFace size={64} />
        <h1 className="text-3xl font-extrabold tracking-tight">We can’t find this page</h1>
        <p className="text-muted-foreground">The link may be wrong or old. Check it, or start from home.</p>
        <Link href="/" className="mt-2 rounded-full bg-[#f7d21e] px-6 py-3 font-extrabold text-[#1c1b17]">
          Go home
        </Link>
      </div>
    </main>
  );
}
