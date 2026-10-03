import { ArrowDown, ArrowUp, Minus, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import type { Tone } from "@/lib/game";

import { MoneyCoin } from "./glyphs";
import { Icon } from "./Icon";
import { numerals } from "./numerals";

/* The small building blocks. All of them are server components. */

type ButtonTone = "card" | "coin" | "pow" | "arcade" | "go" | "grape" | "ko";

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  /** Renders a link instead of a button. */
  href?: string;
  /** "coin" is the primary action: jackpot face, display type. Use it once per screen. */
  tone?: ButtonTone;
  size?: "sm" | "md";
  /** Stretch to the container width. */
  block?: boolean;
  className?: string;
  children: ReactNode;
}

/** A plated button: the face slides down onto its hard shadow when pressed. */
export function Button({ href, tone = "card", size = "md", block = false, className, children, ...rest }: ButtonProps) {
  const classes = `btn ${tone === "card" ? "" : `btn-${tone}`} ${size === "sm" ? "btn-sm" : ""} ${block ? "flex w-full" : ""} ${className ?? ""}`;
  const face = <span className="btn-face">{children}</span>;
  if (href) {
    return (
      <Link href={href} className={classes}>
        {face}
      </Link>
    );
  }
  return (
    <button type="button" className={classes} {...rest}>
      {face}
    </button>
  );
}

/** A lucide icon inside a coloured coin. Pass either a data-driven `name` or a lucide component as `icon`. */
export function IconCoin({ name, icon: Glyph, tone = "frost", size = 32 }: { name?: string; icon?: LucideIcon; tone?: Tone | "card" | "ink"; size?: 24 | 28 | 32 | 36 | 44 }) {
  const glyph = Math.round(size * 0.52);
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 border-edge ${tone === "card" ? "bg-card text-text" : `face-${tone}`}`} style={{ width: size, height: size }} aria-hidden="true">
      {Glyph ? <Glyph size={glyph} strokeWidth={2.75} /> : <Icon name={name ?? "Star"} size={glyph} strokeWidth={2.75} />}
    </span>
  );
}

/** The ticket stub that marks anything which does not decide the pot. `flat` drops the tilt where the tilt budget is spent. */
export function ForFun({ className, flat = false }: { className?: string; flat?: boolean }) {
  return (
    <span className={`for-fun ${className ?? ""}`} style={flat ? { rotate: "0deg" } : undefined}>
      For fun
    </span>
  );
}

/**
 * A section heading: the title as a tilted sticker in the section's one accent colour,
 * with a plain-words subtitle beside it. Titles are 4 words at most.
 */
export function SectionTitle({ title, sub, tone = "jackpot", tilt = -2, action }: { title: string; sub?: string; tone?: Tone; tilt?: number; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 lg:mb-6">
      {/* The title and its action share one row on a phone; on the narrowest screens a long title sends the action underneath rather than off the edge. */}
      <div className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-2.5 lg:w-auto lg:flex-nowrap">
        <h2 className={`sticker title face-${tone} !px-4 !py-2`} style={{ rotate: `${tilt}deg` }}>
          {title}
        </h2>
        {action && <div className="shrink-0 lg:hidden">{action}</div>}
      </div>
      {sub && <p className="caption max-w-[40ch] lg:flex-1">{numerals(sub)}</p>}
      {action && <div className="hidden shrink-0 lg:block">{action}</div>}
    </div>
  );
}

/** A rank number on a tile. Rank 1 in the money table carries the gold rupee coin. */
export function RankPlate({ rank, size = "sm", money = false }: { rank: number; size?: "sm" | "lg"; money?: boolean }) {
  const large = size === "lg";
  return (
    <span className={`num relative inline-flex shrink-0 items-center justify-center border-2 border-edge bg-card text-text ${large ? "h-12 min-w-14 rounded-[10px] px-2 text-[30px]" : "h-7 min-w-8 rounded-lg px-1 text-[18px]"}`}>
      <span className={large ? "mr-0.5 text-[18px] opacity-60" : "mr-px text-[11px] opacity-60"}>#</span>
      {rank}
      {money && rank === 1 && (
        <span className="absolute -right-2 -top-2">
          <MoneyCoin size={large ? 22 : 18} />
        </span>
      )}
    </span>
  );
}

/** Places gained or lost since yesterday. Gains and losses are chips, never coloured text. */
export function MoveChip({ delta }: { delta: number }) {
  if (delta === 0) {
    return (
      <span className="inline-flex h-4 w-8 items-center justify-center rounded-full border-2 border-edge bg-card text-text-2" title="No change since yesterday">
        <Minus size={10} strokeWidth={3.5} aria-hidden="true" />
        <span className="sr-only">no change</span>
      </span>
    );
  }
  const up = delta > 0;
  const Arrow = up ? ArrowUp : ArrowDown;
  return (
    <span className={`num inline-flex h-4 w-8 items-center justify-center gap-px rounded-full border-2 border-ink text-[11px] ${up ? "face-go" : "face-ko"}`} title={`${up ? "Up" : "Down"} ${Math.abs(delta)} since yesterday`}>
      <Arrow size={9} strokeWidth={4} aria-hidden="true" />
      {Math.abs(delta)}
      <span className="sr-only">{up ? " places up" : " places down"}</span>
    </span>
  );
}

/** A white plated bubble with a tail, for Paisa's lines. Two lines at most. */
export function SpeechBubble({ side = "right", children, className }: { side?: "left" | "right"; children: ReactNode; className?: string }) {
  return (
    <div className={`relative inline-block max-w-[220px] rounded-[14px] border-[3px] border-ink bg-snow px-3 py-2 text-[14px] font-extrabold leading-tight text-ink shadow-[3px_3px_0_#17132a] ${className ?? ""}`}>
      {children}
      <span
        className={`absolute -bottom-[11px] h-4 w-4 rotate-45 border-b-[3px] border-r-[3px] border-ink bg-snow ${side === "right" ? "right-6" : "left-6"}`}
        aria-hidden="true"
      />
    </div>
  );
}

/** A value-with-label tile for stat grids. Pass the number already formatted, or a <Num/>. */
export function StatTile({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: Tone }) {
  return (
    <div className={`plate plate-sm flex flex-col gap-1 p-3 ${tone ? `face-${tone}` : ""}`}>
      <span className="label opacity-80">{label}</span>
      <span className="num num-md">{value}</span>
      {sub && <span className="caption">{sub}</span>}
    </div>
  );
}

/** An empty state with a line of copy and an optional action. */
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="well flex flex-col items-center gap-3 px-4 py-8 text-center">
      <p className="max-w-[36ch] font-extrabold">{children}</p>
      {action}
    </div>
  );
}
