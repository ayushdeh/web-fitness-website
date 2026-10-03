"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";

import { setDemoDayAction, viewAsAction } from "@/app/actions";
import { Segmented } from "@/components/kit/controls";

import { CHILL_KEY } from "./Providers";

type Theme = "auto" | "day" | "night";

/** Chill Mode is a data attribute on <html>; read it like any other external store. */
function subscribeToCalm(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-calm"] });
  return () => observer.disconnect();
}

/** Theme and Chill Mode. The theme lives in a cookie so the server can render it without a flash. */
export function DisplaySettings({ initialTheme }: { initialTheme: Theme }) {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const chill = useSyncExternalStore(
    subscribeToCalm,
    () => document.documentElement.dataset.calm === "true",
    () => false,
  );

  const pickTheme = (next: Theme) => {
    setTheme(next);
    document.cookie = `wa_theme=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    if (next === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = next;
  };

  const toggleChill = () => {
    const next = !chill;
    try {
      localStorage.setItem(CHILL_KEY, next ? "1" : "0");
    } catch {
      // Private mode: the setting lasts for this visit only.
    }
    if (next) document.documentElement.dataset.calm = "true";
    else delete document.documentElement.dataset.calm;
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Segmented
        label="Theme"
        value={theme}
        onChange={pickTheme}
        options={[
          { id: "auto", label: "Auto" },
          { id: "day", label: "Day" },
          { id: "night", label: "Night" },
        ]}
      />
      <button type="button" className="chip !min-h-11 !px-3.5" data-selected={chill} aria-pressed={chill} onClick={toggleChill}>
        Chill mode {chill ? "on" : "off"}
      </button>
    </div>
  );
}

interface DemoControlsProps {
  players: { id: string; name: string }[];
  viewerId: string | null;
  /** The day being previewed, or null for the real today. */
  day: string | null;
  today: string;
  startDate: string;
  endDate: string;
}

/**
 * Shown only while the site runs on sample data: step into any player's shoes
 * and jump to any day of the season to see how the site will look.
 */
export function DemoControls({ players, viewerId, day, today, startDate, endDate }: DemoControlsProps) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<void>) =>
    start(async () => {
      await action();
      router.refresh();
    });
  const jump = (target: string | null) => run(() => setDemoDayAction(target));

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-busy={pending}>
      <label className="flex items-center gap-2">
        <span className="label">View as</span>
        <select className="field !min-h-9 !w-auto !py-1" value={viewerId ?? ""} onChange={(event) => run(() => viewAsAction(event.target.value || null))}>
          <option value="">A spectator</option>
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2">
        <span className="label">Time travel</span>
        <input type="date" className="field !min-h-9 !w-auto !py-1" min={startDate} max={endDate} value={day ?? today} onChange={(event) => jump(event.target.value || null)} />
      </label>
      <div className="flex flex-wrap gap-2">
        {[
          ["Day 12", "2026-10-12"],
          ["Mid-Nov", "2026-11-15"],
          ["Final week", "2026-12-28"],
        ].map(([label, target]) => (
          <button key={target} type="button" className="chip" data-selected={day === target} onClick={() => jump(target)}>
            {label}
          </button>
        ))}
        {day && (
          <button type="button" className="chip" onClick={() => jump(null)}>
            Back to today
          </button>
        )}
      </div>
    </div>
  );
}
