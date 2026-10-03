import { ArrowRight, ChevronDown } from "lucide-react";

import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Empty } from "@/components/kit/ui";
import { dayNumber, formatDayLong } from "@/lib/dates";
import { formatSteps, signed, timeAgo } from "@/lib/format";
import type { Participant, Source } from "@/lib/types";

import { ACTOR_LABEL, istStamp, SOURCE_LABEL } from "./lib";

export interface LedgerRow {
  id: string;
  /** The competition day whose count changed, YYYY-MM-DD. */
  day: string;
  /** Null if the player is no longer in the league. */
  participant: Pick<Participant, "name" | "colorIndex"> | null;
  /** Shown when the participant is unknown. */
  fallbackName: string;
  /** Null when this was the first value for the day. */
  oldSteps: number | null;
  newSteps: number;
  source: Source;
  actor: "sync" | "self" | "admin";
  /** ISO instant of the change. */
  at: string;
  note: string | null;
}

interface LedgerProps {
  rows: LedgerRow[];
  nowMs: number;
  /** "sample": no database, so no ledger. "error": the database did not answer. */
  state: "ready" | "sample" | "error";
}

/** Rows shown before the "older changes" fold. */
const FIRST = 12;

/**
 * Column classes shared by header and body cells. From `lg` up this is a fixed-layout table;
 * below that each row becomes a small two-column grid, so nothing scrolls sideways on a phone.
 */
const COLUMN = {
  day: "col-start-1 row-start-2",
  player: "col-start-1 row-start-1",
  change: "col-start-2 row-start-1 row-span-2 text-right",
  // On phones the tags run the full width of the row; the time sits over their right-hand end.
  tags: "col-span-2 col-start-1 row-start-3 max-lg:pr-20",
  when: "col-start-2 row-start-3 text-right max-lg:self-center",
  note: "col-span-2 row-start-4",
} as const;

/** Desktop column widths, in the order of COLUMN. Both tables use them, so the folded rows line up with the rest. */
const WIDTHS = ["w-[11%]", "w-[17%]", "w-[26%]", "w-[22%]", "w-[9%]", "w-[15%]"];

const CELL = "block min-w-0 lg:table-cell lg:px-3 lg:py-2.5 lg:align-middle lg:first:pl-[var(--card-pad)] lg:last:pr-[var(--card-pad)]";

function sourceChip(source: Source): string {
  // Typed-in numbers stand out; the organiser's corrections read as official.
  return source === "manual" ? "chip face-fire" : source === "admin" ? "chip face-arcade" : "chip";
}

function LedgerTable({ rows, nowMs, caption, showHead }: { rows: LedgerRow[]; nowMs: number; caption: string; showHead: boolean }) {
  return (
    <table role="table" className="block w-full lg:table lg:table-fixed lg:border-collapse">
      <caption className="sr-only">{caption}</caption>
      <colgroup className="hidden lg:table-column-group">
        {WIDTHS.map((width, index) => (
          <col key={index} className={width} />
        ))}
      </colgroup>
      <thead role="rowgroup" className={showHead ? "sr-only lg:not-sr-only lg:table-header-group" : "sr-only"}>
        <tr role="row">
          {(
            [
              ["day", "Day"],
              ["player", "Player"],
              ["change", "Old to new"],
              ["tags", "Source and who"],
              ["when", "When"],
              ["note", "Note"],
            ] as const
          ).map(([key, label]) => (
            <th key={key} role="columnheader" scope="col" className={`label text-text-2 lg:table-cell lg:px-3 lg:py-3 lg:first:pl-[var(--card-pad)] lg:last:pr-[var(--card-pad)] ${COLUMN[key]} ${key === "change" || key === "when" ? "" : "text-left"}`}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className={`block lg:table-row-group ${showHead ? "[&>tr:first-child]:border-t-0 lg:[&>tr:first-child]:border-t-2" : ""}`}>
        {rows.map((row) => {
          const delta = row.oldSteps === null ? null : row.newSteps - row.oldSteps;
          const name = row.participant?.name ?? row.fallbackName;
          return (
            <tr key={row.id} role="row" className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 border-t-2 border-line px-[var(--card-pad)] py-3 lg:table-row">
              <td role="cell" className={`${CELL} ${COLUMN.day}`}>
                <span className="caption lg:block lg:font-extrabold lg:text-text">{formatDayLong(row.day)}</span>
                <span className="caption lg:hidden"> · </span>
                <span className="caption lg:block">
                  Day <span className="num">{dayNumber(row.day)}</span>
                </span>
              </td>
              <td role="cell" className={`${CELL} ${COLUMN.player}`}>
                <span className="flex min-w-0 items-center gap-2">
                  {row.participant && <StickerAvatar participant={row.participant} size={26} />}
                  <span className="truncate font-black">{name}</span>
                </span>
              </td>
              <td role="cell" className={`${CELL} ${COLUMN.change}`}>
                <span className="flex flex-col items-end gap-1 lg:flex-row lg:items-center lg:justify-end lg:gap-2">
                  <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
                    {row.oldSteps === null ? <span className="label text-text-2">New</span> : <span className="num num-sm text-text-2">{formatSteps(row.oldSteps)}</span>}
                    <ArrowRight size={12} strokeWidth={3} className="self-center text-text-2" aria-hidden="true" />
                    <span className="sr-only">to</span>
                    <span className="num text-[20px]">{formatSteps(row.newSteps)}</span>
                  </span>
                  {delta !== null && delta !== 0 && <span className={`chip num !min-h-5 !px-2 ${delta > 0 ? "face-go" : "face-ko"}`}>{signed(delta)}</span>}
                </span>
              </td>
              <td role="cell" className={`${CELL} ${COLUMN.tags}`}>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className={sourceChip(row.source)}>{SOURCE_LABEL[row.source]}</span>
                  {/* An organiser's correction already says who made it. */}
                  {!(row.source === "admin" && row.actor === "admin") && <span className="caption">{ACTOR_LABEL[row.actor]}</span>}
                </span>
              </td>
              <td role="cell" className={`${CELL} ${COLUMN.when}`}>
                <time dateTime={row.at} title={istStamp(row.at)} className="num num-sm whitespace-nowrap text-text-2">
                  {timeAgo(row.at, nowMs)}
                </time>
              </td>
              <td role="cell" className={`${CELL} ${COLUMN.note} ${row.note ? "" : "hidden lg:table-cell"}`}>
                {row.note && (
                  <span className="block break-words text-[14px] leading-snug">
                    <span className="label mr-1.5 text-text-2 lg:hidden">Note</span>
                    {row.note}
                  </span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** The public ledger: every typed-in number and every change to a past day, newest first. */
export function Ledger({ rows, nowMs, state }: LedgerProps) {
  if (state === "sample") {
    return <Empty>Sample data has no ledger. On the real site, every typed-in number and every change to a past day is listed here for everyone to see.</Empty>;
  }
  if (state === "error") {
    return <Empty>The ledger did not load. Give it a minute and refresh.</Empty>;
  }
  if (rows.length === 0) {
    return <Empty>Nothing here yet. No typed-in numbers, no changed days. Suspiciously clean.</Empty>;
  }

  const first = rows.slice(0, FIRST);
  const older = rows.slice(FIRST);

  return (
    <div className="plate overflow-hidden">
      <LedgerTable rows={first} nowMs={nowMs} caption="Recent changes to step counts, newest first" showHead />
      {older.length > 0 && (
        <details className="group border-t-2 border-line">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-[var(--card-pad)] py-2 font-black [&::-webkit-details-marker]:hidden">
            <span>
              Show <span className="num text-[1.12em]">{formatSteps(older.length)}</span> older {older.length === 1 ? "change" : "changes"}
            </span>
            <ChevronDown size={18} strokeWidth={2.75} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <LedgerTable rows={older} nowMs={nowMs} caption="Older changes to step counts" showHead={false} />
        </details>
      )}
    </div>
  );
}
