import { COMPETITION } from "./config";
import { dayNumber, formatDay, istClock, istDayStartMs, monthName, weekNumber, weekday, TOTAL_DAYS } from "./dates";
import { compactSteps, formatSteps, lakhs } from "./format";
import { buildLeague, type League, type PlayerStats } from "./league";
import type { Dataset, Workout, WorkoutType } from "./types";

/**
 * The for-fun layer: XP, levels, stickers, weekly bosses, the Week Cup and the feed.
 *
 * Nothing in this file touches a step count. Rank is decided in league.ts by
 * total steps alone; everything here is derived decoration.
 *
 * "Closed" days are days that have fully ended in IST. Anything that compares
 * players (crowns, overtakes, boss kills, medals) is judged on closed days
 * only, because today's numbers are still arriving. It is all recomputed from
 * the current rows on every request, so a late sync corrects it by itself.
 */

/** A lucide-react icon name. Rendered through `components/kit/Icon`. */
export type IconName = string;
/** One of the accent colours, as a token name (bg-{tone}). */
export type Tone = "jackpot" | "pow" | "grape" | "arcade" | "go" | "fire" | "ko" | "frost" | "ice";

/* ───────────────────────────── levels ───────────────────────────── */

export const MAX_LEVEL = 50;

const TITLES: [level: number, title: string][] = [
  [1, "Rajai Resident"],
  [5, "Stroller"],
  [10, "Pavement Pounder"],
  [15, "Stair Slayer"],
  [20, "Cardio Kid"],
  [25, "Calves of Steel"],
  [30, "Step Sultan"],
  [35, "Snow Leopard"],
  [40, "Arc Legend"],
  [45, "Human Treadmill"],
  [50, "Final Form"],
];

/** Total XP needed to reach a level: 25·L·(L−1), so each level costs 50·L more than the last. */
export function xpForLevel(level: number): number {
  return 25 * level * (level - 1);
}

export function levelForXp(xp: number): number {
  return Math.max(1, Math.min(MAX_LEVEL, Math.floor((1 + Math.sqrt(1 + 0.16 * xp)) / 2)));
}

export function titleForLevel(level: number): string {
  let title = TITLES[0][1];
  for (const [at, name] of TITLES) if (level >= at) title = name;
  return title;
}

/* ───────────────────────────── streaks ───────────────────────────── */

export const FLAME_TIERS: { at: number; name: string }[] = [
  { at: 3, name: "Warm" },
  { at: 7, name: "On Fire" },
  { at: 14, name: "Blazing" },
  { at: 30, name: "Inferno" },
  { at: 60, name: "Supernova" },
  { at: 92, name: "Perfect Arc" },
];

/** 0 = no flame yet, 1–6 = position in FLAME_TIERS. */
export function flameTier(streak: number): number {
  let tier = 0;
  FLAME_TIERS.forEach((t, i) => {
    if (streak >= t.at) tier = i + 1;
  });
  return tier;
}

/* ───────────────────────────── bosses ───────────────────────────── */

export interface BossDef {
  /** Competition week, 1–14. Week 1 is the four-day warm-up, week 14 the four-day final. */
  week: number;
  name: string;
  /** The prop it carries on its belly. */
  icon: IconName;
  body: "blob" | "spiky" | "tall";
  color: string;
  horns?: boolean;
  fangs?: boolean;
  taunt: string;
}

export const BOSSES: BossDef[] = [
  { week: 1, name: "Snooze Button", icon: "AlarmClock", body: "tall", color: "#6cc4ff", taunt: "Five more minutes. Then five more." },
  { week: 2, name: "Sofa Sultan", icon: "Sofa", body: "blob", color: "#7a5cff", taunt: "Sit. Stay. Scroll." },
  { week: 3, name: "Lord of the Lift", icon: "ArrowUpDown", body: "tall", color: "#8c97b5", taunt: "Stairs are for other people." },
  { week: 4, name: "Binge Baba", icon: "Tv", body: "blob", color: "#2f66f0", taunt: "Next episode in 3, 2…" },
  { week: 5, name: "Auto-wala Temptation", icon: "CarTaxiFront", body: "spiky", color: "#b8e040", taunt: "Kahan jaana hai? It is only 400 metres." },
  { week: 6, name: "Mithai Monster", icon: "Candy", body: "blob", color: "#ff5da2", taunt: "One more kaju katli. For Diwali." },
  { week: 7, name: "Biryani Coma", icon: "Soup", body: "blob", color: "#ff8a1f", taunt: "Lie down. Just for a second." },
  { week: 8, name: "Smog Dragon", icon: "Wind", body: "spiky", color: "#6b6480", horns: true, taunt: "AQI says stay inside. I agree." },
  { week: 9, name: "Shaadi Buffet", icon: "UtensilsCrossed", body: "tall", color: "#ff4b3e", taunt: "Third plate? Nobody is counting." },
  { week: 10, name: "Deadline Demon", icon: "CalendarClock", body: "spiky", color: "#d65cf0", horns: true, fangs: true, taunt: "Walk after this one last email." },
  { week: 11, name: "Chai-Pakoda Ambush", icon: "Coffee", body: "blob", color: "#b07a52", taunt: "It is cold. Sit. Dip. Repeat." },
  { week: 12, name: "Fog Phantom", icon: "CloudFog", body: "tall", color: "#dcebfa", taunt: "Cannot see the park. Guess we stay in." },
  { week: 13, name: "Party Animal", icon: "PartyPopper", body: "spiky", color: "#35c9e8", taunt: "Dancing counts, right? Right?" },
  { week: 14, name: "Rajai Rakshas", icon: "BedDouble", body: "blob", color: "#7a5cff", horns: true, fangs: true, taunt: "The quilt is warm. The year is over. Stay." },
];

export interface BossState extends BossDef {
  start: string;
  end: string;
  days: number;
  /** Players × days × daily goal. */
  hp: number;
  /** Group steps landed this week so far. */
  damage: number;
  hpLeft: number;
  status: "upcoming" | "live" | "ko" | "escaped";
  /** Day the HP hit zero. */
  koDay: string | null;
  /** Smug when the group is behind the pace needed, enraged when ahead. */
  mood: "idle" | "smug" | "enraged" | "ko";
  /** Per-player damage, biggest first. */
  dealers: { participantId: string; damage: number }[];
  fairShare: number;
  /** Full days left in the week after today. */
  daysLeft: number;
}

/* ───────────────────────────── Week Cup ───────────────────────────── */

export type CupRule = "big" | "steady" | "glowup" | "relay";

export const CUP_RULES: Record<CupRule, { name: string; text: string }> = {
  big: { name: "Big Week", text: "Most steps this week. Simple." },
  steady: { name: "Steady Week", text: "Your lowest day × 7. One lazy day sinks you." },
  glowup: { name: "Glow-Up", text: "This week against your own season average. Biggest improvement wins." },
  relay: { name: "Buddy Relay", text: "Paired top-with-bottom by season rank. Team total wins; both get the medal." },
};

/** Four rules rotate so different people can win. Weeks 1–14. */
const CUP_BY_WEEK: CupRule[] = ["big", "big", "steady", "glowup", "relay", "big", "steady", "glowup", "relay", "big", "steady", "glowup", "relay", "big"];

export interface CupRow {
  participantId: string;
  /** What the rule ranks on. */
  score: number;
  /** The score as it should be shown, e.g. "86,420", "9,120 × 7", "118%". */
  display: string;
  /** Relay partner; null means they were paired with Paisa. */
  partnerId?: string | null;
  medal: "gold" | "silver" | "bronze" | null;
}

export interface WeekCup {
  week: number;
  rule: CupRule;
  name: string;
  text: string;
  status: "upcoming" | "live" | "done";
  start: string;
  end: string;
  /** Best score first. Medals are final only when the week is done. */
  rows: CupRow[];
}

/* ───────────────────────────── stickers ───────────────────────────── */

export type Rarity = "common" | "rare" | "epic" | "legendary" | "cursed";

export const RARITY_XP: Record<Rarity, number> = { common: 50, rare: 150, epic: 400, legendary: 1000, cursed: 0 };
export const RARITY_ORDER: Rarity[] = ["common", "rare", "epic", "legendary", "cursed"];

export interface BadgeDef {
  id: string;
  name: string;
  rarity: Rarity;
  icon: IconName;
  /** The criteria in one plain sentence. */
  how: string;
}

export const BADGES: BadgeDef[] = [
  { id: "press-start", name: "Press Start", rarity: "common", icon: "Play", how: "Log your first day." },
  { id: "five-digits", name: "Five Digits", rarity: "common", icon: "Footprints", how: "Hit 10,000 steps in a day." },
  { id: "hat-trick", name: "Hat-Trick", rarity: "common", icon: "Flame", how: "Reach a 3-day streak." },
  { id: "sweat-receipt", name: "Sweat Receipt", rarity: "common", icon: "Dumbbell", how: "Record your first workout." },
  { id: "weekender", name: "Weekender", rarity: "common", icon: "CalendarCheck", how: "10,000+ on both Saturday and Sunday of one weekend." },
  { id: "lakhpati", name: "Lakhpati", rarity: "common", icon: "Milestone", how: "Total reaches 1,00,000 steps." },
  { id: "comeback-kid", name: "Comeback Kid", rarity: "common", icon: "Undo2", how: "A 10,000+ day straight after a day under 5,000." },
  { id: "escape-artist", name: "Escape Artist", rarity: "common", icon: "ArrowUpFromLine", how: "Climb out of last place after three days stuck there." },
  { id: "week-on-fire", name: "Week on Fire", rarity: "rare", icon: "Flame", how: "Reach a 7-day streak." },
  { id: "crown-thief", name: "Crown Thief", rarity: "rare", icon: "Crown", how: "Win a Day Crown." },
  { id: "twenty-grand", name: "Twenty Grand", rarity: "rare", icon: "Zap", how: "A day of 20,000+." },
  { id: "leapfrog", name: "Leapfrog", rarity: "rare", icon: "ChevronsUp", how: "Climb 2 or more places in a single day." },
  { id: "variety-pack", name: "Variety Pack", rarity: "rare", icon: "Shuffle", how: "3 different workout types in one Mon–Sun week." },
  { id: "paanch-lakh", name: "Paanch Lakh", rarity: "rare", icon: "Milestone", how: "Total reaches 5,00,000 steps." },
  { id: "boss-slayer", name: "Boss Slayer", rarity: "rare", icon: "Swords", how: "Deal the most damage to a boss that went down." },
  { id: "photo-finish", name: "Photo Finish", rarity: "rare", icon: "Camera", how: "End a day within 100 total steps of the player next to you." },
  { id: "month-mvp", name: "Month MVP", rarity: "rare", icon: "Trophy", how: "Most steps in October, November or December." },
  { id: "nemesis-down", name: "Nemesis Down", rarity: "rare", icon: "Target", how: "Pass someone who sat directly ahead of you for 7 days or more." },
  { id: "dawn-patrol", name: "Dawn Patrol", rarity: "rare", icon: "Sunrise", how: "5 workouts started before 7am." },
  { id: "diwali-dash", name: "Diwali Dash", rarity: "rare", icon: "Sparkles", how: "15,000+ on 8 Nov." },
  { id: "last-dance", name: "Last Dance", rarity: "rare", icon: "PartyPopper", how: "10,000+ on 31 Dec." },
  { id: "fortnight-furnace", name: "Fortnight Furnace", rarity: "epic", icon: "FlameKindling", how: "Reach a 14-day streak." },
  { id: "thirty-grand", name: "Thirty Grand", rarity: "epic", icon: "Rocket", how: "A day of 30,000+." },
  { id: "purple-reign", name: "Purple Reign", rarity: "epic", icon: "Crown", how: "Win the Day Crown three days running." },
  { id: "das-lakh-club", name: "Das Lakh Club", rarity: "epic", icon: "Mountain", how: "Total reaches 10,00,000 steps." },
  { id: "giant-killer", name: "Giant Killer", rarity: "epic", icon: "Axe", how: "Take #1 from someone who held it for 3 days or more." },
  { id: "iron-month", name: "Iron Month", rarity: "epic", icon: "CalendarDays", how: "Reach a 30-day streak." },
  { id: "underdog-day", name: "Underdog Day", rarity: "epic", icon: "Dog", how: "Win a Day Crown while sitting in the bottom half of the table." },
  { id: "perfect-arc", name: "Perfect Arc", rarity: "legendary", icon: "Snowflake", how: "10,000+ on all 92 days." },
  { id: "pandrah-lakh", name: "Pandrah Lakh", rarity: "legendary", icon: "MountainSnow", how: "Total reaches 15,00,000 steps." },
  { id: "wire-to-wire", name: "Wire to Wire", rarity: "legendary", icon: "Flag", how: "Hold #1 at the end of 30 days in a row." },
  { id: "rajai-champion", name: "Rajai Champion", rarity: "cursed", icon: "BedDouble", how: "A logged day under 2,000 steps." },
  { id: "ghost-mode", name: "Ghost Mode", rarity: "cursed", icon: "Ghost", how: "Three days in a row with nothing logged." },
];

const BADGE_BY_ID = new Map(BADGES.map((b) => [b.id, b]));

export function badgeDef(id: string): BadgeDef {
  return BADGE_BY_ID.get(id)!;
}

export interface BadgeState {
  earnedOn: string | null;
  /** 0–1 towards unlocking (1 when earned). */
  progress: number;
  /** Short status for a locked sticker, e.g. "Best streak 5 of 7". */
  hint: string;
}

/* ───────────────────────────── feed ───────────────────────────── */

export type FeedFilter = "drama" | "flex" | "workout" | "system";

export interface FeedEvent {
  /** Stable across renders: kind, day and the people involved. */
  id: string;
  kind: "overtake" | "leader" | "crown" | "badge" | "pb" | "streak" | "milestone" | "boss" | "cup" | "workout" | "title" | "ghost";
  filter: FeedFilter;
  day: string;
  /** Sort key. */
  atMs: number;
  participantId: string | null;
  otherId: string | null;
  icon: IconName;
  tone: Tone;
  /** The announcer's line. Number first, joke second. */
  title: string;
  detail: string | null;
  /** True for things that could still change before midnight. */
  provisional: boolean;
}

export const WORKOUT_ICON: Record<WorkoutType, IconName> = {
  run: "Footprints",
  walk: "PersonStanding",
  hike: "Mountain",
  ride: "Bike",
  strength: "Dumbbell",
  yoga: "Flower2",
  swim: "Waves",
  sport: "Volleyball",
  other: "Activity",
};

export const WORKOUT_LABEL: Record<WorkoutType, string> = {
  run: "Run",
  walk: "Walk",
  hike: "Hike",
  ride: "Ride",
  strength: "Strength",
  yoga: "Yoga",
  swim: "Swim",
  sport: "Sport",
  other: "Other",
};

/* ───────────────────────────── per player ───────────────────────────── */

export interface PlayerGame {
  id: string;
  xp: number;
  level: number;
  title: string;
  /** XP earned inside the current level, and the size of that level. */
  xpIntoLevel: number;
  xpForNext: number;
  levelProgress: number;
  /** Earned stickers, newest first. */
  badges: { id: string; day: string }[];
  badgeState: Record<string, BadgeState>;
  medals: { gold: number; silver: number; bronze: number };
  /** Flame tier of the current streak (0–6) and the streak needed for the next tier. */
  flame: { tier: number; name: string | null; nextAt: number | null };
  /** A playing style read off the data. */
  klass: { name: string; blurb: string };
  /** Streak length at the end of each day (index matches league.days). */
  streakByDay: number[];
  xpByDay: number[];
  /** Closed days on which this player took the crown. */
  crownDays: boolean[];
  /** Closed days that were a new personal best. */
  pbDays: boolean[];
}

export interface YesterdayRecap {
  day: string;
  crown: { participantIds: string[]; steps: number } | null;
  /** Whoever climbed the most places, or failing that beat their own average by the most. */
  jump: { participantId: string; kind: "places" | "above-average"; amount: number; steps: number } | null;
  /** The tightest adjacent pair in the season table at the end of the day. */
  battle: { aheadId: string; behindId: string; gap: number } | null;
  boss: { name: string; damage: number; hpLeftPct: number; status: BossState["status"] };
  group: { steps: number; km: number };
}

export interface Season {
  league: League;
  game: Record<string, PlayerGame>;
  bosses: BossState[];
  cups: WeekCup[];
  /** Newest first. */
  feed: FeedEvent[];
  /** Who holds each sticker, earliest first. */
  badgeOwners: Record<string, { participantId: string; day: string }[]>;
  /** Players with any steps logged today. */
  syncedToday: number;
  /** Null until one day has closed. */
  yesterday: YesterdayRecap | null;
  /** 1 October, 2 November, 3 December: drives the hero sky and Paisa's wardrobe. */
  act: 1 | 2 | 3;
  /** True in the final 72 hours. */
  sprint: boolean;
}

const MILESTONES = [100_000, 250_000, 500_000, 750_000, 1_000_000, 1_250_000, 1_500_000];
const DAWN_HOUR = 7;

function firstIndex(length: number, test: (i: number) => boolean, from = 0): number {
  for (let i = from; i < length; i++) if (test(i)) return i;
  return -1;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function mean(list: number[]): number {
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;
}

function median(list: number[]): number {
  if (!list.length) return 0;
  const sorted = [...list].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function names(list: string[]): string {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

function daysInclusive(start: string, end: string): number {
  return Math.round((istDayStartMs(end) - istDayStartMs(start)) / 86_400_000) + 1;
}

function describeClass(player: PlayerStats, closed: number): PlayerGame["klass"] {
  const days = player.daily.slice(0, closed);
  if (days.length < 14) return { name: "Rookie", blurb: "Too early to call. Come back after two weeks." };
  const average = mean(days);
  const spread = Math.sqrt(mean(days.map((d) => (d - average) ** 2))) / Math.max(average, 1);
  const weekend: number[] = [];
  const weekdays: number[] = [];
  days.forEach((steps, i) => {
    // Index 0 is the start date; every later day's weekday follows from it.
    const wd = (weekday(COMPETITION.startDate) + i) % 7;
    (wd === 0 || wd === 6 ? weekend : weekdays).push(steps);
  });
  if (spread < 0.25) return { name: "Metronome", blurb: "Same number, every day. Slightly unsettling." };
  if (mean(weekend) >= 1.4 * mean(weekdays)) return { name: "Weekend Warrior", blurb: "Desk on weekdays, mountain goat by Saturday." };
  if (Math.max(...days) >= 2.5 * Math.max(median(days), 1)) return { name: "Sprinter", blurb: "Quiet for days, then one enormous outing." };
  if (mean(days.slice(-7)) >= 1.25 * average) return { name: "Slow Burner", blurb: "Started gently. Getting scarier every week." };
  return { name: "All-Rounder", blurb: "No obvious weakness. Annoying." };
}

export function buildSeason(dataset: Dataset): Season {
  const league = buildLeague(dataset);
  const { days, players } = league;
  const n = days.length;
  const live = league.phase === "live";
  const closed = live ? n - 1 : n;
  const goal = league.dailyGoal;
  const count = players.length;
  const nameOf = new Map(players.map((p) => [p.participant.id, p.participant.name]));
  const byId = new Map(players.map((p) => [p.participant.id, p]));
  const dayEndMs = (i: number) => istDayStartMs(days[i]) + 86_400_000;
  const eventMs = (i: number) => (live && i === n - 1 ? league.nowMs : dayEndMs(i));
  const feed: FeedEvent[] = [];

  /* ── judged across players, per closed day ── */

  const top = Array.from({ length: closed }, (_, i) => Math.max(0, ...players.map((p) => p.daily[i])));
  const crown = (p: PlayerStats, i: number) => i < closed && top[i] > 0 && p.daily[i] === top[i];
  const rankedAt = (i: number) => [...players].sort((a, b) => a.rankHistory[i] - b.rankHistory[i]);
  const weekIndices = (week: number) => days.map((d, i) => (weekNumber(d) === week ? i : -1)).filter((i) => i >= 0);

  /* ── bosses ── */

  const bosses: BossState[] = BOSSES.map((def) => {
    const week = league.weeks[def.week - 1];
    const span = daysInclusive(week.start, week.end);
    const hp = count * span * goal;
    const indices = weekIndices(def.week);
    let running = 0;
    let koDay: string | null = null;
    for (const i of indices) {
      running += players.reduce((sum, p) => sum + p.daily[i], 0);
      if (!koDay && hp > 0 && running >= hp) koDay = days[i];
    }
    const dealers = players
      .map((p) => ({ participantId: p.participant.id, damage: indices.reduce((sum, i) => sum + p.daily[i], 0) }))
      .sort((a, b) => b.damage - a.damage);
    const status: BossState["status"] = week.status === "upcoming" ? "upcoming" : koDay ? "ko" : week.status === "live" ? "live" : "escaped";
    // Pace: by now the group should have dealt hp × (time elapsed in the week).
    const elapsed = week.status === "live" ? (indices.length - 1 + league.dayFraction) / span : 1;
    const mood: BossState["mood"] = status === "ko" ? "ko" : status !== "live" ? "idle" : running >= hp * elapsed ? "enraged" : "smug";
    return {
      ...def,
      start: week.start,
      end: week.end,
      days: span,
      hp,
      damage: running,
      hpLeft: Math.max(0, hp - running),
      status,
      koDay,
      mood,
      dealers,
      fairShare: count ? hp / count : 0,
      daysLeft: week.status === "live" ? span - indices.length : week.status === "upcoming" ? span : 0,
    };
  });

  /* ── Week Cup ── */

  const cups: WeekCup[] = league.weeks.map((week) => {
    const rule = CUP_BY_WEEK[week.week - 1];
    const indices = weekIndices(week.week);
    const total = (p: PlayerStats) => indices.reduce((sum, i) => sum + p.daily[i], 0);
    let rows: CupRow[] = [];

    if (rule === "steady") {
      // Today is unfinished, so it cannot be anyone's lowest day yet.
      const judged = indices.filter((i) => i < closed);
      rows = players.map((p) => {
        const lowest = judged.length ? Math.min(...judged.map((i) => p.daily[i])) : 0;
        return { participantId: p.participant.id, score: lowest * 7, display: `${formatSteps(lowest)} × 7`, medal: null };
      });
    } else if (rule === "glowup") {
      const before = indices.length ? indices[0] : closed;
      rows = players.map((p) => {
        const baseline = Math.max(3000, mean(p.daily.slice(0, Math.min(before, closed))));
        const score = indices.length ? total(p) / (baseline * indices.length) : 0;
        return { participantId: p.participant.id, score, display: `${Math.round(score * 100)}%`, medal: null };
      });
    } else if (rule === "relay") {
      // Pairs are fixed by the season table as it stood when the week began: 1st with last, 2nd with second-last…
      const startIndex = indices.length ? indices[0] : -1;
      const order = startIndex > 0 ? rankedAt(startIndex - 1) : [...players];
      const stand = median(players.map(total));
      rows = order.map((p, position) => {
        const partner = order[order.length - 1 - position];
        const solo = partner === p;
        const team = total(p) + (solo ? stand : total(partner));
        return { participantId: p.participant.id, score: team, display: formatSteps(Math.round(team)), partnerId: solo ? null : partner.participant.id, medal: null };
      });
    } else {
      rows = players.map((p) => ({ participantId: p.participant.id, score: total(p), display: formatSteps(total(p)), medal: null }));
    }

    rows.sort((a, b) => b.score - a.score || (nameOf.get(a.participantId) ?? "").localeCompare(nameOf.get(b.participantId) ?? ""));
    // Ties share a medal: gold to every top score, silver to the next distinct score, and so on.
    const distinct = [...new Set(rows.filter((r) => r.score > 0).map((r) => r.score))].slice(0, 3);
    for (const row of rows) {
      const place = distinct.indexOf(row.score);
      row.medal = place === 0 ? "gold" : place === 1 ? "silver" : place === 2 ? "bronze" : null;
    }
    return { week: week.week, rule, ...CUP_RULES[rule], status: week.status, start: week.start, end: week.end, rows };
  });

  const medals = new Map(players.map((p) => [p.participant.id, { gold: 0, silver: 0, bronze: 0 }]));
  for (const cup of cups) {
    if (cup.status !== "done") continue;
    for (const row of cup.rows) if (row.medal) medals.get(row.participantId)![row.medal]++;
  }

  /* ── month winners (for Month MVP) ── */

  const monthWinner = new Map<string, { participantId: string; day: string }>();
  for (const month of ["2026-10", "2026-11", "2026-12"]) {
    const indices = days.map((d, i) => (d.startsWith(month) ? i : -1)).filter((i) => i >= 0);
    const lastOfMonth = month === "2026-11" ? `${month}-30` : `${month}-31`;
    // Only awarded once the whole month has closed.
    if (!indices.length || days[closed - 1] === undefined || days[closed - 1] < lastOfMonth) continue;
    const best = [...players].sort((a, b) => indices.reduce((s, i) => s + b.daily[i], 0) - indices.reduce((s, i) => s + a.daily[i], 0))[0];
    if (best) monthWinner.set(month, { participantId: best.participant.id, day: lastOfMonth });
  }

  /* ── per player ── */

  const game: Record<string, PlayerGame> = {};
  const badgeOwners: Record<string, { participantId: string; day: string }[]> = Object.fromEntries(BADGES.map((b) => [b.id, []]));

  for (const p of players) {
    const id = p.participant.id;
    const who = p.participant.name;
    const daily = p.daily;

    // Streak at the end of each day. Today can extend a streak but cannot break one.
    const streakByDay: number[] = [];
    let run = 0;
    for (let i = 0; i < n; i++) {
      if (daily[i] >= goal) run++;
      else if (i < closed) run = 0;
      streakByDay.push(run);
    }

    const crownDays = Array.from({ length: n }, (_, i) => crown(p, i));
    // Personal bests only count from day 8, once there is a week to beat.
    const pbDays = Array.from({ length: n }, (_, i) => {
      if (i < 7 || i >= closed || daily[i] <= 0) return false;
      for (let j = 0; j < i; j++) if (daily[j] >= daily[i]) return false;
      return true;
    });

    const workoutsByDay = new Map<string, Workout[]>();
    for (const w of p.workouts) {
      if (!workoutsByDay.has(w.day)) workoutsByDay.set(w.day, []);
      workoutsByDay.get(w.day)!.push(w);
    }
    const chronological = [...p.workouts].sort((a, b) => a.startedAt.localeCompare(b.startedAt));

    /* ── stickers ── */

    const state: Record<string, BadgeState> = {};
    const earn = (badgeId: string, index: number, progress: number, hint: string) => {
      state[badgeId] = index >= 0 ? { earnedOn: days[index], progress: 1, hint: `Earned ${formatDay(days[index])}` } : { earnedOn: null, progress: clamp01(progress), hint };
    };
    const earnOn = (badgeId: string, day: string | null, progress: number, hint: string) => earn(badgeId, day ? days.indexOf(day) : -1, progress, hint);
    const bestDay = p.best?.steps ?? 0;
    const streakBadge = (badgeId: string, target: number) =>
      earn(badgeId, firstIndex(n, (i) => streakByDay[i] >= target), p.longestStreak / target, `Best streak ${p.longestStreak} of ${target}`);
    const dayBadge = (badgeId: string, target: number) =>
      earn(badgeId, firstIndex(n, (i) => daily[i] >= target), bestDay / target, `Best day ${compactSteps(bestDay)} of ${compactSteps(target)}`);
    const totalBadge = (badgeId: string, target: number) =>
      earn(badgeId, firstIndex(n, (i) => p.cumulative[i] >= target), p.total / target, `${compactSteps(p.total)} of ${compactSteps(target)}`);
    const dateBadge = (badgeId: string, day: string, target: number) => {
      const index = days.indexOf(day);
      const done = index >= 0 && daily[index] >= target;
      // Once the day has closed without the target, it cannot be earned any more: no progress to show.
      const missed = index >= 0 && index < closed && !done;
      const hint = index < 0 ? `Opens ${formatDay(day)}` : missed ? `Missed on ${formatDay(day)} (${compactSteps(daily[index])} of ${compactSteps(target)})` : `${compactSteps(daily[index])} of ${compactSteps(target)} on ${formatDay(day)}`;
      earn(badgeId, done ? index : -1, index >= 0 && !missed ? daily[index] / target : 0, hint);
    };
    /** Longest run of closed days satisfying `test`, and the index where it first reached `target`. */
    const runOf = (target: number, test: (i: number) => boolean) => {
      let current = 0;
      let best = 0;
      const index = firstIndex(closed, (i) => {
        current = test(i) ? current + 1 : 0;
        best = Math.max(best, current);
        return current >= target;
      });
      return { index, best };
    };

    earn("press-start", firstIndex(n, (i) => daily[i] > 0), 0, "Waiting for your first sync");
    dayBadge("five-digits", 10_000);
    streakBadge("hat-trick", 3);
    earnOn("sweat-receipt", chronological[0]?.day ?? null, 0, "No workouts yet");
    earn("weekender", firstIndex(n, (i) => weekday(days[i]) === 0 && daily[i] >= goal && daily[i - 1] >= goal, 1), 0, "Needs a full Saturday and Sunday");
    totalBadge("lakhpati", 100_000);
    earn("comeback-kid", firstIndex(n, (i) => daily[i] >= goal && daily[i - 1] > 0 && daily[i - 1] < 5000, 1), 0, "Bounce back from a slow day");

    // Escape Artist: the day they leave last place after three or more closed days at the bottom.
    let bottomRun = 0;
    const escape = firstIndex(closed, (i) => {
      const last = p.rankHistory[i] === count;
      const escaped = !last && bottomRun >= 3;
      bottomRun = last ? bottomRun + 1 : 0;
      return escaped && count > 1;
    });
    earn("escape-artist", escape, 0, "Only earned from the bottom");

    streakBadge("week-on-fire", 7);
    earn("crown-thief", firstIndex(closed, (i) => crownDays[i]), 0, "No crowns yet");
    dayBadge("twenty-grand", 20_000);
    earn("leapfrog", firstIndex(closed, (i) => p.rankHistory[i - 1] - p.rankHistory[i] >= 2, 1), 0, "Climb 2 places in one day");

    // Variety Pack: the day the third distinct workout type lands inside one week.
    let varietyDay: string | null = null;
    let varietyBest = 0;
    const typesByWeek = new Map<number, Set<WorkoutType>>();
    for (const w of chronological) {
      const week = weekNumber(w.day);
      if (!typesByWeek.has(week)) typesByWeek.set(week, new Set());
      const types = typesByWeek.get(week)!.add(w.type);
      varietyBest = Math.max(varietyBest, types.size);
      if (types.size >= 3 && !varietyDay) varietyDay = w.day;
    }
    earnOn("variety-pack", varietyDay, varietyBest / 3, `Best week: ${Math.min(varietyBest, 3)} of 3 types`);

    totalBadge("paanch-lakh", 500_000);
    const slain = bosses.find((b) => b.status === "ko" && b.dealers[0]?.participantId === id && b.dealers[0].damage > 0);
    earnOn("boss-slayer", slain?.koDay ?? null, 0, "Top the damage table when a boss falls");
    earn(
      "photo-finish",
      firstIndex(
        closed,
        (i) => p.cumulative[i] > 0 && players.some((q) => q !== p && Math.abs(q.rankHistory[i] - p.rankHistory[i]) === 1 && Math.abs(q.cumulative[i] - p.cumulative[i]) <= 100),
        1,
      ),
      0,
      "Finish a day within 100 of a neighbour",
    );
    const mvp = [...monthWinner.entries()].find(([, w]) => w.participantId === id);
    earnOn("month-mvp", mvp?.[1].day ?? null, 0, "Out-step everyone across a calendar month");

    // Nemesis Down: pass the player who had been directly ahead for seven or more closed days.
    let shadowed: string | null = null;
    let shadowRun = 0;
    const nemesisDown = firstIndex(closed, (i) => {
      const ahead = players.find((q) => q.rankHistory[i] === p.rankHistory[i] - 1)?.participant.id ?? null;
      const target = shadowed ? byId.get(shadowed) : undefined;
      const passed = shadowRun >= 7 && target !== undefined && target.rankHistory[i] > p.rankHistory[i];
      if (ahead && ahead === shadowed) shadowRun++;
      else {
        shadowed = ahead;
        shadowRun = ahead ? 1 : 0;
      }
      return passed;
    });
    earn("nemesis-down", nemesisDown, 0, "Stalk someone for a week, then pass them");

    const dawn = chronological.filter((w) => istClock(new Date(w.startedAt)).hour < DAWN_HOUR);
    earnOn("dawn-patrol", dawn[4]?.day ?? null, dawn.length / 5, `${Math.min(dawn.length, 5)} of 5 early workouts`);
    dateBadge("diwali-dash", "2026-11-08", 15_000);
    dateBadge("last-dance", "2026-12-31", 10_000);
    streakBadge("fortnight-furnace", 14);
    dayBadge("thirty-grand", 30_000);
    const reign = runOf(3, (i) => crownDays[i]);
    earn("purple-reign", reign.index, reign.best / 3, `Best run: ${reign.best} of 3 crowns`);
    totalBadge("das-lakh-club", 1_000_000);

    // Giant Killer: take #1 from someone who had held it for three or more closed days.
    let holder: string | null = null;
    let holderRun = 0;
    const giant = firstIndex(closed, (i) => {
      const leader = players.find((q) => q.rankHistory[i] === 1 && q.cumulative[i] > 0)?.participant.id ?? null;
      const killed = leader === id && holder !== null && holder !== id && holderRun >= 3;
      if (leader === holder) holderRun++;
      else {
        holder = leader;
        holderRun = leader ? 1 : 0;
      }
      return killed;
    });
    earn("giant-killer", giant, 0, "Dethrone a settled leader");

    streakBadge("iron-month", 30);
    earn("underdog-day", firstIndex(closed, (i) => crownDays[i] && p.rankHistory[i - 1] > count / 2, 1), 0, "Win a day from the bottom half");
    streakBadge("perfect-arc", TOTAL_DAYS);
    totalBadge("pandrah-lakh", 1_500_000);
    const wire = runOf(30, (i) => p.rankHistory[i] === 1 && p.cumulative[i] > 0);
    earn("wire-to-wire", wire.index, wire.best / 30, `Longest run at #1: ${wire.best} of 30 days`);
    earn("rajai-champion", firstIndex(closed, (i) => daily[i] > 0 && daily[i] < 2000), 0, "You do not want this one");
    earn("ghost-mode", firstIndex(closed, (i) => daily[i] === 0 && daily[i - 1] === 0 && daily[i - 2] === 0, 2), 0, "You do not want this one");

    const badges = BADGES.filter((b) => state[b.id].earnedOn)
      .map((b) => ({ id: b.id, day: state[b.id].earnedOn! }))
      .sort((a, b) => b.day.localeCompare(a.day));
    for (const badge of badges) badgeOwners[badge.id].push({ participantId: id, day: badge.day });

    /* ── XP ── */

    const xpByDay: number[] = [];
    for (let i = 0; i < n; i++) {
      const steps = daily[i];
      let xp = Math.floor(Math.floor(steps / 100) * (1 + 0.05 * Math.min(streakByDay[i], 10)));
      if (steps >= goal) xp += 25;
      xp += Math.min(90, (workoutsByDay.get(days[i]) ?? []).reduce((sum, w) => sum + w.durationMin, 0));
      if (crownDays[i]) xp += 50;
      if (pbDays[i]) xp += 40;
      for (const boss of bosses) {
        if (boss.koDay !== days[i]) continue;
        const mine = boss.dealers.find((d) => d.participantId === id)?.damage ?? 0;
        if (mine >= boss.fairShare) xp += 100;
        if (boss.dealers[0]?.participantId === id) xp += 150;
      }
      for (const cup of cups) {
        if (cup.status !== "done" || cup.end !== days[i]) continue;
        const medal = cup.rows.find((r) => r.participantId === id)?.medal;
        xp += medal === "gold" ? 150 : medal === "silver" ? 100 : medal === "bronze" ? 50 : 0;
      }
      for (const badge of badges) if (badge.day === days[i]) xp += RARITY_XP[badgeDef(badge.id).rarity];
      xpByDay.push(xp);
    }
    const xp = xpByDay.reduce((a, b) => a + b, 0);
    const level = levelForXp(xp);
    const floor = xpForLevel(level);
    const ceiling = level >= MAX_LEVEL ? floor : xpForLevel(level + 1);
    const tier = flameTier(p.currentStreak);

    game[id] = {
      id,
      xp,
      level,
      title: titleForLevel(level),
      xpIntoLevel: xp - floor,
      xpForNext: Math.max(0, ceiling - floor),
      levelProgress: ceiling > floor ? clamp01((xp - floor) / (ceiling - floor)) : 1,
      badges,
      badgeState: state,
      medals: medals.get(id)!,
      flame: { tier, name: tier ? FLAME_TIERS[tier - 1].name : null, nextAt: FLAME_TIERS[tier]?.at ?? null },
      klass: describeClass(p, closed),
      streakByDay,
      xpByDay,
      crownDays,
      pbDays,
    };

    /* ── this player's feed lines ── */

    let runningXp = 0;
    let runningLevel = 1;
    for (let i = 0; i < n; i++) {
      const isToday = live && i === n - 1;
      const at = eventMs(i);

      if (pbDays[i]) {
        feed.push({ id: `pb:${days[i]}:${id}`, kind: "pb", filter: "flex", day: days[i], atMs: at - 4000, participantId: id, otherId: null, icon: "TrendingUp", tone: "go", title: `NEW BEST. ${who} walked ${formatSteps(daily[i])} in a day.`, detail: "Their old record has been retired.", provisional: false });
      }
      const tierNow = FLAME_TIERS.find((t) => t.at === streakByDay[i] && (i === 0 || streakByDay[i - 1] < t.at));
      if (tierNow) {
        feed.push({ id: `streak:${tierNow.at}:${id}:${days[i]}`, kind: "streak", filter: "flex", day: days[i], atMs: at - 3000, participantId: id, otherId: null, icon: "Flame", tone: "fire", title: `COMBO x${tierNow.at}. ${who} is officially ${tierNow.name}.`, detail: tierNow.at >= 14 ? "Somebody check on their shoes." : "Legs have entered the chat.", provisional: isToday });
      }
      const before = i > 0 ? p.cumulative[i - 1] : 0;
      for (const mark of MILESTONES) {
        if (before < mark && p.cumulative[i] >= mark) {
          feed.push({ id: `milestone:${mark}:${id}`, kind: "milestone", filter: "flex", day: days[i], atMs: at - 2000, participantId: id, otherId: null, icon: "Flag", tone: "go", title: `${who} crossed ${lakhs(mark)} steps.`, detail: `Total so far: ${formatSteps(p.cumulative[i])}.`, provisional: isToday });
        }
      }
      runningXp += xpByDay[i];
      const levelNow = levelForXp(runningXp);
      if (titleForLevel(levelNow) !== titleForLevel(runningLevel)) {
        feed.push({ id: `title:${titleForLevel(levelNow)}:${id}`, kind: "title", filter: "flex", day: days[i], atMs: at - 1000, participantId: id, otherId: null, icon: "Star", tone: "grape", title: `${who} is now a "${titleForLevel(levelNow)}".`, detail: `Level ${levelNow}. For fun only; the jackpot does not care.`, provisional: isToday });
      }
      runningLevel = levelNow;
    }
    for (const badge of badges) {
      const def = badgeDef(badge.id);
      const cursed = def.rarity === "cursed";
      feed.push({ id: `badge:${badge.id}:${id}`, kind: "badge", filter: "flex", day: badge.day, atMs: eventMs(days.indexOf(badge.day)) - 5000, participantId: id, otherId: null, icon: def.icon, tone: cursed ? "ko" : "grape", title: cursed ? `${who} has been handed "${def.name}". Condolences.` : `STICKER SLAPPED. ${who} unlocked "${def.name}".`, detail: def.how, provisional: false });
    }
    for (const w of p.workouts) {
      const bits = [`${w.durationMin} min`, w.distanceKm ? `${w.distanceKm} km` : null].filter(Boolean).join(" · ");
      feed.push({ id: `workout:${w.id}`, kind: "workout", filter: "workout", day: w.day, atMs: new Date(w.startedAt).getTime() + w.durationMin * 60_000, participantId: id, otherId: null, icon: WORKOUT_ICON[w.type], tone: "arcade", title: `${who} logged ${w.name}.`, detail: bits, provisional: false });
    }
    if (live && p.lastSyncAt && league.nowMs - new Date(p.lastSyncAt).getTime() > 26 * 3_600_000) {
      const hours = Math.round((league.nowMs - new Date(p.lastSyncAt).getTime()) / 3_600_000);
      feed.push({ id: `ghost:${id}:${league.today}`, kind: "ghost", filter: "system", day: league.today, atMs: league.nowMs - 60_000, participantId: id, otherId: null, icon: "Ghost", tone: "ko", title: `GHOST ALERT. ${who} has not synced in ${hours}h.`, detail: "Hiding steps or hiding shame?", provisional: false });
    }
  }

  /* ── crowns, overtakes and lead changes ── */

  for (let i = 0; i < n; i++) {
    const isToday = live && i === n - 1;
    const at = eventMs(i);

    if (!isToday && top[i] > 0) {
      const winners = players.filter((p) => crown(p, i));
      feed.push({ id: `crown:${days[i]}`, kind: "crown", filter: "flex", day: days[i], atMs: at - 6000, participantId: winners[0].participant.id, otherId: null, icon: "Crown", tone: "grape", title: `CROWN. ${names(winners.map((w) => w.participant.name))} took Day ${dayNumber(days[i])} with ${formatSteps(top[i])}.`, detail: null, provisional: false });
    }
    if (i === 0) continue;

    const order = rankedAt(i);
    // A brand-new league with nobody in it yet has no leader to announce.
    if (!order.length) continue;
    if (order[0].cumulative[i] > 0 && order[0].rankHistory[i - 1] !== 1) {
      const previous = rankedAt(i - 1)[0];
      feed.push({ id: `leader:${days[i]}:${order[0].participant.id}`, kind: "leader", filter: "drama", day: days[i], atMs: at - 7000, participantId: order[0].participant.id, otherId: previous.participant.id, icon: "Coins", tone: "jackpot", title: `NEW LEADER. ${order[0].participant.name} is holding the jackpot${isToday ? ", for now" : ""}.`, detail: `Took #1 from ${previous.participant.name}. Lead: ${formatSteps(order[0].cumulative[i] - (order[1]?.cumulative[i] ?? 0))} steps.`, provisional: isToday });
    }
    for (const p of players) {
      if (p.rankHistory[i] >= p.rankHistory[i - 1] || p.rankHistory[i] === 1) continue;
      const passed = players.filter((q) => q !== p && q.rankHistory[i - 1] < p.rankHistory[i - 1] && q.rankHistory[i] > p.rankHistory[i]);
      if (!passed.length) continue;
      passed.sort((a, b) => a.rankHistory[i] - b.rankHistory[i]);
      feed.push({ id: `overtake:${days[i]}:${p.participant.id}`, kind: "overtake", filter: "drama", day: days[i], atMs: at - 8000 - p.rankHistory[i], participantId: p.participant.id, otherId: passed[0].participant.id, icon: "ChevronsUp", tone: "pow", title: `LEAPFROG. ${p.participant.name} hopped over ${names(passed.map((q) => q.participant.name))}${isToday ? ", for now" : ""}.`, detail: `Now #${p.rankHistory[i]}, up from #${p.rankHistory[i - 1]}.`, provisional: isToday });
    }
  }

  for (const boss of bosses) {
    // With nobody in the league a boss has no HP, so there is nothing to report.
    if (!boss.hp) continue;
    if (boss.status === "ko" && boss.koDay) {
      const slayer = nameOf.get(boss.dealers[0]?.participantId ?? "");
      feed.push({ id: `boss:${boss.week}:ko`, kind: "boss", filter: "system", day: boss.koDay, atMs: eventMs(days.indexOf(boss.koDay)) - 9000, participantId: boss.dealers[0]?.participantId ?? null, otherId: null, icon: "Swords", tone: "grape", title: `K.O. ${boss.name} is down.`, detail: slayer ? `${slayer} did the most damage: ${formatSteps(boss.dealers[0].damage)}.` : null, provisional: live && boss.koDay === league.today });
    } else if (boss.status === "escaped") {
      feed.push({ id: `boss:${boss.week}:escaped`, kind: "boss", filter: "system", day: boss.end, atMs: istDayStartMs(boss.end) + 86_400_000 - 9000, participantId: null, otherId: null, icon: "DoorOpen", tone: "grape", title: `${boss.name} escaped with ${Math.round((boss.hpLeft / boss.hp) * 100)}% HP.`, detail: `"${boss.taunt}"`, provisional: false });
    }
  }
  for (const cup of cups) {
    if (cup.status !== "done") continue;
    const gold = cup.rows.filter((r) => r.medal === "gold").map((r) => nameOf.get(r.participantId)!);
    if (!gold.length) continue;
    feed.push({ id: `cup:${cup.week}`, kind: "cup", filter: "flex", day: cup.end, atMs: istDayStartMs(cup.end) + 86_400_000 - 500, participantId: cup.rows[0].participantId, otherId: null, icon: "Trophy", tone: "grape", title: `WEEK CUP. ${names(gold)} won ${cup.name}.`, detail: `${cup.text} Winning score: ${cup.rows[0].display}.`, provisional: false });
  }

  feed.sort((a, b) => b.atMs - a.atMs || a.id.localeCompare(b.id));
  for (const owners of Object.values(badgeOwners)) owners.sort((a, b) => a.day.localeCompare(b.day));

  /* ── yesterday ── */

  let yesterday: YesterdayRecap | null = null;
  if (closed >= 1) {
    const i = closed - 1;
    const winners = players.filter((p) => crown(p, i));
    const climber = i > 0 ? [...players].sort((a, b) => b.rankHistory[i - 1] - b.rankHistory[i] - (a.rankHistory[i - 1] - a.rankHistory[i]))[0] : undefined;
    const climbed = climber && i > 0 ? climber.rankHistory[i - 1] - climber.rankHistory[i] : 0;
    let jump: YesterdayRecap["jump"] = null;
    if (climber && climbed > 0) {
      jump = { participantId: climber.participant.id, kind: "places", amount: climbed, steps: climber.daily[i] };
    } else if (i > 0) {
      const over = players
        .map((p) => ({ p, by: p.daily[i] - mean(p.daily.slice(Math.max(0, i - 7), i)) }))
        .sort((a, b) => b.by - a.by)[0];
      if (over && over.by > 0) jump = { participantId: over.p.participant.id, kind: "above-average", amount: Math.round(over.by), steps: over.p.daily[i] };
    }
    const order = rankedAt(i);
    let battle: YesterdayRecap["battle"] = null;
    for (let k = 1; k < order.length; k++) {
      const gap = order[k - 1].cumulative[i] - order[k].cumulative[i];
      if (!battle || gap < battle.gap) battle = { aheadId: order[k - 1].participant.id, behindId: order[k].participant.id, gap };
    }
    const boss = bosses[weekNumber(days[i]) - 1];
    const bossIndices = weekIndices(boss.week).filter((k) => k <= i);
    const dealt = bossIndices.reduce((sum, k) => sum + players.reduce((s, p) => s + p.daily[k], 0), 0);
    const groupSteps = players.reduce((sum, p) => sum + p.daily[i], 0);
    const groupKm = dataset.days.filter((d) => d.day === days[i]).reduce((sum, d) => sum + (d.distanceKm ?? 0), 0);
    yesterday = {
      day: days[i],
      crown: winners.length ? { participantIds: winners.map((w) => w.participant.id), steps: top[i] } : null,
      jump,
      battle,
      boss: {
        name: boss.name,
        damage: groupSteps,
        hpLeftPct: boss.hp ? Math.max(0, Math.round(((boss.hp - dealt) / boss.hp) * 100)) : 0,
        status: boss.koDay && boss.koDay <= days[i] ? "ko" : boss.end === days[i] ? "escaped" : "live",
      },
      group: { steps: groupSteps, km: Math.round(groupKm) },
    };
  }

  const reference = league.phase === "upcoming" ? COMPETITION.startDate : league.phase === "finished" ? COMPETITION.endDate : league.today;
  return {
    league,
    game,
    bosses,
    cups,
    feed,
    badgeOwners,
    syncedToday: players.filter((p) => p.today > 0).length,
    yesterday,
    act: monthName(reference) === "Dec" ? 3 : monthName(reference) === "Nov" ? 2 : 1,
    sprint: live && league.daysLeft <= 2,
  };
}

/** The boss of the week that is live (or the last one, once the season is over). */
export function currentBoss(season: Season): BossState {
  return season.bosses[Math.min(season.bosses.length, Math.max(1, season.league.currentWeek)) - 1];
}

export function currentCup(season: Season): WeekCup {
  return season.cups[Math.min(season.cups.length, Math.max(1, season.league.currentWeek)) - 1];
}

/** "about 34 min" at a brisk 100 steps a minute. */
export function walkingTime(steps: number): string {
  const minutes = Math.max(1, Math.ceil(steps / 100));
  if (minutes < 90) return `about ${minutes} min`;
  const hours = minutes / 60;
  return `about ${hours < 10 ? hours.toFixed(1).replace(/\.0$/, "") : Math.round(hours)} h`;
}
