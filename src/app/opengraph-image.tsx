import { ImageResponse } from "next/og";

import { resultLine } from "@/lib/coach";
import { getSeason } from "@/lib/data";
import { formatSteps } from "@/lib/format";
import { identity, initialsOf } from "@/lib/identity";

/**
 * The link preview. Paste the site into WhatsApp and the card is already the
 * day's headline: who leads, by how much, the pot and the days left.
 * (next/og supports flexbox only, so this is laid out with plain flex boxes.)
 */

export const alt = "Winter Arc-ade: today's standings";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#17132a";
const PAPER = "#fff6e0";

function Rupee({ height, color }: { height: number; color: string }) {
  return (
    <svg viewBox="0 0 24 32" width={(height * 24) / 32} height={height} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4H20M4 11H20M4 4H9C16 4 16 18 9 18H4M4 18L15 30" />
    </svg>
  );
}

export default async function Image() {
  const { league } = await getSeason();
  const [leader, second, third] = league.players;
  const lead = leader && second ? leader.total - second.total : 0;
  const headline =
    league.phase === "finished"
      ? resultLine(league)
      : !leader || leader.total === 0
        ? "Nobody has walked yet"
        : `${leader.participant.name} leads by ${formatSteps(lead)}`;
  const dayLine = league.phase === "finished" ? "Season over" : `Day ${Math.max(1, league.dayNumber)} of ${league.totalDays}`;
  const leftLine = league.phase === "finished" ? (league.final ? "Final result" : "Late syncs open") : `${league.daysLeft} days left`;
  const podium = [second, leader, third].filter((p): p is NonNullable<typeof p> => Boolean(p));
  const heights = new Map([[leader?.participant.id, 190], [second?.participant.id, 140], [third?.participant.id, 100]]);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPER, border: `14px solid ${INK}`, padding: 44, fontFamily: "sans-serif", color: INK }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 690 }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 900, letterSpacing: 1 }}>WINTER ARC</div>
            <div style={{ display: "flex", marginLeft: 12, padding: "4px 12px", background: "#ff5da2", border: `4px solid ${INK}`, borderRadius: 12, fontSize: 28, fontWeight: 900, transform: "rotate(-6deg)" }}>-ADE</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignSelf: "flex-start", padding: "6px 18px", background: INK, color: PAPER, borderRadius: 999, fontSize: 28, fontWeight: 800 }}>{dayLine.toUpperCase()}</div>
            <div style={{ display: "flex", marginTop: 18, fontSize: 68, fontWeight: 900, lineHeight: 1.02 }}>{headline}</div>
          </div>

          <div style={{ display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", padding: "10px 26px", background: "#ffd23f", border: `5px solid ${INK}`, borderRadius: 22, boxShadow: `7px 7px 0 ${INK}` }}>
              <Rupee height={64} color={INK} />
              <div style={{ display: "flex", marginLeft: 12, fontSize: 84, fontWeight: 900 }}>{league.potInr.toLocaleString("en-IN")}</div>
            </div>
            <div style={{ display: "flex", marginLeft: 26, padding: "8px 20px", border: `4px solid ${INK}`, borderRadius: 999, background: "#fff", fontSize: 30, fontWeight: 800 }}>{leftLine.toUpperCase()}</div>
          </div>
        </div>

        <div style={{ display: "flex", flex: 1, alignItems: "flex-end", justifyContent: "center", paddingLeft: 20 }}>
          {podium.map((player) => {
            const id = identity(player.participant.colorIndex);
            const height = heights.get(player.participant.id) ?? 100;
            return (
              <div key={player.participant.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", marginLeft: 8, marginRight: 8 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 104, height: 104, borderRadius: 52, background: id.color, color: id.on, border: `6px solid ${INK}`, fontSize: 40, fontWeight: 900 }}>
                  {initialsOf(player.participant.name)}
                </div>
                <div style={{ display: "flex", marginTop: 8, fontSize: 26, fontWeight: 900 }}>{player.participant.name}</div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", width: 132, height, marginTop: 8, paddingTop: 12, background: "#fff", border: `5px solid ${INK}`, borderRadius: 16, boxShadow: `6px 6px 0 ${INK}` }}>
                  <div style={{ display: "flex", fontSize: 44, fontWeight: 900 }}>#{player.rank}</div>
                  <div style={{ display: "flex", fontSize: 22, fontWeight: 800 }}>{formatSteps(player.total)}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    ),
    size,
  );
}
