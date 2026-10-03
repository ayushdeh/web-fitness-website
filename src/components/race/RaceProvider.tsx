"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { Sheet } from "@/components/kit/controls";

import type { Racer } from "./model";
import { RacerCard } from "./RacerCard";

interface RaceSelection {
  /** The racer picked by tapping a lane or a legend chip; null until someone is picked. */
  selectedId: string | null;
  /** The racer the detail views follow: the pick, else the signed-in player, else the leader. */
  focus: Racer | null;
  /** Pick a racer. With `sheet`, phones also open the detail sheet (desktop shows the rail instead). */
  select: (id: string, sheet?: boolean) => void;
}

const RaceContext = createContext<RaceSelection | null>(null);

export function useRace(): RaceSelection {
  const value = useContext(RaceContext);
  if (!value) throw new Error("useRace must be used inside <RaceProvider>");
  return value;
}

/** Shares "which racer is selected" between the Circuit, the rail and the Race Trace, and owns the phone sheet. */
export function RaceProvider({ racers, viewerId, children }: { racers: Racer[]; viewerId: string | null; children: ReactNode }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const selected = racers.find((racer) => racer.id === picked) ?? null;
  const focus = selected ?? racers.find((racer) => racer.id === viewerId) ?? racers[0] ?? null;

  const select = useCallback((id: string, sheet = false) => {
    setPicked(id);
    // The rail is visible from 1024px up; below that the sheet carries the detail.
    if (sheet && !window.matchMedia("(min-width: 1024px)").matches) setSheetOpen(true);
  }, []);
  const close = useCallback(() => setSheetOpen(false), []);

  const value = useMemo<RaceSelection>(() => ({ selectedId: selected?.id ?? null, focus, select }), [selected, focus, select]);

  return (
    <RaceContext.Provider value={value}>
      {children}
      <Sheet open={sheetOpen && selected !== null} onClose={close} title={selected?.name}>
        {selected && <RacerCard racer={selected} field={racers.length} heading={false} />}
      </Sheet>
    </RaceContext.Provider>
  );
}
