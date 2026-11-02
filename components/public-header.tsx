import Link from "next/link";
import { Logo } from "@/components/logo";

export function PublicFooter() {
  return (
    <footer className="py-8 text-center text-xs text-muted-foreground">
      <Link href="/" className="inline-flex items-center gap-1.5 hover:text-foreground">
        Powered by <Logo className="text-xs [&>span:first-child]:size-5 [&>span:last-child]:text-xs" />
      </Link>
    </footer>
  );
}
