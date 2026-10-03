"use client";

import { Delete } from "lucide-react";

import { Button } from "@/components/kit/ui";

import { applyKey, type PadKey } from "./impact";

const KEYS: PadKey[] = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "back"];

const SPOKEN: Partial<Record<PadKey, string>> = { "00": "Double zero", back: "Backspace" };

interface NumpadProps {
  /** The digits typed so far, ungrouped. */
  value: string;
  onChange: (digits: string) => void;
  /** Key presses that would take the value past this are ignored. */
  max: number;
  disabled?: boolean;
}

/** A 3×4 pad of plated keys: digits, "00" and backspace. Each key squishes onto its plate when pressed. */
export function Numpad({ value, onChange, max, disabled = false }: NumpadProps) {
  const press = (key: PadKey) => {
    if ("vibrate" in navigator) navigator.vibrate(8);
    onChange(applyKey(value, key, max));
  };

  return (
    <div role="group" aria-label="Number pad" className="grid grid-cols-3 gap-[var(--card-gap)] pl-1 pt-1">
      {KEYS.map((key) => (
        <Button key={key} block disabled={disabled} aria-label={SPOKEN[key]} onClick={() => press(key)} className="[&>.btn-face]:min-h-16 [&>.btn-face]:px-0">
          {key === "back" ? <Delete size={26} strokeWidth={2.5} aria-hidden="true" /> : <span className="num text-[28px]">{key}</span>}
        </Button>
      ))}
    </div>
  );
}
