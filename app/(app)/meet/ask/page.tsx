"use client";
import * as React from "react";
import { FindATime } from "@/components/app/find-a-time";

/* Flow 2 — Find a time (6 Dec handover). */
export default function Page() {
  return (
    <React.Suspense>
      <FindATime />
    </React.Suspense>
  );
}
