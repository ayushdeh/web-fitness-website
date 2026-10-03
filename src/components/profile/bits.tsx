import type { ReactNode } from "react";

import type { Source } from "@/lib/types";

import { SOURCE_LABEL } from "./types";

/* Small pieces shared by the profile components. No hooks, so they work on the server and in client islands. */

/** A number inside a sentence: the numeral face, nudged up so it sits level with the text around it. */
export function N({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={`num text-[1.2em] ${className ?? ""}`}>{children}</span>;
}

/**
 * Renders a ready-made sentence (a coach line, a badge hint, a duration) with every number in the numeral face.
 * A unit glued to the number travels with it: "12.7k", "2h 38m", "67%", "7:09".
 */
export function Numerals({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(\d(?:[\d,.:]*\d)?(?:[kLhm%](?![A-Za-z]))?)/);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <N key={i} className={className}>
            {part}
          </N>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** Where a number came from. Plain chip: provenance is information, not a status. */
export function SourceTag({ source }: { source: Source }) {
  return <span className="chip">{SOURCE_LABEL[source]}</span>;
}

/** The small square used in legends to show a fill, a dashed outline or a marker. */
export function Swatch({ color, dashed = false, children }: { color?: string; dashed?: boolean; children?: ReactNode }) {
  return (
    <span
      className={`relative inline-flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-[5px] border-2 border-edge ${dashed ? "border-dashed text-text-2" : "text-ink"}`}
      style={color ? { background: color } : undefined}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}

/** Makes a small chip button comfortably tappable: the visible chip stays compact, the hit area grows to 44px. */
export const CHIP_HIT = "relative !min-h-8 !px-3 after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-['']";
