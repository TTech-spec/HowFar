"use client";
import { HandCoins } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";

export default function GivingPage() {
  return (
    <div>
      <PageHeader title="Giving & payments" description="Collect payments, tithes and offerings." />
      <Card className="flex flex-col items-center gap-3 p-10 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-accent text-[#1c1b17]">
          <HandCoins className="size-6" />
        </span>
        <p className="text-lg font-bold">Coming soon</p>
        <p className="max-w-sm text-sm text-muted-foreground">Payments are being set up. Free bookings and calls work today.</p>
      </Card>
    </div>
  );
}
