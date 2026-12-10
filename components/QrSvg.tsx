"use client";

import { useMemo } from "react";
import { encode } from "uqr";

/** A QR code as one SVG path (one square per dark module), so it stays crisp at any size. */
export function QrSvg({ text, label = "QR code for the room link" }: { text: string; label?: string }) {
  const { path, size } = useMemo(() => {
    const qr = encode(text, { ecc: "M", border: 2 });
    let d = "";
    qr.data.forEach((row, y) =>
      row.forEach((on, x) => {
        if (on) d += `M${x} ${y}h1v1h-1z`;
      }),
    );
    return { path: d, size: qr.size };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="block size-full" shapeRendering="crispEdges" role="img" aria-label={label}>
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#0b0a12" />
    </svg>
  );
}
