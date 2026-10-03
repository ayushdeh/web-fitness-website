"use client";

import NumberFlow, { type Format } from "@number-flow/react";
import { useEffect, useRef, useState } from "react";

interface NumProps {
  value: number;
  /** Roll up from zero when the number first scrolls into view. Use for showpiece numbers only. */
  countUp?: boolean;
  /** "12.3K"-style compact notation instead of full digits. */
  compact?: boolean;
  prefix?: string;
  suffix?: string;
  /** Always show a sign: +3,412 / -912. */
  signed?: boolean;
  className?: string;
}

/**
 * An animated number in the numeral face with Indian digit grouping.
 * It renders the real value straight away and rolls its digits whenever the value changes.
 */
export function Num({ value, countUp = false, compact = false, prefix, suffix, signed = false, className }: NumProps) {
  const ref = useRef<HTMLSpanElement>(null);
  // With countUp the number waits at zero until it has been seen once.
  const [seen, setSeen] = useState(!countUp);

  useEffect(() => {
    if (seen) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      const timer = setTimeout(() => setSeen(true), 0);
      return () => clearTimeout(timer);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [seen]);

  const format: Format = {
    maximumFractionDigits: compact ? 1 : 0,
    notation: compact ? "compact" : "standard",
    signDisplay: signed ? "exceptZero" : "auto",
  };

  return (
    <span ref={ref} className={`num inline-flex ${className ?? ""}`}>
      <NumberFlow value={seen ? value : 0} locales="en-IN" format={format} prefix={prefix} suffix={suffix} willChange={countUp} />
    </span>
  );
}
