"use client";

import { useEffect, useState } from "react";

import { FlipTiles } from "./FlipTiles";

interface CountdownProps {
  /** Epoch ms of the buzzer. */
  to: number;
  /** Epoch ms the server rendered at, so the first paint matches the server exactly. */
  serverNow: number;
  /** "tiles" for the hero, "text" for compact places such as the Scorebug ("89d 14h"). */
  variant?: "tiles" | "text";
  /** Final 72 hours: show seconds too. */
  sprint?: boolean;
  className?: string;
}

function parts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(total / 86_400), h: Math.floor((total % 86_400) / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

const two = (n: number) => String(n).padStart(2, "0");

/** Time left to the end of the season. Ticks once a second, and not at all while the tab is hidden. */
export function Countdown({ to, serverNow, variant = "tiles", sprint = false, className }: CountdownProps) {
  // The page may be previewing another day, so tick from the server's clock rather than the device's.
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const startedAt = Date.now();
    const tick = () => {
      if (!document.hidden) setNow(serverNow + (Date.now() - startedAt));
    };
    const timer = setInterval(tick, sprint ? 1000 : 15_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [serverNow, sprint]);

  const { d, h, m, s } = parts(to - now);
  const spoken = `${d} days, ${h} hours and ${m} minutes left`;

  if (variant === "text") {
    return (
      <span className={`num ${className ?? ""}`} aria-label={spoken}>
        {sprint ? `${two(d * 24 + h)}:${two(m)}:${two(s)}` : d > 0 ? `${d}d ${h}h` : `${h}h ${two(m)}m`}
      </span>
    );
  }
  const value = sprint ? `${two(d * 24 + h)}H${two(m)}M${two(s)}S` : `${two(d)}D${two(h)}H${two(m)}M`;
  return <FlipTiles value={value} size="sm" label={spoken} className={className} />;
}
