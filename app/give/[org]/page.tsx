import Link from "next/link";
import { Logo } from "@/components/logo";

export default function GivePage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 text-center">
      <div className="max-w-sm space-y-3">
        <div className="flex justify-center">
          <Logo />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight">Giving is coming soon</h1>
        <p className="text-muted-foreground">Online giving isn’t switched on yet.</p>
        <Link href="/" className="inline-block rounded-full bg-foreground px-5 py-2.5 text-sm font-bold text-background">
          Back to HowFar
        </Link>
      </div>
    </main>
  );
}
