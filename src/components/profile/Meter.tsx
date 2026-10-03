"use client";

import { motion } from "motion/react";

import { spring } from "@/components/kit/motion";

interface MeterProps {
  /** 0–1. */
  value: number;
  /** grape for XP, fire for the streak. */
  tone: "grape" | "fire";
  /** What the bar measures, for screen readers: "XP towards level 13". */
  label: string;
}

const FILL = { grape: "bg-grape", fire: "bg-fire" } as const;

/**
 * A striped progress bar. The fill is a full-width strip that slides in from the left
 * (transform only), so the stripes never stretch. It carries no numbers; those sit beside it.
 */
export function Meter({ value, tone, label }: MeterProps) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="relative h-5 overflow-hidden rounded-full border-2 border-edge bg-well">
      <motion.div
        className={`tx-stripes absolute inset-y-0 left-0 w-full rounded-full border-r-2 border-edge ${FILL[tone]}`}
        initial={{ x: "-100%" }}
        whileInView={{ x: `${pct - 100}%` }}
        viewport={{ once: true }}
        transition={spring.glide}
      />
    </div>
  );
}
