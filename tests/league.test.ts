import assert from "node:assert/strict";
import { test } from "node:test";

import { COMPETITION } from "../src/lib/config";
import { coachFor, resultLine } from "../src/lib/coach";
import { TOTAL_DAYS, TOTAL_WEEKS, eachDay, istDayStartMs, oldestOpenDay, weekNumber, weekRange } from "../src/lib/dates";
import { demoDataset } from "../src/lib/demo";
import { BADGES, buildSeason, levelForXp, xpForLevel } from "../src/lib/game";
import { buildLeague } from "../src/lib/league";
import type { Dataset, DayEntry, Participant } from "../src/lib/types";

const at = (iso: string) => Date.parse(iso);

function player(id: string, colorIndex: number): Participant {
  return { id, name: id[0].toUpperCase() + id.slice(1), colorIndex, device: "", tagline: "" };
}

/** A hand-made league: steps[player] lists daily steps from 1 Oct onwards. */
function fixture(steps: Record<string, number[]>, nowIso: string): Dataset {
  const days: DayEntry[] = [];
  Object.entries(steps).forEach(([participantId, list]) => {
    list.forEach((count, i) => {
      const day = eachDay(COMPETITION.startDate, COMPETITION.endDate)[i];
      days.push({ participantId, day, steps: count, distanceKm: null, activeMinutes: null, calories: null, source: "apple-health", verified: false, updatedAt: new Date(istDayStartMs(day) + 3_600_000).toISOString() });
    });
  });
  return { participants: Object.keys(steps).map(player), days, workouts: [], demo: false, nowMs: at(nowIso) };
}

test("the calendar: 92 days, 14 weeks, IST boundaries", () => {
  assert.equal(TOTAL_DAYS, 92);
  assert.equal(TOTAL_WEEKS, 14);
  assert.equal(weekNumber("2026-10-01"), 1);
  assert.equal(weekNumber("2026-10-04"), 1);
  assert.equal(weekNumber("2026-10-05"), 2);
  assert.equal(weekNumber("2026-12-31"), 14);
  assert.deepEqual(weekRange(1), { start: "2026-10-01", end: "2026-10-04" });
  assert.deepEqual(weekRange(14), { start: "2026-12-28", end: "2026-12-31" });
  // 18:29 UTC on 30 Sep is 23:59 IST: still the day before the season.
  assert.equal(buildLeague(fixture({ a: [] }, "2026-09-30T18:29:00Z")).phase, "upcoming");
  assert.equal(buildLeague(fixture({ a: [] }, "2026-09-30T18:30:00Z")).phase, "live");
  assert.equal(buildLeague(fixture({ a: [] }, "2026-12-31T18:29:59Z")).phase, "live");
  assert.equal(buildLeague(fixture({ a: [] }, "2026-12-31T18:30:00Z")).phase, "finished");
});

test("the lock window: grace period first, then three days", () => {
  assert.equal(oldestOpenDay("2026-10-03"), "2026-10-01");
  assert.equal(oldestOpenDay(COMPETITION.onboardingEnds), "2026-10-01");
  assert.equal(oldestOpenDay("2026-10-12"), "2026-10-09");
  assert.equal(oldestOpenDay("2026-12-31"), "2026-12-28");
});

test("rank is total steps and nothing else", () => {
  for (const iso of ["2026-10-03T12:30:00Z", "2026-11-15T03:00:00Z", "2026-12-31T17:00:00Z", "2027-01-05T00:00:00Z"]) {
    const dataset = demoDataset(at(iso));
    const season = buildSeason(dataset);
    const { players } = season.league;
    const sums = new Map<string, number>();
    for (const day of dataset.days) sums.set(day.participantId, (sums.get(day.participantId) ?? 0) + day.steps);

    players.forEach((p, i) => {
      assert.equal(p.rank, i + 1);
      assert.equal(p.total, sums.get(p.participant.id) ?? 0, `${p.participant.name}'s total is the plain sum of their days`);
      if (i > 0) assert.ok(players[i - 1].total >= p.total, "sorted by total, descending");
    });
    // The fun layer must never touch the money table: same order and totals with or without it.
    const plain = buildLeague(dataset).players.map((p) => [p.participant.id, p.total]);
    assert.deepEqual(players.map((p) => [p.participant.id, p.total]), plain);
    assert.equal(season.league.potInr, players.length * COMPETITION.buyInInr);
  }
});

test("gaps, streaks, crowns and today's partial day", () => {
  // Day 4 (4 Oct) at 15:30 IST. Ana has walked 4,000 so far today; Ben nothing yet.
  const league = buildLeague(fixture({ ana: [12_000, 10_000, 11_000, 4_000], ben: [15_000, 9_000, 10_500] }, "2026-10-04T10:00:00Z"));
  const [first, second] = league.players;
  assert.equal(first.participant.id, "ana");
  assert.equal(first.total, 37_000);
  assert.equal(second.total, 34_500);
  assert.equal(second.gapToLeader, 2_500);
  assert.deepEqual(second.ahead, { id: "ana", name: "Ana", gap: 2_500 });
  assert.equal(first.behind?.gap, 2_500);
  assert.equal(league.dayNumber, 4);
  assert.equal(league.daysLeft, 88);

  // Ana hit 10k on all three finished days; today is below goal but cannot break the streak yet.
  assert.equal(first.currentStreak, 3);
  assert.equal(first.streakAtRisk, true);
  // Ben missed the goal on day 2, then hit it on day 3.
  assert.equal(second.currentStreak, 1);
  assert.equal(second.longestStreak, 1);

  // Crowns: Ben won day 1, Ana won days 2 and 3. Today is not judged yet.
  assert.equal(first.crowns, 2);
  assert.equal(second.crowns, 1);
  assert.equal(first.leadsToday, true);

  // Last night Ben led 34,500 to 33,000. Ana's 4,000 today has put her in front, for now.
  assert.equal(first.rankDelta, 1);
  assert.equal(second.rankDelta, -1);
  // Catching up means closing 2,500 over the 89 days still to play (today plus 88).
  assert.equal(second.catchUpPerDay, Math.ceil(2_500 / 89));
});

test("a tie keeps a stable order and the finished season has one winner", () => {
  const tied = buildLeague(fixture({ zed: [10_000], amy: [10_000] }, "2026-10-02T06:00:00Z"));
  assert.deepEqual(tied.players.map((p) => p.participant.id), ["amy", "zed"]);
  assert.deepEqual(tied.leaders, ["amy", "zed"], "both are level at the top, whatever order the table lists them in");

  const done = buildLeague(demoDataset(at("2027-01-05T00:00:00Z")));
  assert.equal(done.phase, "finished");
  assert.equal(done.players[0].winChance, 1);
  assert.equal(done.players.slice(1).every((p) => p.winChance === 0), true);
  assert.equal(done.players[0].today, 0);
});

test("equal totals split the pot, and nothing is official until the late-sync deadline", () => {
  const everyDay = Array.from({ length: 92 }, () => 10_000);
  const steps = { asha: everyDay, bela: everyDay, chitra: everyDay.map(() => 9_000) };

  // 1 Jan, 00:05 IST: the buzzer has gone, late syncs are still open.
  const buzzer = buildLeague(fixture(steps, "2026-12-31T18:35:00Z"));
  assert.equal(buzzer.phase, "finished");
  assert.equal(buzzer.final, false);
  assert.deepEqual(buzzer.leaders, ["asha", "bela"]);
  assert.match(resultLine(buzzer), /Asha and Bela are level at the buzzer/);
  assert.match(coachFor(buzzer, buzzer.players[1]).sentence, /level at the top at the buzzer.*not official yet/);

  // 4 Jan: the books are closed.
  const closed = buildLeague(fixture(steps, "2027-01-04T00:00:00Z"));
  assert.equal(closed.final, true);
  assert.equal(resultLine(closed), "Asha and Bela split the jackpot");
  assert.deepEqual(closed.players.map((p) => p.winChance), [0.5, 0.5, 0]);
  // Bela is listed second but is not "short of the jackpot".
  assert.equal(coachFor(closed, closed.players[1]).sentence, "Level at the top. You split the jackpot.");
  assert.match(coachFor(closed, closed.players[2]).sentence, /Final position: #3/);
});

test("an empty league (database connected, nobody added yet) still builds", () => {
  for (const iso of ["2026-10-01T06:00:00Z", "2026-10-03T12:00:00Z", "2026-11-15T12:00:00Z", "2027-01-05T00:00:00Z"]) {
    const season = buildSeason({ participants: [], days: [], workouts: [], demo: false, nowMs: at(iso) });
    assert.equal(season.league.players.length, 0);
    assert.equal(season.league.potInr, 0);
    assert.equal(season.feed.length, 0);
  }
  // One player with no steps at all is just as valid.
  const solo = buildSeason(fixture({ ana: [] }, "2026-10-03T12:00:00Z"));
  assert.equal(solo.league.players[0].total, 0);
  assert.match(coachFor(solo.league, solo.league.players[0]).sentence, /Nobody is on the board/);
});

test("levels invert cleanly and every sticker is evaluated", () => {
  for (let level = 1; level <= 50; level++) assert.equal(levelForXp(xpForLevel(level)), level);
  assert.equal(levelForXp(10_000_000), 50);

  const season = buildSeason(demoDataset(at("2026-11-15T12:30:00Z")));
  assert.equal(new Set(BADGES.map((b) => b.id)).size, BADGES.length);
  for (const p of season.league.players) {
    const game = season.game[p.participant.id];
    for (const badge of BADGES) {
      const state = game.badgeState[badge.id];
      assert.ok(state, `${badge.id} has a state`);
      assert.ok(state.progress >= 0 && state.progress <= 1);
      if (state.earnedOn) assert.ok(season.league.days.includes(state.earnedOn));
    }
    assert.equal(game.xp, game.xpByDay.reduce((a, b) => a + b, 0));
  }
  // Feed ids are what reactions would hang off later: they must be unique.
  assert.equal(new Set(season.feed.map((e) => e.id)).size, season.feed.length);
});

test("the coach gives the leader a defend line and the chaser a target", () => {
  const league = buildLeague(fixture({ ana: [12_000, 10_000, 11_000, 4_000], ben: [15_000, 9_000, 10_500] }, "2026-10-04T10:00:00Z"));
  const leader = coachFor(league, league.players[0]);
  const chaser = coachFor(league, league.players[1]);
  assert.match(leader.sentence, /Ben/);
  assert.equal(leader.nemesis, null);
  assert.equal(chaser.nemesis?.player.participant.id, "ana");
  // 2,500 behind: close enough for the "pass right now" line, which asks for gap + 1.
  assert.match(chaser.sentence, /2,501/);
  assert.equal(leader.streakToKeep, 6_000);
});
