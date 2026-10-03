import { Clock, Flag, Keyboard, Lock, ScrollText, Watch, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { IconCoin } from "@/components/kit/ui";
import { COMPETITION } from "@/lib/config";
import { formatDay } from "@/lib/dates";
import { formatSteps } from "@/lib/format";

import { finalDeadlineLabel } from "./lib";
import { N } from "./parts";

/** The rules that keep the numbers honest, in one box next to the set-up steps. */
export function FairPlay() {
  const rules: { icon: LucideIcon; text: ReactNode }[] = [
    { icon: Watch, text: <>One declared step source per person, for the whole season. Sources are never added together.</> },
    { icon: Keyboard, text: <>Steps typed by hand into Apple Health or Health Connect do not count.</> },
    {
      icon: Lock,
      text: (
        <>
          A day locks <N>{COMPETITION.lockAfterDays}</N> days after it ends (nothing locks before the end of <N>{formatDay(COMPETITION.onboardingEnds)}</N>, while everyone sets up). After that only the organiser can change it. A phone can add late steps to a finished day but never lower it.
        </>
      ),
    },
    {
      icon: Flag,
      text: (
        <>
          A day of <N>{formatSteps(COMPETITION.anomalySteps)}</N> steps or more is flagged. Have proof ready.
        </>
      ),
    },
    {
      icon: ScrollText,
      text: (
        <>
          Every change to a past day is public. It lands in{" "}
          <a href="#ledger" className="link">
            the ledger
          </a>
          .
        </>
      ),
    },
    {
      icon: Clock,
      text: (
        <>
          Final sync deadline: <N>{finalDeadlineLabel()}</N>. Then the books close.
        </>
      ),
    },
  ];

  return (
    <div className="plate pad stack">
      <h2 className="display title-sm">Fair play</h2>
      <ul className="flex flex-col gap-3">
        {rules.map((rule, index) => (
          <li key={index} className="flex items-start gap-3">
            <IconCoin icon={rule.icon} tone="card" size={28} />
            <p className="min-w-0 flex-1 pt-0.5 leading-snug">{rule.text}</p>
          </li>
        ))}
      </ul>
      <p className="caption">
        Only total steps decide the jackpot.{" "}
        <Link href="/rules" className="link">
          Read the full rules
        </Link>
      </p>
    </div>
  );
}
