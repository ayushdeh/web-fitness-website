import Link from "next/link";

import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Empty } from "@/components/kit/ui";
import { formatInr } from "@/lib/format";
import type { Participant } from "@/lib/types";

import { N } from "./Ticket";

interface PotLedgerProps {
  /** Everyone in the league, in the order they should be listed. */
  players: Pick<Participant, "id" | "name" | "colorIndex">[];
  buyInInr: number;
  potInr: number;
  /** The signed-in player, whose row is marked "You". */
  viewerId: string | null;
}

/** Who put in what. Every row is the same buy-in; the last row is the pot. */
export function PotLedger({ players, buyInInr, potInr, viewerId }: PotLedgerProps) {
  if (players.length === 0) {
    return <Empty>Nobody has bought in yet. The pot grows by {formatInr(buyInInr)} with every player the organiser adds.</Empty>;
  }
  return (
    <div className="plate overflow-hidden">
      <ul>
        {players.map((player) => {
          const you = player.id === viewerId;
          return (
            <li key={player.id} className={`flex items-center gap-3 border-b-2 border-line px-[var(--card-pad)] ${you ? "face-frost" : ""}`}>
              <Link href={`/p/${player.id}`} className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 py-2">
                <StickerAvatar participant={player} size={36} />
                <span className="name truncate">{player.name}</span>
                {you && <span className="chip shrink-0">You</span>}
              </Link>
              <span className="num num-md shrink-0">{formatInr(buyInInr)}</span>
            </li>
          );
        })}
      </ul>
      <div className="face-jackpot flex items-center justify-between gap-3 px-[var(--card-pad)] py-3.5">
        <div className="min-w-0">
          <p className="label">Jackpot</p>
          <p className="caption mt-1">
            <N>{players.length}</N> {players.length === 1 ? "player" : "players"} × <N>{formatInr(buyInInr)}</N>
          </p>
        </div>
        <span className="num num-lg shrink-0">{formatInr(potInr)}</span>
      </div>
    </div>
  );
}
