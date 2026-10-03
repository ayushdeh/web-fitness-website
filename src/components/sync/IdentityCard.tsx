import { ChevronDown, UserRound } from "lucide-react";

import { signOutAction } from "@/app/actions";
import { freshnessOf, StickerAvatar } from "@/components/kit/StickerAvatar";
import { Button } from "@/components/kit/ui";
import { timeAgo } from "@/lib/format";
import type { League, PlayerStats } from "@/lib/league";

import { SOURCE_LABEL } from "./lib";
import { ProfileForm } from "./ProfileForm";

interface IdentityCardProps {
  league: League;
  /** The signed-in player, or undefined for a spectator. */
  me: PlayerStats | undefined;
}

/** Who this browser is logging as. Spectators get the short version of how to become a player here. */
export function IdentityCard({ league, me }: IdentityCardProps) {
  if (!me) {
    return (
      <div className="plate pad stack">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-dashed border-edge bg-well" aria-hidden="true">
            <UserRound size={22} strokeWidth={2.5} />
          </span>
          <h2 className="min-w-0">
            <span className="label block text-text-2">Playing as</span>
            <span className="block text-[20px] font-black leading-tight">Nobody yet. You are spectating.</span>
          </h2>
        </div>
        <p>Every player gets a personal join link from the organiser. Open yours once and this browser is signed in as you: it can log steps and shows your phone set-up.</p>
        {league.demo && (
          <p className="caption">
            This site is on sample data, so there are no join links. Use <strong className="font-black text-text">View as</strong> in the footer to step into a player&apos;s shoes. Their numbers here are made up.
          </p>
        )}
      </div>
    );
  }

  const { participant } = me;
  const facts: { label: string; value: string; numeric?: boolean }[] = [
    { label: "Step source", value: participant.device || "Not declared yet" },
    { label: "Last sync", value: me.lastSyncAt ? timeAgo(me.lastSyncAt, league.nowMs) : "Nothing yet", numeric: Boolean(me.lastSyncAt) },
    { label: "Numbers arrive from", value: me.sources.length ? me.sources.map((source) => SOURCE_LABEL[source]).join(", ") : "Nowhere yet" },
  ];

  return (
    <div className="plate pad stack face-frost">
      <div className="flex items-center gap-3">
        <StickerAvatar participant={participant} size={48} freshness={freshnessOf(me, league.phase === "live")} />
        <h2 className="min-w-0 flex-1">
          <span className="label block">Playing as</span>
          <span className="block truncate text-[22px] font-black leading-tight">{participant.name}</span>
        </h2>
      </div>
      {participant.tagline && <p className="caption">{participant.tagline}</p>}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        {facts.map((fact, index) => (
          <div key={fact.label} className={`min-w-0 ${index === 2 ? "col-span-2 sm:col-span-1" : ""}`}>
            <dt className="label opacity-70">{fact.label}</dt>
            <dd className={`mt-1 ${fact.numeric ? "num text-[20px]" : "font-black leading-tight"}`}>{fact.value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap items-center gap-3 pl-1 pt-1">
        <Button href={`/p/${participant.id}`} size="sm">
          Your profile
        </Button>
        <form action={signOutAction}>
          <Button type="submit" size="sm">
            Not you? Sign out
          </Button>
        </form>
      </div>

      <details className="group border-t-2 border-ink/20 pt-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-black [&::-webkit-details-marker]:hidden">
          Edit tagline and step source
          <ChevronDown size={18} strokeWidth={2.75} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="pb-1 pt-2">
          <ProfileForm tagline={participant.tagline} device={participant.device} demo={league.demo} />
        </div>
      </details>

      <p className="caption">On a new phone or another browser? Open your join link again there.</p>
    </div>
  );
}
