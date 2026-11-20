"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

/** Decorative deterministic QR-style glyph for mockups (real app: generate from the URL). */
export function FakeQR({ seed = "howfar", className }: { seed?: string; className?: string }) {
  const n = 21;
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const cells: boolean[] = [];
  for (let i = 0; i < n * n; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    cells.push(((h >> 16) & 1) === 1);
  }
  const finder = (x: number, y: number) =>
    [[0, 0], [n - 7, 0], [0, n - 7]].some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7);
  const finderOn = (x: number, y: number) => {
    for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      if (x >= fx && x < fx + 7 && y >= fy && y < fy + 7) {
        const dx = x - fx, dy = y - fy;
        return dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
      }
    }
    return false;
  };
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className={cn("size-28 rounded-md bg-white p-1.5 text-black", className)} shapeRendering="crispEdges" aria-label="QR code">
      {cells.map((on, i) => {
        const x = i % n, y = Math.floor(i / n);
        const fill = finder(x, y) ? finderOn(x, y) : on;
        return fill ? <rect key={i} x={x} y={y} width="1" height="1" fill="currentColor" /> : null;
      })}
    </svg>
  );
}

/** Real, scannable QR code for a URL (rendered as SVG in the browser). */
export function QRCode({ value, className, label = "QR code" }: { value: string; className?: string; label?: string }) {
  const [svg, setSvg] = React.useState("");
  React.useEffect(() => {
    if (!value) return setSvg("");
    let alive = true;
    import("qrcode").then((q) =>
      q.toString(value, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1f1d2b", light: "#ffffff" } }).then((s) => alive && setSvg(s))
    );
    return () => {
      alive = false;
    };
  }, [value]);
  return <div role="img" aria-label={label} className={cn("overflow-hidden rounded-lg bg-white [&>svg]:size-full", className)} dangerouslySetInnerHTML={{ __html: svg }} />;
}
