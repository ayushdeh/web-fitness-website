import { Medal } from "lucide-react";

import { Paisa } from "@/components/kit/Paisa";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { ForFun } from "@/components/kit/ui";
import { numerals } from "@/components/kit/numerals";
import { diffDays, formatDay } from "@/lib/dates";
import { ordinal, plural } from "@/lib/format";
import { currentCup, type CupRow, type CupRule, type Season } from "@/lib/game";
import { playerById, type PlayerStats } from "@/lib/league";

/** What the score column means under each rule, in plain words. */
const SCORE_LABEL: Record<CupRule, string> = {
  big: "Steps this week",
  steady: "Lowest day × 7",
  glowup: "Against own average",
  relay: "Team steps",
};

/* Medals are a for-fun award, so none of them is yellow: yellow means money. The word carries the meaning. */
const MEDAL: Record<NonNullable<CupRow["medal"]>, { label: string; face: string }> = {
  gold: { label: "Gold", face: "face-grape" },
  silver: { label: "Silver", face: "" },
  bronze: { label: "Bronze", face: "!bg-well" },
};

/** One line of the cup table: a player, or a relay pair. */
interface Entry {
  key: string;
  players: PlayerStats[];
  /** A relay runner whose partner is Paisa (odd number of players). */
  withPaisa: boolean;
  display: string;
  score: number;
  medal: CupRow["medal"];
  /** 1-based place in the table. */
  place: number;
}

function buildEntries(season: Season, rows: CupRow[], relay: boolean): Entry[] {
  const entries: Entry[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.participantId)) continue;
    const ids = relay && row.partnerId ? [row.participantId, row.partnerId] : [row.participantId];
    ids.forEach((id) => seen.add(id));
    const players = ids.flatMap((id) => playerById(season.league, id) ?? []);
    if (!players.length) continue;
    entries.push({ key: ids.join("+"), players, withPaisa: relay && row.partnerId === null, display: row.display, score: row.score, medal: row.medal, place: entries.length + 1 });
  }
  return entries;
}

function MedalChip({ medal, place }: { medal: CupRow["medal"]; place: number }) {
  if (!medal) return <span className="chip">{numerals(`${ordinal(place)} place`)}</span>;
  const { label, face } = MEDAL[medal];
  return (
    <span className={`chip ${face}`}>
      <Medal size={12} strokeWidth={3} aria-hidden="true" />
      {label}
    </span>
  );
}

function CupLine({ entry, season, viewerId }: { entry: Entry; season: Season; viewerId: string | null }) {
  const mine = viewerId !== null && entry.players.some((p) => p.participant.id === viewerId);
  const names = entry.players.map((p) => (p.participant.id === viewerId ? "You" : p.participant.name));
  return (
    <li className={`flex items-center gap-2.5 rounded-[10px] border-2 px-2 py-1.5 ${mine ? "face-frost border-edge" : "border-transparent"}`}>
      <span className="flex shrink-0 items-center">
        {entry.players.map((p, i) => (
          <StickerAvatar key={p.participant.id} participant={p.participant} size={36} className={i ? "-ml-2" : ""} />
        ))}
        {entry.withPaisa && (
          // Paisa stands in as the odd runner's partner. Held still: nothing loops outside the hero.
          <span className="-ml-1 flex" data-paused="true">
            <Paisa act={season.act} mood="wink" size={30} />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="name block break-words lg:truncate">{entry.withPaisa ? `${names[0]} and Paisa` : names.join(" and ")}</span>
        <span className="mt-1 block">
          <MedalChip medal={entry.medal} place={entry.place} />
        </span>
      </span>
      <span className="num num-md shrink-0 text-right">{entry.display}</span>
    </li>
  );
}

/** The Week Cup: one rotating rule a week, medals for the top three. Purely for fun. */
export function WeekCupCard({ season, viewerId }: { season: Season; viewerId: string | null }) {
  const { league } = season;
  const cup = currentCup(season);
  const relay = cup.rule === "relay";

  const entries = buildEntries(season, cup.rows, relay);
  const scored = entries.filter((e) => e.score > 0);
  const top = scored.slice(0, 3);
  const viewer = viewerId ? playerById(league, viewerId) : undefined;
  const mine = viewer ? entries.find((e) => e.players.includes(viewer)) : undefined;
  const mineBelow = mine && scored.length > 0 && !top.includes(mine) ? mine : undefined;
  const tally = viewer ? season.game[viewer.participant.id]?.medals : undefined;

  // Counts today, so the last day reads as "ends tonight" instead of zero.
  const daysToGo = diffDays(cup.end, league.today) + 1;
  const status = cup.status === "live" ? (daysToGo <= 1 ? "Ends tonight" : `${plural(daysToGo, "day")} left`) : cup.status === "done" ? "Final" : `Starts ${formatDay(cup.start)}`;
  const empty =
    cup.status === "upcoming"
      ? `Starts ${formatDay(cup.start)}. Fresh legs for everyone.`
      : cup.rule === "steady"
        ? "Scores appear once the first full day is in. Your lowest day is the one that counts."
        : "Nobody has scored yet. The first sync takes the lead.";

  return (
    <article className="plate pad stack h-full">
      <div className="flex items-start justify-between gap-3">
        <span className="label pt-1 text-text-2">Week Cup</span>
        <ForFun />
      </div>

      <div>
        <h3 className="display title">{cup.name}</h3>
        <p className="mt-2 font-extrabold leading-snug">{cup.text}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="chip">{numerals(status)}</span>
          <span className="chip">{numerals(`${formatDay(cup.start)} to ${formatDay(cup.end)}`)}</span>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-baseline justify-between gap-3 border-t-2 border-line pt-3">
          <span className="label text-text-2">{cup.status === "done" ? "Final result" : "Leading so far"}</span>
          <span className="label text-right text-text-2">{SCORE_LABEL[cup.rule]}</span>
        </div>
        {top.length ? (
          <ol className="-mx-2 flex flex-col gap-1">
            {top.map((entry) => (
              <CupLine key={entry.key} entry={entry} season={season} viewerId={viewerId} />
            ))}
            {mineBelow && (
              <>
                <li className="mx-2 border-t-2 border-dashed border-line" aria-hidden="true" />
                <CupLine entry={mineBelow} season={season} viewerId={viewerId} />
              </>
            )}
          </ol>
        ) : (
          <p className="well px-3 py-4 text-center font-extrabold">{empty}</p>
        )}
      </div>

      <p className="caption mt-auto">
        {tally ? (
          tally.gold + tally.silver + tally.bronze > 0 ? (
            <>
              Your medals so far: <span className="num num-sm text-text">{tally.gold}</span> gold, <span className="num num-sm text-text">{tally.silver}</span> silver, <span className="num num-sm text-text">{tally.bronze}</span> bronze.
            </>
          ) : (
            "No medals for you yet. Three are handed out when each week ends."
          )
        ) : (
          "Three medals, handed out when each week ends. None of them touch the pot."
        )}
      </p>
    </article>
  );
}
