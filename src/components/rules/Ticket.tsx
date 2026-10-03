import type { ReactNode } from "react";

import { ForFun } from "@/components/kit/ui";

interface TicketProps {
  /** Rule number, shown as a large outlined numeral. */
  number: number;
  /** Titan One: four words at most, no digits. */
  title: string;
  /** One plain line under the title. */
  lead?: string;
  /** "jackpot" is reserved for the one rule that decides the money; "grape" marks the for-fun rule. */
  tone?: "card" | "jackpot" | "grape";
  /** The background the ticket sits on, so the punched notches show the right colour. */
  on?: "canvas" | "band";
  children: ReactNode;
}

/**
 * A rule printed on a ticket: an outlined numeral and a title on the stub,
 * a perforation with a notch punched out of each edge, then the rule itself.
 */
export function Ticket({ number, title, lead, tone = "card", on = "canvas", children }: TicketProps) {
  const id = `rule-${number}`;
  const hole = on === "band" ? "bg-band" : "bg-canvas";
  const notch = `absolute top-0 h-5 w-5 -translate-y-1/2 rounded-full border-[3px] border-edge ${hole}`;
  return (
    <article id={id} aria-labelledby={`${id}-title`} className={`plate relative lg:scroll-mt-14 ${tone === "jackpot" ? "face-jackpot" : ""}`}>
      {tone === "grape" && <ForFun className="absolute -top-2.5 right-4 z-[1]" />}

      <header className="flex items-center gap-3 px-[var(--card-pad)] pb-3.5 pt-4">
        <span className="num shrink-0 text-[52px] [-webkit-text-fill-color:transparent] [-webkit-text-stroke:2px_currentColor] lg:text-[64px]" aria-hidden="true">
          {String(number).padStart(2, "0")}
        </span>
        <div className="min-w-0">
          <h3 id={`${id}-title`} className="display title">
            <span className="sr-only">Rule {number}: </span>
            {title}
          </h3>
          {lead && <p className="caption mt-1.5">{lead}</p>}
        </div>
      </header>

      {/* the tear line: each notch is a circle in the page colour, clipped to the half that bites into the card */}
      <div className="relative h-0" aria-hidden="true">
        <span className="absolute inset-x-4 top-0 -translate-y-1/2 border-t-2 border-dashed border-current opacity-40" />
        <span className={`${notch} -left-[3px] -translate-x-1/2 [clip-path:inset(0_0_0_50%)]`} />
        <span className={`${notch} -right-[3px] translate-x-1/2 [clip-path:inset(0_50%_0_0)]`} />
      </div>

      <div className="stack px-[var(--card-pad)] pb-[var(--card-pad)] pt-4">{children}</div>
    </article>
  );
}

/** A number inside a sentence: the numeral face, nudged up a size so it sits level with the words around it. */
export function N({ children }: { children: ReactNode }) {
  return <span className="num text-[1.12em]">{children}</span>;
}

/** Wraps every figure in a plain sentence ("35,000+", "23:59", "7") in the numeral face. */
export function nums(text: string): ReactNode[] {
  return text.split(/(\d[\d,.:]*\d\+?|\d\+?)/).map((part, i) => (i % 2 ? <N key={i}>{part}</N> : part));
}

/** The clauses of a rule, one per line. */
export function Points({ children }: { children: ReactNode }) {
  return <ul className="stack !gap-2.5">{children}</ul>;
}

export function Point({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <span className="mt-[8px] h-[7px] w-[7px] shrink-0 rounded-full bg-current" aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}
