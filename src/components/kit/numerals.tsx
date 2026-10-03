import type { ReactNode } from "react";

const FIGURE = /(\d[\d,.:/]*\d\+?|\d\+?)/;

/**
 * Puts every figure in a plain sentence ("Day 2", "1 Oct", "3/92", "35,000+") in the numeral face
 * and leaves the words alone. A plain function, so it works in server and client components.
 */
export function numerals(text: string): ReactNode[] {
  return text.split(FIGURE).map((part, i) =>
    i % 2 ? (
      <span key={i} className="num">
        {part}
      </span>
    ) : (
      part
    ),
  );
}
