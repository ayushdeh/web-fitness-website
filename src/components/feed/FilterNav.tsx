"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

export interface FilterOption {
  id: string;
  label: string;
  /** How many events the filter holds, already formatted. */
  count: string;
  href: string;
}

/**
 * The feed's filter chips. They are plain links (the filter lives in the URL); the only client work is
 * sliding the selected chip into view on phones, where the row scrolls sideways and "System" starts off-screen.
 */
export function FilterNav({ options, active }: { options: FilterOption[]; active: string }) {
  const row = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = row.current;
    const chip = nav?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!nav || !chip || nav.scrollWidth <= nav.clientWidth) return;
    // Scroll the row itself, never the page.
    nav.scrollTo({ left: chip.offsetLeft - (nav.clientWidth - chip.offsetWidth) / 2, behavior: "instant" });
  }, [active]);

  return (
    // "relative" keeps the sr-only words inside the scroller; left static they would widen the page.
    <nav ref={row} aria-label="Filter the feed" className="scroller relative -mx-[var(--gutter)] gap-2 px-[var(--gutter)] [scroll-padding-inline:var(--gutter)] lg:mx-0 lg:flex-wrap lg:px-0">
      {options.map((option) => {
        const selected = option.id === active;
        return (
          <Link key={option.id} href={option.href} replace scroll={false} aria-current={selected ? "true" : undefined} className="relative flex min-h-11 shrink-0 snap-start items-center rounded-full">
            <span className="chip min-h-8 gap-1.5 px-3 shadow-[2px_2px_0_var(--color-plate)]" data-selected={selected}>
              {option.label}
              <span className="num text-[14px]">{option.count}</span>
              <span className="sr-only">events</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
