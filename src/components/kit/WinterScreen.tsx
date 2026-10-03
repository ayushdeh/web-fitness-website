"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface WinterScreenProps {
  /** 1 October golden hour, 2 November blue hour, 3 December aurora night. */
  act: 1 | 2 | 3;
  /** Days gone out of 92, for the tick bar along the bottom edge. */
  dayNumber: number;
  totalDays: number;
  className?: string;
  children: ReactNode;
}

const INK = "#17132a";

/** Deterministic star field: same sky on the server and the client. */
function stars(count: number): { x: number; y: number; r: number; twinkle: boolean }[] {
  let seed = 92;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: count }, (_, i) => ({ x: 4 + next() * 92, y: 6 + next() * 46, r: 4 + next() * 3, twinkle: i % 4 === 0 }));
}

function Pine({ left, scale = 1, className = "" }: { left: string; scale?: number; className?: string }) {
  return (
    <svg viewBox="0 0 32 52" className={`absolute bottom-[7%] w-7 lg:w-10 ${className}`} style={{ left, scale: String(scale), transformOrigin: "bottom" }} strokeLinejoin="round" aria-hidden="true">
      <rect x="13" y="40" width="6" height="10" fill="#b07a52" stroke={INK} strokeWidth="2" />
      <path d="M16 22L30 42H2Z" fill="#0f7f6a" stroke={INK} strokeWidth="2.5" />
      <path d="M16 12L27 30H5Z" fill="#0f7f6a" stroke={INK} strokeWidth="2.5" />
      <path d="M16 2L24 18H8Z" fill="#0f7f6a" stroke={INK} strokeWidth="2.5" />
      <ellipse cx="16" cy="6" rx="4" ry="2" fill="#fff" />
      <ellipse cx="16" cy="18" rx="5" ry="2" fill="#fff" />
    </svg>
  );
}

/**
 * The hero scene: a winter sky inside an arcade screen. The sky, hills and
 * snowfall change with the month. Children are laid over it.
 * All loops are CSS and pause when the scene scrolls out of view.
 */
export function WinterScreen({ act, dayNumber, totalDays, className, children }: WinterScreenProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      node.dataset.paused = entry.isIntersecting ? "false" : "true";
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const sky = stars(act === 1 ? 0 : act === 2 ? 12 : 18);
  const caps = [40, 130, 230, 340];
  const peakY: Record<number, number> = { 40: 40, 130: 22, 230: 36, 340: 30 };

  return (
    <div ref={ref} className={`relative isolate overflow-hidden rounded-[28px] border-4 border-edge shadow-[6px_6px_0_var(--color-plate)] ${className ?? ""}`} style={{ background: "var(--act-sky)" }}>
      {/* sunburst behind the pot (turns slowly in October only) */}
      <div className={`tx-sunburst pointer-events-none absolute left-1/2 top-1/2 -z-10 aspect-square w-[160%] -translate-x-1/2 -translate-y-1/2 ${act === 1 ? "animate-sunburst" : ""}`} aria-hidden="true" />

      {/* sun or moon. On phones the sky is full of chips and tiles, so it shrinks into the one free corner. */}
      <div
        className="pointer-events-none absolute -z-10 rounded-full border-[3px] border-ink max-md:!bottom-auto max-md:!right-2 max-md:!top-4 max-md:!h-7 max-md:!w-7"
        style={act === 1 ? { right: "14%", bottom: "30%", width: 64, height: 64, background: "var(--act-orb)" } : { right: "16%", top: "14%", width: 48, height: 48, background: "var(--act-orb)" }}
        aria-hidden="true"
      />

      {sky.length > 0 && (
        <svg className="pointer-events-none absolute inset-0 -z-10 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <g fill="#fff6e0">
            {sky.filter((s) => !s.twinkle).map((s, i) => (
              <circle key={i} cx={s.x} cy={s.y} r={s.r / 14} />
            ))}
          </g>
          <g fill="#fff6e0" className="animate-twinkle">
            {sky.filter((s) => s.twinkle).map((s, i) => (
              <circle key={i} cx={s.x} cy={s.y} r={s.r / 10} />
            ))}
          </g>
        </svg>
      )}

      {act === 3 && (
        <div className="animate-aurora pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
          <div className="absolute" style={{ top: "-10%", left: "-20%", width: "140%", height: "60%", background: "radial-gradient(60% 50% at 50% 50%, rgb(46 212 122 / 0.5), transparent 70%)" }} />
          <div className="absolute" style={{ top: "5%", left: "10%", width: "120%", height: "50%", background: "radial-gradient(60% 50% at 50% 50%, rgb(108 196 255 / 0.45), transparent 70%)" }} />
          <div className="absolute" style={{ top: "-5%", left: "30%", width: "100%", height: "55%", background: "radial-gradient(60% 50% at 50% 50%, rgb(122 92 255 / 0.4), transparent 70%)" }} />
        </div>
      )}

      {/* far hills with snow caps (lower on phones, where their peaks would show through the countdown), mid hills, snow ground */}
      <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[39%] w-full lg:h-[46%]" strokeLinejoin="round" aria-hidden="true">
        <path d="M0 120V70L40 40L80 66L130 22L180 64L230 36L290 72L340 30L400 62V120Z" fill="var(--act-hill-far)" stroke={INK} strokeWidth="3" vectorEffect="non-scaling-stroke" />
        {caps.map((x) => {
          const y = peakY[x];
          // On phones the second cap would sit just above Paisa's speech bubble, so it is left off there.
          return <path key={x} className={x === 130 ? "max-lg:hidden" : undefined} d={`M${x - 14} ${y + 12}L${x} ${y}L${x + 16} ${y + 14}L${x + 8} ${y + 11}L${x + 1} ${y + 17}L${x - 6} ${y + 11}Z`} fill="#fff" stroke={INK} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />;
        })}
      </svg>
      <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[36%] w-full" strokeLinejoin="round" aria-hidden="true">
        <path d="M0 120V84L60 52L110 78L170 44L240 80L300 56L360 82L400 66V120Z" fill="var(--act-hill-mid)" stroke={INK} strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>
      <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[24%] w-full" aria-hidden="true">
        <path d="M0 120V94Q60 70 120 92T240 88T400 86V120Z" fill="#dcebfa" />
        <path d="M0 120V86Q60 62 120 84T240 80T400 78V120Z" fill="#fff" stroke={INK} strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <Pine left="5%" />
        <Pine left="13%" scale={0.8} />
        {/* On phones this one stands half behind Paisa's speech bubble. */}
        <Pine left="58%" scale={0.7} className="max-lg:hidden" />
        <Pine left="85%" scale={0.9} />
        <Pine left="93%" scale={0.75} />
      </div>

      {/* snowfall: far layer always, near layer from November */}
      <div className="animate-snow-far pointer-events-none absolute -z-10" style={{ inset: "-192px -72px 0 0", background: "radial-gradient(#fff 0 1.5px, transparent 2px) 0 0 / 72px 96px" }} aria-hidden="true" />
      {act >= 2 && (
        <div
          className="animate-snow-near pointer-events-none absolute -z-10"
          style={{ inset: "-300px -120px 0 0", background: `radial-gradient(#fff 0 2.5px, transparent 3px) 0 0 / ${act === 3 ? "80px 100px" : "120px 150px"}` }}
          aria-hidden="true"
        />
      )}

      {/* marquee bulbs along the top edge */}
      <div
        className={`pointer-events-none absolute inset-x-3 top-1.5 h-2.5 ${act === 3 ? "" : "animate-bulbs"}`}
        // "space" lays out whole 24px tiles only, so no bulb is cut in half at either end of the row.
        style={{ background: "radial-gradient(circle 4px at 6px 5px, #ffd23f 98%, transparent) 0 0 / 24px 10px space no-repeat, radial-gradient(circle 4px at 18px 5px, #fff 98%, transparent) 0 0 / 24px 10px space no-repeat" }}
        aria-hidden="true"
      />

      <div className="relative">{children}</div>

      {/* the season so far, as a tick bar on the bottom edge */}
      <div className="absolute inset-x-0 bottom-0 h-1.5 bg-snow/30" aria-hidden="true">
        <div className="h-full bg-jackpot" style={{ width: `${Math.min(100, (dayNumber / totalDays) * 100)}%` }} />
      </div>
    </div>
  );
}
