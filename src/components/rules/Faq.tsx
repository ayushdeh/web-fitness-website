import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

export interface FaqEntry {
  id: string;
  question: string;
  answer: ReactNode;
}

/** A native accordion: one question open at a time, no script needed. */
export function Faq({ entries }: { entries: FaqEntry[] }) {
  return (
    <div className="stack">
      {entries.map((entry) => (
        <details key={entry.id} id={`faq-${entry.id}`} name="rules-faq" className="plate group lg:scroll-mt-14">
          <summary className="flex min-h-[56px] list-none items-center justify-between gap-3 rounded-[17px] px-[var(--card-pad)] py-3 [&::-webkit-details-marker]:hidden">
            <h3 className="name">{entry.question}</h3>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-well transition-transform duration-150 group-open:rotate-180" aria-hidden="true">
              <ChevronDown size={16} strokeWidth={3} />
            </span>
          </summary>
          <div className="stack !gap-2 border-t-2 border-line px-[var(--card-pad)] pb-[var(--card-pad)] pt-3">{entry.answer}</div>
        </details>
      ))}
    </div>
  );
}
