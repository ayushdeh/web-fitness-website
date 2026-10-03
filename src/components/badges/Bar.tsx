interface BarProps {
  value: number;
  max: number;
  /** Accessible name, e.g. "Stickers collected". */
  label: string;
  /** grape for sticker counts (the for-fun layer), arcade to match a locked sticker's progress ring. */
  tone?: "grape" | "arcade";
  /** Set when the bar sits on a bright face (frost): the track stays white with an ink outline in both themes. */
  onBright?: boolean;
  className?: string;
}

/** A static progress bar. No hooks, so it renders on the server and inside client components alike. */
export function Bar({ value, max, label, tone = "grape", onBright = false, className }: BarProps) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.max(0, Math.min(max, value))}
      className={`relative block h-4 overflow-hidden rounded-full border-2 ${onBright ? "border-ink bg-snow" : "border-edge bg-well"} ${className ?? ""}`}
    >
      {pct > 0 && <span className={`absolute inset-y-0 left-0 block ${tone === "grape" ? "tx-stripes bg-grape" : "bg-arcade"}`} style={{ width: `${pct}%` }} />}
    </span>
  );
}
