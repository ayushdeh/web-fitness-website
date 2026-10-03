"use client";

import { Check, Copy, Eye, EyeOff, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/kit/ui";

import { maskKey } from "./lib";

type CopyStatus = "idle" | "copied" | "failed";

/** Writes text to the clipboard, with the old textarea trick for browsers that refuse the modern API. */
async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Insecure origin or a denied permission: fall through to the manual copy.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const done = document.execCommand("copy");
    area.remove();
    return done;
  } catch {
    return false;
  }
}

function useCopy(value: string): { status: CopyStatus; copy: () => void } {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = () => {
    void writeClipboard(value).then((done) => {
      setStatus(done ? "copied" : "failed");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setStatus("idle"), 2000);
    });
  };

  return { status, copy };
}

const SPOKEN: Record<CopyStatus, string> = { idle: "", copied: "Copied", failed: "Could not copy. Select the text and copy it by hand." };

interface CopyButtonProps {
  /** The exact text placed on the clipboard (the real value, even where the page shows it masked). */
  value: string;
  /** Accessible name, e.g. "Copy address". */
  label: string;
}

/** An icon-only copy control with a 44px tap target. */
export function CopyButton({ value, label }: CopyButtonProps) {
  const { status, copy } = useCopy(value);
  const Glyph = status === "copied" ? Check : status === "failed" ? X : Copy;
  return (
    <>
      <button type="button" onClick={copy} aria-label={label} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
        <span className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-edge ${status === "copied" ? "face-go" : status === "failed" ? "face-ko" : "bg-card text-text"}`}>
          <Glyph size={15} strokeWidth={2.75} aria-hidden="true" />
        </span>
      </button>
      <span className="sr-only" role="status">
        {SPOKEN[status]}
      </span>
    </>
  );
}

/** The player's sync key: masked until asked for, with Show and Copy. */
export function KeyField({ secret }: { secret: string }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const { status, copy } = useCopy(secret);

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="label text-text-2">
        Your personal key
      </label>
      <div className="flex items-center gap-1">
        <input id={id} type="text" readOnly value={shown ? secret : maskKey(secret)} spellCheck={false} autoComplete="off" className="field min-w-0 font-mono !text-[13px]" />
        <button type="button" onClick={() => setShown((value) => !value)} aria-pressed={shown} aria-label={shown ? "Hide key" : "Show key"} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-edge bg-card text-text">
            {shown ? <EyeOff size={15} strokeWidth={2.75} aria-hidden="true" /> : <Eye size={15} strokeWidth={2.75} aria-hidden="true" />}
          </span>
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pl-1 pt-1">
        <Button size="sm" onClick={copy}>
          {status === "copied" ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : <Copy size={14} strokeWidth={2.75} aria-hidden="true" />}
          {status === "copied" ? "Copied" : "Copy key"}
        </Button>
        <span role="status" className="caption">
          {status === "failed" ? SPOKEN.failed : ""}
        </span>
      </div>
    </div>
  );
}
