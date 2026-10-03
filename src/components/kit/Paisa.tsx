export type PaisaMood = "smug" | "hype" | "panic" | "wink" | "sleepy" | "ko";

interface PaisaProps {
  mood?: PaisaMood;
  /** The month's wardrobe: 1 muffler, 2 adds the monkey cap, 3 adds the aurora cape. */
  act?: 1 | 2 | 3;
  /** Rendered width in px; height follows the 120:150 artwork. */
  size?: number;
  /** Legs cycle as if running. */
  walking?: boolean;
  /** Carries the jackpot flag. */
  flag?: boolean;
  /** Face left instead of right. */
  flip?: boolean;
  className?: string;
}

const INK = "#17132a";
const line = { stroke: INK, strokeWidth: 4, fill: "none" } as const;

function star(cx: number, cy: number, outer: number, inner: number): string {
  return Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    return `${i ? "L" : "M"}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join("") + "Z";
}

function Face({ mood }: { mood: PaisaMood }) {
  switch (mood) {
    case "hype":
      return (
        <>
          <g className="paisa-eyes">
            <path d={star(46, 58, 7, 3)} fill={INK} />
            <path d={star(74, 58, 7, 3)} fill={INK} />
          </g>
          <path d="M46 72Q60 92 74 72Z" fill={INK} stroke={INK} strokeWidth="3" />
          <ellipse cx="60" cy="82" rx="7" ry="4" fill="#ff5da2" />
        </>
      );
    case "panic":
      return (
        <>
          <g className="paisa-eyes">
            <circle cx="46" cy="58" r="8" fill="#fff" stroke={INK} strokeWidth="3" />
            <circle cx="74" cy="58" r="8" fill="#fff" stroke={INK} strokeWidth="3" />
            <circle cx="47" cy="59" r="2.5" fill={INK} />
            <circle cx="75" cy="59" r="2.5" fill={INK} />
          </g>
          <path d="M46 78q4-5 7 0t7 0 7 0 7 0" {...line} strokeWidth={3.5} />
          <path d="M94 30q6 9 0 14-6-5 0-14Z" fill="#6cc4ff" stroke={INK} strokeWidth="2.5" />
        </>
      );
    case "wink":
      return (
        <>
          <circle cx="46" cy="58" r="5" fill={INK} className="paisa-eyes" />
          <path d="M68 58q6-6 12 0" {...line} />
          <path d="M48 72Q60 86 72 72" {...line} />
          <ellipse cx="60" cy="81" rx="6" ry="3.5" fill="#ff5da2" stroke={INK} strokeWidth="2.5" />
        </>
      );
    case "sleepy":
      return (
        <>
          <path d="M40 58q6 5 12 0M68 58q6 5 12 0" {...line} />
          <ellipse cx="60" cy="78" rx="4" ry="3" fill={INK} />
          <g fill={INK} style={{ fontFamily: "var(--font-display)" }}>
            <text x="92" y="30" fontSize="14">Z</text>
            <text x="103" y="20" fontSize="11">Z</text>
            <text x="111" y="12" fontSize="8">Z</text>
          </g>
        </>
      );
    case "ko":
      return (
        <>
          <path d="M41 53l10 10M51 53l-10 10M69 53l10 10M79 53l-10 10" {...line} />
          <path d="M50 78H70" {...line} />
          <path d={star(34, 12, 5, 2)} fill="#fff" stroke={INK} strokeWidth="2" />
          <path d={star(60, 5, 5, 2)} fill="#fff" stroke={INK} strokeWidth="2" />
          <path d={star(86, 12, 5, 2)} fill="#fff" stroke={INK} strokeWidth="2" />
        </>
      );
    default:
      // smug: half-lidded, looking ahead, one-sided smirk
      return (
        <>
          <g className="paisa-eyes">
            <circle cx="47.5" cy="58" r="5" fill={INK} />
            <circle cx="75.5" cy="58" r="5" fill={INK} />
          </g>
          <rect x="40" y="52" width="13" height="5" fill="#ffd23f" />
          <rect x="68" y="52" width="13" height="5" fill="#ffd23f" />
          <path d="M40 57h13M68 57h13" stroke={INK} strokeWidth="3" />
          <path d="M50 76Q62 84 72 72" {...line} />
        </>
      );
  }
}

/**
 * Paisa: the jackpot with legs. A gold rupee coin in pink trainers who runs
 * just ahead of whoever is leading, dressed for the month.
 */
export function Paisa({ mood = "smug", act = 1, size = 120, walking = false, flag = false, flip = false, className }: PaisaProps) {
  return (
    <svg
      viewBox="-6 -8 140 160"
      width={size}
      height={(size * 160) / 140}
      className={`block overflow-visible ${walking ? "paisa-walk" : ""} ${className ?? ""}`}
      style={flip ? { scale: "-1 1" } : undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label="Paisa, the jackpot coin"
    >
      <defs>
        <linearGradient id="paisa-cape" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2ed47a" />
          <stop offset="0.5" stopColor="#6cc4ff" />
          <stop offset="1" stopColor="#7a5cff" />
        </linearGradient>
      </defs>

      <ellipse cx="60" cy="142" rx="30" ry="5" fill={INK} opacity="0.18" />

      {act === 3 && <path d="M30 50C4 70 0 110 14 132L40 120C30 100 34 76 46 60Z" fill="url(#paisa-cape)" stroke={INK} strokeWidth="4" />}

      <g className="paisa-leg-l">
        <path d="M48 104L44 130" stroke={INK} strokeWidth="8" />
        <ellipse cx="40" cy="134" rx="11" ry="6" fill="#ff5da2" stroke={INK} strokeWidth="3" />
        <path d="M31 136h18" stroke="#fff" strokeWidth="2" />
      </g>
      <g className="paisa-leg-r">
        <path d="M72 104L76 130" stroke={INK} strokeWidth="8" />
        <ellipse cx="80" cy="134" rx="11" ry="6" fill="#ff5da2" stroke={INK} strokeWidth="3" />
        <path d="M71 136h18" stroke="#fff" strokeWidth="2" />
      </g>

      <g className="paisa-body">
        <path d="M20 70L8 84" stroke={INK} strokeWidth="6" />
        <circle cx="8" cy="85" r="6" fill="#fff" stroke={INK} strokeWidth="3" />
        {flag ? (
          <>
            <path d="M100 70L112 84" stroke={INK} strokeWidth="6" />
            <path d="M112 86V36" stroke={INK} strokeWidth="4" />
            <path d="M112 38q7-5 13 0t13 0v16q-7 5-13 0t-13 0Z" fill="#ff5da2" stroke={INK} strokeWidth="3" />
            <path d="M120 43h8M120 46.5h8M121 43c5 0 5 7 0 7l5 5" stroke="#fff" strokeWidth="1.8" fill="none" />
            <circle cx="112" cy="85" r="6" fill="#fff" stroke={INK} strokeWidth="3" />
          </>
        ) : (
          <>
            <path d="M100 70L112 84" stroke={INK} strokeWidth="6" />
            <circle cx="112" cy="85" r="6" fill="#fff" stroke={INK} strokeWidth="3" />
          </>
        )}

        <circle cx="60" cy="62" r="44" fill="#ffd23f" stroke={INK} strokeWidth="5" />
        <path d="M92 82A44 44 0 0 1 44 103A50 50 0 0 0 92 82Z" fill="#e0a800" opacity="0.5" />
        <circle cx="60" cy="62" r="36" fill="none" stroke="#e0a800" strokeWidth="3" strokeDasharray="2 5" />
        <path d="M30 40A36 36 0 0 1 52 28" stroke="#fff" strokeWidth="5" fill="none" opacity="0.9" />

        <Face mood={mood} />

        {/* muffler: worn all season */}
        <path d="M22 88Q60 108 98 88L96 100Q60 120 24 100Z" fill="#ff5da2" stroke={INK} strokeWidth="4" />
        <path d="M40 97l-1.5 9M60 101v10M80 97l1.5 9" stroke="#fff" strokeWidth="3" />
        <g className="paisa-tail">
          <rect x="82" y="98" width="12" height="26" rx="3" fill="#ff5da2" stroke={INK} strokeWidth="3" transform="rotate(12 88 98)" />
          <path d="M80 124l-1 5M84 125l-1 5M88 126l-1 5" stroke={INK} strokeWidth="2.5" />
        </g>

        {act >= 2 && (
          <>
            <rect x="9" y="50" width="12" height="22" rx="6" fill="#2f66f0" stroke={INK} strokeWidth="4" />
            <rect x="99" y="50" width="12" height="22" rx="6" fill="#2f66f0" stroke={INK} strokeWidth="4" />
            <path d="M15 54A46 46 0 0 1 105 54Q60 40 15 54Z" fill="#2f66f0" stroke={INK} strokeWidth="4" />
            <path d="M17 53Q60 39 103 53" stroke="#6cc4ff" strokeWidth="6" fill="none" />
            <circle cx="60" cy="12" r="8" fill="#fff" stroke={INK} strokeWidth="3" />
          </>
        )}
      </g>
    </svg>
  );
}

/** Which act a day belongs to: October, November, December. */
export function actFor(day: string): 1 | 2 | 3 {
  const month = Number(day.slice(5, 7));
  return month >= 12 ? 3 : month === 11 ? 2 : 1;
}
