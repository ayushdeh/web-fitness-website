import type { ReactNode } from "react";

const NUMBER = /(#?\d+(?:,\d+)*(?:\.\d+)?%?)/g;

/**
 * Splits a sentence so every number in it is set in the numeral face.
 * "Walk 2,800 more today" becomes text, a `.num` span, text.
 * Works in server and client components alike.
 */
export function withNums(text: string, className = ""): ReactNode[] {
  return text.split(NUMBER).map((part, i) =>
    i % 2 ? (
      <span key={i} className={`num ${className}`}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}
