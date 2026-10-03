"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

import { spring, STAGGER } from "./motion";

interface RevealProps {
  children: ReactNode;
  /** Position in a list, for staggering. Capped so long lists do not crawl in. */
  index?: number;
  /** "pop" lands with a small rotation like a sticker; "rise" slides up like a card. */
  variant?: "pop" | "rise";
  className?: string;
}

/** Animates its children in the first time they scroll into view. */
export function Reveal({ children, index = 0, variant = "rise", className }: RevealProps) {
  const from = variant === "pop" ? { opacity: 0, scale: 0.6, rotate: -8 } : { opacity: 0, y: 18, scale: 0.97 };
  return (
    <motion.div
      className={className}
      initial={from}
      whileInView={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ ...(variant === "pop" ? spring.bouncy : spring.chunky), delay: Math.min(index, 8) * STAGGER }}
    >
      {children}
    </motion.div>
  );
}
