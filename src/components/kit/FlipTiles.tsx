import { Rupee } from "./glyphs";

interface FlipTilesProps {
  /** Characters to show. Digits become tiles; "₹" becomes the rupee tile; anything else is a small static separator. */
  value: string;
  size?: "hero" | "sm";
  /** What a screen reader should say instead of the individual tiles. */
  label: string;
  className?: string;
}

/**
 * Split-flap tiles, like a departures board. Reserved for the jackpot and the countdown:
 * everything else on the site uses <Num/>.
 */
export function FlipTiles({ value, size = "hero", label, className }: FlipTilesProps) {
  const hero = size === "hero";
  const tile = hero ? "h-14 w-10 text-[44px] lg:h-[92px] lg:w-16 lg:text-[76px]" : "h-9 w-7 text-[26px]";
  return (
    <span className={`inline-flex items-end gap-1 ${hero ? "lg:gap-1.5" : ""} ${className ?? ""}`}>
      <span className="sr-only">{label}</span>
      {[...value].map((char, i) => {
        if (/\d/.test(char)) return <Tile key={i} char={char} className={tile} />;
        if (char === "₹") {
          return (
            <span key={i} className={`flex items-center justify-center rounded-[10px] border-[3px] border-ink bg-jackpot text-ink shadow-[3px_3px_0_#17132a] ${tile}`} aria-hidden="true">
              <Rupee size={hero ? 34 : 18} className="lg:scale-150" />
            </span>
          );
        }
        return (
          <span key={i} className={`num pb-1 text-snow ${hero ? "text-[30px] lg:text-[52px]" : "px-0.5 text-[13px] !font-bold uppercase tracking-wide"}`} style={{ textShadow: "2px 2px 0 #17132a" }} aria-hidden="true">
            {char}
          </span>
        );
      })}
    </span>
  );
}

function Tile({ char, className }: { char: string; className: string }) {
  return (
    <span className={`num relative flex items-center justify-center overflow-hidden rounded-[10px] border-[3px] border-ink bg-ink text-paper shadow-[3px_3px_0_#17132a] ${className}`} style={{ perspective: 400 }} aria-hidden="true">
      {/* Keyed by its digit, so every change (and the first paint) plays the flap. */}
      <span key={char} className="flip-in block">
        {char}
      </span>
      {/* the hinge */}
      <span className="pointer-events-none absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-paper/25" />
    </span>
  );
}
