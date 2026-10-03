"use client";

import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { spring } from "./motion";
import { numerals } from "./numerals";

/* Interactive primitives: the segmented control and the sheet. Client components. */

interface SegmentedProps<T extends string> {
  options: { id: T; label: string; sub?: string }[];
  value: T;
  onChange: (id: T) => void;
  /** Accessible name for the group. */
  label: string;
  className?: string;
}

/** A plated track with a sliding thumb. `sub` adds a caption under a label, e.g. "decides the pot". */
export function Segmented<T extends string>({ options, value, onChange, label, className }: SegmentedProps<T>) {
  const group = useId();
  return (
    <div role="tablist" aria-label={label} className={`inline-flex gap-1 rounded-[14px] border-[3px] border-edge bg-well p-1 ${className ?? ""}`}>
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.id)}
            className={`relative min-h-11 flex-1 rounded-[9px] px-3 py-1 text-center ${active ? "text-paper" : "text-text"}`}
          >
            {active && <motion.span layoutId={`thumb-${group}`} className="absolute inset-0 rounded-[9px] border-2 border-edge bg-arcade" transition={spring.snappy} />}
            <span className="label relative block whitespace-nowrap">{numerals(option.label)}</span>
            {option.sub && <span className="relative block whitespace-nowrap text-[10px] font-bold leading-tight opacity-80">{numerals(option.sub)}</span>}
          </button>
        );
      })}
    </div>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

/** A bottom sheet on phones and a centred dialog on desktop. Escape, the scrim and the X all close it. */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !panel.current) return;
      // Keep Tab inside the sheet: the page behind the scrim is not reachable while it is open.
      const stops = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
      const first = stops[0];
      const last = stops[stops.length - 1];
      const at = document.activeElement;
      const outside = !at || !panel.current.contains(at) || at === panel.current;
      if (!first || !last) {
        event.preventDefault();
      } else if (event.shiftKey && (outside || at === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && ((outside && at !== panel.current) || at === last)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center">
          <motion.div className="absolute inset-0 bg-[#0a0716]/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} aria-hidden="true" />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            className="relative max-h-[calc(100svh-12px)] w-full overflow-y-auto lg:max-h-[88svh] rounded-t-[28px] border-[3px] border-b-0 border-edge bg-card p-5 pb-8 text-text outline-none lg:max-w-[480px] lg:rounded-[28px] lg:border-b-[3px] lg:shadow-[6px_6px_0_var(--color-plate)]"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={spring.snappy}
          >
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line lg:hidden" aria-hidden="true" />
            <div className="mb-3 flex items-start justify-between gap-3">
              {title ? <h2 className="display title-sm pt-1.5">{title}</h2> : <span />}
              <button type="button" onClick={onClose} className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full" aria-label="Close">
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-edge bg-well">
                  <X size={16} strokeWidth={3} aria-hidden="true" />
                </span>
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
